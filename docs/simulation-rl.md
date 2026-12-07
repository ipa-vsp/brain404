# Simulation, RL & Motion Planning

## Purpose & scope

Use this guide to set up a Linux workstation, run a first simulation or hardware check, and define the checks a policy must pass before it commands a robot.

| Stack | Use it for | First check |
|---|---|---|
| Isaac Sim + Isaac Lab | GPU-parallel reinforcement learning (RL) and photorealistic simulation | Start an empty scene with no display |
| MuJoCo / `mjlab` | Fast contact physics and lightweight RL | Import MuJoCo and print its version |
| LeRobot | Imitation learning, leader-follower teleoperation, and datasets | Calibrate each arm before teleoperation |
| cuRobo | GPU-accelerated collision checking, inverse kinematics (IK), motion generation, and model predictive control (MPC) | Check CUDA and run the kinematics example |

## Before you start

Use Bash, Git, and `uv`. Start each standalone stack in a **new terminal** so it cannot pick up another stack's Python environment. The Isaac Sim and cuRobo commands that use CUDA 12.8 wheels target an x86-64 Linux workstation with a compatible NVIDIA driver.

### Golden rule: keep ML out of ROS 2 system Python

**Never `pip install` ML frameworks into ROS system Python.** Use one of these patterns instead:

| Pattern | How it works |
|---|---|
| Shared container environment | On Ubuntu 24.04 with ROS 2 Jazzy, the container creates `/opt/venv` with Python 3.12 and `--system-site-packages` so the venv can see apt packages. In the other direction, `/usr/lib/python3.12/dist-packages/zz-opt-venv.pth` adds the venv's site-packages to ROS system Python after its own packages. This lets nodes launched by ROS import ML packages while apt's versions keep priority in `/usr/bin/python3`. Both interpreters must use the same Python minor version. |
| Standalone host environments | Use a separate venv for each stack. From a new project directory, `uv venv --python 3.12 .venv && source .venv/bin/activate` creates and activates a Python 3.12 environment without changing ROS Python. Use the Python version specified for each stack below. |

In an Isaac container, `uv run` from a `uv` project normally syncs dependencies into the project's isolated `.venv`; it does not inherit Isaac packages installed only in `/opt/venv`. `uv run --active` with `/opt/venv` active syncs into that shared venv and can replace installed versions. If the dependencies are already present, run `python` directly to avoid a sync.

## 1. Isaac Sim & Isaac Lab

### Before you start

Check that the driver reports your GPU:

```bash
nvidia-smi --query-gpu=name,driver_version,compute_cap --format=csv
```

Allow about 8 GB for the wheels alone, plus space for installed packages, shader caches, and training logs. If you run Isaac in a container, keep these host directories writable by the container user and mount them across container recreations. A standalone install uses its normal cache paths and writes Lab outputs in the checkout or external project; it does not use these mounts automatically.

| Persistent host directory | What to keep there |
|---|---|
| `~/colcon_ws` | ROS and external Isaac Lab source under `src/`, plus project-local logs |
| `~/docker/isaac-sim` | Omniverse, GL, Compute, and Kit caches, plus Omniverse logs and config. Keep a separate Kit cache for each Isaac Sim version so later starts can reuse compiled shaders. |
| `~/docker/isaac-lab` | Isaac Lab's `logs/` and `data_storage/` from `/opt/IsaacLab` |

### Steps

1. Install the build tools. Create a standalone environment for Isaac Sim 6.1 and Isaac Lab 3.

    ```bash
    sudo apt install cmake build-essential
    mkdir -p "$HOME/colcon_ws/src"
    cd "$HOME/colcon_ws/src"
    git clone --branch release/3.0.0 https://github.com/isaac-sim/IsaacLab.git
    cd IsaacLab
    uv venv --python 3.12 --seed .venv
    source .venv/bin/activate
    uv pip install "isaacsim[all,extscache]==6.1.0.0" \
      --extra-index-url https://pypi.nvidia.com \
      --index-strategy unsafe-best-match --prerelease=allow
    uv pip install "torch==2.11.0" "torchvision==0.26.0" \
      --index-url https://download.pytorch.org/whl/cu128
    ./isaaclab.sh --install
    ```

    | Flag | What it does |
    |---|---|
    | `-i`, `--install` | Install Lab packages and RL dependencies. |
    | `-p`, `--python` | Run a Python script using the active environment or Isaac Sim's interpreter. |
    | `-s`, `--sim` | Start the Isaac Sim launcher. |
    | `-t`, `--test` | Run the Python test suite. |
    | `-n`, `--new` | Generate an external project or internal task. |
    | `-f`, `--format` | Run the repository's formatting and lint checks. |

