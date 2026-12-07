# Prompt Templates

Use **Copy** above a template. Fill in the angle-bracket fields and paste it into your coding agent. Set the host, modes, and agents for the current task.

The templates use Claude Code syntax. Use the tables below to adapt them to your host. See [AI Coding Agents, Skills & Memory](claude.md) for setup.

## Cross-agent syntax

| Task | Claude Code | Codex | Antigravity (`agy`) | Copilot CLI |
| --- | --- | --- | --- | --- |
| Repo skill | `/rea-wiki-vault` | `$rea-wiki-vault` | `/rea-wiki-vault` | `/rea-wiki-vault` |
| Plugin skill | `/caveman`, `/ponytail` | `$caveman`, `$ponytail` | `/caveman`, `/ponytail` | `/caveman`, `/ponytail:ponytail` |
| Simplify | `/simplify` | `$code-simplify` | `/code-simplify` | `/code-simplify` |
| Sub-agents | `uab` or `uat` in the message | Use Orca for workers (no `uab`/`uat` trigger) | Use Orca for workers (no `uab`/`uat` trigger) | Use Orca for workers (no `uab`/`uat` trigger) |
| Model + effort | `claude --model opus --effort high` | `codex -m <model> -c model_reasoning_effort=high` | `agy --model <model> --effort high` | `copilot --model <model\|auto> --reasoning-effort high` |
| Vault access | `claude --add-dir ~/rea-wiki-vault` | `codex --sandbox workspace-write --add-dir ~/rea-wiki-vault` | `/add-dir ~/rea-wiki-vault` in the TUI, then approve in `/permissions` | `copilot --add-dir ~/rea-wiki-vault` |

## When to enable Caveman and Ponytail

| Situation | Caveman | Ponytail |
| --- | --- | --- |
| Quick code, fix, or test loop with known context | On | `lite` or `full` |
| New feature at risk of overbuilding | Optional | `full` |
| Debugging with logs and hypotheses | On | Off |
| Design, ADRs, docs, explanations, or review reports | Off | Off |
| Safety-critical work, hardware, lifecycle, or QoS | Off | Off. Project rules take priority. |

Templates show starting defaults for the primary coding or test loop: `T1` uses `ponytail full` only for implementation after design, and it never overrides lifecycle or QoS rules. `T3` assumes simulation or an isolated software test target, so turn both modes **Off** for any step that touches real hardware; in `T8`, turn Caveman **Off** for `design`, `docs`, and `review` workers.

## Model tier and reasoning effort by role

Choose the closest available tier on your host. Use `max` only when the extra reasoning cost is justified. Effort support varies by model. The Codex workspace default in these examples is `gpt-6.2-sol` at `medium`.

| Role | Model tier or example | Effort | Typical work |
| --- | --- | --- | --- |
| Coordinator or architect | Top tier (`fable` or `opus`) | `high` to `xhigh` | Split work, make design decisions, integrate changes. |
| Implementer | `opus`, `sonnet`, or the Codex default | `medium` to `high` | Write features and tests. |
| Mechanical editor | `sonnet` or `haiku` | `low` | Rename or format code. Make other small edits as needed. |
| Locator or reader | `haiku` or `sonnet` | `low` | Find files, map a directory, or summarize. |
| Reviewer | `opus` | `high` | Check for bugs and violations of Clean Architecture or ROS 2 rules. |
| Hard debugging | `fable` or `opus` | `xhigh` | Investigate intermittent faults or faults caused by concurrency or timing. |
| Writer | `opus` or `sonnet` | `medium` | Write docs. Draft newsletters or posts. |

## T0: Universal skeleton (any task)

