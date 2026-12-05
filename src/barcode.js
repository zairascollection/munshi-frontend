// Code 128 (subset B) barcode encoder — no library needed, so it works
// offline and adds nothing to the app download. Subset B covers every
// character a SKU normally has (letters, digits, - . / space etc).
// Each symbol is six alternating bar/space widths summing to 11 modules.
const PATTERNS = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112",
];
const START_B = 104;
const STOP = 106;

// Characters Code 128-B can carry (ASCII 32..126). Anything else is
// replaced with "-" so a stray accent or emoji in a SKU can't break the
// whole label.
export function cleanCode(text) {
  return String(text ?? "").replace(/[^\x20-\x7e]/g, "-").trim();
}

// Returns the list of module widths (bar, space, bar, ...) for the text.
export function encode128(text) {
  const t = cleanCode(text);
  if (!t) return [];
  const values = [START_B];
  for (const ch of t) values.push(ch.charCodeAt(0) - 32);
  let sum = START_B;
  for (let i = 1; i < values.length; i++) sum += values[i] * i;
  values.push(sum % 103, STOP);
  return values.flatMap((v) => PATTERNS[v].split("").map(Number));
}

// An SVG string: black bars on white with a quiet zone either side.
export function barcodeSvg(text, { height = 46, module = 1.6, showText = true } = {}) {
  const widths = encode128(text);
  if (widths.length === 0) return "";
  const quiet = 10 * module;
  const total = widths.reduce((a, b) => a + b, 0) * module + quiet * 2;
  let x = quiet;
  let bars = "";
  widths.forEach((w, i) => {
    if (i % 2 === 0) bars += `<rect x="${x.toFixed(2)}" y="0" width="${(w * module).toFixed(2)}" height="${height}"/>`;
    x += w * module;
  });
  const label = showText
    ? `<text x="${(total / 2).toFixed(2)}" y="${height + 11}" font-size="10" text-anchor="middle" font-family="monospace" fill="#000">${cleanCode(text).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`
    : "";
  const h = height + (showText ? 14 : 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total.toFixed(2)} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges"><rect width="100%" height="${h}" fill="#fff"/><g fill="#000">${bars}</g>${label}</svg>`;
}
