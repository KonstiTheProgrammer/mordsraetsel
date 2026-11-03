// Mordsrätsel – Porträts der Verdächtigen als Vektorgrafik
// Aufruf: node tools/portraits.mjs  ->  schreibt assets/p/*.svg
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'p');
mkdirSync(OUT, { recursive: true });

// ---------- Hilfen ----------
function mix(hex, amt) {
  // amt < 0 dunkler, > 0 heller
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 7 76 76">${inner}</svg>`;
const st = (c, w = 1.3, extra = '') => `stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}`;

const body = (fill) =>
  `<path d="M8 100 Q10 79 30 72 Q39 69 43.5 67.5 L56.5 67.5 Q61 69 70 72 Q90 79 92 100 Z" fill="${fill}"/>` +
  `<path d="M15 93 Q19 80 31 75.5" ${st('#fff', 2.6, 'opacity=".1"')}/>`;
const neck = (skin) =>
  `<path d="M43.5 52 L43.5 69 Q50 74 56.5 69 L56.5 52 Z" fill="${skin}"/>` +
  `<path d="M43.5 57 Q50 64.5 56.5 57 L56.5 52 L43.5 52Z" fill="#000" opacity=".15"/>`;
const ears = (skin) =>
  `<ellipse cx="35.6" cy="45.5" rx="3.2" ry="4.6" fill="${skin}"/><ellipse cx="64.4" cy="45.5" rx="3.2" ry="4.6" fill="${skin}"/>` +
  `<ellipse cx="35.9" cy="45.9" rx="1.3" ry="2.4" fill="#000" opacity=".13"/><ellipse cx="64.1" cy="45.9" rx="1.3" ry="2.4" fill="#000" opacity=".13"/>`;
const face = (skin) =>
  `<path d="M35.5 42 Q35.5 25 50 25 Q64.5 25 64.5 42 Q64.5 53 59 58.5 Q54.5 62.5 50 62.5 Q45.5 62.5 41 58.5 Q35.5 53 35.5 42Z" fill="${skin}"/>` +
  `<path d="M58 30 Q64.5 34 64.5 42 Q64.5 53 59 58.5 Q54.5 62.5 50 62.5 Q57 58 59.5 50 Q61.5 41 58 30Z" fill="#000" opacity=".07"/>`;
const eyes = ({ y = 45, rx = 1.7, ry = 2.1, col = '#2a2230' } = {}) =>
  `<ellipse cx="44.3" cy="${y}" rx="${rx}" ry="${ry}" fill="${col}"/><ellipse cx="55.7" cy="${y}" rx="${rx}" ry="${ry}" fill="${col}"/>` +
  `<circle cx="44.9" cy="${y - 0.7}" r=".55" fill="#fff"/><circle cx="56.3" cy="${y - 0.7}" r=".55" fill="#fff"/>`;
const brows = (col, { y = 40.5, w = 1.5, inner = 0, outer = 0 } = {}) =>
  `<path d="M41 ${y + outer} Q44.3 ${y - 1.6} 47.5 ${y + inner}" ${st(col, w)}/>` +
  `<path d="M52.5 ${y + inner} Q55.7 ${y - 1.6} 59 ${y + outer}" ${st(col, w)}/>`;
const nose = (skin) => `<path d="M50.3 46.5 Q48.3 51 50 52 Q51.2 52.5 52.1 51.8" ${st(mix(skin, -0.28), 1.1)}/>`;
const mouth = (col = '#a2474c', w = 3.6, curve = 2, y = 55.6) => `<path d="M${50 - w} ${y} Q50 ${y + curve} ${50 + w} ${y}" ${st(col, 1.35)}/>`;
const cheeks = (op = 0.22) => `<circle cx="40.8" cy="51" r="2.8" fill="#ff7b7b" opacity="${op}"/><circle cx="59.2" cy="51" r="2.8" fill="#ff7b7b" opacity="${op}"/>`;
const freckles = (col) =>
  [[42, 49.6], [43.9, 50.7], [40.8, 51.4], [58, 49.6], [56.1, 50.7], [59.2, 51.4], [48.9, 48.6], [51.2, 48.8]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".55" fill="${col}" opacity=".85"/>`)
    .join('');
const quadPts = (p0, p1, p2, n) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
  });
const headBase = (skin) => neck(skin) + ears(skin) + face(skin);

// ---------- Figuren ----------
const P = {};

// Gräfin Adelheid
{
  const skin = '#f0d0bf', hair = '#e0e2e9', hs = '#b6bac8';
  const pearls = quadPts([42.6, 69.2], [50, 78], [57.4, 69.2], 9)
    .map(([x, y]) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.3" fill="#f8f5ee"/><circle cx="${(x + 0.4).toFixed(2)}" cy="${(y + 0.4).toFixed(2)}" r=".5" fill="#c9c2b3"/>`)
    .join('');
  P.adelheid = svg(
    `<circle cx="50" cy="20.5" r="8.5" fill="${hair}"/><path d="M43.5 21 Q50 16.5 56.5 21" ${st(hs, 1)}/>` +
      body('#6a3d9a') +
      `<path d="M41 67.5 Q50 83 59 67.5 Z" fill="${skin}"/>` +
      headBase(skin) +
      eyes({ rx: 1.6, ry: 1.9 }) +
      `<path d="M42.3 43.4 Q44.3 42.3 46.3 43.4 M53.7 43.4 Q55.7 42.3 57.7 43.4" ${st('#6d5560', 0.8)}/>` +
      brows('#a9adb9', { w: 1.3 }) +
      nose(skin) +
      `<path d="M38.8 47.2 l-1.7 .9 M61.2 47.2 l1.7 .9 M44.6 52.6 Q43.6 55 45 57.4 M55.4 52.6 Q56.4 55 55 57.4" ${st(mix(skin, -0.25), 0.7, 'opacity=".7"')}/>` +
      mouth('#b04a62', 3.2, 1.6) +
      cheeks(0.2) +
      `<path d="M35 44 Q33 25 50 24 Q67 25 65 44 Q63.5 34 57 30.5 Q52 33.5 47 30.8 Q38.5 33 35 44Z" fill="${hair}"/>` +
      `<path d="M39.5 32 Q43.5 29 47 30.8 M53 31.2 Q57.5 29.5 61 33" ${st(hs, 0.9)}/>` +
      `<path d="M42.5 25.6 L44.3 21.6 L46.8 24.3 L50 19.8 L53.2 24.3 L55.7 21.6 L57.5 25.6 Q50 23.7 42.5 25.6Z" fill="#e8c260"/><circle cx="50" cy="22.8" r="1.05" fill="#c0304a"/>` +
      `<circle cx="35.4" cy="50.8" r="1.35" fill="#f8f5ee"/><circle cx="64.6" cy="50.8" r="1.35" fill="#f8f5ee"/>` +
      pearls
  );
}

