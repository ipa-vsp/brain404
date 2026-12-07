# Claude Code

## Install the CLI

Run the official installer on Linux, macOS, or WSL. For native Windows or other methods, see the [Claude Code setup guide](https://code.claude.com/docs/en/setup#install-claude-code).

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

Check the installation in a new terminal:

```bash
claude --version
claude doctor
```

Run `claude` and follow the sign-in prompt.

## Add the workspace configuration

From the project root, clone the shared configuration if the project does not already have a `.claude` directory:

```bash
git clone https://github.com/ipa-vsp/.claude.git .claude
```

Launch Claude Code from the project root so it loads `.claude/CLAUDE.md` and the workspace skills. For a task that uses an existing local REA Wiki Vault:

```bash
claude --add-dir "$HOME/rea-wiki-vault"
```

[Shared configuration and skills](https://github.com/ipa-vsp/.claude)

## Install Ponytail and Caveman

With Git, Node.js 18+, and Claude Code available, use the shared script from the project root. Preview the changes first:

```bash
bash .claude/skills/plugin-skills-setup/scripts/setup_plugins.sh install all --agent claude --dry-run
```

Install the plugins and check their status:

```bash
bash .claude/skills/plugin-skills-setup/scripts/setup_plugins.sh install all --agent claude
bash .claude/skills/plugin-skills-setup/scripts/setup_plugins.sh check --agent claude
```

Restart Claude Code. The script sets both modes to opt-in by default. Use `/ponytail` for focused changes and `/caveman` for shorter replies. Claude Code includes `/simplify`. To browse other plugins, open `/plugin` and choose **Discover**. [Plugin setup script](https://github.com/ipa-vsp/.claude/tree/main/skills/plugin-skills-setup) · [Claude Code plugin guide](https://code.claude.com/docs/en/plugins/install)

Pick a [prompt template](templates.md) to start the task.
