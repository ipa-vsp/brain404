# Editor Setup

## Purpose and Scope

Set up C++ and Python navigation in a ROS 2 `colcon_ws` workspace. Choose VS Code for a direct Dev Containers attach or Zed for an SSH connection. In either editor, run the language servers where you build the workspace.

## Before You Start

- Start with a Linux host, a ROS 2 environment with `colcon`, and a workspace with packages under `src/`. Open the workspace root, not `src/`.
- For container development, install Docker and Docker Compose on the host. Use a ROS 2 development image with an `admin` account whose UID and GID match your host account. If you reuse the image from the [Docker guide](docker.md), tag it for the examples below:

        docker tag brain404-ros2:jazzy ros2-dev:local

- Install the language server in the build environment, not just on the host. On Ubuntu, run:

    ```bash
    sudo apt update && sudo apt install clangd
    clangd --version
    ```

### 1. Generate and merge `compile_commands.json`

Use clangd for navigation, and keep Microsoft C/C++ (`cpptools`) for GDB in VS Code. Clangd reads the exact compiler commands instead of guessing include paths. Once you build the ROS 2 interface packages, those commands let clangd find generated message headers without false errors. This also typically uses less memory than recursively indexing include trees with `cpptools`.

1. Make the `~/.colcon` directory in the build environment.

    ```bash
    mkdir -p ~/.colcon
    ```

2. Save this as `~/.colcon/defaults.yaml`. If the file exists, add the flag to the existing `build.cmake-args` list instead of replacing your settings.

    ```yaml
    build:
      cmake-args:
        - -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
    ```

3. Choose how to collect the per-package databases. For **Option A**, install `colcon-clangd` before you build, in the same Python environment that runs `colcon`. Use one of these commands inside that environment:

    ```bash
    pip install colcon-clangd
    ```

    ```bash
    uv pip install colcon-clangd
    ```

    For **Option B**, install nothing. Use the Python command in step 5.

4. Build from the workspace root in a terminal with the ROS 2 underlay sourced.

    ```bash
    colcon build --symlink-install
    ```

    The defaults file applies to each build. To request the same flag explicitly, run:

    ```bash
    colcon build --symlink-install --cmake-args -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
    ```

5. Check for `build/compile_commands.json`. Option A produces it automatically. For Option B, run this from the workspace root after each build that changes compile commands:

    ```bash
    python3 -c 'import json; from pathlib import Path; sources = sorted(Path("build").glob("*/compile_commands.json")); sources or exit("No package compilation databases found; build a CMake package first."); commands = [command for source in sources for command in json.loads(source.read_text())]; Path("build/compile_commands.json").write_text(json.dumps(commands, indent=2) + "\n")'
    ```

6. Save this as `.clangd` at the workspace root. It removes GCC-only flags from clangd's parser input without changing the build.

    ```yaml
    CompileFlags:
      Remove:
        - -fno-canonical-system-headers
        - -fconcepts
    ```

### 2. Configure VS Code

1. Install the extensions on the host.

    ```bash
    code --install-extension ms-vscode-remote.remote-containers
    code --install-extension llvm-vs-code-extensions.vscode-clangd
    code --install-extension ms-vscode.cpptools
    code --install-extension ms-python.python
    ```

2. Open the workspace in the container. Choose one route:

    - **Existing container:** Open the Command Palette (`Ctrl+Shift+P`), select **Dev Containers: Attach to Running Container…**, and choose the container. Open `/home/admin/colcon_ws` in the attached window.
    - **New container:** Save the following as `.devcontainer/devcontainer.json` in the workspace root and run **Dev Containers: Reopen in Container**.

        ```json
        {
          "name": "ROS 2 workspace",
          "image": "ros2-dev:local",
          "remoteUser": "admin",
          "workspaceFolder": "/home/admin/colcon_ws",
          "workspaceMount": "source=${localWorkspaceFolder},target=/home/admin/colcon_ws,type=bind"
        }
        ```

3. In the attached window, install clangd, C/C++, and Python **in the container** from the Extensions view.
4. Save the settings below as `.vscode/settings.json` in the workspace root. The Python paths are for a Jazzy environment with Python 3.12. Run `printenv ROS_DISTRO` and `python3 --version` in the container, then replace the example paths if your environment differs. Add the installed paths of your workspace's Python packages as needed and select the container's Python interpreter.

    ```json
    {
      "C_Cpp.intelliSenseEngine": "disabled",
      "clangd.arguments": [
        "--background-index",
        "--clang-tidy",
        "--header-insertion=iwyu",
        "--completion-style=detailed",
        "--compile-commands-dir=${workspaceFolder}/build"
      ],
      "clangd.fallbackFlags": ["-std=c++17"],
      "editor.formatOnSave": true,
      "[cpp]": {
        "editor.defaultFormatter": "llvm-vs-code-extensions.vscode-clangd"
      },
      "python.autoComplete.extraPaths": [
        "/opt/ros/jazzy/lib/python3.12/site-packages"
      ],
      "python.analysis.extraPaths": [
        "/opt/ros/jazzy/lib/python3.12/site-packages"
      ]
    }
    ```

    The fallback flag applies to files without a compile command. Match it to the project's C++ standard. For debugger configurations, see [Debugging C++ and Python nodes](ros2.md#3-debug-c-and-python-nodes).

