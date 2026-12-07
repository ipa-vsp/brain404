# ROS 2: Build, Test, and Debug

## Purpose and Scope

Use this guide to build a ROS 2 change, record how a node behaves, and diagnose failures before testing on hardware. Run the debugger examples against an isolated test, simulation, or replay.

## Before You Start

- Use a Linux environment with one supported ROS 2 distribution, `colcon`, and the project's dependencies. Start in the `colcon_ws` root, where `src/` contains the packages.
- Use Bash for the commands below. Set the example package, executable, node, and topic names to match your workspace. Do not copy angle brackets from file path descriptions into the shell.

## 1. Build and test on any ROS 2 distribution

Never source two ROS distributions in the same shell. Use a fresh shell and a separate build environment for each distribution. In scripts, use `/opt/ros/${ROS_DISTRO}` instead of hardcoding `/opt/ros/jazzy` when `ROS_DISTRO` is available. Run all `colcon` commands from `colcon_ws`, never from `src/`.

1. Check the sourced ROS 2 underlay.

    ```bash
    printenv ROS_DISTRO
    ```

    If the command prints nothing, source the setup file for the installed distribution in a fresh shell before continuing.

2. Find the package to build.

    ```bash
    colcon list
    ```

3. Build the package and its workspace dependencies. Replace `my_package` with a name from `colcon list`.

    ```bash
    pkg=my_package
    colcon build --symlink-install --packages-up-to "$pkg" --event-handlers console_direct+
    ```

4. Source the built workspace overlay after the build succeeds.

    ```bash
    source install/setup.bash
    ```

5. Run the package tests and print the results.

    ```bash
    colcon test --packages-select "$pkg" && colcon test-result --verbose
    ```

**Check the result.** Confirm the expected package built and the expected tests ran with zero errors and failures. If `colcon test` fails before the summary command, run `colcon test-result --verbose` separately and check the package log under `log/latest_test/`.

![Verified ROS 2 Jazzy container session showing UID and GID checks, colcon build with compile commands exported, colcon test summary, merged compile_commands.json, and node startup](assets/screenshots/ros2-colcon-verify-terminal.png)

### The engineering test ladder

Start at the lowest rung that can expose the failure. Move up only when a higher rung answers a question the lower ones cannot. Record the environment, test scope, and actual pass count. **"Not run" is never "passed".**