```markdown
# TARGET: <one line: what I want, in plain words>

Host: <claude | codex | agy | copilot>    Model/effort: <opus / high>
Mode: caveman <on|off> · ponytail <off|lite|full>    Agents: <uab | uat | none>

## 0. Memory (start)
/rea-wiki-vault query "<target>: what do we already know, what was tried, what failed?"

## 1. References
- Workspace / package: <path>
- Files to read first: <path>, <path:line>
- Vault notes: <wiki/concepts/...>, <targets/<id>.md>
- Links / docs / papers: <url or file>
- Attachments / data: <folder path>

## 2. Skills to use
- <skill> : <why>
- <skill> : <why>

## 3. To-dos
- [ ] <step>
- [ ] <step>
- [ ] <step>

## 4. Outcome (only if needed)
- Deliverable: <file / PR / note / answer>
- Done when: <command that passes / check that holds>

## 5. Constraints
- Don't: <touch X, commit, push, run on hardware, install Y>

## 6. Memory (end)
/rea-wiki-vault <adr|test|debug|runbook|experiment|ingest> "<title>": record what changed and the evidence.
```

## T1: Develop a feature (write code)

```markdown
# TARGET: Add <feature> to <package>

Host: claude    Model/effort: opus / high
Mode: caveman off · ponytail full    Agents: uab   (architect before, reviewers after)

## 0. Memory
/rea-wiki-vault query "<package> architecture, existing ports/use cases for <feature>"
/rea-wiki-vault graph <target>   (only if the code map is stale)

## 1. References
- Package: <src/<pkg>>
- Related code: <path:line>
- Interface / spec: <msg/srv/action file, datasheet, issue URL>
- Vault notes: <wiki/features/...>

## 2. Skills
- ros2-node-creation / ros2-lifecycle : node shape, lifecycle for resource owners
- ros2-messaging | ros2-service-action : topic vs service vs action
- python-patterns | cpp-coding-standards | rust-patterns : language idioms
- ros2-testing / python-testing / cpp-testing / rust-testing : tests with the change
- brainstorming : only if the design is still fuzzy

## 3. To-dos
- [ ] Design: domain entity/use case, port, adapter; QoS and topic names (clean-arch-architect)
- [ ] Implement domain + use case (no rclpy/rclcpp/*_msgs in domain)
- [ ] Implement node / adapter; declare_parameter for every parameter
- [ ] Unit tests (domain) + integration test (node)
- [ ] colcon build --symlink-install --packages-select <pkg> && colcon test --packages-select <pkg>
- [ ] /simplify the diff, then review (uab reviewers)

## 4. Outcome
- Done when: build + tests pass; reviewers' blocking findings fixed

## 5. Constraints
- Don't commit/push; don't edit <other packages>

## 6. Memory
/rea-wiki-vault adr "<feature> design"   and/or   /rea-wiki-vault trace "<feature flow>"
```

## T2: Debug / fix a bug

```markdown
# TARGET: Fix <symptom> in <component>

Host: claude    Model/effort: opus / xhigh
Mode: caveman on · ponytail off    Agents: uab (ros2-runtime-diagnoser for pasted logs)

## 0. Memory
/rea-wiki-vault query "<symptom> <component>: known bugs, past fixes"
/rea-wiki-vault debug "<symptom>"   (opens the BUG note + hypotheses)

## 1. References
- Repro command: <ros2 launch ... / pytest ... / cargo test ...>
- Log / trace / bag: <~/.ros/log/... | path/to/bag>
- Suspect code: <path:line>
- Environment: <ROS distro, commit, robot/sim>

## 2. Skills
- caveman:investigate-first : rank hypotheses before editing
- ros2-diagnostics | ros2-transforms | ros2-messaging : by symptom
- caveman:surgical-patch : fix at the narrowest layer

## 3. To-dos
- [ ] Reproduce; record the exact command and output
- [ ] Rank hypotheses; test each with one cheap experiment
- [ ] Write a failing test that shows the bug
- [ ] Minimal fix; test passes; nearby tests still pass

## 4. Outcome
- Done when: <repro command> no longer shows <symptom>; regression test added

## 5. Constraints
- Sim / bag / vcan only. Ask before any hardware command.

## 6. Memory
/rea-wiki-vault debug "<symptom>": root cause (SEEN), fix commit, test name
```

## T3: Test (write tests, or run & verify the live system)

