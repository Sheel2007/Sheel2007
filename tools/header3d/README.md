# 3D header

Builds `assets/header-dark.webp` and `assets/header-light.webp`. Needs Node, Google Chrome and Python with Pillow.

```bash
npm install
node render.mjs /tmp/dark dark 350 2
python3 encode.py /tmp/dark ../../assets/header-dark.webp 1400 52 14
```

Use `light` in place of `dark` for the other theme.

- `scene.js`: text, project order, colors, fonts, typing, camera, carousel motion
- `models.js`: the four 3D models