#### Optional: Add Apache 2.0 headers

For code that the project licenses under Apache 2.0, install **License Header Manager** in the workspace. Merge these keys into `.vscode/settings.json`, set the copyright holder and year, then run **License Header Manager: Add License Header**. Keep the full license in the repository's `LICENSE` file.

```json
{
  "licenseHeaderManager.license": {
    "name": "Apache 2.0",
    "author": "Your copyright holder",
    "year": "2026"
  },
  "licenseHeaderManager.languages": {
    "cpp": {
      "template": [
        "// Copyright (c) {{year}} {{author}}",
        "// SPDX-License-Identifier: Apache-2.0"
      ]
    },
    "python": {
      "template": [
        "# Copyright (c) {{year}} {{author}}",
        "# SPDX-License-Identifier: Apache-2.0"
      ]
    }
  }
}
```

### 3. Connect Zed over SSH

Zed does not attach through the Docker socket. It opens the workspace over SSH. Zed's UI stays on the host; its terminal, language servers, and builds run in the container.

Save the optional `Dockerfile.zed` and `compose.yaml` together at the workspace root as shown, or in a dedicated container directory. If you use a dedicated directory, export `HOST_WS` as the absolute path to the host workspace and replace the `.` in the workspace mount with `${HOST_WS:?Set HOST_WS}`.

The Dockerfile extends your `ros2-dev:local` image. `StrictModes no` permits the bind-mounted key on hosts that report loose permissions; keep the key mount read-only and use this setup only for local development.

**`Dockerfile.zed`**

```dockerfile
ARG BASE_IMAGE=ros2-dev:local
FROM ${BASE_IMAGE}

USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssh-server \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -m 0755 /run/sshd \
    && install -d -m 0700 -o admin -g "$(id -gn admin)" /home/admin/.ssh \
    && ssh-keygen -A \
    && printf '%s\n' 'PasswordAuthentication no' 'KbdInteractiveAuthentication no' \
       'PermitRootLogin no' 'StrictModes no' 'AllowUsers admin' \
       'UsePAM yes' > /etc/ssh/sshd_config.d/00-zed.conf
```

**`compose.yaml`**

```yaml
services:
  zed:
    build:
      context: .
      dockerfile: Dockerfile.zed
    user: root
    network_mode: host
    environment:
      ROS_DOMAIN_ID: "${ROS_DOMAIN_ID:-42}"
    volumes:
      - .:/home/admin/colcon_ws
      - ${ZED_SSH_PUBKEY:?Set ZED_SSH_PUBKEY to an existing public key}:/home/admin/.ssh/authorized_keys:ro
    entrypoint:
      - /bin/sh
      - -ec
      - |
        env | grep -vE '^(HOME|HOSTNAME|PWD|SHLVL|USER|_)=' > /etc/environment
        exec /usr/sbin/sshd -D -e -p 2222 -o ListenAddress=127.0.0.1
```

The startup command saves the container environment so SSH sessions get `ROS_DISTRO`, `PATH`, and `ROS_DOMAIN_ID` through PAM. `HOME` and `USER` must come from the SSH login, not the root process. Do not pass secrets as container environment variables: `/etc/environment` is readable inside the container. If the base image only sets its ROS or venv variables in an entrypoint, set the required variables in the image or Compose service before you start. Source the ROS underlay and then the built overlay in terminals that run ROS commands.

1. Create your public key **before** starting the container. Keep your existing key if you have one. If the source file is missing, the short bind-mount syntax can make Docker create a directory where the `authorized_keys` file belongs.

    ```bash
    install -d -m 0700 ~/.ssh
    if [ ! -f ~/.ssh/id_ed25519.pub ]; then
      if [ -f ~/.ssh/id_ed25519 ]; then
        ssh-keygen -y -f ~/.ssh/id_ed25519 > ~/.ssh/id_ed25519.pub
      else
        ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519
      fi
    fi
    ```

2. Start the service from the directory that contains `compose.yaml`. If you use the portless connection below, first remove `network_mode: host` from the service. Do not publish port 2222.

    ```bash
    export ZED_SSH_PUBKEY="$HOME/.ssh/id_ed25519.pub"
    test -f "$ZED_SSH_PUBKEY" && docker compose up -d --build zed
    docker compose logs zed
    ```

    Expect `Server listening on 127.0.0.1 port 2222`. A setup with an all-interfaces listener reports `Server listening on 0.0.0.0 port 2222`; do not use that broader listener on the host network for this local workflow.

