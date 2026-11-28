"""Prepare the compact browser copies from the original, editable project assets."""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parent.parent / "assets"
for name in ("earth", "terrace-stone", "stone_tiles_02_diff_1k", "medieval_blocks_03_diff_1k"):
    with Image.open(assets / f"{name}.jpg") as image:
        image.save(assets / f"{name}.webp", quality=90, method=6)

sky = cv2.imread(str(assets / "sky.hdr"), cv2.IMREAD_UNCHANGED)
# Average radiance in linear space before encoding the smaller lighting probe.
light = cv2.resize(sky, (512, 256), interpolation=cv2.INTER_AREA)
if not cv2.imwrite(str(assets / "sky-light.hdr"), light):
    raise OSError("Could not write the HDR lighting probe")

# Match Three.js ACESFilmic tone mapping at the viewer's fixed exposure.
# OpenCV's RGBE decoder divides mantissas by 256 and HDRLoader uses 255.
rgb = sky[:, :, ::-1] * (256 / 255 * .69 * .98 / .6)
aces_input = np.array([[.59719, .35458, .04823], [.076, .90834, .01566],
                       [.0284, .13383, .83777]], dtype=np.float32)
aces_output = np.array([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605],
                        [-.00327, -.07276, 1.07602]], dtype=np.float32)
v = rgb @ aces_input.T
v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081)
linear = np.clip(v @ aces_output.T, 0, 1)
srgb = np.where(linear <= .0031308, 12.92 * linear, 1.055 * linear ** (1 / 2.4) - .055)
Image.fromarray(np.rint(srgb * 255).astype(np.uint8)).save(
    assets / "sky-background.webp", quality=95, method=6)
