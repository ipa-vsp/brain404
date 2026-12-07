# Installation

Open the installer for your operating system, then run its check in a new terminal.

| Order | Tool | Install | Check |
|---|---|---|---|
| 1 | Git | [Git downloads](https://git-scm.com/downloads) | `git --version` |
| 2 | Docker | [Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) or [Docker Desktop](https://docs.docker.com/desktop/) | `docker version`, then `docker buildx version` |
| 3 | Editor | [VS Code for Linux](https://code.visualstudio.com/docs/setup/linux) or [Zed for Linux](https://zed.dev/docs/linux) | `code --version` or `zed --version` |
| 4 | C++ tools | [Install clangd](https://clangd.llvm.org/installation). Use the clang-format version pinned by your project. | `clangd --version` |
| 5 | Claude Code | [CLI, workspace config, and plugins](claude.md) | `claude --version` |

For Isaac Sim or a GPU workload on Linux, also install the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html). Check the driver with `nvidia-smi` before following the [Isaac workflow](https://ipa-vsp.github.io/docker_envs/_generated/isaac-workflow.html).

Once Docker reports both a client and a server, [start the ROS 2 container](docker.md).
