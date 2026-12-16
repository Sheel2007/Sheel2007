// node render.mjs <outDir> <dark|light> <frames> [dpr] [t1,t2,...]
// Bundles scene.js, draws it in headless Chrome and saves PNG frames.
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const [out, theme = 'dark', n = '240', dpr = '2', only] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
await build({ entryPoints: [path.join(import.meta.dirname, 'scene.js')], bundle: true, format: 'iife', loader: { '.woff2': 'dataurl' }, outfile: path.join(out, 'bundle.js') });
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><canvas id="c"></canvas><script src="bundle.js"></script>');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('PAGE', e.message));
page.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.error(m.text()));
await page.goto(`file://${path.resolve(out)}/index.html?theme=${theme}&dpr=${dpr}`);
await page.waitForFunction('window.ready', { timeout: 60000 });
const ts = only ? only.split(',').map(Number) : Array.from({ length: +n }, (_, i) => i / n);
for (let i = 0; i < ts.length; i++) {
  const url = await page.evaluate((t) => { window.frame(t); return document.getElementById('c').toDataURL('image/png'); }, ts[i]);
  fs.writeFileSync(path.join(out, `f${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
