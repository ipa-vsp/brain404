# ROS 2

## Build and test

Open a terminal in the project's sourced ROS 2 environment. Run this from the workspace root with project packages under `src/`.

```bash
printenv ROS_DISTRO
colcon list
colcon build --symlink-install &&
  colcon test &&
  colcon test-result --verbose
```

Check that `colcon list` shows the expected packages. A passing run has zero errors and failures in the test summary. After a successful build, run `source install/setup.bash` in terminals used to launch the workspace.

[Official colcon tutorial](https://docs.ros.org/en/jazzy/Tutorials/Beginner-Client-Libraries/Colcon-Tutorial.html)

## Debug

For a C++ crash, rebuild from a fresh terminal with the ROS underlay sourced:

```bash
colcon build --symlink-install --cmake-args -DCMAKE_BUILD_TYPE=RelWithDebInfo
```

Keep the launch command and first error. Start with a small test, a recorded bag, or a simulator. [ROS 2 backtrace guide](https://docs.ros.org/en/jazzy/How-To-Guides/Getting-Backtraces-in-ROS-2.html)

When a repository already defines pre-commit hooks, use that repository's configuration. [Pre-commit quick start](https://pre-commit.com/#quick-start)
