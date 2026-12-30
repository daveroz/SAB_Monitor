/* SAB Monitor's icon: a radar on the app's dark teal: see-through rings, a white beam from the middle to the rim and one rose echo.
 *
 *     node scripts/icon.cjs [<file.png>]      writes the app's icons, or one 512 px picture of it (needs Playwright and its Chromium)
 *
 * Its units are 512 across what launchers show, about the middle 72 dp of the adaptive icon's 108. It is round, so it stands exactly in the
 * middle. The drawing is Budgetwise's way: white that fades to a tint of the ground, one part in the accent,
 * see-through parts behind and a soft shade.
 */
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), RES = path.join(ROOT, 'assets/android-icons');
const PARTS = [ // back to front; turn: degrees and what it turns about
  { fill: 'clear', much: 0.2, d: 'M256 74A182 182 0 1 1 256 438A182 182 0 1 1 256 74Z' },
  { fill: 'clear', much: 0.32, d: 'M256 138A118 118 0 1 1 256 374A118 118 0 1 1 256 138Z' },
  { fill: 'white', d: 'M256 256L294.7 100.8Q300.0 79.4 321.2 86.1A182 182 0 0 1 428.1 196.7Q434.0 218.2 412.5 222.7ZM256 232A24 24 0 1 1 256 280A24 24 0 1 1 256 232Z' },
  { fill: 'accent', d: 'M173 307A32 32 0 1 1 173 371A32 32 0 1 1 173 307Z' },
];
const CENTRE = [256, 256], SIZE = 1; // the mark's middle, and how large it stands
const CLEAR = '#A9DAD5';

const blend = (id, [x1, y1, x2, y2], stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([at, c]) => `<stop offset="${at}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const DEFS = `<defs>${blend('ground', [0, 0, 0, 512], [[0, '#24403F'], [1, '#050909']])}
  ${blend('white', [0, 74, 0, 300], [[0, '#FFFFFF'], [.35, '#FDFDFD'], [.6, '#F2F6F6'], [.82, '#DFEBE9'], [1, '#CFE0DE']])}
  ${blend('accent', [140, 306, 206, 372], [[0, '#FFC2B4'], [1, '#C9685C']])}
  <filter id="shade" filterUnits="userSpaceOnUse" x="-60" y="-60" width="640" height="640" color-interpolation-filters="sRGB"><feDropShadow dx="0" dy="13" stdDeviation="13" flood-color="#000" flood-opacity=".4"/></filter></defs>`;
const GROUP = {}; // parts of one light share their shade, so none falls on its neighbour
for (const p of PARTS) (GROUP[p.fill] ||= []).push(p);
const about = ({ turn, size = 1 }) => (turn ? ` transform="rotate(${turn.join(' ')})"` : size !== 1 ? ` transform="translate(256 256) scale(${size}) translate(-256 -256)"` : '');
const MARK = `<g transform="translate(256 256) scale(${SIZE}) translate(${-CENTRE[0]} ${-CENTRE[1]})">${Object.entries(GROUP).map(([fill, parts]) => fill === 'clear'
  ? parts.map((p) => `<path d="${p.d}" fill="${CLEAR}" fill-opacity="${p.much}" fill-rule="evenodd"${about(p)}/>`).join('')
  : `<g${fill === 'lamps' ? '' : ' filter="url(#shade)"'}>${parts.map((p) => `<path d="${p.d}" fill="url(#${fill === 'white' ? 'white' : 'accent'})"${about(p)}/>`).join('')}</g>`).join('')}</g>`;
const GROUND = '<rect x="-128" y="-128" width="768" height="768" fill="url(#ground)"/>';
const SHOWN = [0, 512], WHOLE = [-128, 768];

/** The silhouette for themed icons, on the 108 grid: the see-through parts see-through, as in the icon. */
function silhouette() {
  const k = 72 / 512, two = (n) => +n.toFixed(5);
  const path = ({ fill, much, turn, size = 1, d }) => {
    const p = `<path android:fillColor="#FFFFFFFF"${fill === 'clear' ? ` android:fillAlpha="${Math.max(.3, much)}" android:fillType="evenOdd"` : ''} android:pathData="${d}" />`;
    if (turn) return `<group android:rotation="${turn[0]}" android:pivotX="${turn[1]}" android:pivotY="${turn[2]}">${p}</group>`;
    return size !== 1 ? `<group android:scaleX="${size}" android:scaleY="${size}" android:pivotX="256" android:pivotY="256">${p}</group>` : p;
  };
  const parts = PARTS;
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- The themed icon's silhouette: the radar, drawn by scripts/icon.cjs -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <group android:translateX="${two(54 - CENTRE[0] * SIZE * k)}" android:translateY="${two(54 - CENTRE[1] * SIZE * k)}" android:scaleX="${two(SIZE * k)}" android:scaleY="${two(SIZE * k)}">
${parts.map((p) => '        ' + path(p)).join('\n')}
    </group>
</vector>
`;
}

