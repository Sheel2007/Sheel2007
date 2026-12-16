"""encode.py <framesDir> <out.webp> <width> <quality> <seconds>: PNG frames to a looping WebP."""
import glob, sys
from PIL import Image
src, out, width, quality, secs = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5])
files = sorted(glob.glob(f"{src}/f*.png"))
frames = []
for f in files:
    im = Image.open(f).convert("RGBA")
    frames.append(im.resize((width, round(im.height * width / im.width)), Image.LANCZOS))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=round(secs * 1000 / len(files)),
               loop=0, quality=quality, method=4, allow_mixed=False, minimize_size=False)
