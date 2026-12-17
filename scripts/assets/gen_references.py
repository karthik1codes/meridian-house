"""Generate clean single-object reference images for assets whose pack
references were flagged (multi-object / unusable / missing).

Runs a small, free, local text-to-image model (stabilityai/sd-turbo) on the
GPU, one image at a time. Never run concurrently with the Modly generation
queue - both use the same 8 GB GPU.

Usage (Modly extension venv, D: cache to keep C: free):
  HF_HOME=D:/ModlyData/hf-cache python scripts/assets/gen_references.py [ids...]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "5floor_office_modly_modly_reference_pack"
REF_DIR = PACK / "reference_images"
MANIFEST = PACK / "manifests" / "assets_manifest.json"

# The 10 assets whose pack references were flagged in reports/reference_qc.json
TARGET_IDS = [
    "conference-table", "desktop-pc", "dining-table", "glass-partition", "office-desk",
    "reception-desk", "workstation-2p", "window-panel", "landscape-tree", "water-bottle-station",
]

# Extra constraints per asset so the image is a good image-to-3D reference.
EXTRA = {
    "conference-table": "long oval boardroom table, warm oak top, slim dark metal base, no chairs",
    "desktop-pc": "compact desktop computer tower only, dark aluminium case, no monitor, no keyboard",
    "dining-table": "rectangular cafeteria dining table, light wood top, four slim metal legs, no chairs",
    "glass-partition": "one modular floor-to-ceiling glass partition bay with slim dark frames, empty glass, no furniture",
    "office-desk": "rectangular office desk, oak top, dark metal legs, empty desk, no chair, no laptop",
    "reception-desk": "curved reception counter, walnut and white stone finish, empty counter, no chair",
    "workstation-2p": "two-person workstation unit: one shared desk with a low acoustic divider and two monitor arms, no chairs",
    "window-panel": "one curtain-wall window module, dark aluminium mullions, clear glass, empty, no city view",
    "landscape-tree": "one small ornamental outdoor tree with a rounded canopy in a simple planter",
    "water-bottle-station": "one compact water cooler and bottle filling station, white and steel",
}

QUALITY = (
    "professional studio product photograph, one single object centred, complete object fully "
    "visible with margin, plain light grey seamless background, soft even lighting, no people, "
    "no text, no labels, no other furniture, high detail"
)


def main() -> int:
    only = [a for a in sys.argv[1:] if not a.startswith("-")]
    ids = [i for i in TARGET_IDS if not only or i in only]

    import torch
    from diffusers import StableDiffusionPipeline
    from PIL import Image

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))["assets"]
    meta = {a["id"]: a for a in manifest}

    # The installed diffusers is newer than the bundled transformers, so the
    # `AutoPipelineForText2Image` registry fails on an unrelated pipeline
    # (krea2 -> Qwen3VLModel). sd-turbo is a Stable Diffusion pipeline, so load
    # that concrete class instead.
    pipe = StableDiffusionPipeline.from_pretrained(
        "stabilityai/sd-turbo", torch_dtype=torch.float16, variant="fp16",
    ).to("cuda")
    pipe.set_progress_bar_config(disable=True)

    for aid in ids:
        prompt = f"{meta[aid]['image_prompt'].rstrip('. ')}. {EXTRA[aid]}. {QUALITY}."
        gen = torch.Generator("cuda").manual_seed(1234)
        img = pipe(prompt, num_inference_steps=2, guidance_scale=0.0, width=512, height=512,
                   generator=gen).images[0]
        img = img.resize((1024, 1024), Image.LANCZOS)
        out = REF_DIR / f"{aid}.png"
        img.save(out)
        print(f"[{aid}] saved {out.relative_to(ROOT)}", flush=True)
        torch.cuda.empty_cache()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
