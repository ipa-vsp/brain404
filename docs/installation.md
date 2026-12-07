# Host installation and workstation prerequisites

## Purpose and scope

Install the tools you need on the host. The [ROS 2 container](docker.md) supplies ROS and its build tools, so you do not need a separate ROS installation on the host.

## Before you start

- Use an Ubuntu 22.04 or 24.04 LTS workstation with internet access and `sudo` access.
- Use your normal login for all commands except those that explicitly use `sudo`.
- For GPU workloads such as Isaac Sim, make sure the workstation has a supported NVIDIA GPU. Skip the NVIDIA step for CPU-only work.

## 1. Install the core toolchain

Work through the table in order. For Docker, configure group access before you run the checks as your normal user. For NVIDIA, configure the runtime after you install the toolkit.

| Order | Tool | Install | Check |
|---|---|---|---|
| 1 | Git and host build tools | `sudo apt update && sudo apt install -y git openssh-client xauth curl build-essential cmake` | `git --version` and `ssh -V` |
| 2 | Docker Engine, Buildx, and Compose | Follow [Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/). Include the `docker-buildx-plugin` and `docker-compose-plugin` packages. | `docker version`, `docker buildx version`, and `docker compose version` |
| 3 | NVIDIA driver and Container Toolkit | Follow the [NVIDIA driver guide](https://docs.nvidia.com/datacenter/tesla/driver-installation-guide/ubuntu.html) if `nvidia-smi` fails. Add the apt repository from the [Container Toolkit guide](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html), then install the package below. | `nvidia-smi`, then the GPU container check below |
| 4 | Python and `uv` | Ubuntu includes `python3`. Install `uv` with the command below. | `python3 --version` and `uv --version` |
| 5 | VS Code or Zed | Install [VS Code for Linux](https://code.visualstudio.com/docs/setup/linux) or [Zed for Linux](https://zed.dev/docs/linux). | `code --version` or `zed --version` |
| 6 | C++ language server and formatter | `sudo apt install -y clangd clang-format` | `clangd --version` and `clang-format --version` |
| 7 | pre-commit | `uv tool install pre-commit` | `pre-commit --version` |
| 8 | Coding agents | Follow [AI Agents & Skills](claude.md). | `claude --version` and `copilot --version` for the agents you installed |

**Docker group access.** Members of the `docker` group have root-level access to the host. On a managed workstation, get approval before adding your account.

1. Add your login to the `docker` group:

        sudo usermod -aG docker "$USER"

2. Log out of your desktop session and log back in.
3. Verify group membership. The command prints nothing and exits with status `0` on success.

        id -nG | grep -qw docker

**NVIDIA runtime (optional).** Restarting Docker can interrupt other containers. On a shared workstation, schedule the restart with the other users first.

1. Install the toolkit after you add its apt repository:

        sudo apt install -y nvidia-container-toolkit

2. Configure the runtime:

        sudo nvidia-ctk runtime configure --runtime=docker && sudo systemctl restart docker

3. Check that the container can see the GPU:

        docker run --rm --gpus all ubuntu:24.04 nvidia-smi

**Python tooling.** Install `uv`:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

Open a new terminal before checking `uv --version`. If `pre-commit` is not on your `PATH` after installing it, run `uv tool update-shell` and open a new terminal. Check the project's `.pre-commit-config.yaml` for the formatter version it requires, such as `clang-format-14`. Use that version for manual formatting too.

## 2. Prepare workspace directories

Create the workspace **as your normal user before you start a container that mounts it**. Some bind-mount forms create missing host directories as `root:root`. The non-root container user then cannot write to those directories.

1. Create the workspace:

        mkdir -p "$HOME/colcon_ws/src"

2. Inspect the owner of both directories:

        stat -c '%u:%g %n' "$HOME/colcon_ws" "$HOME/colcon_ws/src"

## Check the result

`docker version` shows both **Client** and **Server**. Buildx, Compose, and the other tools you selected print a version. If you enabled GPU support, `nvidia-smi` inside the test container lists the same GPU as on the host. The workspace owner matches `id -u` and `id -g` on a personal workstation.

## If something goes wrong

| Symptom | Action |
|---|---|
| Docker says `permission denied` on `/var/run/docker.sock`. | Log out and back in after adding your account to the `docker` group. Check `id -nG`. Do not change the socket permissions or run the workspace as root. |
| Docker reports `could not select device driver "nvidia"`. | Check host `nvidia-smi` first. If it works, install the Container Toolkit, configure the Docker runtime, and retry the GPU container check. |
| The workspace owner is `0:0`. | Use the [UID/GID repair runbook](docker.md#uidgid-ownership-and-permission-repair). |
