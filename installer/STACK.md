# Installer stack

What the Windows installer sets up. `update.bat` moves an install to this stack. The exact pins live in `stack.json` and `constraints.txt`; this page lists them in readable form.

Stack version: **2026.12.21**

## Core

| Component | Version |
|-----------|---------|
| Python (embeddable) | 3.12.10 |
| pip | 26.1 |
| ComfyUI | 0.49.3 (`a75193d`) |
| PyTorch | 2.9.1+cu130 |
| torchvision | 0.24.1+cu130 |
| torchaudio | 2.9.1+cu130 |
| SageAttention | 2.2.0+cu130torch2.9.0andhigher.post4 |
| Triton | triton-windows 3.5.1.post24 |
| wheel-stub | 0.5.0 |
| comfy-kitchen | 0.2.44 |
| ComfyUI frontend | 1.61.21 |
| transformers | 5.10.4 |
| diffusers | 0.36.0 |

## Node packs

| Pack | Version | Commit |
|------|---------|--------|
| ComfyUI-ALLinONE-MinimaxH3 | 0.24.0 | `a50e6f3` |
| ComfyUI-VideoHelperSuite | 1.7.11 | `079c7ab` |
| ComfyUI-SeedVR2_VideoUpscaler | 2.5.24 | `4490bd1` |
| Nvidia_RTX_Nodes_ComfyUI | 0.2.1 | `38d790d` |
| ComfyUI-MiniMax-H3-Turbo | 1.2.3 | `4274783` |
| ComfyUI-KJNodes | 1.5.6 | `01cec8f` |
| ComfyUI-MiniMax-H3-Studio | 0.1.0-alpha.20 | `29da5a3` |
| MaskVidExperiments | 0.2.1 | `c32ed8c` |
| ComfyUI-PlagueKind-Nodes | 1.7.4 | `6f143cb` |
| H3-Optimizations | 0.4.0 | `c864193` |
| ComfyUI-Spectrum-MiniMax-H3 | 0.2.30 | `7df883b` |
| comfyui-vrgamedevgirl | 10.0.12 | `d456298` |

## Differences from a manual install

A manual install follows [COMPATIBILITY.md](../COMPATIBILITY.md), which uses ComfyUI 0.39.2. The installer uses ComfyUI 0.49.3 and the pack versions listed above, plus these changes:

- ComfyUI-MiniMax-H3-Studio comes from the LeonQ8 fork: upstream alpha.20 plus the decode fix from thaakeno/ComfyUI-MiniMax-H3-Studio PR #73, needed on ComfyUI 0.40 and newer.
- transformers is pinned to 5.10.4. Some older versions, such as 5.8.1, crash on import when SeedVR2 is installed.
- wheel-stub is installed first so pip can build the nvidia-vfx package that the RTX nodes need.
- llama-cpp-python is not installed. Only the vrgamedevgirl LLM prompt nodes use it, and it has no prebuilt Windows wheel on PyPI.

## What the installer does

- Downloads only from python.org, PyPI, download.pytorch.org and GitHub.
- Pins every component: node packs and ComfyUI by full commit, Python packages by exact version.
- Checks Python, pip, the Triton headers and the SageAttention wheel against SHA-256 checksums.
- Needs no admin rights, changes no Windows settings, adds no services or startup items and collects no data.
- Saves everything inside the install folder, including pip's download cache (`pip_cache`). Windows' temp folder is used while it works.
- Uninstall by deleting the install folder.

The code is in this folder and is short enough to read.

## History

- **2026.12.21**: ComfyUI 0.49.3, with updated KJNodes, PlagueKind, VideoHelperSuite, vrgamedevgirl and RTX packs and newer comfy-kitchen, comfy-aimdo, frontend and workflow template packages.
- **2026.12.10**: this node 0.24.0, with the new H3-Image model for Image mode. ComfyUI-H3-Motion-Context-MultiRef is no longer part of the stack, because this node dropped the Extend, Keyframes and Chain modes that needed it. `update.bat` moves the pack out of existing installs into the backups folder.
- **2026.11.29**: ComfyUI 0.46 and this node 0.23.0, with updated Spectrum, H3 Optimizations, KJNodes, PlagueKind, VideoHelperSuite and vrgamedevgirl packs. A fresh install no longer stops at the Nvidia RTX nodes.
- **2026.10.22**: first release. ComfyUI 0.42.1, PyTorch 2.9.1 for CUDA 13.0, 13 node packs.