// Butler Bruno
{
  const skin = '#e8bf9e', hair = '#a3a6ae';
  P.bruno = svg(
    body('#1e2130') +
      `<path d="M42.5 67.5 L50 92 L57.5 67.5 Z" fill="#f5f5f7"/>` +
      `<path d="M42.5 67.5 L50 92 L45 100 L32 74Z" fill="#2d3146"/><path d="M57.5 67.5 L50 92 L55 100 L68 74Z" fill="#2d3146"/>` +
      `<circle cx="50" cy="79" r=".9" fill="#2d3146"/><circle cx="50" cy="85" r=".9" fill="#2d3146"/>` +
      headBase(skin) +
      `<path d="M43.6 67.6 L47.6 72.2 L50 68.6Z M56.4 67.6 L52.4 72.2 L50 68.6Z" fill="#fff"/>` +
      `<path d="M44.3 68.4 L50 71 L44.3 73.9Z M55.7 68.4 L50 71 L55.7 73.9Z" fill="#11131d"/><rect x="48.6" y="69.6" width="2.8" height="2.8" rx=".8" fill="#11131d"/>` +
      `<ellipse cx="45" cy="30.8" rx="5" ry="2.5" fill="#fff" opacity=".3" transform="rotate(-18 45 30.8)"/>` +
      `<path d="M35.4 46 Q34.6 37 38.6 33.5 Q37.9 40 39.6 47.5Z" fill="${hair}"/><path d="M64.6 46 Q65.4 37 61.4 33.5 Q62.1 40 60.4 47.5Z" fill="${hair}"/>` +
      eyes({ rx: 1.5, ry: 1.8 }) +
      brows('#8f929b', { w: 2, inner: 0.6, y: 40.8 }) +
      nose(skin) +
      `<path d="M41.8 53.6 Q45.5 49.8 50 51.6 Q54.5 49.8 58.2 53.6 Q56 56.2 52.5 54.7 Q50 53.9 47.5 54.7 Q44 56.2 41.8 53.6Z" fill="#8f929b"/>` +
      `<path d="M47.6 57.4 Q50 58.2 52.4 57.4" ${st('#8b4a45', 1.1)}/>` +
      cheeks(0.15)
  );
}

