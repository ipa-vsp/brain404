# Editor Setup

## VS Code

1. Install the Dev Containers and clangd extensions from a host terminal.

    ```bash
    code --install-extension ms-vscode-remote.remote-containers
    code --install-extension llvm-vs-code-extensions.vscode-clangd
    ```

2. [Start the container](docker.md#start) and choose **Dev Containers: Attach to Running Container…** from the Command Palette.
3. Open the mounted `colcon_ws` folder. Install the clangd extension in the attached container when VS Code prompts you.

[VS Code container setup](https://code.visualstudio.com/docs/devcontainers/attach-container)

## Zed

For a container workspace, follow the OS-specific steps in the [docker_envs Zed guide](https://ipa-vsp.github.io/docker_envs/usage/zed.html). In Zed, open **Remote Projects**, choose **Connect New Server**, and open the mounted workspace over SSH. Zed runs the terminal and language server on the remote side. [Zed remote development](https://zed.dev/docs/remote-development)

## clangd and clang-format

Run this in your ROS 2 workspace from a terminal in the same environment as clangd:

```bash
colcon build --symlink-install --cmake-args -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
find build -name compile_commands.json
```

If clangd misses ROS headers, point it at the package's generated compilation database using `CompilationDatabase` in `.clangd`. For a multi-package workspace, use a merged database if the project provides one. Restart clangd and try **Go to Definition** on a ROS symbol.

Keep the project's `.clang-format` and check its `.pre-commit-config.yaml` for the expected formatter version. [clangd configuration](https://clangd.llvm.org/config) · [Clang-Format configuration](https://clang.llvm.org/docs/ClangFormatStyleOptions.html)
