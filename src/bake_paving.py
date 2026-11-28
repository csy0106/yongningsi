"""Dress local stone scans into a metre-scale paving atlas for the platform."""
from pathlib import Path
import cv2
import numpy as np

assets = Path(__file__).resolve().parents[1] / 'assets'
rng = np.random.default_rng(534)
n = 1024
sample = cv2.imread(str(assets / 'medieval_blocks_03_diff_1k.jpg'), cv2.IMREAD_GRAYSCALE).astype(np.float32)
detail = sample - cv2.GaussianBlur(sample, (0, 0), 8.0)
y, x = np.mgrid[:n, :n]
colour = np.zeros((n, n, 3), np.uint8)
relief = np.zeros((n, n), np.float32)
# Eight 0.5 m courses laid in running bond over four metres.
for course in range(8):
    offset = (course % 2) * 128
    for stone in range(4):
        u = (x - offset - stone * 256) % n
        v = y - course * 128
        area = (u < 256) & (v >= 0) & (v < 128)
        texture = np.roll(detail, tuple(rng.integers(n, size=2)), axis=(0, 1))[area]
        dx = np.minimum(u[area], 255 - u[area])
        dy = np.minimum(v[area], 127 - v[area])
        edge = np.clip((np.minimum(dx, dy) + .5 + .028 * texture) / 2.0, 0, 1)
        tone = rng.uniform(-7, 7) + texture * .42 - (1-edge) * 33
        colour[area] = np.clip(np.array([165, 175, 181]) + tone[:, None], 0, 255)
        relief[area] = edge * 13 + .085 * texture
cv2.imwrite(str(assets / 'terrace-stone.jpg'), colour, [cv2.IMWRITE_JPEG_QUALITY, 94])
cv2.imwrite(str(assets / 'terrace-height.png'), np.clip(105 + relief * 3, 0, 255).astype('uint8'))
