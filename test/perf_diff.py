# How far two folders of pictures differ: mean and 99.9th percentile per picture, out of 255.
import sys, os, numpy as np
from PIL import Image
a, b = sys.argv[1:3]
for f in sorted(os.listdir(a)):
    if not os.path.exists(os.path.join(b, f)): continue
    A = np.asarray(Image.open(os.path.join(a, f)).convert('RGB')).astype(int); B = np.asarray(Image.open(os.path.join(b, f)).convert('RGB')).astype(int)
    d = np.abs(A - B).max(2); print(f'{f:24s} mean {d.mean():.2f}  p99.9 {np.percentile(d, 99.9):.0f}  max {d.max()}')
    if len(sys.argv) > 3: os.makedirs(sys.argv[3], exist_ok=True); Image.fromarray(np.clip(d * 8, 0, 255).astype('uint8')).save(os.path.join(sys.argv[3], f))