3. Add a connection to `~/.ssh/config` on the host. Use this entry for the host-network connection:

    ```sshconfig
    Host ros-zed
        HostName localhost
        User admin
        Port 2222
        IdentityFile ~/.ssh/id_ed25519
        IdentitiesOnly yes
    ```

    For a portless connection when host networking is unavailable or you run several containers, find the running container name:

    ```bash
    docker ps --format '{{.Names}}'
    ```

    Then add this entry. Replace `my-workspace-zed-1` with that name. SSH starts an `sshd` process inside the running container for each connection.

    ```sshconfig
    Host ros-zed-docker
        User admin
        IdentityFile ~/.ssh/id_ed25519
        IdentitiesOnly yes
        ProxyCommand docker exec -i -u root my-workspace-zed-1 /usr/sbin/sshd -i
    ```

4. Test the connection from the host. Use `ros-zed-docker` in place of `ros-zed` for the portless entry.

    ```bash
    ssh ros-zed 'whoami && echo $ROS_DISTRO'
    ```

    Expect `admin` on the first line and your distribution on the second. Verify the host fingerprint on first connection before you accept it, as shown below.

5. Open `/home/admin/colcon_ws` in Zed. Run **projects: open remote** from the Command Palette (`Ctrl+Shift+P`), or run the command below. Use `ros-zed-docker` if you chose the portless entry.

    ```bash
    zed ssh://ros-zed/home/admin/colcon_ws
    ```

6. Save the remote project settings as `.zed/settings.json` in the workspace root. The exclusions hide build outputs in Zed, but clangd still reads the database. Disabling automatic venv detection keeps the terminal from replacing the image's Python environment.

    ```json
    {
      "file_scan_exclusions": ["**/.git", "build", "install", "log"],
      "terminal": { "detect_venv": "off" },
      "lsp": {
        "clangd": {
          "binary": {
            "arguments": ["--compile-commands-dir=build", "--background-index"]
          }
        }
      }
    }
    ```

7. Save `pyrightconfig.json` at the workspace root for Pyright. This example assumes `/opt/venv` and a Jazzy image with Python 3.12. Use the image's actual venv and ROS Python package paths.

    ```json
    {
      "venvPath": "/opt",
      "venv": "venv",
      "extraPaths": ["/opt/ros/jazzy/lib/python3.12/site-packages"]
    }
    ```

### 4. Check the result and troubleshoot

In the editor terminal, run `clangd --version` and `python3 -m json.tool build/compile_commands.json >/dev/null`. In the editor, go to the definition of a generated C++ ROS interface and a Python `rclpy` import. Both should open the definitions in the build environment.

| Symptom | Action |
|---|---|
| Generated `msg/*.hpp` headers are missing | Build the interface packages first, or build the consumer with `colcon build --packages-up-to "$pkg"` after you set `pkg` to its package name. Refresh the merged database. |
| A new `.cpp` file is not indexed | Add the file to its CMake target, rebuild, and refresh the merged database. If the editor still shows old results, restart clangd. |
| `Permission denied (publickey)` or `authorized_keys` is a directory | Check that `ZED_SSH_PUBKEY` points to a file on the host and that `IdentityFile` names its matching private key. If Docker created a directory, remove that exact directory with `rmdir` only if empty, restore the public key, then run `docker compose up -d --force-recreate zed`. |
| `REMOTE HOST IDENTIFICATION HAS CHANGED` | Verify the new host key as described below. Do not disable host key checks. |
| Several containers see one another's ROS topics or compete for port 2222 | Assign a distinct `ROS_DOMAIN_ID` to each independent ROS test environment. Use the portless SSH option with a different alias per container, or assign each host-network container a unique SSH port in both Compose and SSH config. |

For first use or after an expected image rebuild, obtain the ED25519 fingerprint directly from the container:

```bash
docker compose exec -T zed ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

For a changed-key warning, compare that fingerprint with the one in the warning. Only if they match and you expect the change, remove the old entry:

```bash
ssh-keygen -R "[localhost]:2222"
```

For the portless option, use `ssh-keygen -R ros-zed-docker` instead. Reconnect with `ssh -o HostKeyAlgorithms=ssh-ed25519 ros-zed` (or your portless alias). Accept the new key only if the prompt matches the verified fingerprint.

[VS Code Dev Containers](https://code.visualstudio.com/docs/devcontainers/attach-container) · [Zed remote development](https://zed.dev/docs/remote-development) · [clangd configuration](https://clangd.llvm.org/config)