// Köchin Clara
{
  const skin = '#f6d4bd', hair = '#c9532c';
  const curls = (arr, r, fill) => arr.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');
  P.clara = svg(
    curls([[31.5, 41], [68.5, 41], [31, 49.5], [69, 49.5], [32.5, 57.5], [67.5, 57.5]], 5.6, hair) +
      curls([[30, 45], [70, 45], [31.5, 53.5], [68.5, 53.5]], 3.6, mix(hair, -0.15)) +
      body('#f6f4ef') +
      `<path d="M50 70 Q53 85 56 100" ${st('#d9d4c9', 1.2)}/>` +
      `<circle cx="45" cy="84" r="1.3" fill="#bdb6a8"/><circle cx="45" cy="93" r="1.3" fill="#bdb6a8"/><circle cx="60" cy="84" r="1.3" fill="#bdb6a8"/><circle cx="60" cy="93" r="1.3" fill="#bdb6a8"/>` +
      headBase(skin) +
      `<path d="M42 67 Q50 72 58 67 L58.6 71 Q50 76 41.4 71Z" fill="#e9e5dc"/>` +
      `<path d="M44 70.2 Q50 74.2 56 70.2 L53 77 Q50 79.2 47 77Z" fill="#d64545"/><circle cx="50" cy="73.8" r="2" fill="#b83737"/>` +
      eyes() +
      brows('#a8401f', { w: 1.3 }) +
      nose(skin) +
      `<path d="M45.6 55 Q50 59.6 54.4 55" ${st('#b5484f', 1.4)}/>` +
      cheeks(0.28) +
      freckles('#c98463') +
      curls([[38, 31], [43, 29], [48.5, 28.4], [54, 28.6], [59.5, 29.5], [63, 32.5], [35, 35.5], [65, 36.5]], 3.9, hair) +
      curls([[34.6, 40.5], [65.4, 41.5]], 3, hair) +
      `<path d="M36.5 28 L36.5 19.5 Q50 17 63.5 19.5 L63.5 28 Q50 25.4 36.5 28Z" fill="#f8f7f3"/>` +
      `<circle cx="41" cy="14" r="7.5" fill="#fff"/><circle cx="59" cy="14" r="7.5" fill="#fff"/><circle cx="50" cy="10.5" r="8.5" fill="#fff"/>` +
      `<path d="M41 19 Q46 16 50 19 Q54 16 59 19" ${st('#e2ded5', 1)}/><path d="M43 27 V20 M50 26.2 V19 M57 27 V20" ${st('#e7e3da', 0.9)}/>`
  );
}

