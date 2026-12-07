# Docker environments, GUI apps, and permissions

## Purpose and scope

Build a ROS 2 Jazzy development image from a public base, mount your workspace, and run as `admin` with your host user and group IDs. The default service needs neither a GPU nor a desktop session. Add display and GPU access only for workloads that need them.

## Before you start

- Complete [host installation](installation.md), including Docker Engine, Buildx, and Compose. Install the NVIDIA driver and runtime only if you need GPU access.
- Use a normal user account on Linux. Create `~/colcon_ws/src` on the host before starting any container that bind-mounts the workspace.
- Run the host commands in Bash. For this standalone development service, keep the Compose files in `~/ros2-container`, outside `~/colcon_ws`.

### Supported ROS 2 and Ubuntu versions

| ROS 2 | Ubuntu in the container | Notes |
|---|---|---|
| Humble | 22.04 | LTS |
| Jazzy | 24.04 | Default LTS for this guide |
| Lyrical | 26.04 | LTS |
| Rolling | 26.04 | Uses `ros2-testing`. Packages change frequently. |

Use the distribution your project requires. Never source two ROS distributions in one shell. Use a separate shell or container for each distribution.

## 1. Prepare the host workspace

1. Create the workspace as your normal user:

        mkdir -p "$HOME/colcon_ws/src"

2. Open a directory for the container configuration:

        mkdir -p "$HOME/ros2-container" && cd "$HOME/ros2-container"

3. Export your IDs and workspace path in each host terminal that runs these Compose commands:

        export LOCAL_UID="$(id -u)" LOCAL_GID="$(id -g)" HOST_WS="$HOME/colcon_ws"

## 2. Define the image and service