```markdown
# TARGET: <Write tests for <module>> | <Verify <behaviour> on the running system>

Host: claude    Model/effort: sonnet / medium
Mode: caveman on · ponytail lite    Agents: uat   (runner → injector → diagnoser → fixer)

## 0. Memory
/rea-wiki-vault query "<module>: existing tests, known flaky tests, test ladder"

## 1. References
- Code under test: <path>
- Run command (uat): <ros2 launch <pkg> <file>.launch.py ...>
- Goal(s) to inject (uat): <ros2 action send_goal ... | topic pub ...>
- Expected behaviour / spec: <link or note>

## 2. Skills
- ros2-testing : unit / integration / launch layout
- python-testing | cpp-testing | rust-testing : framework specifics
- caveman:verify-and-stop : prove acceptance, no scope creep

## 3. To-dos
- [ ] List cases: nominal, edge, error contract
- [ ] Write tests (no sleep(N): futures / ReadyToTest)
- [ ] colcon test --packages-select <pkg> && colcon test-result --all
- [ ] (uat) run → inject → diagnose; stop on PASS

## 4. Outcome
- Done when: all listed cases pass; "not run" is reported as not run

## 6. Memory
/rea-wiki-vault test "<scenario>": commands, results, coverage gaps
```

## T4: Documentation (README, ADR, runbook, design doc)

```markdown
# TARGET: Write <doc type> for <subject>

Host: claude    Model/effort: opus / medium
Mode: caveman OFF · ponytail off    Agents: none

## 0. Memory
/rea-wiki-vault query "<subject>: existing notes, decisions, runbooks"

## 1. References
- Source of truth: <code path, config, commands>
- Existing docs to update (not duplicate): <path>
- Audience: <new team member | reviewer | operator>

## 2. Skills
- doc-coauthoring : blueprint (ADR, RFC, SOP, post-mortem ...) + cold-reader test
- ste : only for safety procedures / runbooks (/ste)
- humanizer : final pass on prose (never on commands or quoted values)

## 3. To-dos
- [ ] Outline first; agree it before writing
- [ ] Write section by section; every command copy-pasteable and checked
- [ ] Cold-reader check: can <audience> follow it without asking?

## 4. Outcome (only if needed)
- Deliverable: <path/to/doc.md> (+ .docx export if asked)

## 6. Memory
/rea-wiki-vault <adr|runbook> "<title>"   (link the doc; don't copy it into the vault)
```

## T5: Research / ingest (paper, website, repo, datasheet)

```markdown
# TARGET: Understand <topic> and decide <question>

Host: claude    Model/effort: opus / high
Mode: caveman off · ponytail off    Agents: none (or T8 to fan out)

## 0. Memory
/rea-wiki-vault query "<topic>"
/rea-wiki-vault ingest <url | file>   (one per source; keeps the immutable copy + hash)

## 1. References
- Sources: <url>, <pdf path>, <repo@commit>
- Related vault concepts: <wiki/concepts/...>

## 2. Skills
- defuddle (or WebFetch) : page → clean Markdown
- graphify : map an unfamiliar codebase
- anthropic-skills:deep-research : multi-source comparison

## 3. To-dos
- [ ] Ingest each source; note claims with page/section
- [ ] Compare options in a table: <criteria>
- [ ] Recommend one, with what would change the answer

## 4. Outcome
- Deliverable: wiki/analyses/<question>.md with a clear recommendation

## 6. Memory
/rea-wiki-vault query is now answerable; update the concept hub
```

## T6: Review, simplify & prepare a PR

```markdown
# TARGET: Get <branch / PR #> ready to merge

Host: claude    Model/effort: opus / high
Mode: caveman off · ponytail off    Agents: uab   (ros2-style-reviewer before the PR)

## 0. Memory
/rea-wiki-vault query "<feature>: related ADRs and tests"

## 1. References
- Branch / PR: <name or #>
- Base: <main>
- Linked issue / spec: <url>

## 2. Skills
- /code-review : bugs first
- /simplify (Claude) | code-simplify (others) : tidy after bugs are fixed
- ponytail:ponytail-review : over-engineering check (optional)
- code-review-guide : wording of review comments / replies
- caveman:caveman-commit : commit message

## 3. To-dos
- [ ] /code-review → fix blocking findings
- [ ] /simplify → re-run build + tests
- [ ] ros2-style-reviewer punch list → fix
- [ ] PR description: what, why, how tested

## 4. Outcome
- Done when: review clean, tests green; I open/merge the PR myself

## 6. Memory
/rea-wiki-vault adr | test : link the PR and final test results
```