// Hausarzt Dietrich
{
  const skin = '#e2b694', hair = '#aeb0b7';
  P.dietrich = svg(
    body('#f1f3f6') +
      `<path d="M42.5 67.5 L50 88 L57.5 67.5Z" fill="#a8c5e6"/>` +
      `<path d="M48.3 69.4 L51.7 69.4 L52.6 72.4 L51.3 85.5 L50 87.5 L48.7 85.5 L47.4 72.4Z" fill="#8b2c33"/>` +
      `<path d="M42.5 67.5 L50 88 L45 100 L31 74Z" fill="#dfe3ea"/><path d="M57.5 67.5 L50 88 L55 100 L69 74Z" fill="#dfe3ea"/>` +
      `<path d="M41 69 Q33 82 41.5 92" ${st('#2d3440', 2.2)}/><path d="M59 69 Q66.5 79 61 87.5" ${st('#2d3440', 2.2)}/>` +
      `<circle cx="60.6" cy="89.6" r="3.1" fill="#a3acba" stroke="#2d3440" stroke-width="1.2"/>` +
      headBase(skin) +
      `<path d="M35.4 45 Q34 31 41 27.5 Q38.6 34 39.6 41 Q38 43 36.6 46Z" fill="${hair}"/><path d="M64.6 45 Q66 31 59 27.5 Q61.4 34 60.4 41 Q62 43 63.4 46Z" fill="${hair}"/>` +
      `<path d="M41 27.6 Q50 23.4 59 27.6 Q55 26.6 50 26.9 Q45 26.6 41 27.6Z" fill="${hair}"/>` +
      eyes({ rx: 1.5, ry: 1.9 }) +
      brows('#8e9098', { w: 1.6 }) +
      nose(skin) +
      `<path d="M36 47 Q36.5 62 50 65 Q63.5 62 64 47 Q62 55.5 57.5 56.8 Q53.5 55.4 50 55.8 Q46.5 55.4 42.5 56.8 Q38 55.5 36 47Z" fill="#b9bbc2"/>` +
      `<path d="M44.5 54.4 Q50 51.8 55.5 54.4 Q50 56 44.5 54.4Z" fill="#a4a7af"/>` +
      `<path d="M47.6 57 Q50 58 52.4 57" ${st('#7a3d3a', 1.1)}/>` +
      `<circle cx="44.3" cy="45" r="4.3" fill="#fff" fill-opacity=".18" stroke="#3a3340" stroke-width="1.3"/><circle cx="55.7" cy="45" r="4.3" fill="#fff" fill-opacity=".18" stroke="#3a3340" stroke-width="1.3"/>` +
      `<path d="M48.6 45 Q50 44 51.4 45 M40 44.5 L36.4 43.6 M60 44.5 L63.6 43.6" ${st('#3a3340', 1.2)}/>`
  );
}

// Gärtner Emil
{
  const skin = '#d9a37b', hair = '#6b4226';
  P.emil = svg(
    body('#efe2c6') +
      `<path d="M37.5 80 L62.5 80 L65 100 L35 100Z" fill="#4f8a3c"/>` +
      `<path d="M33.5 73 L39.5 81 L43 80 L37.5 71.5Z" fill="#4f8a3c"/><path d="M66.5 73 L60.5 81 L57 80 L62.5 71.5Z" fill="#4f8a3c"/>` +
      `<rect x="45" y="85" width="10" height="7" rx="1.5" fill="#3f7330"/><circle cx="40.6" cy="81.6" r="1.5" fill="#e3b65c"/><circle cx="59.4" cy="81.6" r="1.5" fill="#e3b65c"/>` +
      headBase(skin) +
      `<path d="M43 67.6 L47 73 L50 69.2Z M57 67.6 L53 73 L50 69.2Z" fill="#e0d0ad"/>` +
      `<path d="M35.3 41 Q34 33 38.2 30 L40.6 37.5Z" fill="${hair}"/><path d="M64.7 41 Q66 33 61.8 30 L59.4 37.5Z" fill="${hair}"/>` +
      `<path d="M39.5 31 Q44.5 37 49 32.5 Q53.5 37 60.5 31Z" fill="${hair}"/>` +
      eyes() +
      brows('#5a3820', { w: 1.5, y: 40.8 }) +
      nose(skin) +
      `<path d="M45.4 54.8 Q50 60 54.6 54.8 Z" fill="#fff" stroke="#9a4a3f" stroke-width="1.1" stroke-linejoin="round"/>` +
      cheeks(0.25) +
      freckles('#a86a45') +
      `<path d="M37 33.6 Q50 37.6 63 33.6 L63 35.2 Q50 39.2 37 35.2Z" fill="#000" opacity=".1"/>` +
      `<ellipse cx="50" cy="30.5" rx="25" ry="6" fill="#e2bf6a"/>` +
      `<path d="M29 30 Q50 35 71 30 M32 32.6 Q50 37 68 32.6" ${st('#c9a24f', 0.7)}/>` +
      `<path d="M37.5 30 Q37 15.5 50 14.5 Q63 15.5 62.5 30 Q50 32.5 37.5 30Z" fill="#e9ca7c"/>` +
      `<path d="M41 19 Q50 16.4 59 19 M39 23.5 Q50 21 61 23.5" ${st('#cfaa58', 0.7)}/>` +
      `<path d="M37.4 26.6 Q50 29.2 62.6 26.6 L62.5 30 Q50 32.5 37.5 30Z" fill="#8b5e3c"/>` +
      `<ellipse cx="58.5" cy="27.2" rx="3.2" ry="1.5" fill="#5fae3f" transform="rotate(-35 58.5 27.2)"/><ellipse cx="61" cy="27.8" rx="2.6" ry="1.2" fill="#4a9632" transform="rotate(20 61 27.8)"/>`
  );
}