2. From the Isaac Lab checkout, list the tasks and run a headless smoke test. After the empty scene starts, press `Ctrl+C` to stop it.

    ```bash
    ./isaaclab.sh -p scripts/environments/list_envs.py
    ./isaaclab.sh -p scripts/tutorials/00_sim/create_empty.py --headless
    ```

    For a visual check, replace `--headless` with `--viz kit` on a desktop with Kit support. Use `--viz viser` for a web viewer if the Viser dependencies are installed.

3. Enter a task ID from the list to train with `rsl_rl`.

    ```bash
    read -r -p "Task ID from list_envs.py: " TASK
    ./isaaclab.sh -p scripts/reinforcement_learning/train.py \
      --rl_library rsl_rl --task "$TASK" --headless
    ```

4. To develop your own task, run the template generator from the Isaac Lab checkout. Select **external project** and **direct workflow**. For the commands below, use `my_isaaclab_task` as the project name and `$HOME/colcon_ws/src` as the output directory.

    ```bash
    ./isaaclab.sh --new
    cd "$HOME/colcon_ws/src/my_isaaclab_task"
    python -m pip install -e source/my_isaaclab_task
    python scripts/list_envs.py
    ```

    In `Project/source/Extension/Module/tasks/direct/Task/__init__.py`, `Project` is the project root, `Extension` is the editable package, and `Module` is the Python import package. The `Task` directory holds the environment and agent configuration. Its `__init__.py` calls `gym.register` to associate the task ID with the environment and configuration.

    For a Unitree G1 task, keep the USD dataset's directory structure so asset references still resolve. With Git LFS installed, clone the dataset next to the projects and point the task's asset configuration at the local directory. The USD files are assets, not a registered training task.

    ```bash
    git lfs install
    git clone https://huggingface.co/datasets/unitreerobotics/unitree_model \
      "$HOME/colcon_ws/src/unitree_model"
    ```

### Check the result

The task list prints registered task IDs. The smoke test starts a simulation without opening a window. A training run writes logs under `logs/` in the directory where you launched it. In another terminal, activate the Isaac Lab environment and start TensorBoard:

```bash
source "$HOME/colcon_ws/src/IsaacLab/.venv/bin/activate"
cd "$HOME/colcon_ws/src/IsaacLab"
python -m pip install tensorboard
python -m tensorboard.main --logdir logs --bind_all
```