1. Save this file as `Dockerfile.ros2`:

        # syntax=docker/dockerfile:1
        FROM ros:jazzy-ros-base

        ARG USER_UID=1000
        ARG USER_GID=1000
        ENV HOME=/home/admin WORKSPACE_UMASK=0022

        RUN apt-get update \
            && apt-get install -y --no-install-recommends \
                build-essential cmake git sudo gdb gdbserver clangd \
                python3-colcon-common-extensions python3-rosdep \
            && rm -rf /var/lib/apt/lists/*

        COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /usr/local/bin/

        RUN test "$USER_UID" -gt 0 && test "$USER_GID" -gt 0 \
            && if [ "$(id -u ubuntu 2>/dev/null)" = "$USER_UID" ]; then userdel -r ubuntu; fi \
            && if ! getent group "$USER_GID" >/dev/null; then groupadd --gid "$USER_GID" admin; fi \
            && useradd --create-home --uid "$USER_UID" --gid "$USER_GID" --shell /bin/bash admin \
            && printf 'admin ALL=(ALL) NOPASSWD:ALL\n' > /etc/sudoers.d/admin \
            && chmod 0440 /etc/sudoers.d/admin \
            && install -d -o "$USER_UID" -g "$USER_GID" /home/admin/colcon_ws \
            && printf '\nsource /usr/local/lib/ros-dev-env.bash\n' >> /home/admin/.bashrc

        COPY <<'BASH' /usr/local/lib/ros-dev-env.bash
        umask "${WORKSPACE_UMASK:-0022}" || return
        source "/opt/ros/${ROS_DISTRO}/setup.bash"
        BASH

        COPY --chmod=0755 <<'BASH' /usr/local/bin/ros-dev-entrypoint
        #!/bin/bash
        set -e
        source /usr/local/lib/ros-dev-env.bash
        exec "$@"
        BASH

        USER admin
        WORKDIR /home/admin/colcon_ws
        ENTRYPOINT ["/usr/local/bin/ros-dev-entrypoint"]
        CMD ["bash"]

    The entrypoint loads the ROS underlay and applies `WORKSPACE_UMASK`. `docker compose exec` skips the entrypoint. An interactive Bash shell loads the same settings through `~/.bashrc`. For non-interactive `exec` commands that need ROS, run `/usr/local/bin/ros-dev-entrypoint` before the command.

2. Save this file as `compose.yml`:

        services:
          dev:
            image: brain404-ros2:jazzy
            pull_policy: never
            build:
              context: .
              dockerfile: Dockerfile.ros2
              args:
                USER_UID: "${LOCAL_UID:?Export LOCAL_UID}"
                USER_GID: "${LOCAL_GID:?Export LOCAL_GID}"
            user: "${LOCAL_UID:?Export LOCAL_UID}:${LOCAL_GID:?Export LOCAL_GID}"
            working_dir: /home/admin/colcon_ws
            init: true
            network_mode: host
            ipc: host
            environment:
              WORKSPACE_UMASK: "0022"
            volumes:
              - type: bind
                source: "${HOST_WS:?Export HOST_WS}"
                target: /home/admin/colcon_ws
                bind:
                  create_host_path: false
            command: ["sleep", "infinity"]

    `create_host_path: false` makes a missing workspace an error. On Linux, host networking gives ROS 2 nodes access to the host network for discovery. Host networking and IPC reduce isolation. Use this service only with code you trust.

3. Check the resolved Compose configuration:

        docker compose config

4. Build the image:

        docker compose build dev

## Start

Run these commands from `~/ros2-container` on the host:

| Action | Command |
|---|---|
| Start the development container in the background. | `docker compose up -d` |
| Open a new shell in the running container. | `docker compose exec dev bash` |
| Start a separate shell and remove its container on exit. | `docker compose run --rm dev bash` |
| Stop and remove the development container. | `docker compose down` |

Type `exit` to leave a shell. Files under `~/colcon_ws` stay on the host when you remove a container. Changes elsewhere in the container are lost on removal unless they are in another mount.

### Equivalent Docker commands

After you build the image, define the shared arguments in a host Bash terminal:

```bash
dev_args=(--init --network host --ipc host
  --user "$(id -u):$(id -g)"
  --mount "type=bind,src=$HOME/colcon_ws,dst=/home/admin/colcon_ws"
  --workdir /home/admin/colcon_ws)
```

| Action | Command |
|---|---|
| Start. | `docker run -d --name brain404-jazzy "${dev_args[@]}" brain404-ros2:jazzy sleep infinity` |
| Enter. | `docker exec -it brain404-jazzy bash` |
| Open a one-off shell. | `docker run --rm -it "${dev_args[@]}" brain404-ros2:jazzy bash` |
| Stop and remove. | `docker stop brain404-jazzy && docker rm brain404-jazzy` |

### Check the result

Run these commands inside the shell. If `.probe` already exists, use a different file name for the write test.

```bash
id
pwd
printenv ROS_DISTRO
touch ~/colcon_ws/.probe && rm ~/colcon_ws/.probe
```

The user is `admin` with the host's numeric UID and GID. The working directory is `/home/admin/colcon_ws`. The ROS distribution is `jazzy`. The probe commands complete without an error. Next, [build and test the workspace](ros2.md) or [connect your editor](editors.md).

### If something goes wrong

| Symptom | Action |
|---|---|
| Compose reports an unset variable. | Export `LOCAL_UID`, `LOCAL_GID`, and `HOST_WS` in the current host terminal. |
| Docker reports a missing bind source. | Create `"$HOME/colcon_ws/src"` as your normal user. Check that `HOST_WS` points to the workspace. |
| The probe reports `Permission denied`. | Follow the [UID/GID repair runbook](#uidgid-ownership-and-permission-repair). |

## Extend the image safely

To add graphical tools, save `Dockerfile.gui` next to `Dockerfile.ros2`:

```dockerfile
FROM brain404-ros2:jazzy

USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ros-jazzy-rviz2 ros-jazzy-rqt ros-jazzy-ros-gz \
        libgl1-mesa-dri x11-utils xvfb x11vnc \
    && rm -rf /var/lib/apt/lists/*
USER admin
```

Build the extension from the local base:

```bash
docker build -f Dockerfile.gui -t brain404-ros2:jazzy-gui .
```

Use `USER root` for system packages only. Switch back to `USER admin` before installing project dependencies. If you bake source files into a derived image, declare `ARG USER_UID` and `ARG USER_GID` in that image and pass the same build arguments as for the base. For a `my-project/` directory in the build context, use `COPY --chown=${USER_UID}:${USER_GID} my-project/ /home/admin/my-project/`. This affects only files in the image. A bind mount hides image files at the mount path and keeps the host files' owners.

The base image uses system Python and does not have `/opt/venv`. For an ML image with this shared environment, install `python3-venv` and create `/opt/venv` for `admin` before you install Python packages:

```dockerfile
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3-venv \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o admin -g "$(id -g admin)" /opt/venv
USER admin
RUN python3 -m venv --system-site-packages /opt/venv
ENV VIRTUAL_ENV=/opt/venv
ENV PATH="/opt/venv/bin:${PATH}"
```

If the container and ROS 2 both use Python 3.12, insert this line before `USER admin` so ROS system Python can import packages from the venv:

```dockerfile
RUN install -d /usr/lib/python3.12/dist-packages && printf '%s\n' '/opt/venv/lib/python3.12/site-packages' > /usr/lib/python3.12/dist-packages/zz-opt-venv.pth
```

Run project commands such as `uv sync` as `admin`. By default, `uv sync` uses the project's `.venv`. Use `--active` only if you intend to change the packages in `/opt/venv`.

## Desktop image builder overview

The optional `docker-envs-gui` desktop app, if available as a bundled AppImage, is another front end for the staged CLI builder. Both use the same build rules. The standalone Dockerfiles above do not require either builder.

| Tab | What it shows |
|---|---|
| **Build** | A nine-stage form with the image name, ordered layers, and CLI command preview. **Dry run** prints the plan without building. **Build** runs the command shown. |
| **Images** | Local images. Select a builder image to see the stored CLI replay command. |
| **Containers** | Local containers and controls to stop, restart, or remove them. Start containers from the CLI with the mounts and devices they need. |

![Desktop Image Builder showing the nine-stage Build form on the left and the derived image name, layer plan, and CLI command preview on the right](assets/screenshots/docker-builder-build.png)

![Desktop Image Builder Containers tab listing active development containers with Stop, Restart, and Remove controls](assets/screenshots/docker-builder-containers.png)

The stages build on one another: choose an Ubuntu and ROS pair, add task-specific layers such as MuJoCo or Isaac, and finish with the non-root account. To inspect a stored replay label on a local image, enter its tag and label key when prompted:

```bash
read -r -p 'Local image tag: ' IMAGE
docker image inspect -f '{{json .Config.Labels}}' "$IMAGE"
```

Review any stored build command and its tool requirements before running it.

## Run graphical applications

Build the GUI image above before starting. The examples include RViz2, rqt, and Gazebo. Add your MuJoCo project and its dependencies as `admin` when you need its viewer. To check a display before starting ROS tools, run `xdpyinfo | head -3` and then `xmessage hello` **inside the container**. The first command shows the display name and version. The second opens a window with `hello`.

| Host | Display route | Rendering |
|---|---|---|
| Linux | Bind `/tmp/.X11-unix` read-only. Forward `$DISPLAY` and an X11 authority cookie. | NVIDIA with the GPU override, or Mesa software rendering. |
| Windows with WSL2 | Run Docker from a WSL distribution with WSLg and Docker integration. Mount `/mnt/wslg` and its X11 socket. | Start with software rendering. |
| macOS, plain Qt | XQuartz over TCP at `host.docker.internal:0`. | Use for plain Qt tools such as `rqt`. |
| macOS, OpenGL | In-container Xvfb on `:99`, with x11vnc at `localhost:5901`. | Use Mesa software rendering for `rviz2`, `gz sim`, and the MuJoCo viewer. |

### Linux: X11 or Xwayland

1. From your desktop session, create a private X11 authority file. If the last command fails, stop and check `DISPLAY` and `XAUTHORITY` in that session.

        export XAUTH_FILE="$(mktemp /tmp/docker-xauth.XXXXXXXX)"
        xauth nlist "${DISPLAY:?Open a terminal in your desktop session}" \
          | sed -e 's/^..../ffff/' | xauth -f "$XAUTH_FILE" nmerge -
        test -s "$XAUTH_FILE"

    **CAUTION:** Do not give the cookie to untrusted clients. Clients that connect to this display can read input from other X11 apps.

2. Save this override as `compose.x11.yml`:

        services:
          dev:
            image: brain404-ros2:jazzy-gui
            environment:
              DISPLAY: "${DISPLAY:?Set DISPLAY}"
              XAUTHORITY: /run/docker-xauth
              QT_X11_NO_MITSHM: "1"
              LIBGL_ALWAYS_SOFTWARE: "${LIBGL_ALWAYS_SOFTWARE:-0}"
            volumes:
              - type: bind
                source: /tmp/.X11-unix
                target: /tmp/.X11-unix
                read_only: true
                bind:
                  create_host_path: false
              - type: bind
                source: "${XAUTH_FILE:?Export XAUTH_FILE}"
                target: /run/docker-xauth
                read_only: true
                bind:
                  create_host_path: false

3. Start the GUI service with Mesa software rendering:

        export LIBGL_ALWAYS_SOFTWARE=1
        docker compose -f compose.yml -f compose.x11.yml up -d

4. Open a container shell:

        docker compose -f compose.yml -f compose.x11.yml exec dev bash

    Inside the container, check the display and close the `hello` window before starting RViz2:

        xdpyinfo | head -3
        xmessage hello
        rviz2

5. After you exit the container shell, stop the service with `docker compose -f compose.yml -f compose.x11.yml down`. Remove the temporary cookie with `rm -- "$XAUTH_FILE"`.

![RViz2 running inside a ROS 2 Jazzy container and rendering its 3D viewport over X11 display forwarding](assets/screenshots/ros2-rviz2-container.png)

### Linux: add an NVIDIA GPU

Save this optional reservation as `compose.gpu.yml`:

```yaml
services:
  dev:
    environment:
      NVIDIA_DRIVER_CAPABILITIES: compute,utility,graphics,display
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
```

For hardware rendering, turn off the software override and add the GPU file:

```bash
export LIBGL_ALWAYS_SOFTWARE=0
docker compose -f compose.yml -f compose.x11.yml -f compose.gpu.yml up -d
docker compose -f compose.yml -f compose.x11.yml -f compose.gpu.yml exec dev nvidia-smi
```

Use the same file options for `exec` and `down`. For a headless GPU workload, omit `-f compose.x11.yml`. The equivalent flag for `docker run` is `--gpus all`; for OpenGL, also pass `-e NVIDIA_DRIVER_CAPABILITIES=compute,utility,graphics,display`.

### Windows: WSLg

From the WSL2 distribution, save this override as `compose.wslg.yml`. It uses WSLg's X server and does not use Linux host networking:

```yaml
services:
  dev:
    image: brain404-ros2:jazzy-gui
    network_mode: bridge
    ipc: private
    environment:
      DISPLAY: "${DISPLAY:-:0}"
      QT_X11_NO_MITSHM: "1"
      LIBGL_ALWAYS_SOFTWARE: "1"
    volumes:
      - type: bind
        source: /mnt/wslg
        target: /mnt/wslg
        read_only: true
        bind:
          create_host_path: false
      - type: bind
        source: /mnt/wslg/.X11-unix
        target: /tmp/.X11-unix
        read_only: true
        bind:
          create_host_path: false
```

Start and enter the service:

```bash
docker compose -f compose.yml -f compose.wslg.yml up -d
docker compose -f compose.yml -f compose.wslg.yml exec dev bash
```

Run the display tests. When you finish, exit the shell and run `docker compose -f compose.yml -f compose.wslg.yml down` on the WSL host.

### macOS: XQuartz for plain Qt

Install XQuartz from [xquartz.org](https://www.xquartz.org/). Use this route only if you can restrict TCP port 6000 to local connections. Do not disable XQuartz access control.

1. Enable the TCP listener:

        defaults write org.xquartz.X11 nolisten_tcp 0

2. Quit XQuartz. Start it again:

        open -a XQuartz

3. Check for a TCP listener:

        lsof -nP -iTCP:6000 | grep LISTEN

4. From an XQuartz terminal, allow the IPv6 loopback address that Docker Desktop uses:

        xhost + ::1

5. Start a GUI shell from the Mac terminal. Do not forward the Mac's `DISPLAY` or mount its X11 socket.

        docker run --rm -it \
          --user "$(id -u):$(id -g)" \
          --mount "type=bind,src=$HOME/colcon_ws,dst=/home/admin/colcon_ws" \
          -e DISPLAY=host.docker.internal:0 -e QT_X11_NO_MITSHM=1 \
          brain404-ros2:jazzy-gui bash

    Run `rqt` after the display tests. When you finish, run `xhost - ::1` from the XQuartz terminal to remove the loopback entry.

### macOS: VNC for OpenGL

Use Docker Desktop with the GUI image built for your host IDs. This example starts a virtual display and exports it through VNC. Keep the port on loopback. A VNC server without a password gives clients with port access control of the display.

1. Start the VNC container from the Mac terminal:

        docker run --rm -d --init --name brain404-vnc \
          --user "$(id -u):$(id -g)" \
          --mount "type=bind,src=$HOME/colcon_ws,dst=/home/admin/colcon_ws" \
          -p 127.0.0.1:5901:5901 -e DISPLAY=:99 -e LIBGL_ALWAYS_SOFTWARE=1 \
          brain404-ros2:jazzy-gui bash -ec '
            Xvfb "$DISPLAY" -screen 0 1280x800x24 +extension GLX -noreset &
            timeout 10 bash -c "until xdpyinfo >/dev/null 2>&1; do sleep 0.1; done"
            exec x11vnc -display "$DISPLAY" -rfbport 5901 -forever -nopw
          '

2. Open the VNC client on the Mac:

        open vnc://localhost:5901

3. Start RViz2 in the running container:

        docker exec -it brain404-vnc /usr/local/bin/ros-dev-entrypoint rviz2

    The RViz2 window appears in the VNC client. To inspect startup output, run `docker logs brain404-vnc` while the container exists. When you finish, run `docker stop brain404-vnc`.

### If a GUI app does not open

| Symptom | Action |
|---|---|
| `Authorization required` on Linux. | Regenerate the X11 cookie from the active desktop session and recreate the container. |
| `could not connect to display` or a Qt `xcb` error. | Check `DISPLAY` and run `xdpyinfo` first. On WSL2, check that `/mnt/wslg/.X11-unix` exists. For XQuartz, check the TCP listener and the IPv6 loopback entry. |
| `xdpyinfo` succeeds but you see `No matching fbConfigs` or `failed to create drisw screen`. | On Linux, try `LIBGL_ALWAYS_SOFTWARE=1` or verify GPU access. On macOS, switch from XQuartz to VNC. |
| Software rendering is slow. | Reduce the window size. On Linux, use the GPU override if supported. |

## UID/GID ownership and permission repair

### Purpose and scope

A bind mount does not change file owners. For a personal workspace, the three pairs of IDs must match:

```mermaid
flowchart LR
    Host["1. Host file owner<br/>id -u and id -g"] --> Image["2. Image account<br/>USER_UID and USER_GID"]
    Image --> Process["3. Container process<br/>Compose user:"]
```

The kernel checks numeric IDs, not account names. The image account gives the process a name and a home directory.

### Before you start

**CAUTION:** Do not change the owner of the full workspace tree. This can change the owner of shared files on the host.

Use these repair steps only for files in your personal workspace. For shared files, confirm the correct owner with the project owner. Do not run `sudo uv sync`. It can create more files with owner `0:0`.

### 1. Identify the owner

1. On the host, read your IDs:

        id -u
        id -g

2. On the host, read the owner and mode of the workspace:

        stat -c '%u:%g %a %n' "$HOME/colcon_ws"

3. In the container shell, read the process IDs:

        id

If the process IDs do not match your host IDs, correct `LOCAL_UID` and `LOCAL_GID`. Build the image again with `docker compose build dev`. Replace the container with `docker compose up -d --force-recreate dev`. Use the same Compose files that you used to start the container.

### 2. Repair `uv sync: Permission denied`

1. In the container shell, go to the project's root directory. It contains `pyproject.toml`.
2. Read the owner and mode of the directory:

        stat -c '%u:%g %a %n' .

3. If `uv.lock` exists, read its owner and mode:

        stat -c '%u:%g %a %n' uv.lock

4. If `.venv` exists, find entries with owner `0:0`:

        find .venv -xdev -uid 0 -gid 0 -print

    If `find` reports `Permission denied`, repeat the inspection with `sudo find .venv -xdev -uid 0 -gid 0 -print`.

5. If `uv.lock` has owner `0:0`, change its owner to your IDs:

        sudo chown --no-dereference --from=0:0 "$(id -u):$(id -g)" uv.lock

6. If the list shows entries with owner `0:0`, change the owner of those entries:

        sudo find .venv -xdev -uid 0 -gid 0 \
          -exec chown --no-dereference --from=0:0 "$(id -u):$(id -g)" {} +

7. Run the project sync as `admin`:

        uv sync

### Check the result

`uv sync` completes without a permission error. If `.venv` exists, repeat the `find` command. It prints no paths with owner `0:0`.

### If something goes wrong

| Symptom | Cause | Action |
|---|---|---|
| `Permission denied` in the workspace | The process uses different IDs, or the file mode prevents writes. | Check the three pairs of IDs. Check the mode of the file and its parent. |
| Host files have owner `0:0`. | Docker made a missing directory, or a root process made the files. | Stop the root process. For a personal workspace directory with owner `0:0`, change only that directory: `sudo chown --no-dereference --from=0:0 "$(id -u):$(id -g)" "$HOME/colcon_ws"`. Check `src` separately. |
| `I have no name!` | The process UID has no account in the image. | Build the image with the host IDs. Replace the container. |
| `uv sync` reports `Permission denied`. | The project directory, `uv.lock`, or `.venv` is not writable by `admin`. | Check the owner and mode. Use step 2 for project files with owner `0:0`. |
| An install to `/opt/venv` fails. | The process IDs do not match `admin`, or the image has the wrong owner for `/opt/venv`. | Build the image with the correct IDs and owner. Replace the container. |
| A teammate cannot write to shared files. | The process lacks the shared group, or the group has no write bit. | Add the shared numeric GID under Compose `group_add`. Set `WORKSPACE_UMASK` to `"0002"`. Ask the project owner to set the shared group and the setgid bit on the shared directory. |

An umask applies to new files. It does not repair files that are already present.