// Pianistin Fiona
{
  const skin = '#c78a62', hair = '#16141b';
  P.fiona = svg(
    `<path d="M31.5 60.5 Q28.5 29 50 23.5 Q71.5 29 68.5 60.5 Q63 61.5 60 59 L40 59 Q37 61.5 31.5 60.5Z" fill="${hair}"/>` +
      `<path d="M8 100 Q10 79 30 72 Q39 69 43.5 67.5 L56.5 67.5 Q61 69 70 72 Q90 79 92 100 Z" fill="${skin}"/>` +
      `<path d="M12 100 Q15 84 30 80.5 Q40 84.5 50 84 Q60 84.5 70 80.5 Q85 84 88 100Z" fill="#1b1922"/>` +
      `<path d="M22 94 Q26 85 33 83" ${st('#fff', 2, 'opacity=".12"')}/>` +
      neck(skin) +
      face(skin) +
      `<path d="M40 74.2 Q44 75.8 47 74.8 M60 74.2 Q56 75.8 53 74.8" ${st(mix(skin, -0.22), 0.8)}/>` +
      `<path d="M42.6 69.2 Q50 76.2 57.4 69.2" ${st('#e3b65c', 0.9)}/><circle cx="50" cy="73" r="1.5" fill="#c81e3a"/>` +
      eyes({ ry: 1.9 }) +
      `<path d="M42.2 43.9 Q44.3 42.5 46.5 43.6 L47.7 42.8 M57.8 43.9 Q55.7 42.5 53.5 43.6 L52.3 42.8" ${st('#16141b', 0.95)}/>` +
      brows('#16141b', { w: 1.1, y: 40.2, outer: 0.4 }) +
      nose(skin) +
      `<path d="M46.2 55.4 Q48 54.1 50 54.9 Q52 54.1 53.8 55.4 Q50 58.8 46.2 55.4Z" fill="#c81e3a"/>` +
      cheeks(0.16) +
      `<path d="M35.4 47 Q34 26 50 25 Q66 26 64.8 44 Q62 34 54 33 Q47 33 41.5 37.6 Q37.6 41.2 35.4 47Z" fill="${hair}"/>` +
      `<path d="M41.5 29.6 Q50 25.8 57.5 28.6" ${st('#3d3948', 1.6, 'opacity=".9"')}/>`
  );
}

