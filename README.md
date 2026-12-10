# ComfyUI ALL-in-ONE MiniMax H3

![Status: Beta](https://img.shields.io/badge/status-beta-orange)
![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue)

One node. The whole MiniMax H3 video pipeline.

No node graph to build, no wires to connect, no hunting through twelve custom node packs to figure out which workflow is the right one. Pick a mode, drop in your prompt or references, hit **Generate** and the node does the rest.
## Modes

| Mode | What it does |
|------|--------------|
| **Image** | Still images: text to image, image edit, reference mix (up to 9 references), and character sheet (front, three-quarter, side and back views plus two face close-ups of one character, from 1 to 9 pictures). Uses H3-Image on ComfyUI 0.45 or newer, or H3 Studio |
| **T2V** | Text to video with native audio (fl2va model) |
| **I2V** | Animate a start frame, optionally morph to an end frame |
| **R2V** | Reference images / videos / audio drive the clip (ref2va model). Discover has a 360 turnaround preset for a spinning character clip. |
| **Audio Drive** | Your audio track is the soundtrack, and it drives mouth movement (lip sync) |
| **Mask** | Paint or describe a region in a video, track it, and replace only that area |
| **Upscale** | RTX/Seed2VR Video Super Resolution hook |

Extend, Keyframes, Chain and the old video Character Sheet were removed in 0.24.0. The [legacy branch](https://github.com/LeonQ8/ComfyUI-ALLinONE-MinimaxH3/tree/legacy) still has them, and registry version 0.23.0 does too.

In Mask mode, painting a region and describing it with text are two separate paths. In my testing, mixing manual inpainting with a text prompt does not work well, so pick one approach per mask.

## Compare & Stitch

Pick 2-4 outputs from the Library or the outputs strip and open **Compare & Stitch**. The Compare tab plays every clip side by side in sync, and the Stitch tab exports them as one side-by-side clip: deterministic frame matching at 24 fps, spacing and gutter color, per-clip trim, and h264 or h265/mp4 output. Audio comes from clip 1. Needs only ComfyUI VideoHelperSuite, which the node already lists below.

## Screenshots

**Modes** - switch between modes, T2V, I2V, R2V, Audio Drive, Mask and Image.

![ALL in ONE MiniMaxH3 main view](assets/main.png)

**Character sheet** - turn 1 to 9 pictures of your character into one sheet: front, side and back views plus face close-ups.

![Character sheet: four full-body views and two face close-ups](assets/charsheet.png)

**Live Preview** - live preview of your video while sampling.

![Live Preview while sampling](assets/live-preview.gif)

**Masking** - paint or describe a region, track it, and replace only that area.

![Mask mode: the dog is tracked and replaced with a robot](assets/mask.gif)

**History** - searchable, with prompt reuse and per-entry preview.

![History](assets/history-panel.png)

**Library** - every output in one place: inline preview, favorites, open-folder, delete, RTX upscale hook.

![Library](assets/library-panel.png)

**Settings** - theme accent, sounds, models.

![Settings](assets/settings-panel.png)

## Requirements

T2V, I2V and R2V run on ComfyUI core alone. Everything else you might need, every model and every optional custom node pack, is listed in **[requirements/REQUIREMENTS.md](requirements/REQUIREMENTS.md)**.

Image mode has two engines. H3-Image is the default when ComfyUI is 0.45 or newer and its two model files are installed, and it needs no custom node pack. H3 Studio is the fallback for older ComfyUI.

MiniMax H3 and H3-Image come with a MiniMax community licence that does not cover the EU, the UK, South Korea and the US. Please read it before you use them. H3-Image has extra terms: you need written permission from MiniMax if your annual revenue is over 1 million USD or if you offer it as a hosted service.

The optional **SLA Draft** quality preset is a fast prompt-tweak mode that needs the [ComfyUI-PlagueKind-Nodes](https://github.com/PlagueKind/ComfyUI-PlagueKind-Nodes) pack. It is off by default.

The optional **H3 Memory Opt** chip (off by default) needs the [H3-Optimizations](https://github.com/Zironic/H3-Optimizations) pack and lowers H3's peak VRAM use.

The optional **Spectrum** chip (off by default) needs the [ComfyUI-Spectrum-MiniMax-H3](https://github.com/xmarre/ComfyUI-Spectrum-MiniMax-H3) pack and speeds up sampling.

## Installation

```bash
# inside ComfyUI/custom_nodes/
git clone https://github.com/LeonQ8/ComfyUI-ALLinONE-MinimaxH3.git
```

Restart ComfyUI, then double-click the canvas and search for **ALL in ONE MiniMaxH3**.

## Optional installer (beta)

New to ComfyUI? The installer sets up a separate ComfyUI with this node and every pack it needs, pinned to the versions we tested. It is for Windows with an NVIDIA RTX 40 card.

It is in beta. Please [report any issues](https://github.com/LeonQ8/ComfyUI-ALLinONE-MinimaxH3/issues) you run into. We may support more cards based on your reports.

1. Download [MiniMax-ALLinONE-Installer.zip](https://github.com/LeonQ8/ComfyUI-ALLinONE-MinimaxH3/releases/download/installer-v1/MiniMax-ALLinONE-Installer.zip). Its SHA-256 is on the [release page](https://github.com/LeonQ8/ComfyUI-ALLinONE-MinimaxH3/releases/tag/installer-v1).
2. Unzip it into a new, empty folder, for example `C:\MiniMax`. Do not use Program Files.
3. Double-click `install.bat`. If Windows says it protected your PC, click **More info**, then **Run anyway**. It downloads Python, ComfyUI and the node packs (about 6 GB).
4. Start ComfyUI with `Run-MiniMax-ALLinONE.bat`. Run `update.bat` to get our latest tested versions.

Models are not included. Download them as listed in [requirements/REQUIREMENTS.md](requirements/REQUIREMENTS.md).

The exact versions it installs, and how they differ from a manual install, are in [installer/STACK.md](installer/STACK.md).

Prefer your own ComfyUI? Clone this repo into your `custom_nodes` folder as shown above.

## Compatibility

I develop and test against a pinned stack (ComfyUI version, custom node versions, model files). It's all listed in **[COMPATIBILITY.md](COMPATIBILITY.md)**, if a render fails after you updated something, start there.

## Contributing

Contributions are welcome: bug fixes, compatibility improvements, and useful enhancements.

Before opening a pull request, please read [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

- The "one node" idea and UI approach: Ján, [one-node-flux-2-klein](https://github.com/yanokusnir-ai/one-node-flux-2-klein) and [one-node-gemma-4](https://github.com/yanokusnir-ai/one-node-gemma-4)
- Base graphs: the official MiniMax H3 native workflows from Comfy-Org
- Turbo preset: ComfyUI-MiniMax-H3-Turbo pack
- Image mode: [MiniMax-H3-Image](https://huggingface.co/Comfy-Org/MiniMax-H3-Image) through the native ComfyUI node, and [ComfyUI-MiniMax-H3-Studio](https://github.com/thaakeno/ComfyUI-MiniMax-H3-Studio) by thaakeno for the H3 Studio engine
- Mask mode crop and latent-mask nodes: [MaskVidExperiments](https://github.com/drozbay/MaskVidExperiments) by drozbay
- R2V 360 turnaround preset: orbit prompt from [H3 Character Sheet Generator](https://huggingface.co/PoopMan333/H3_Character_Sheet_Generator) by PoopMan333
- H3 Memory Opt chip: [@Olrik-WP](https://github.com/Olrik-WP)

## Support

This node is in **beta**. If something breaks, please [open an issue](https://github.com/LeonQ8/ComfyUI-ALLinONE-MinimaxH3/issues), it's the fastest way to get it fixed.

If you like this node and it saves you a few hours of graph surgery, a coffee is always appreciated.<3

<a href="https://ko-fi.com/leonq8" target="_blank"><img height="36" style="border:0px;height:36px;" src="https://storage.ko-fi.com/cdn/kofi5.png?v=3" border="0" alt="Buy Me a Coffee at ko-fi.com" /></a>

## License

GPL-3.0, see [LICENSE](LICENSE).