| Rung | What to check |
|---|---|
| 1. Static checks and lint | Syntax, formatting, interfaces, and configuration. |
| 2. Unit tests | Logic, validation, and error paths with gtest or pytest. |
| 3. Launch or component tests | Node startup, lifecycle transitions, QoS, and TF with `launch_testing`. |
| 4. Simulation, `vcan`, or bag replay | Integration, timing, and input handling without live drives. |
| 5. Fault injection | Timeouts, lost communication, restarts, and recovery in an isolated system. |
| 6. Human-approved hardware | Only the steps that need the real system. Follow the [hardware safety procedure](#5-hardware-and-fieldbus-execution-safety). |

![Turtlesim 2D simulation node running inside the ROS 2 Jazzy container and executing Twist velocity commands before any hardware test](assets/screenshots/ros2-turtlesim-container.png)

## 2. Capture the runtime state and triage symptoms

1. Set the node and topic names from the running system.

    ```bash
    node=/my_node
    topic=/my_topic
    ```

2. Record the timestamp and environment from the same ROS shell that runs the node.

    ```bash
    date --iso-8601=seconds
    printf 'ROS_DISTRO=%s\nROS_DOMAIN_ID=%s\nRMW_IMPLEMENTATION=%s\n' \
      "${ROS_DISTRO:-<unset>}" "${ROS_DOMAIN_ID:-<unset>}" "${RMW_IMPLEMENTATION:-<unset>}"
    ```

    Save the launch command and its arguments with this output. An unset `ROS_DOMAIN_ID` or `RMW_IMPLEMENTATION` means the runtime selects its default.

3. Record the graph and parameters before changing the node.

    ```bash
    ros2 node info "$node"
    ros2 topic info -v "$topic"
    ros2 param dump "$node"
    ```

**Check the result.** Save the node's graph connections, the topic endpoints and QoS, and the parameter values. If an entity is absent, record the command and error instead of omitting it.

| Symptom | First checks |
|---|---|
| Node missing | Read the launch log. Check the executable, namespace, and node name in `ros2 node list`. |
| Topic missing | Check the namespace and remaps. Compare `ROS_DOMAIN_ID`, RMW, and discovery settings across processes. |
| Messages dropped or irregular | Compare reliability, durability, and depth with `ros2 topic info -v "$topic"`. Check `ros2 topic hz "$topic"`, CPU load, and callback scheduling. |
| TF stale or drifting | Check timestamps, `ros2 param get "$node" use_sim_time`, and `/clock` when using simulation time. Inspect the tree with `ros2 run tf2_tools view_frames`. |
| Controller stutters | Compare the expected update rate with executor scheduling, read/write timing, and passive bus traces. |
| Plugin crashes or fails at load | Run `ldd /path/to/plugin.so` on the trusted local build. Compare the binary and runtime ABI, ROS distribution, and plugin XML export. Do not substitute an unrelated library with a symlink. |

## 3. Debug C++ and Python nodes

Set the target names in each terminal that runs these examples:

```bash
pkg=my_package
exe=my_executable
```

### Step A: Compile with debug symbols

1. Choose one build type. Use `RelWithDebInfo` to retain optimization and add symbols for timing-sensitive code such as real-time controllers. Use `Debug` to step through logic without normal release optimization.

    ```bash
    colcon build --symlink-install --packages-up-to "$pkg" --cmake-args \
      -DCMAKE_BUILD_TYPE=RelWithDebInfo -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
    ```

    Or build with:

    ```bash
    colcon build --symlink-install --packages-up-to "$pkg" --cmake-args \
      -DCMAKE_BUILD_TYPE=Debug -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
    ```

2. Source the overlay after a successful build.

    ```bash
    source install/setup.bash
    ```

### Step B: Capture a crash backtrace without a GUI

1. Start the C++ node under GDB in batch mode.

    ```bash
    ros2 run --prefix "gdb -batch -ex 'set pagination off' -ex 'handle SIGPIPE nostop noprint pass' -ex run -ex 'thread apply all bt' --args" "$pkg" "$exe"
    ```

    To use the same prefix in a Python launch file, configure the target `Node`:

    ```python
    from launch import LaunchDescription
    from launch_ros.actions import Node


    def generate_launch_description():
        return LaunchDescription([
            Node(
                package="my_package",
                executable="my_executable",
                output="screen",
                prefix=[
                    "gdb -batch -ex 'set pagination off' "
                    "-ex 'handle SIGPIPE nostop noprint pass' "
                    "-ex run -ex 'thread apply all bt' --args"
                ],
            ),
        ])
    ```

2. Reproduce the failure in the isolated test. Look for the signal and frames for each thread in the output.

| GDB option | Effect |
|---|---|
| `-batch` | Runs without interactive input and exits after the commands. |
| `-ex 'set pagination off'` | Disables page prompts. |
| `-ex 'handle SIGPIPE nostop noprint pass'` | Passes `SIGPIPE` to the process without a stop or a message from GDB. |
| `-ex run` | Starts the node. |
| `-ex 'thread apply all bt'` | Prints every thread's backtrace when the process stops with live threads. |
| `--args` | Treats the remaining arguments as the target and its arguments. |

### Step C: Debug in an interactive terminal

1. Install `xterm` in the environment with GDB. This option needs a working X display.

    ```bash
    sudo apt install xterm
    ```

2. Add this argument to the launch file's target `Node`:

    ```python
    prefix=['xterm -e gdb -ex run --args']
    ```

3. Run the launch file as usual. In the new terminal, enter `bt` when GDB stops on a crash or breakpoint.

### Step D: Connect to `gdbserver`

1. Install `gdbserver` on the test target.

    ```bash
    sudo apt install gdbserver
    ```

2. Start the node under `gdbserver`.

    ```bash
    ros2 run --prefix 'gdbserver localhost:3000' "$pkg" "$exe"
    ```

    In a launch file, the equivalent port syntax is `prefix=['gdbserver :3000']`. Run this only in an isolated container or trusted test network. Do not publish port 3000 or assume the `localhost` argument restricts the server's bind address.

3. Open the **same build** of the executable in a separate terminal in the target environment.

    ```bash
    gdb "install/$pkg/lib/$pkg/$exe"
    ```

4. Connect from the GDB prompt.

    ```gdb
    target remote localhost:3000
    ```

    The server reports `Listening on port 3000`. Once GDB connects, set breakpoints and enter `continue`. If the debugger runs on a separate machine, use a trusted SSH forward to the target instead of exposing the GDB port.

### Step E: Debug in VS Code

1. Install the C/C++ and Python extensions in the environment that runs the debugger. See [Editor Setup](editors.md#2-configure-vs-code).
2. For a direct C++ session, create `.vscode/ros-gdb` with this content. The wrapper sources the overlay after the pre-launch build, so the debugger inherits the same library paths as `ros2 run`.

    ```bash
    #!/usr/bin/env bash
    cd -- "$(dirname -- "$0")/.." || exit 1
    source install/setup.bash || exit 1
    exec gdb "$@"
    ```

    From the workspace root, make the wrapper executable:

    ```bash
    chmod +x .vscode/ros-gdb
    ```

3. Save `.vscode/tasks.json`. Replace `my_package` with your package name. Start the VS Code session from the correct ROS underlay, or make sure `ROS_DISTRO` is set in the environment that runs the build task.

    ```json
    {
      "version": "2.0.0",
      "tasks": [
        {
          "label": "colcon: build (debug)",
          "type": "process",
          "command": "bash",
          "args": [
            "-c",
            "test -n \"$ROS_DISTRO\" || { echo 'Set ROS_DISTRO in the VS Code environment' >&2; exit 1; }; source \"/opt/ros/$ROS_DISTRO/setup.bash\" && colcon build --symlink-install --packages-up-to \"$1\" --cmake-args -DCMAKE_BUILD_TYPE=Debug -DCMAKE_EXPORT_COMPILE_COMMANDS=ON",
            "colcon-build",
            "my_package"
          ],
          "options": { "cwd": "${workspaceFolder}" },
          "problemMatcher": ["$gcc"]
        }
      ]
    }
    ```

4. Save `.vscode/launch.json`. Replace `my_package`, `my_executable`, and `my_launch.py` with your names. Before Python debugging, source the underlay and `install/setup.bash` in the environment that starts the debugger, and select the ROS Python interpreter. Set `ROS2_DEBUG_CLI` with `export ROS2_DEBUG_CLI="$(command -v ros2)"` in that environment for the launch-file configuration.

    ```json
    {
      "version": "0.2.0",
      "configurations": [
        {
          "name": "ROS 2: Connect to gdbserver",
          "type": "cppdbg",
          "request": "launch",
          "MIMode": "gdb",
          "miDebuggerServerAddress": "localhost:3000",
          "program": "${workspaceFolder}/install/my_package/lib/my_package/my_executable",
          "cwd": "${workspaceFolder}",
          "setupCommands": [
            { "text": "-enable-pretty-printing", "ignoreFailures": true }
          ]
        },
        {
          "name": "ROS 2: Direct C++ launch",
          "type": "cppdbg",
          "request": "launch",
          "MIMode": "gdb",
          "miDebuggerPath": "${workspaceFolder}/.vscode/ros-gdb",
          "program": "${workspaceFolder}/install/my_package/lib/my_package/my_executable",
          "cwd": "${workspaceFolder}",
          "preLaunchTask": "colcon: build (debug)"
        },
        {
          "name": "ROS 2: Debug Python node",
          "type": "debugpy",
          "request": "launch",
          "program": "${file}",
          "console": "integratedTerminal",
          "justMyCode": true
        },
        {
          "name": "ROS 2: Debug Python launch file",
          "type": "debugpy",
          "request": "launch",
          "program": "${env:ROS2_DEBUG_CLI}",
          "args": ["launch", "my_package", "my_launch.py"],
          "console": "integratedTerminal",
          "justMyCode": false,
          "subProcess": true
        }
      ]
    }
    ```

    Older Python debugger configurations use `"type": "python"` for the Python node. Use `"type": "debugpy"` with the current extension. Launch the node's Python source from the active editor for the node configuration; use the launch-file configuration for code invoked by `ros2 launch`. Use GDB for C++ child processes.

5. In **Run and Debug**, select the configuration and press `F5`. Start `gdbserver` first for the server configuration.

**Check the result.** A breakpoint should stop on the expected source line and display local variables. If symbols are missing, check the selected executable and build type. If the debugger cannot connect, check that it runs in the same network namespace as the listener, or that your SSH forward reaches the listener. If Python cannot import `rclpy`, check the selected interpreter and sourced environment.

## 4. Run code quality checks and build package docs

### Format C++ with ament

1. With the ROS underlay sourced, install the formatter.

    ```bash
    sudo apt install "ros-${ROS_DISTRO}-ament-clang-format"
    ```

2. In an `ament_cmake` package that registers tests through `ament_lint_auto`, add the test dependency to `package.xml`:

    ```xml
    <test_depend>ament_cmake_clang_format</test_depend>
    ```

    Resolve the new dependency with your project's dependency setup, or install `"ros-${ROS_DISTRO}-ament-cmake-clang-format"` with `apt`.

3. From the package root, apply the project's formatting rules and inspect the resulting diff.

    ```bash
    ament_clang_format --reformat
    git --no-pager diff
    ```

### Set up pre-commit

1. Use the repository's existing hooks if it has them. For a new configuration, install [pre-commit](https://pre-commit.com/#install) and the system tools below in your development environment. Use the project's pinned `clang-format` version if it specifies one.

    ```bash
    sudo apt install clang-format \
      "ros-${ROS_DISTRO}-ament-cppcheck" "ros-${ROS_DISTRO}-ament-cpplint" \
      "ros-${ROS_DISTRO}-ament-lint-cmake"
    ```

2. Save `.pre-commit-config.yaml` at the Git repository root. Align `--py310-plus` with the oldest supported Python version.

    ```yaml
    repos:
      - repo: https://github.com/pre-commit/pre-commit-hooks
        rev: v6.0.0
        hooks:
          - id: check-added-large-files
          - id: check-ast
          - id: check-merge-conflict
          - id: check-xml
          - id: check-yaml
          - id: end-of-file-fixer
          - id: trailing-whitespace

      - repo: https://github.com/asottile/pyupgrade
        rev: v3.21.2
        hooks:
          - id: pyupgrade
            args: [--py310-plus]

      - repo: https://github.com/pycqa/flake8
        rev: 7.3.0
        hooks:
          - id: flake8

      - repo: local
        hooks:
          - id: clang-format
            name: clang-format
            entry: clang-format -i
            language: system
            types_or: [c, c++]
          - id: ament_cppcheck
            name: ament_cppcheck
            entry: ament_cppcheck
            language: system
            types_or: [c, c++]
          - id: ament_cpplint
            name: ament_cpplint
            entry: ament_cpplint
            language: system
            types_or: [c, c++]
          - id: ament_lint_cmake
            name: ament_lint_cmake
            entry: ament_lint_cmake
            language: system
            files: '(^|/)CMakeLists\.txt$|\.cmake$'

      - repo: https://github.com/codespell-project/codespell
        rev: v2.4.1
        hooks:
          - id: codespell
    ```

3. Install the Git hook from a shell with the ROS underlay sourced.

    ```bash
    pre-commit install
    ```

4. Check all tracked files. Review formatter changes before staging them, then rerun the checks.

    ```bash
    pre-commit run --all-files
    ```

    Expect `Passed` for applicable hooks. If an `ament_*` executable is missing, check that you installed it for the same distribution that you sourced.

### Build Sphinx documentation

1. Install Sphinx in a Python virtual environment from the package root, if the package does not provide a docs environment.

    ```bash
    python3 -m venv .venv-docs
    source .venv-docs/bin/activate
    python -m pip install sphinx
    ```

2. Initialize the docs once. Skip `sphinx-quickstart` if the package already has a Sphinx configuration and Makefile.

    ```bash
    mkdir -p docs
    cd docs
    sphinx-quickstart
    ```

3. Build the HTML from the directory with the generated Makefile.

    ```bash
    make html
    ```

    Open `_build/html/index.html` (or `build/html/index.html` if you chose separate source and build directories). If you need PDF and have a TeX toolchain installed, run `make latexpdf` and look in the corresponding `latex/` directory.

## 5. Hardware and Fieldbus Execution Safety

### Purpose and scope

Use this procedure before a test on a robot or a live fieldbus.

> **WARNING:** Do not enable a motor without explicit operator confirmation. Unexpected motion can cause injury or death.

> **CAUTION:** Do not run bus-load generators on a bus with live drives. Excess bus traffic can interrupt drive communication and damage equipment.

### Before you start

- Identify the robot and the bus.
- Identify the operator who controls the robot.
- Make sure that the operator can stop the robot.

### Steps

1. Test first in simulation, on `vcan`, or with recorded rosbags.
2. On a live bus, use passive observation only until the operator confirms the next action. For CAN, use `candump` on an interface already in listen-only mode. If the interface is not in listen-only mode, stop.
3. Do not do any of these actions without explicit confirmation from the operator:

    - Enable a motor.
    - Write to the CiA 402 controlword `0x6040`.
    - Transmit an SDO or an NMT message.
    - Change the EtherCAT state.
    - Change a network interface with `sudo`.

### Check the result

- Record the offline test result.
- Before a live action, record the exact action and the operator's confirmation.
- During passive observation, make sure that the interface stays in listen-only mode.

### If something goes wrong

- If the operator does not confirm the action, do not do the action.
- If you see unexpected motion or a loss of communication, stop the test. Follow the site stop procedure.