(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  const shoot = async (file, w, h, inner, quality = 1) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<style>html,body{margin:0;background:none}svg{display:block}</style>${inner}`);
    let shot = await page.screenshot({ omitBackground: true });
    if (file && file.endsWith('.webp')) { // Chromium writes the file; quality 1 keeps every pixel
      const url = await page.evaluate(async ([png, quality]) => {
        const img = new Image();
        img.src = png;
        await img.decode();
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/webp', quality);
      }, ['data:image/png;base64,' + shot.toString('base64'), quality]);
      shot = Buffer.from(url.split(',')[1], 'base64');
    }
    if (file) fs.writeFileSync(file, shot);
    return shot;
  };
  const draw = (file, px, { view = SHOWN, mark = true, back = true, round = 0, quality }) => shoot(file, px, px,
    `<svg width="${px}" height="${px}" viewBox="${view[0]} ${view[0]} ${view[1]} ${view[1]}" style="border-radius:${round * 100}%">${DEFS}${back ? GROUND : ''}${mark ? MARK : ''}</svg>`, quality);
  if (process.argv[2]) await draw(process.argv[2], 512, { round: .22 });
  else {
    for (const [dpi, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
      const to = (name) => path.join(RES, `mipmap-${dpi}`, name + '.webp');
      await draw(to('ic_launcher_foreground'), 108 * k, { view: WHOLE, back: false });
      await draw(to('ic_launcher_background'), 108 * k, { view: WHOLE, mark: false });
      await draw(to('ic_launcher'), 48 * k, { round: .22 });
      await draw(to('ic_launcher_round'), 48 * k, { round: .5 });
    }
    for (const [name, px, look] of [['icon.png', 512, { round: .22 }], ['pwa-512x512.png', 512, { round: .22 }], ['pwa-192x192.png', 192, { round: .22 }],
      ['pwa-maskable-512x512.png', 512, { view: WHOLE }], ['apple-touch-icon.png', 180, {}]]) await draw(path.join(ROOT, 'public', name), px, look);
    // favicon.ico: a list of PNGs, one a size
    const sizes = [16, 32, 48, 64, 256], shots = [];
    for (const px of sizes) shots.push(await draw(null, px, { round: .22 }));
    const head = Buffer.alloc(6 + 16 * sizes.length);
    head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
    let at = head.length;
    sizes.forEach((px, i) => {
      const o = 6 + 16 * i;
      head.writeUInt8(px % 256, o); head.writeUInt8(px % 256, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
      head.writeUInt32LE(shots[i].length, o + 8); head.writeUInt32LE(at, o + 12);
      at += shots[i].length;
    });
    fs.writeFileSync(path.join(ROOT, 'public/favicon.ico'), Buffer.concat([head, ...shots]));
    fs.writeFileSync(path.join(RES, 'drawable/ic_launcher_monochrome.xml'), silhouette());
  }
  await browser.close();
})();
