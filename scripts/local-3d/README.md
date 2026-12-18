# Local portrait GLB

**Rejected experiment:** both generated GLBs were rejected because the facial
geometry and head shape do not preserve the user's likeness. Projecting the source
image onto the mesh does not solve the geometry error. Do not integrate these assets
into the portfolio hero or treat this workflow as an accepted portrait solution.
`/root-test/model` now shows the 2D reference instead of loading the rejected mesh.

Uses the official [TripoSR](https://github.com/VAST-AI-Research/TripoSR) code and
`stabilityai/TripoSR` weights (MIT). Tested on Windows with RTX 3060 12 GB.
No portrait upload or paid API is used. Downloads, Python and intermediate data
stay in the ignored `.cache/local-3d/` directory.

Upstream commit used: `107cefdc244c39106fa830359024f6a2f1c78871`.

## Setup (PowerShell, repository root)

Requires `uv` and Git. No system Python changes are needed.

```powershell
uv python install 3.11 --install-dir .cache/local-3d/python --cache-dir .cache/local-3d/uv-cache --no-bin --no-registry
$localPython = Get-ChildItem .cache/local-3d/python -Recurse -Filter python.exe | Select-Object -First 1
uv venv .cache/local-3d/venv --python $localPython.FullName --cache-dir .cache/local-3d/uv-cache
git clone https://github.com/VAST-AI-Research/TripoSR.git .cache/local-3d/TripoSR
git -C .cache/local-3d/TripoSR checkout 107cefdc244c39106fa830359024f6a2f1c78871
uv pip install --python .cache/local-3d/venv/Scripts/python.exe --cache-dir .cache/local-3d/uv-cache torch==2.4.1 torchvision==0.19.1 --index-url https://download.pytorch.org/whl/cu124
uv pip install --python .cache/local-3d/venv/Scripts/python.exe --cache-dir .cache/local-3d/uv-cache -r scripts/local-3d/requirements.txt
```

## Generate

```powershell
.cache/local-3d/venv/Scripts/python.exe -u scripts/local-3d/generate.py --project-face --output public/models/hau-portrait-local-v2.glb
```

First run downloads approximately 1.7 GB of weights. Neural inference uses CUDA;
marching cubes uses scikit-image on the CPU to avoid requiring a CUDA compiler.
The checkpoint is loaded with PyTorch's restricted `weights_only` loader.

The default input is the approved `public/img/root-test/hau-hero-v4.png`.
`--project-face` blends that image into the front-facing head texture, while
retaining reconstructed geometry and inferred texture for the remaining surface.
Omit the flag for the unmodified TripoSR texture. Projected output uses the standard
`KHR_materials_unlit` material because the source color already includes lighting.
Generated GLBs embed their texture,
use Y up, face +Z, and have a height of 1.2 scene units with the base at Y=0.

The archived output remains a single-image, static reconstruction:
facial geometry and unseen sides are approximate, the portrait crop is retained,
and there is no skeleton or animation. Review likeness before using it in the hero.
