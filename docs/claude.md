# AI Coding Agents, Skills & Memory

## Purpose and scope

Set up a Linux robotics workstation for Claude Code, GitHub Copilot CLI, Codex, Antigravity (`agy`), and OpenCode (including Fraunhofer FhGenie on-prem models in Orca). Keep project instructions in one directory, make engineering evidence available to agents that need it, and opt into plugins or workers only when the task calls for them.

## Before you start

- Open a Bash terminal in the Git workspace root. Review and preserve existing agent configuration.
- Have Git, `curl`, and Python 3 available. Graphify requires `uv`. The optional plugin hooks require Node.js 18 or newer.
- Have the accounts you need for your chosen agents. For the memory step, get an approved local copy of the REA Wiki Vault at `~/rea-wiki-vault`.

## 1. Install and verify the coding agent CLIs

On Linux, use the [Claude Code native installer](https://code.claude.com/docs/en/setup#install-claude-code):

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

In a new terminal, check the installation:

```bash
claude --version
claude doctor
```

Run `claude` from the workspace root and follow the sign-in prompt. Install any companion CLI you plan to use from its official setup guide: [GitHub Copilot CLI](https://docs.github.com/copilot/how-tos/copilot-cli/install-copilot-cli), [Codex](https://developers.openai.com/codex/cli), [Antigravity CLI](https://antigravity.google/cli), or [OpenCode](https://opencode.ai) (`curl -fsSL https://opencode.ai/install | bash`). Verify the ones you installed:

```bash
copilot --version
codex --version
agy --version
opencode --version
```

Install [Graphify](https://graphify.com) if you want a local code graph:

```bash
uv tool install graphifyy && graphify install
graphify --help
```

Use Graphify to locate code relationships, then verify them against pinned source or runtime evidence.

## 2. Create the workspace `.claude/` configuration

Treat `.claude/` as the source of truth. If the project already has it, add only missing pieces. For a new workspace, create the directories:

```bash
mkdir -p .claude/{rules,skills,agents,commands}
```

```text
.claude/
|-- CLAUDE.md      # Project orientation and instructions
|-- rules/         # Always-on project constraints in Claude Code
|-- skills/        # One directory per skill, each with a SKILL.md
|-- agents/        # Claude Code sub-agent definitions
|-- commands/      # Markdown slash command reference cards
`-- settings.json  # Claude Code permission rules
```

Start `.claude/CLAUDE.md` with the workspace purpose, source and test entry points, build commands, and links to the rules. Other agents may read only this entry point automatically, so tell them to read the relevant rules before changing code. Replace the placeholders below before saving:

```markdown
# Workspace instructions

This workspace contains <packages and their purpose>. Source is under <path>.
Build and test from <workspace root> with the project's colcon commands.
Read `.claude/rules/` before making changes.
Run on real hardware only with explicit operator approval.
Load `robotics-mentor` only when the user explicitly types `/robotics-mentor`.
Use the Claude Code build or test sub-agents only when the current request says `uab` or `uat`.
```

| Component | When it runs | What to expect |
| --- | --- | --- |
| Rules | Always in Claude Code | Project constraints, no command needed. |
| Skills | On demand | Invoke `/<skill>` in Claude Code, or describe the task so Claude can match it. Store each skill in `skills/<name>/SKILL.md` with `name` and `description` frontmatter. List it in `CLAUDE.md`. |
| `/robotics-mentor` | Manual only | Socratic teaching, one step at a time. You type every line. The agent doesn't edit files and exits character immediately for real hardware or safety. Mark it explicit-only in the skill description as well as `CLAUDE.md`. |
| Sub-agents | Opt in per message | `uab` requests build and review. `uat` requests the run-and-test loop. Neither persists to the next message. |

Put node lifecycle and parameter rules in `rules/ros2_nodes.md`, communication rules in `rules/ros2_communication.md`, and test rules in `rules/testing.md`. Use a separate `rules/robot_specific.md` for project-specific constraints. The core rules are:

- Keep the domain independent of ROS 2. Domain code never imports `rclpy`, `rclcpp`, or `*_msgs`. Use adapters for ROS interfaces.
- Use lifecycle nodes for resource owners, such as a sensor or a hardware connection.
- Call `declare_parameter` for every parameter before reading it.
- Match QoS to interface semantics: best effort for sensor streams, reliable for commands, and transient local for latched configuration. Check compatibility at both endpoints.
- Run tests under `colcon test`. Synchronize with futures, conditions, or `launch_testing.ReadyToTest`, never `sleep(N)`.

Save this narrow starter as `.claude/settings.json`, or merge it into the existing permission rules. It allows workspace builds, tests, and ROS 2 introspection, but does not pre-approve `ros2 launch`, publishing, or live writes. Run builds and tests in a development workspace disconnected from real hardware.

```json
{
  "permissions": {
    "allow": [
      "Bash(colcon build *)",
      "Bash(colcon test *)",
      "Bash(colcon test-result *)",
      "Bash(ros2 node list)",
      "Bash(ros2 topic list)",
      "Bash(ros2 topic info *)",
      "Bash(pytest *)",
      "Bash(git status)"
    ],
    "deny": [
      "Bash(sudo *)",
      "Bash(docker *)",
      "Bash(rm -rf *)",
      "Read(**/.env)",
      "Read(**/.env.*)",
      "Read(~/.ssh/**)"
    ]
  }
}
```

Keep personal allowances in untracked `.claude/settings.local.json`. These settings apply to Claude Code, not to the other agents, and are not a substitute for OS sandboxing or hardware isolation.

## 3. Expose one config to every agent

Run this from the workspace root after creating `.claude/CLAUDE.md` and the directories it needs. Each link points back to `.claude/` using a relative path. The snippet leaves existing files, directories, and conflicting links alone.

```bash
(
  set -e
  for path in .claude/CLAUDE.md .claude/skills .claude/rules .claude/commands; do
    if [ ! -e "$path" ]; then
      printf 'Missing %s; complete step 2 first.\n' "$path" >&2
      exit 1
    fi
  done
  for dir in .agents .codex .github; do
    if [ -L "$dir" ]; then
      printf 'Review the existing directory link %s before continuing.\n' "$dir" >&2
      exit 1
    fi
    mkdir -p -- "$dir"
  done

  link_agent() {
    local target=$1 link=$2
    if [ -L "$link" ] && [ "$(readlink -- "$link")" = "$target" ]; then
      printf 'Already linked: %s\n' "$link"
    elif [ -e "$link" ] || [ -L "$link" ]; then
      printf 'Left unchanged: %s\n' "$link" >&2
    else
      ln -sT -- "$target" "$link"
    fi
  }

  link_agent .claude/CLAUDE.md AGENTS.md
  link_agent ../.claude/skills .agents/skills
  link_agent ../.claude/rules .agents/rules
  link_agent ../.claude/commands .agents/workflows
  link_agent ../.claude/skills .codex/skills
  link_agent ../.claude/CLAUDE.md .github/copilot-instructions.md
  link_agent ../.claude/skills .github/skills
)
```

| Agent | Workspace mapping |
| --- | --- |
| `claude` | Reads `.claude/` directly; no links. |
| `copilot` | `.github/copilot-instructions.md` to `CLAUDE.md`; `.github/skills` to `skills/`. |
| `codex` | `AGENTS.md` to `CLAUDE.md`; `.agents/skills` and `.codex/skills` to `skills/`. |
| `agy` | `AGENTS.md` to `CLAUDE.md`; `.agents/skills` to `skills/`, `.agents/rules` to `rules/`, and `.agents/workflows` to `commands/`. |
| `cursor` | `AGENTS.md` to `CLAUDE.md`; `.cursor/skills`, `.cursor/agents`, and `.cursor/commands` to the corresponding directories. |
| `gemini` | `GEMINI.md` to `CLAUDE.md`; `.gemini/skills` and `.gemini/agents` to the corresponding directories. |

The table gives targets relative to `.claude/`. The snippet sets up Codex, Antigravity, and Copilot. Links share files, not host-specific behavior: Claude's permission settings and `uab`/`uat` routing do not transfer, and Codex sub-agents and Gemini commands require their own formats.

## 4. Connect engineering memory

The REA Wiki Vault is a local engineering memory with three layers:

| Layer | What belongs there |
| --- | --- |
| `raw/` | Immutable evidence: original documents, small captures, exact test logs, and environment snapshots. Write a new file rather than modifying an existing artifact. |
| `wiki/`, `hubs/`, `targets/` | Linked notes, maps by engineering domain, and per-target entries recording revisions, entry points, and tested configurations. |
| `CLAUDE.md` | The vault's schema, evidence rules, and operating contract. |

Label claims **SEEN** when pinned source (`repo@commit:path:line`) or an exact test log supports them, **INFERRED** when reasoned but not proven, and **UNKNOWN** when not investigated. Use **doc-cited** for what a document states and cite the file and page or section. A manual doesn't prove how your system behaves.

Start the agent from the source workspace. Grant only the vault directory, keeping normal sandbox and approval controls in place:

| Agent | How to grant vault access |
| --- | --- |
| Claude Code | `claude --add-dir "$HOME/rea-wiki-vault"` |
| GitHub Copilot CLI | `copilot --add-dir "$HOME/rea-wiki-vault"` |
| Codex | `codex --sandbox workspace-write --add-dir "$HOME/rea-wiki-vault"` |
| Antigravity (`agy`) | Enter `/add-dir ~/rea-wiki-vault` in the TUI, then approve the requested access in `/permissions`. |

Read the vault's `CLAUDE.md`, then start each task with `index.md` and the relevant hub or target note. If the `rea-wiki-vault` skill is available to your host, use its `query` route at the start and record the result at the end as a test note, ADR, runbook, or experiment. Without the skill, read and edit the notes directly. Keep secrets and large artifacts out of the vault. Use paths and hashes for large files.

After an approved write, update `index.md` and append to `log.md`. From the vault root, run the note gate and expect zero errors:

```bash
python3 -I tools/check_notes.py .
```

If the vault is readable but not writable, prepare a patch in the active workspace and report that the vault was not updated.

## 5. Install and configure optional plugins

[Ponytail](https://github.com/DietrichGebert/ponytail) limits scope when an agent tends to overbuild. [Caveman](https://github.com/JuliusBrussee/caveman) shortens replies in quick loops. Simplify tidies a working diff but doesn't replace a correctness review. Keep both modes off for design, docs, review reports, and work involving hardware safety. See the [mode and model tables](templates.md) for role-specific defaults.

Before installing, review the plugin sources and hooks. Ponytail uses hooks in Claude Code and Codex and keeps a local cost ledger. Caveman adds a session-start hook for Claude Code, Codex, and Copilot. Do not accept changes to your existing status line or run the Caveman CLI. Run the following in a Bash shell to disable telemetry for the install commands:

```bash
export DISABLE_TELEMETRY=1 DO_NOT_TRACK=1
```

Set the opt-in defaults before starting a new session. Create the parent directories with `mkdir -p ~/.config/{ponytail,caveman}`. If either file exists, change only its `defaultMode` key. If `XDG_CONFIG_HOME` is set, use that directory in place of `~/.config`.

`~/.config/ponytail/config.json`:

```json
{
  "defaultMode": "off"
}
```

`~/.config/caveman/config.json`:

```json
{
  "defaultMode": "manual"
}
```

| Agent | Ponytail install and invocation | Caveman install and invocation | Simplify install and invocation |
| --- | --- | --- | --- |
| Claude Code | Marketplace; `/ponytail` | Marketplace; `/caveman` | Built in; `/simplify` |
| Codex | Marketplace; `$ponytail` | Upstream installer, `--only codex`; `$caveman` | User skill in `~/.agents/skills/`; `$code-simplify` |
| Antigravity | Local plugin; `/ponytail` | Skills-only local plugin; `/caveman` | User skill in `~/.gemini/config/skills/`; `/code-simplify` |
| Copilot CLI | Marketplace; `/ponytail:ponytail` | Upstream installer, `--only copilot`; `/caveman` | User skill in `~/.copilot/skills/`; `/code-simplify` |

**Claude Code:** add the marketplaces and install at user scope:

```bash
claude plugin marketplace add DietrichGebert/ponytail
claude plugin install ponytail@ponytail --scope user
claude plugin marketplace add JuliusBrussee/caveman
claude plugin install caveman@caveman --scope user
```

**Codex and Copilot CLI:** install Ponytail with the host's plugin manager:

```bash
codex plugin marketplace add DietrichGebert/ponytail
codex plugin add ponytail@ponytail
copilot plugin marketplace add DietrichGebert/ponytail
copilot plugin install ponytail@ponytail
```

For Caveman on Codex or Copilot, clone the upstream repository to a new directory, review the installer, and run only the line for each host you use. Do not pass `--with-init`, `--all`, or `--with-mcp-shrink`.

```bash
mkdir -p "$HOME/.cache/agent-plugins"
git clone --depth 1 https://github.com/JuliusBrussee/caveman.git "$HOME/.cache/agent-plugins/caveman"
```

```bash
bash "$HOME/.cache/agent-plugins/caveman/install.sh" --only codex
bash "$HOME/.cache/agent-plugins/caveman/install.sh" --only copilot
```

**Antigravity:** install Ponytail from a local clone. For Caveman, reuse the clone above but stage only the `skills/` directory. Do not install the full Antigravity Caveman plugin: its always-on rule ignores `defaultMode`.

```bash
mkdir -p "$HOME/.cache/agent-plugins"
git clone --depth 1 https://github.com/DietrichGebert/ponytail.git "$HOME/.cache/agent-plugins/ponytail"
agy plugin install "$HOME/.cache/agent-plugins/ponytail"
```

```bash
(
  set -e
  cd "$HOME/.cache/agent-plugins"
  mkdir caveman-agy
  cp -R caveman/skills caveman-agy/skills
  printf '%s\n' '{"name":"caveman","version":"1.0.0","description":"Opt-in Caveman skills"}' > caveman-agy/plugin.json
  agy plugin validate caveman-agy --strict
  agy plugin install "$PWD/caveman-agy"
)
```

**Portable `code-simplify`:** save this starter as `~/.agents/skills/code-simplify/SKILL.md` for Codex. If you already have this skill, keep it.

```markdown
---
name: code-simplify
description: Tidy a working diff without changing behavior or expanding scope.
---

Review the diff and nearby code for existing helpers, duplication, unnecessary
indirection, and avoidable work. Apply only changes that improve the diff
without changing behavior. Run the existing focused checks for the edited code.
Do not treat this pass as a correctness review.
```

Expose the same skill to Antigravity and Copilot without replacing existing entries:

```bash
mkdir -p "$HOME/.gemini/config/skills" "$HOME/.copilot/skills"
ln -sT -- "$HOME/.agents/skills/code-simplify" "$HOME/.gemini/config/skills/code-simplify"
ln -sT -- "$HOME/.agents/skills/code-simplify" "$HOME/.copilot/skills/code-simplify"
```

Restart each agent. In Codex, use `/hooks` to review and trust the installed hooks. Stop Ponytail with its `off` argument. Stop Caveman by saying `normal mode`.

## 6. Run sub-agent workflows and Orca workers

In Claude Code, include `uab` or `uat` in each message that should run a workflow. These triggers need agent definitions in `.claude/agents/` and routing instructions in `.claude/CLAUDE.md`. The directory alone isn't enough.

| Workflow | Sequence |
| --- | --- |
| `uab` (build and review) | Use `clean-arch-architect` before writing code for a new node, use case, or port. After the edits, batch `code-reviewer` with the relevant language reviewer. Use `ros2-style-reviewer` before opening a ROS 2 or Nav2 PR. |
| `uat` (run and test) | `uat-runner` launches the provided command; `uat-injector` sends the provided test input; `uat-diagnoser` checks evidence. Stop on PASS. Otherwise `uat-fixer` applies the smallest supported fix and the runner repeats the check. Ask for the command or payload if missing. Use simulation, bags, or virtual interfaces unless the operator approves hardware use. |

Use the Orca `/orchestration` skill when work splits into independent changes with clear file ownership or needs a different agent. Give each writing worker an isolated Git worktree, a bounded task, and a check command. Keep dependent steps in order. The coordinator reviews each result and integrates the diffs. For one small or tightly coupled change, stay in one worktree. Start with [template T8](templates.md#t8-orchestration-fan-out-to-child-agents).

## 7. Configure OpenCode with Fraunhofer FhGenie (on-prem) and Orca

Use OpenCode as the coding agent inside Orca when you want an Orca bot backed by Fraunhofer's on-premises FhGenie OpenAI-compatible API (`https://fhgenie.fraunhofer.de/v1`). Orca handles bot/task orchestration, OpenCode handles terminal/file tools, and FhGenie serves the model.

### Store the FhGenie API token outside the repository

Save your token in a user-only file so OpenCode can load it without committing secrets to a repository or pasting keys into config files:

```bash
mkdir -p ~/.secrets
chmod 700 ~/.secrets

read -rsp "FhGenie API token: " TOKEN
echo
printf '%s' "$TOKEN" > ~/.secrets/fhgenie-key
chmod 600 ~/.secrets/fhgenie-key
unset TOKEN
```

Check which models your token can access (requires `jq`):

```bash
curl -sS \
  -H "Authorization: Bearer $(cat ~/.secrets/fhgenie-key)" \
  https://fhgenie.fraunhofer.de/v1/models \
  | jq -r '.data[].id'
```

Exclude non-chat models such as embeddings (`BAAI/bge-m3`, `sentence-transformers/paraphrase-multilingual-mpnet-base-v2`) and image generation (`Tongyi-MAI/Z-Image-Turbo`) from your OpenCode chat configuration.

### Configure `~/.config/opencode/opencode.json`

Leave Orca-managed files in `~/.config/opencode/` (`cli.json`, `tui.json`, `service.json`) unchanged. If `~/.config/opencode/opencode.json` already exists, merge the `fhgenie` provider block instead of replacing the file.

For OpenCode v2 (`opencode v2.5.0`+), save the following to `~/.config/opencode/opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "model": "fhgenie/glm",
  "small_model": "fhgenie/deepseek-flash",
  "providers": {
    "fhgenie": {
      "name": "Fraunhofer FhGenie",
      "package": "@ai-sdk/openai-compatible",
      "settings": {
        "baseURL": "https://fhgenie.fraunhofer.de/v1",
        "apiKey": "{file:~/.secrets/fhgenie-key}"
      },
      "models": {
        "glm": {
          "modelID": "nvidia/GLM-5.3-NVFP4",
          "name": "FhGenie GLM-5.3",
          "limit": { "context": 262144, "output": 32768 }
        },
        "glm-5.2": {
          "modelID": "nvidia/GLM-5.2-NVFP4",
          "name": "FhGenie GLM-5.2",
          "limit": { "context": 262144, "output": 32768 }
        },
        "deepseek-flash": {
          "modelID": "deepseek-ai/DeepSeek-V4.1-Flash",
          "name": "FhGenie DeepSeek V4.1 Flash",
          "limit": { "context": 262144, "output": 32768 }
        },
        "deepseek-v4-0731": {
          "modelID": "deepseek-ai/DeepSeek-V4-Flash-0731",
          "name": "FhGenie DeepSeek V4 Flash 0731",
          "limit": { "context": 262144, "output": 32768 }
        },
        "qwen": {
          "modelID": "nvidia/Qwen3.8-27B-NVFP4",
          "name": "FhGenie Qwen3.8 27B",
          "limit": { "context": 262144, "output": 32768 }
        },
        "nemotron-nano": {
          "modelID": "nvidia/NVIDIA-Nemotron-3-Nano-4B-BF16",
          "name": "FhGenie Nemotron-3 Nano 4B",
          "limit": { "context": 262144, "output": 32768 }
        },
        "soofi-elbe": {
          "modelID": "Soofi-Project/Soofi-Elbe",
          "name": "FhGenie Soofi Elbe",
          "limit": { "context": 262144, "output": 32768 }
        },
        "orchestrator-8b": {
          "modelID": "nvidia/Orchestrator-8B",
          "name": "FhGenie Orchestrator 8B",
          "limit": { "context": 40960, "output": 8192 }
        }
      }
    }
  }
}
```

All 8 chat models above support both plain chat and file-read tool calling in OpenCode v2:

| OpenCode key | FhGenie model ID | Recommended use |
| --- | --- | --- |
| `fhgenie/glm` | `nvidia/GLM-5.3-NVFP4` | Default main model for deeper reasoning (slower: ~1.5–3 min per turn). |
| `fhgenie/glm-5.2` | `nvidia/GLM-5.2-NVFP4` | Alternative reasoning model (~1.5–3 min per turn). |
| `fhgenie/deepseek-flash` | `deepseek-ai/DeepSeek-V4.1-Flash` | Default `small_model` and fast interactive coding (~1–3 s per turn). |
| `fhgenie/deepseek-v4-0731` | `deepseek-ai/DeepSeek-V4-Flash-0731` | Fast pinned DeepSeek Flash snapshot (~1–3 s per turn). |
| `fhgenie/qwen` | `nvidia/Qwen3.8-27B-NVFP4` | Fast general coding and analysis (~2 s per turn). |
| `fhgenie/nemotron-nano`, `fhgenie/soofi-elbe`, `fhgenie/orchestrator-8b` | Lightweight / specialized models | Fast lightweight tasks (`orchestrator-8b` has a 40,960-token context limit). |

### Verify OpenCode before creating an Orca bot

Validate the JSON, confirm the models register, and run a quick CLI check:

```bash
jq -e . ~/.config/opencode/opencode.json > /dev/null
opencode models --standalone | grep fhgenie
opencode run --standalone --archived -m fhgenie/deepseek-flash "Reply with exactly: OK"
```

Then launch `opencode` in your workspace, type `/models` to pick a `fhgenie/*` model, and ask it to read a file in the repository to verify tool calling.

### Create the bot in Orca

1. Open **Bots** in the Orca sidebar, click **`+`**, and select **New bot → Start from scratch**.
2. Enter the bot name, description, and role instructions (for example, ROS 2 Jazzy, `ros2_control`, C++/Python, and testing conventions).
3. Under execution host and agent settings, click **Change**, select **OpenCode**, and set the model to `fhgenie/glm` (deeper reasoning) or `fhgenie/deepseek-flash` / `fhgenie/qwen` (faster turnaround).
4. Click **Create**.

Operational notes:

- **Token expiry:** Renew `~/.secrets/fhgenie-key` every 30 days.
- **Fair use:** Avoid continuous multi-agent loops against the FhGenie User API; use LLMaaS for heavy automated workloads.
- **Data privacy:** Using an on-prem model does not automatically make external Orca integrations compliant with institutional policies.

## Check the result

1. Confirm that each selected CLI prints a version. From the project root, open a fresh session and check that it can read the project instructions and find one installed skill using the [syntax table](templates.md#cross-agent-syntax).
2. Check the workspace links with `readlink -e AGENTS.md .agents/{skills,rules,workflows} .codex/skills .github/{copilot-instructions.md,skills}`. Every path should resolve to the expected entry under `.claude/`.
3. Confirm the agent can read `~/rea-wiki-vault/index.md` if you added the vault. Ask for a read-only query before approving any write.
4. Check `claude plugin list`, `codex plugin list`, `agy plugin list`, or `copilot plugin list` for the marketplace or locally installed plugins. In a fresh session, confirm neither mode starts on its own. Invoke a mode explicitly to check discovery. The Codex and Copilot Caveman installer adds skills and hooks, so check the skill invocation rather than looking for a marketplace entry.
5. If you configured OpenCode with FhGenie, confirm `opencode models --standalone | grep fhgenie` lists your configured models and a test prompt returns a valid response without authentication errors.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| CLI not found | Start a new terminal, check `PATH`, and verify that the intended CLI was installed. |
| Link already exists or does not resolve | Inspect it with `readlink` and check its target. Merge useful instructions before replacing any existing path. Don't overwrite independent configuration. |
| Skill is not listed | Check `skills/<name>/SKILL.md` and its frontmatter. Restart the host and use its invocation prefix. Check that the host trusts the project and has loaded any required plugin hooks. |
| Vault access was denied | Add only the vault directory with the host's supported permission controls. Check `codex --help` if the flag is unavailable. Do not disable sandboxing. |
| Caveman starts on its own | Check for `"defaultMode": "manual"` and, on Antigravity, confirm the installed plugin has skills but no always-on rule. |
| `uab` or `uat` has no effect | Confirm this is Claude Code and that the workspace defines the named agents and trigger routing. For separate workers, use Orca instead. |
| FhGenie returns `401` or `403` | Check `~/.secrets/fhgenie-key` permissions (`600`), ensure no trailing newline/whitespace issues, and renew the token if it is older than 30 days. |
| `fhgenie/*` models do not appear in OpenCode | Validate `~/.config/opencode/opencode.json` with `jq -e .` and confirm you used the OpenCode v2 `providers` schema (`package`, `settings`, `models.*.modelID`). |
| FhGenie responses take 1–3 minutes | `fhgenie/glm` and `fhgenie/glm-5.2` are heavier reasoning models; switch to `fhgenie/deepseek-flash` or `fhgenie/qwen` for 1–3 s turnaround. |