// Kapitän Gustav
{
  const skin = '#e0ab88', beard = '#eef0f5';
  P.gustav = svg(
    body('#1f2d55') +
      `<path d="M43 67.5 L50 80 L57 67.5Z" fill="#f4f4f6"/><path d="M48.6 69.2 L51.4 69.2 L52.1 71.8 L50 80 L47.9 71.8Z" fill="#11131d"/>` +
      `<path d="M43 67.5 L50 80 L44 100 L31 74Z" fill="#283a6b"/><path d="M57 67.5 L50 80 L56 100 L69 74Z" fill="#283a6b"/>` +
      `<circle cx="42.5" cy="87" r="1.6" fill="#e3b65c"/><circle cx="57.5" cy="87" r="1.6" fill="#e3b65c"/><circle cx="41.5" cy="95" r="1.6" fill="#e3b65c"/><circle cx="58.5" cy="95" r="1.6" fill="#e3b65c"/>` +
      `<path d="M16.5 85 L27.5 78.5 M83.5 85 L72.5 78.5" ${st('#e3b65c', 2.4)}/>` +
      headBase(skin) +
      `<path d="M35.4 39 Q35 33 37.6 31 L38.6 41Z M64.6 39 Q65 33 62.4 31 L61.4 41Z" fill="${beard}"/>` +
      eyes({ ry: 1.5 }) +
      brows('#e9ecf2', { w: 2.4, y: 40.8, outer: 0.8 }) +
      nose(skin) +
      cheeks(0.3) +
      `<path d="M35.6 45 Q34 66 50 70.5 Q66 66 64.4 45 Q62.5 53.5 57.5 54.6 Q53.5 52.9 50 53.3 Q46.5 52.9 42.5 54.6 Q37.5 53.5 35.6 45Z" fill="${beard}"/>` +
      `<path d="M42 59 Q44 63 46.5 64.5 M50 60.5 V66.5 M58 59 Q56 63 53.5 64.5" ${st('#cfd3dc', 0.9)}/>` +
      `<path d="M42.5 54.1 Q46 50.5 50 52.3 Q54 50.5 57.5 54.1 Q54 56.6 50 55.1 Q46 56.6 42.5 54.1Z" fill="#f8f9fc"/>` +
      `<path d="M54.6 57.8 Q58.6 60 62 59.4" ${st('#3b2414', 1.9)}/>` +
      `<path d="M60.4 54.6 h5.8 v4.9 q0 3 -2.9 3 q-2.9 0 -2.9 -3Z" fill="#7a4a28"/><ellipse cx="63.3" cy="54.6" rx="2.9" ry=".9" fill="#3b2414"/>` +
      `<path d="M64 51.5 Q61.6 47.6 64.4 44.6 Q66.9 41.6 64.6 38.4" ${st('#fff', 1.2, 'opacity=".45"')}/>` +
      `<path d="M31.5 28.5 Q32.5 15 50 13.5 Q67.5 15 68.5 28.5 Q50 31.5 31.5 28.5Z" fill="#f3f3f1"/>` +
      `<path d="M38 19.5 Q50 16 62 19.5" ${st('#dcdcd8', 1)}/>` +
      `<path d="M34 27.8 Q50 30.6 66 27.8 L66 33.2 Q50 35.7 34 33.2Z" fill="#1d2747"/>` +
      `<path d="M35 32.2 Q50 34.6 65 32.2" ${st('#e3b65c', 0.9)}/>` +
      `<path d="M35 33 Q50 36 65 33 Q63 38.8 50 39.2 Q37 38.8 35 33Z" fill="#121624"/><path d="M40 35.6 Q50 37.6 60 35.6" ${st('#fff', 0.8, 'opacity=".25"')}/>` +
      `<ellipse cx="50" cy="29.6" rx="4.3" ry="3.3" fill="#e3b65c"/>` +
      `<path d="M50 27.5 V31.7 M48.2 30.5 Q50 32.5 51.8 30.5 M48.8 28.4 H51.2" ${st('#1d2747', 0.75)}/>`
  );
}

