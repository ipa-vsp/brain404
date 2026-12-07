# Docker

## Start

This Linux example uses a published ROS 2 Jazzy image and a workspace at `~/colcon_ws`. Use the image specified by your project if it differs.

In a host terminal, clone the launcher once:

```bash
mkdir -p "$HOME/colcon_ws/src"
git clone https://github.com/ipa-vsp/docker_envs.git "$HOME/docker_envs"
```

Start the container. Use the same image and container name when you enter or stop it.

```bash
cd "$HOME/docker_envs"
docker pull ghcr.io/ipa-vsp/docker_envs:24.04-jazzy
creator/scripts/run_env.sh -S -i ghcr.io/ipa-vsp/docker_envs:24.04-jazzy -C brain404-jazzy -w "$HOME/colcon_ws"
```

## Enter

```bash
cd "$HOME/docker_envs"
creator/scripts/run_env.sh -E -i ghcr.io/ipa-vsp/docker_envs:24.04-jazzy -C brain404-jazzy
```

Inside the shell, check the mount and ROS version:

```bash
pwd
printenv ROS_DISTRO
```

The path should end in `/colcon_ws` and the distribution should be `jazzy`. Next, [build the workspace](ros2.md).

## Stop

Type `exit` inside the container to close its shell. From the host, stop and remove the container:

```bash
cd "$HOME/docker_envs"
creator/scripts/run_env.sh -K -i ghcr.io/ipa-vsp/docker_envs:24.04-jazzy -C brain404-jazzy
```

Files in the mounted workspace stay on the host. Save work there before stopping.

| Other setup | Reference |
|---|---|
| Pick a ROS version or build a custom image | [docker_envs README](https://github.com/ipa-vsp/docker_envs) |
| Use Isaac Sim or Isaac Lab | [Isaac workflow](https://ipa-vsp.github.io/docker_envs/_generated/isaac-workflow.html) |
| Open GUI apps such as RViz | [GUI setup](https://ipa-vsp.github.io/docker_envs/usage/gui.html) |
| Fix workspace permissions | [UID/GID guide](https://ipa-vsp.github.io/docker_envs/_generated/uid-gid.html) |
