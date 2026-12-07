# Day-to-day engineering guide

On a new workstation with no project clone or `~/rea-wiki-vault`, complete [Installation](installation.md) and [Docker](docker.md) first, then ask your onboarding buddy or project maintainer for the project repository URL, the local safety manual, and vault access. For an existing project, check its README for the required image, ROS 2 distribution, and test commands.

## Find a guide

| Task | Open |
|---|---|
| Install host tools, Docker, the GPU runtime, an editor, C++ tools, and coding agents. | [Installation](installation.md) |
| Start, enter, extend, or troubleshoot a ROS 2 or GPU container and run GUI apps. | [Docker](docker.md) |
| Attach VS Code or connect Zed over SSH, merge `compile_commands.json`, and configure `clangd`. | [Editor Setup](editors.md) |
| Build and test C++ or Python nodes, debug with GDB, and run `pre-commit` formatting checks. | [ROS 2](ros2.md) |
| Run Isaac Sim or Isaac Lab, MuJoCo `mjlab`, LeRobot teleoperation, or cuRobo motion planning. | [Simulation & RL](simulation-rl.md) |
| Configure `.claude` rules, skills, multi-agent symlinks, plugins, and REA Wiki Vault memory. | [AI Agents & Skills](claude.md) |
| Copy a structured prompt template `T0` through `T9` for a daily task. | [Prompt Templates](templates.md) |

## The daily engineering loop

1. Find the project in your local REA Wiki Vault index. Read the relevant decisions, runbooks, and known failures.
2. Start the project's container to work in isolation. Check the ROS distribution, workspace mount, and user ID.
3. Build the affected packages with `colcon` and run the project's formatting hooks.
4. Start with focused tests, then run integration tests and simulation. Use hardware only after those checks pass and the project permits it.
5. Save the relevant commands, results, and decisions in the project notes or vault.

## Workstation architecture map

```mermaid
flowchart LR
    Host["Host workstation<br/>UID:GID, ~/colcon_ws<br/>X11 or WSLg, NVIDIA GPU"]
    Dev["Development container<br/>ROS 2 underlay, non-root admin<br/>/opt/venv in ML images"]
    Tools["Editors and agents<br/>VS Code Dev Containers or Zed SSH<br/>Coding agents and local REA Wiki Vault"]
    Host <-->|"Workspace bind mount, display, GPU"| Dev
    Dev <-->|"Editor attaches or connects over SSH"| Tools
```

## Scope, escalation, and review

- **Use this guide** to set up a Linux robotics workstation, run containerized ROS 2 and simulation workloads, configure editors and coding agents, and run local verification before touching hardware.
- **Do not use this guide** to override a project repository's pinned dependencies, robot-specific safety limits, or hardware operating procedures. When a project's `README.md` or safety manual specifies stricter rules, follow the project document.
- **Escalation:** If a troubleshooting table does not resolve a failure or a hardware/fieldbus check fails, stop before energizing hardware, save the exact command, environment output, and first error log, and contact the project maintainer or lab safety lead.
- **Owner and review:** Robotics Engineering Team · Last reviewed: 2026-12-07 · Next review: 2027-06-07.
