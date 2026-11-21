// Images for the deck: Lucide icons (the app's own icon set, ISC) rasterised to PNG,
// and real app screenshots from docs/screens/ framed as phone screens.
// Needs `sharp` and `pptxgenjs` on NODE_PATH (see docs/DECK.md, "Rebuild the deck").
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

export function makeAssets(root) {
  const req = createRequire(path.join(root, 'package.json'));
  const React = req('react');
  const { renderToStaticMarkup } = req('react-dom/server');
  const lucide = req('lucide-react');
  const sharp = createRequire(import.meta.url)('sharp');
  const cache = new Map();

  async function icon(name, hex, px = 256) {
    const key = `${name}:${hex}`;
    if (cache.has(key)) return cache.get(key);
    const Comp = lucide[name];
    if (!Comp) throw new Error(`No Lucide icon named ${name}`);
    const svg = renderToStaticMarkup(React.createElement(Comp, { size: px, color: `#${hex}`, strokeWidth: 2 }));
    const buf = await sharp(Buffer.from(svg)).resize(px, px).png().toBuffer();
    const data = `image/png;base64,${buf.toString('base64')}`;
    cache.set(key, data);
    return data;
  }

  // Top of a 360 px screenshot, rounded like a phone screen. Returns null if missing.
  async function screen(name, theme = 'light', heightPx = 720) {
    // Prefer real-pack shots (docs/screens/deck/, demo mode on the real pack); the e2e
    // shots in docs/screens/ run on fixture packs and show FIXTURE names.
    const file = [path.join(root, 'docs/screens/deck', `${name}-${theme}-360.png`),
      path.join(root, 'docs/screens', `${name}-${theme}-360.png`)].find((x) => fs.existsSync(x));
    if (!file) return null;
    const img = sharp(file);
    const meta = await img.metadata();
    const scale = 2;
    const w = meta.width;
    const h = Math.min(meta.height, Math.round((heightPx * w) / 360));
    const top = await sharp(file).extract({ left: 0, top: 0, width: w, height: h })
      .resize(w * scale, h * scale, { kernel: 'lanczos3' }).png().toBuffer();
    const W = w * scale;
    const H = h * scale;
    const r = 26 * scale;
    const mask = Buffer.from(`<svg width="${W}" height="${H}"><rect x="0" y="0" width="${W}" height="${H}" rx="${r}" ry="${r}"/></svg>`);
    const border = Buffer.from(`<svg width="${W}" height="${H}"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="${r}" ry="${r}" fill="none" stroke="#E3E7EC" stroke-width="3"/></svg>`);
    const buf = await sharp(top).composite([{ input: mask, blend: 'dest-in' }, { input: border }]).png().toBuffer();
    return { data: `image/png;base64,${buf.toString('base64')}`, ratio: H / W, file: path.relative(root, file) };
  }

  return { icon, screen };
}