## T7: Writing (newsletter issue, LinkedIn post, paper)

```markdown
# TARGET: Write <newsletter section | LinkedIn post | paper section> about <topic>

Host: claude    Model/effort: opus / medium
Mode: caveman OFF · ponytail off    Agents: none

## 0. Memory
/rea-wiki-vault query "<topic>: facts, numbers, sources we already verified"

## 1. References
- Source material: <folder: ./2026-11-05/>, <notes>, <transcript>
- Past issues for tone: <path>
- Images / slides: <Folie2.PNG>, <Slide1.JPG>
- Links to cite: <url>

## 2. Skills
- linkedin-post : posts, pinned/first comment, score
- write-paper | paper-narrative : manuscripts and figure story
- doc-coauthoring : longer newsletter pieces
- humanizer : final pass (facts, names, numbers untouched)

## 3. To-dos
- [ ] Outline / hook options (2–3), pick one
- [ ] Draft; every claim traceable to a source
- [ ] Score / cold read; trim

## 4. Outcome (only if needed)
- Length: <~N words>; audience: <ROS-Industrial community>; CTA: <link>

## 6. Memory
/rea-wiki-vault ingest <final text or link> (only if it should be findable later)
```

## T8: Orchestration: fan out to child agents

```markdown
# TARGET: <overall goal>
/orchestration

Coordinator: claude · model fable/opus · effort high
Mode: caveman on for workers · off for the final report

## 0. Memory (coordinator only)
/rea-wiki-vault query "<goal>"   → pass the relevant notes to each worker

## 1. Shared references
- Repo: <path>   Base branch: <main>
- Spec / issue: <url>
- Rules every worker follows: .claude/rules/, AGENTS.md

## 2. Child agents
| # | Worker | Agent | Model | Effort | Worktree / branch | Task | Skills | Returns |
|---|--------|-------|-------|--------|-------------------|------|--------|---------|
| 1 | design | claude | opus | high | — (read-only) | Ports + message types | ros2-messaging, rust-architecture | design note |
| 2 | impl-a | codex | <codex default> | medium | wt/<feat>-a | <module A> + tests | $python-patterns, $python-testing | diff + test log |
| 3 | impl-b | claude | sonnet | medium | wt/<feat>-b | <module B> + tests | cpp-coding-standards, cpp-testing | diff + test log |
| 4 | docs | agy | <model> | low | wt/<feat>-docs | README + runbook | doc-coauthoring | doc diff |
| 5 | review | copilot | <model or auto> | high | — (read-only) | Review 2+3 | /code-simplify, code-review-guide | findings |

## 3. Order / dependencies
- 1 → (2 ∥ 3 ∥ 4) → 5 → coordinator merges

## 4. Gates (ask me before)
- Merging into <base>; anything touching hardware; installing packages

## 5. Outcome
- One merged branch, all tests green, one summary with each worker's result

## 6. Memory (coordinator)
/rea-wiki-vault adr "<goal>" + test note with the final commands and results
```

## T9: Experiment / RL training run

```markdown
# TARGET: Train / evaluate <policy> on <task> to answer <question>

Host: claude    Model/effort: opus / high
Mode: caveman on · ponytail lite    Agents: uab (pytorch-build-resolver on crash)

## 0. Memory
/rea-wiki-vault query "<task>: previous runs, seeds, baselines, failures"

## 1. References
- Env / task: <Isaac-...> (suffixless task name)
- Config: <path/to/cfg.py>
- Baseline run: <wiki/runs/...>
- Hardware budget: <GPU, hours>

## 2. Skills
- isaaclab (→ create-environments | train-rl-agents | debug-rl-training)
- pytorch-patterns
- robotics-planning-benchmark : if comparing planners / IK

## 3. To-dos
- [ ] Smoke test (few iterations, 1 env) before the real run
- [ ] Ask me before the long run (cost)
- [ ] Evaluate on held-out seeds; compare to baseline

## 4. Outcome
- Metric: <success rate / return> vs baseline <x>, seeds <list>

## 6. Memory
/rea-wiki-vault experiment "<run name>": seeds, versions, metrics, checkpoint path (not the file)
```