// Reporterin Hanna
{
  const skin = '#8a5636', hair = '#2c1b12';
  P.hanna = svg(
    body('#a9824a') +
      `<path d="M42 67 L50 84 L58 67Z" fill="#2b2b38"/>` +
      `<path d="M42 67 L50 84 L44.5 93 L29.5 73.5Z" fill="#8f6c38"/><path d="M58 67 L50 84 L55.5 93 L70.5 73.5Z" fill="#8f6c38"/>` +
      `<path d="M44.5 93 L50 84 L55.5 93" ${st('#9c7a45', 0.9)}/>` +
      `<g transform="rotate(-6 64 88)"><rect x="58.5" y="84" width="11.5" height="8.2" rx="1.2" fill="#fff"/><rect x="58.5" y="84" width="11.5" height="2.7" rx="1" fill="#d64545"/><rect x="60" y="88" width="6" height=".9" fill="#9a9aa6"/><rect x="60" y="89.8" width="4.4" height=".9" fill="#9a9aa6"/></g>` +
      headBase(skin) +
      `<path d="M43 64.5 Q50 68.2 57 64.5 L57.6 69.6 Q50 73.2 42.4 69.6Z" fill="#383848"/>` +
      `<circle cx="35.5" cy="51.6" r="2" ${st('#e3b65c', 0.9)}/><circle cx="64.5" cy="51.6" r="2" ${st('#e3b65c', 0.9)}/>` +
      eyes() +
      brows('#1e130c', { w: 1.5 }) +
      nose(skin) +
      `<path d="M46 55.2 Q50 58.4 54 55.2" ${st('#5a2523', 1.5)}/>` +
      cheeks(0.18) +
      `<path d="M35 46.5 Q33 28 50 26.5 Q67 28 65 46.5 Q64 38 60.5 35 Q54 37.2 47 34.6 Q40 36.2 37 40 Q35.6 42.6 35 46.5Z" fill="${hair}"/>` +
      `<path d="M41 31.6 Q46 29.8 51 31.2" ${st('#4a3226', 1, 'opacity=".8"')}/>` +
      `<g transform="rotate(-38 64.5 38.5)"><rect x="60.5" y="38" width="13" height="2.3" fill="#f2c94c"/><path d="M73.5 38 l2.7 1.15 l-2.7 1.15Z" fill="#e9c9a0"/><rect x="59" y="38" width="1.7" height="2.3" fill="#e88a9a"/></g>` +
      `<ellipse cx="47.5" cy="27" rx="18.5" ry="7.2" transform="rotate(-12 47.5 27)" fill="#9b2d3f"/>` +
      `<path d="M30.6 31.6 Q47 33.4 65.5 24.2" ${st('#7d2232', 1.4)}/>` +
      `<path d="M44.4 20.4 l1 -3.1 l1.7 .3 l-.4 3.1Z" fill="#7d2232"/>`
  );
}

// Das Opfer – Silhouette mit Kreideumriss
{
  const sil = '#3a3f4c';
  const shapes = `<path d="M8 100 Q10 79 30 72 Q39 69 43.5 67.5 L56.5 67.5 Q61 69 70 72 Q90 79 92 100 Z"/><rect x="43.5" y="52" width="13" height="17"/><ellipse cx="50" cy="44" rx="14.5" ry="18"/><ellipse cx="50" cy="28.5" rx="20" ry="4.2"/><rect x="38" y="9" width="24" height="20" rx="2"/>`;
  P.opfer = svg(
    `<g fill="none" stroke="#f4f6fa" stroke-width="3.4" stroke-dasharray="3.4 2.4" stroke-linecap="round">${shapes}</g>` +
      `<g fill="${sil}">${shapes}</g>` +
      `<rect x="38" y="23.5" width="24" height="3.8" fill="#23262f"/>` +
      `<path d="M46.4 39.5 Q46.4 35 50.5 35 Q54.6 35 54.6 39 Q54.6 41.6 51.6 43.1 Q50.4 43.9 50.4 46.3" ${st('#7d8496', 2.3)}/><circle cx="50.4" cy="50" r="1.4" fill="#7d8496"/>`
  );
}

for (const [k, v] of Object.entries(P)) writeFileSync(join(OUT, k + '.svg'), v);
console.log('Porträts geschrieben:', Object.keys(P).join(', '));