For an external project, change the `cd` path to the project root. Open [http://localhost:6006](http://localhost:6006) and check that training metrics appear. `--bind_all` listens on all interfaces. Use it only on a trusted network; omit it for a local-only run.

## 2. MuJoCo & `mjlab`

### Steps

1. In a new terminal, install `mjlab` in its own Python 3.11 environment.

    ```bash
    mkdir -p "$HOME/mjlab-work"
    cd "$HOME/mjlab-work"
    uv venv --python 3.11 venv-mjlab
    source venv-mjlab/bin/activate
    uv pip install mjlab
    ```

### Check the result

The following command prints the MuJoCo version from this environment:

```bash
python -c "import mujoco; print(mujoco.__version__)"
```

## 3. LeRobot calibration & teleoperation

### Before you start

Use an SO-101 follower arm and an SO-101 leader arm. The commands use `/dev/ttyACM0` for the follower arm and `/dev/ttyACM1` for the leader arm. Linux can change these port names.

> **WARNING:** Remove objects from the work area. Keep people away from the arms. Keep the emergency stop or power switch within reach. The arms can move suddenly and cause injury.
>
> **CAUTION:** Do not force an arm past its mechanical stops. This can damage the arm.

### Steps

1. Wait for explicit operator confirmation before you run calibration or teleoperation commands that power or move the arms.

2. Open a new terminal. Install LeRobot.

    ```bash
    mkdir -p "$HOME/lerobot-work"
    cd "$HOME/lerobot-work"
    uv venv --python 3.11 venv-lerobot
    source venv-lerobot/bin/activate
    uv pip install lerobot
    ```

3. Check both serial ports. Identify each arm by its USB connection. If the ports are different, change the port names in the commands below.

    ```bash
    ls -l /dev/ttyACM0 /dev/ttyACM1
    ```

4. Calibrate the follower arm. Follow the prompts on the terminal.

    ```bash
    lerobot-calibrate --robot.type=so101_follower --robot.port=/dev/ttyACM0 --robot.id=follower_arm
    ```

5. Calibrate the leader arm. Follow the prompts on the terminal.

    ```bash
    lerobot-calibrate --teleop.type=so101_leader --teleop.port=/dev/ttyACM1 --teleop.id=leader_arm
    ```

6. Start teleoperation. Move the leader arm slowly.

    ```bash
    lerobot-teleoperate \
      --robot.type=so101_follower \
      --robot.port=/dev/ttyACM0 \
      --robot.id=follower_arm \
      --teleop.type=so101_leader \
      --teleop.port=/dev/ttyACM1 \
      --teleop.id=leader_arm
    ```

7. To use the camera, stop the first session with `Ctrl+C`. Connect the camera. Use the next command in a desktop session. If the camera is not device `0`, change `index_or_path` to its device number.

    ```bash
    lerobot-teleoperate \
      --robot.type=so101_follower \
      --robot.port=/dev/ttyACM0 \
      --robot.id=follower_arm \
      --teleop.type=so101_leader \
      --teleop.port=/dev/ttyACM1 \
      --teleop.id=leader_arm \
      --robot.cameras="{ front: {type: opencv, index_or_path: 0, width: 1920, height: 1080, fps: 30}}" \
      --display_data=true
    ```

### Check the result

Make sure that the follower arm responds to small movements of the leader arm. If an arm moves unexpectedly, use the emergency stop or power switch. For the camera test, make sure that the display shows the `front` image. Press `Ctrl+C` to stop teleoperation.

## 4. cuRobo GPU motion planning

### Before you start

Use a Volta or newer NVIDIA GPU, an NVIDIA driver, and a C++ build toolchain. Install a CUDA toolkit with the same CUDA major version as your PyTorch wheel. This example uses a CUDA 12.8 wheel; prefer a CUDA 12.8 toolkit for the extension build. `nvidia-smi` checks the driver and GPU. `nvcc --version` checks the toolkit that your shell will use.

```bash
nvidia-smi --query-gpu=compute_cap --format=csv,noheader
nvcc --version
```

### Steps

1. Open a new terminal. Install Git LFS and the build tools. Clone cuRobo and select the `v0.7.7` release for the editable-install workflow below. Newer releases can have different dependencies and examples.

    ```bash
    sudo apt install git-lfs build-essential
    git lfs install
    cd "$HOME"
    git clone https://github.com/NVlabs/curobo.git
    cd curobo
    git switch --detach v0.7.7
    git lfs pull
    uv venv --python 3.11 .venv
    source .venv/bin/activate
    uv pip install "torch==2.7.0" --index-url https://download.pytorch.org/whl/cu128
    uv pip install setuptools wheel ninja
    uv pip install -e . --no-build-isolation
    ```

    The `cu12-torch` extra is an alternative for releases that declare it, not for `v0.7.7`. The shared Jazzy container instead uses Python 3.12 and installs a newer cuRobo release into `/opt/venv`.

2. Verify CUDA before running the examples. Continue when the command prints `CUDA: True` and the cuRobo version.

    ```bash
    python -c "import torch, curobo; print('CUDA:', torch.cuda.is_available(), 'cuRobo:', curobo.__version__)"
    ```

3. Start with kinematics and add complexity one example at a time. Run the scripts from the checkout with the venv active. Example files vary by release; compare the table with `ls examples` before running a script.

    | Goal | Example command |
    |---|---|
    | Compute link poses from joint positions | `python examples/kinematics_example.py` |
    | Find joint positions for a target pose | `python examples/ik_example.py` |
    | Check robot and world collision distances | `python examples/collision_check_example.py` |
    | Generate collision-free motion to a target | `python examples/motion_gen_example.py` |
    | Optimize a trajectory | `python examples/trajopt_example.py` |
    | Profile motion generation | `python examples/motion_gen_profile.py` |
    | Test model predictive control | `python examples/mpc_example.py` |

4. To change the robot or scene, open the selected example and find where it loads YAML. Select a robot YAML under `src/curobo/content/configs/robot` and a world YAML under `src/curobo/content/configs/world`. For a custom robot, copy a robot YAML and adjust the joint limits, link names, and collision geometry. Run collision checks with the new pair before testing motion generation or MPC.

### Check the result

The kinematics or IK example returns poses or joint positions. Check the collision example's distance results for the robot and world you selected before planning a trajectory.

## 5. RL training & sim-to-real discipline

```mermaid
flowchart LR
    A["Task + safety spec"] --> B["Gymnasium env"]
    B --> C["check_env & obs/action/reward tests"]
    C --> D["Scripted/BC baseline"]
    D --> E["Train PPO/SAC"]
    E --> F["Fixed-seed + held-out eval"]
    F --> G["ONNX export + latency & safety filter"]
```

1. **Specify the task and check the environment.** Define success, constraints, units, and actuator limits. Run Gymnasium's `check_env` on the environment used for training. Test observation shape and scale, action bounds and clipping, reward values, and resets. End an episode with `terminated` for a task-defined terminal state, such as success or failure; use `truncated` for an external cutoff, such as a time limit.
2. **Establish a baseline.** Start with a scripted policy or behavior cloning (BC). Split demonstration datasets by trajectory, not by frame, to keep one rollout out of both training and evaluation. A policy that consumes joint positions or object poses is state-conditioned, even if a camera records the run. A camera-based vision-language-action (VLA) policy consumes images and a language instruction to produce actions.
3. **Train and keep the run reproducible.** Save the config, dependency lockfile, seeds, curriculum, randomization settings, and checkpoints. If training fails, check for NaN/Inf in observations, actions, and rewards. Check reset leakage, action scaling, observation normalization, reward shortcuts, time limits, simulation time step, and contact solver settings. Compare train and evaluation settings. Keep failing trajectories and their config and checkpoint identifiers.
4. **Gate the exported policy.** Set thresholds before training. Evaluate with fixed seeds for repeatable comparisons and with held-out tasks and perturbations for generalization. Report success, collisions, interventions, action smoothness, recovery time, and latency across seeds with uncertainty. Export to ONNX only after the policy passes evaluation. Compare exported and original outputs on the same inputs and measure worst-case latency against the control deadline.
5. **Keep the real-time loop independent of policy inference.** Put a bounded safety controller between the policy and the actuators. Enforce action limits independently of the policy. Use a fallback controller if inference misses its deadline or proposes an unsafe action. Start with shadow evaluation without sending policy commands to the actuators, then move to a guarded rollout only after the safety checks pass.

### Check the result

Keep the evaluation metrics, threshold decisions, export parity results, and worst-case latency with the checkpoint. Do not send policy outputs to hardware if any gate fails.

## Troubleshooting

| Symptom | Check or action |
|---|---|
| First Isaac Sim start appears to hang | Initial shader compilation can take several minutes. Give the first start time to finish and watch for errors in the Kit log. |
| Isaac Sim recompiles shaders every time | Check that `~/docker/isaac-sim/cache` persists and is writable by the container user. Keep the same cache mount and the same per-version Kit cache between runs. A Sim upgrade can trigger one new compilation. |
| `torch.cuda.is_available()` is `False` | Run `nvidia-smi` where you launch Python. If the host sees the GPU but the container does not, check GPU passthrough. In the active venv, run `python -c "import torch; print(torch.version.cuda)"`; `None` means the installed wheel is CPU-only. |
| CUDA extension build reports a mismatch | Compare `nvcc --version` with `python -c "import torch; print(torch.version.cuda)"`. Select the matching CUDA toolkit, then repeat the extension install in the same venv as PyTorch. The driver version shown by `nvidia-smi` is not the installed toolkit version. |
| Permission denied on `/dev/ttyACM0` or `/dev/ttyACM1` | Check the device group with `ls -l /dev/ttyACM0 /dev/ttyACM1`. If the group is `dialout`, use `sudo usermod -aG dialout "$USER"`, then sign out and sign back in. Check membership with `id -nG` before retrying. Do not run LeRobot as root. |
