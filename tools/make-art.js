// Draws all of the game's art as SVG (art/*.svg); then run tools/svg2png.js to make images/*.png.
// Persian style: a walnut board with khatam inlay, lapis and turquoise, gold, bone and ebony.
// Persian text in the art uses Vazirmatn (embedded) and Noto Nastaliq Urdu (a macOS system font, OFL).
const fs = require('fs');
const path = require('path');
const ART = path.join(__dirname, '..', 'art');
fs.mkdirSync(ART, { recursive: true });

const vazir = fs.readFileSync(path.join(__dirname, '..', 'fonts', 'Vazirmatn-Bold.ttf')).toString('base64');
const FONT = `<style>@font-face{font-family:Vazir;src:url(data:font/ttf;base64,${vazir})}</style>`;

// colours
const C = {
  gold: '#d4a64a', goldLight: '#f3d589', goldDark: '#8a6420',
  lapis: '#132a6b', lapisDeep: '#0a1640', turq: '#1f9aa0', turqDeep: '#0e5f64',
  ivory: '#f2e6c8', ivoryDark: '#cdb88c', ebony: '#2a1a12', ebonyDeep: '#120a06',
  walnut: '#6b3d1c', walnutDeep: '#3a1e0b', crimson: '#6d1621', crimsonDeep: '#3b0a12', green: '#2f6b45',
};

const save = (name, w, h, body) => {
  fs.writeFileSync(path.join(ART, name + '.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${FONT}${body}</svg>`);
};

// --- shapes --------------------------------------------------------------------------------------------
const pts = a => a.map(p => p.map(n => n.toFixed(2)).join(',')).join(' ');
// an n-pointed star (the Persian shamseh / khatam star)
function star(cx, cy, R, r, n = 8, rot = -Math.PI / 2) {
  const a = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 ? r : R, t = rot + i * Math.PI / n;
    a.push([cx + rad * Math.cos(t), cy + rad * Math.sin(t)]);
  }
  return pts(a);
}
// a rosette of pointed petals (the outer ring of a shamseh)
function rosette(cx, cy, R, r, n, fill, stroke, sw = 1) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const t = i * 2 * Math.PI / n, t1 = t - Math.PI / n * 0.9, t2 = t + Math.PI / n * 0.9;
    const tip = [cx + R * Math.cos(t), cy + R * Math.sin(t)];
    const b1 = [cx + r * Math.cos(t1), cy + r * Math.sin(t1)], b2 = [cx + r * Math.cos(t2), cy + r * Math.sin(t2)];
    const c1 = [cx + (R * 0.8) * Math.cos(t - 0.25), cy + (R * 0.8) * Math.sin(t - 0.25)];
    const c2 = [cx + (R * 0.8) * Math.cos(t + 0.25), cy + (R * 0.8) * Math.sin(t + 0.25)];
    s += `<path d="M${b1} Q${c1} ${tip} Q${c2} ${b2} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  }
  return s;
}
// a full shamseh medallion
function shamseh(cx, cy, R, opts = {}) {
  const g = opts.gold || C.gold;
  return `
    ${rosette(cx, cy, R, R * 0.62, 16, opts.petal || C.lapis, g, R / 60)}
    <circle cx="${cx}" cy="${cy}" r="${R * 0.64}" fill="${opts.ring || C.turqDeep}" stroke="${g}" stroke-width="${R / 40}"/>
    ${rosette(cx, cy, R * 0.6, R * 0.36, 12, opts.petal2 || C.turq, g, R / 80)}
    <circle cx="${cx}" cy="${cy}" r="${R * 0.38}" fill="${opts.core || C.lapisDeep}" stroke="${g}" stroke-width="${R / 50}"/>
    <polygon points="${star(cx, cy, R * 0.34, R * 0.2, 8)}" fill="url(#goldG)" stroke="${C.goldDark}" stroke-width="${R / 120}"/>
    <polygon points="${star(cx, cy, R * 0.17, R * 0.1, 8, -Math.PI / 2 + Math.PI / 8)}" fill="${C.turq}"/>
    <circle cx="${cx}" cy="${cy}" r="${R * 0.06}" fill="${C.goldLight}"/>`;
}
const goldDefs = `
  <linearGradient id="goldG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.goldLight}"/><stop offset=".5" stop-color="${C.gold}"/><stop offset="1" stop-color="${C.goldDark}"/>
  </linearGradient>
  <linearGradient id="goldH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${C.goldDark}"/><stop offset=".5" stop-color="${C.goldLight}"/><stop offset="1" stop-color="${C.goldDark}"/>
  </linearGradient>`;

// the khatam inlay mosaic: a tile of a brass star on ebony with bone and green triangles
const khatamPattern = (id, s) => `
  <pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse">
    <rect width="${s}" height="${s}" fill="${C.ebony}"/>
    <polygon points="0,0 ${s / 2},0 0,${s / 2}" fill="${C.ivory}"/>
    <polygon points="${s},0 ${s},${s / 2} ${s / 2},0" fill="${C.green}"/>
    <polygon points="0,${s} 0,${s / 2} ${s / 2},${s}" fill="${C.green}"/>
    <polygon points="${s},${s} ${s / 2},${s} ${s},${s / 2}" fill="${C.ivory}"/>
    <polygon points="${star(s / 2, s / 2, s * 0.34, s * 0.16, 8)}" fill="${C.gold}"/>
    <circle cx="${s / 2}" cy="${s / 2}" r="${s * 0.07}" fill="${C.ebonyDeep}"/>
  </pattern>`;

// a band of khatam between two thin gold lines (x, y, w, h)
const khatamBand = (x, y, w, h, pid) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${pid})"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${C.goldLight}" stroke-width="1.5"/>`;

// walnut with grain
function woodDefs(id, light, dark, seed) {
  let grain = '';
  let r = seed;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 70; i++) {
    const y = rnd() * 1000, a = 3 + rnd() * 10, f = 0.004 + rnd() * 0.01, o = 0.05 + rnd() * 0.12;
    let d = `M0 ${y.toFixed(1)}`;
    for (let x = 0; x <= 2000; x += 40) d += ` L${x} ${(y + Math.sin(x * f + i) * a).toFixed(1)}`;
    grain += `<path d="${d}" stroke="${rnd() > 0.5 ? '#1c0c03' : '#a0673a'}" stroke-opacity="${o.toFixed(2)}" stroke-width="${(0.6 + rnd() * 1.8).toFixed(1)}" fill="none"/>`;
  }
  return `
    <linearGradient id="${id}Base" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/>
    </linearGradient>
    <pattern id="${id}" width="2000" height="1000" patternUnits="userSpaceOnUse">
      <rect width="2000" height="1000" fill="url(#${id}Base)"/>${grain}
    </pattern>`;
}

// ======================================================================================================
// 1. Background: lapis night with a faint girih of gold stars, and a soft light in the middle
(function background() {
  const W = 1920, H = 1080, s = 120;
  save('bg', W, H, `
  <defs>${goldDefs}
    <radialGradient id="bgG" cx=".5" cy=".46" r=".75">
      <stop offset="0" stop-color="#1d3478"/><stop offset=".55" stop-color="#0d1b4a"/><stop offset="1" stop-color="#040a1f"/>
    </radialGradient>
    <pattern id="girih" width="${s}" height="${s}" patternUnits="userSpaceOnUse">
      <polygon points="${star(s / 2, s / 2, s * 0.42, s * 0.25, 8)}" fill="none" stroke="${C.gold}" stroke-width="1.4"/>
      <polygon points="${star(s / 2, s / 2, s * 0.2, s * 0.12, 8, -Math.PI / 2 + Math.PI / 8)}" fill="${C.gold}" fill-opacity=".5"/>
      <path d="M0 0 L${s * 0.2} ${s * 0.2} M${s} 0 L${s * 0.8} ${s * 0.2} M0 ${s} L${s * 0.2} ${s * 0.8} M${s} ${s} L${s * 0.8} ${s * 0.8}" stroke="${C.gold}" stroke-width="1.4"/>
      <polygon points="${star(0, 0, s * 0.14, s * 0.07, 4, 0)}" fill="${C.turq}" fill-opacity=".8"/>
      <polygon points="${star(s, 0, s * 0.14, s * 0.07, 4, 0)}" fill="${C.turq}" fill-opacity=".8"/>
      <polygon points="${star(0, s, s * 0.14, s * 0.07, 4, 0)}" fill="${C.turq}" fill-opacity=".8"/>
      <polygon points="${star(s, s, s * 0.14, s * 0.07, 4, 0)}" fill="${C.turq}" fill-opacity=".8"/>
    </pattern>
    <radialGradient id="vig" cx=".5" cy=".5" r=".72">
      <stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bgG)"/>
  <rect width="${W}" height="${H}" fill="url(#girih)" opacity=".12"/>
  <rect width="${W}" height="${H}" fill="url(#vig)"/>`);
})();

// 2. The board: walnut frame with khatam bands, crimson leather field, the 24 points, the bar and the tray.
//    Drawn at 1620 x 900 and placed at (150, 110) on the screen.
function board(name, latin) {
  const W = 1620, H = 900;
  const top = 40, bot = 860, ph = 380;          // field top/bottom, point height
  const L0 = 40, BAR0 = 700, BAR1 = 820, R1 = 1480, T0 = 1500, T1 = 1580; // left half, bar, right half, tray
  const pw = 110;
  const fa = n => latin ? String(n) : String(n).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);

  // point centres along the field, from White's side (White home = points 1..6, bottom right)
  const cx = i => {
    if (i <= 6) return R1 - pw / 2 - (i - 1) * pw;
    if (i <= 12) return BAR0 - pw / 2 - (i - 7) * pw;
    if (i <= 18) return L0 + pw / 2 + (i - 13) * pw;
    return BAR1 + pw / 2 + (i - 19) * pw;
  };
  let points = '', numbers = '';
  for (let i = 1; i <= 24; i++) {
    const x = cx(i), bottom = i <= 12;
    const baseY = bottom ? bot : top, tipY = bottom ? bot - ph : top + ph;
    const dark = i % 2 === 0;
    const fill = dark ? 'url(#ptTurq)' : 'url(#ptIvory)';
    const d = `M${x - pw / 2 + 4} ${baseY} L${x} ${tipY} L${x + pw / 2 - 4} ${baseY} Z`;
    points += `<path d="${d}" fill="${fill}" stroke="${C.goldDark}" stroke-width="3"/>`;
    points += `<path d="${d}" fill="none" stroke="${C.goldLight}" stroke-width="1.2" stroke-opacity=".8"/>`;
    // an inlaid line of small diamonds up the middle, and a half-star at the base
    const dir = bottom ? -1 : 1;
    for (let k = 1; k <= 7; k++) {
      const y = baseY + dir * (k * 40 + 20), sz = 7 - k * 0.6;
      points += `<polygon points="${x},${y - sz} ${x + sz * 0.7},${y} ${x},${y + sz} ${x - sz * 0.7},${y}" fill="${dark ? C.goldLight : C.turqDeep}" fill-opacity="${(0.85 - k * 0.07).toFixed(2)}"/>`;
    }
    points += `<polygon points="${star(x, baseY + dir * 22, 16, 8, 8)}" fill="${dark ? C.ivory : C.lapis}" fill-opacity=".85" stroke="${C.gold}" stroke-width="1"/>`;
    // the point's number on the frame, in Persian digits
    numbers += `<text x="${x}" y="${bottom ? H - 21 : 35}" font-family="Vazir" font-size="17" text-anchor="middle" fill="${C.goldLight}" fill-opacity=".85">${fa(i)}</text>`;
  }

  // the bar: a column of khatam stars on ebony with a large medallion in the middle
  let bar = `<rect x="${BAR0}" y="${top}" width="${BAR1 - BAR0}" height="${bot - top}" fill="url(#walnut)"/>`;
  bar += khatamBand(BAR0 + 8, top + 6, BAR1 - BAR0 - 16, bot - top - 12, 'khatamS');
  bar += `<rect x="${BAR0 + 22}" y="${top + 20}" width="${BAR1 - BAR0 - 44}" height="${bot - top - 40}" fill="url(#barField)" stroke="${C.gold}" stroke-width="2"/>`;
  for (let k = 0; k < 9; k++) {
    const y = top + 70 + k * 90;
    if (Math.abs(y - (top + bot) / 2) < 100) continue;
    bar += `<polygon points="${star(760, y, 22, 11, 8)}" fill="url(#goldG)" stroke="${C.goldDark}"/>`;
    bar += `<circle cx="760" cy="${y}" r="5" fill="${C.turq}"/>`;
  }
  bar += shamseh(760, (top + bot) / 2, 50);

  // brass hinges on the frame where the board folds
  const hinge = y => `
    <rect x="725" y="${y}" width="70" height="26" rx="5" fill="url(#goldH)" stroke="${C.goldDark}" stroke-width="2"/>
    <rect x="757" y="${y - 2}" width="6" height="30" fill="${C.goldDark}"/>
    <circle cx="738" cy="${y + 13}" r="3.5" fill="${C.goldDark}"/><circle cx="782" cy="${y + 13}" r="3.5" fill="${C.goldDark}"/>`;

  // the tray for checkers borne off, carved into the frame
  const tray = `
    <rect x="${T0}" y="${top}" width="${T1 - T0}" height="${bot - top}" rx="10" fill="url(#trayG)" stroke="${C.goldDark}" stroke-width="2"/>
    <rect x="${T0 + 6}" y="${top + 6}" width="${T1 - T0 - 12}" height="${bot - top - 12}" rx="8" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="6"/>
    <line x1="${T0 + 8}" y1="${(top + bot) / 2}" x2="${T1 - 8}" y2="${(top + bot) / 2}" stroke="${C.gold}" stroke-width="2"/>
    <polygon points="${star((T0 + T1) / 2, (top + bot) / 2, 16, 8, 8)}" fill="url(#goldG)"/>`;

  // corner medallions
  const corner = (x, y) => `<circle cx="${x}" cy="${y}" r="26" fill="${C.ebony}" stroke="${C.gold}" stroke-width="2"/>${shamseh(x, y, 22)}`;

  save(name, W, H, `
  <defs>${goldDefs}${woodDefs('walnut', '#7a4520', '#3c1d09', 7)}${khatamPattern('khatam', 16)}${khatamPattern('khatamS', 12)}
    <linearGradient id="ptTurq" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.turqDeep}"/><stop offset=".5" stop-color="${C.turq}"/><stop offset="1" stop-color="${C.turqDeep}"/>
    </linearGradient>
    <linearGradient id="ptIvory" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.ivoryDark}"/><stop offset=".5" stop-color="${C.ivory}"/><stop offset="1" stop-color="${C.ivoryDark}"/>
    </linearGradient>
    <radialGradient id="field" cx=".5" cy=".5" r=".7">
      <stop offset="0" stop-color="#7d1d2a"/><stop offset=".7" stop-color="${C.crimson}"/><stop offset="1" stop-color="${C.crimsonDeep}"/>
    </radialGradient>
    <pattern id="tooling" width="90" height="90" patternUnits="userSpaceOnUse">
      <path d="M45 8 C60 25 60 35 45 45 C30 35 30 25 45 8 Z M45 82 C60 65 60 55 45 45 C30 55 30 65 45 82 Z M8 45 C25 30 35 30 45 45 C35 60 25 60 8 45 Z M82 45 C65 30 55 30 45 45 C55 60 65 60 82 45 Z" fill="none" stroke="${C.gold}" stroke-width="1.2"/>
      <circle cx="45" cy="45" r="4" fill="${C.gold}"/>
      <circle cx="0" cy="0" r="3" fill="${C.gold}"/><circle cx="90" cy="0" r="3" fill="${C.gold}"/><circle cx="0" cy="90" r="3" fill="${C.gold}"/><circle cx="90" cy="90" r="3" fill="${C.gold}"/>
    </pattern>
    <linearGradient id="barField" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.ebonyDeep}"/><stop offset=".5" stop-color="${C.ebony}"/><stop offset="1" stop-color="${C.ebonyDeep}"/>
    </linearGradient>
    <linearGradient id="trayG" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#1e0e05"/><stop offset=".5" stop-color="#3a1f0d"/><stop offset="1" stop-color="#1e0e05"/>
    </linearGradient>
    <linearGradient id="fieldShade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".08" stop-color="#000" stop-opacity="0"/>
      <stop offset=".92" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/>
    </linearGradient>
    <filter id="drop" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-opacity=".7"/></filter>
  </defs>
  <g filter="url(#drop)">
    <rect x="0" y="0" width="${W}" height="${H}" rx="22" fill="url(#walnut)"/>
  </g>
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="20" fill="none" stroke="${C.goldLight}" stroke-opacity=".5" stroke-width="2"/>
  ${khatamBand(6, 5, W - 12, 11, 'khatamS')}
  ${khatamBand(6, H - 16, W - 12, 11, 'khatamS')}
  ${khatamBand(6, 5, 16, H - 10, 'khatam')}
  ${khatamBand(W - 22, 5, 16, H - 10, 'khatam')}
  <rect x="${L0 - 4}" y="${top - 4}" width="${BAR0 - L0 + 8}" height="${bot - top + 8}" fill="${C.goldDark}"/>
  <rect x="${BAR1 - 4}" y="${top - 4}" width="${R1 - BAR1 + 8}" height="${bot - top + 8}" fill="${C.goldDark}"/>
  <rect x="${L0}" y="${top}" width="${BAR0 - L0}" height="${bot - top}" fill="url(#field)"/>
  <rect x="${BAR1}" y="${top}" width="${R1 - BAR1}" height="${bot - top}" fill="url(#field)"/>
  <rect x="${L0}" y="${top}" width="${BAR0 - L0}" height="${bot - top}" fill="url(#tooling)" opacity=".13"/>
  <rect x="${BAR1}" y="${top}" width="${R1 - BAR1}" height="${bot - top}" fill="url(#tooling)" opacity=".13"/>
  ${shamseh((L0 + BAR0) / 2, (top + bot) / 2, 46, { petal: C.crimsonDeep, petal2: C.crimson, ring: C.crimsonDeep, core: '#2a050b' })}
  ${shamseh((BAR1 + R1) / 2, (top + bot) / 2, 46, { petal: C.crimsonDeep, petal2: C.crimson, ring: C.crimsonDeep, core: '#2a050b' })}
  ${points}
  <rect x="${L0}" y="${top}" width="${BAR0 - L0}" height="${bot - top}" fill="url(#fieldShade)"/>
  <rect x="${BAR1}" y="${top}" width="${R1 - BAR1}" height="${bot - top}" fill="url(#fieldShade)"/>
  ${bar}
  ${tray}
  ${hinge(7)}${hinge(H - 33)}
  ${corner(26, 26)}${corner(W - 26, 26)}${corner(26, H - 26)}${corner(W - 26, H - 26)}
  ${numbers}`);
}
board('board', false);
board('board_en', true);

// 3. Checkers (mohreh): bone with a brass khatam star, ebony with a turquoise one. 100 x 100, disc 90.
function checker(name, base, edge, rim, inlay, inlay2, dot) {
  save(name, 100, 100, `
  <defs>${goldDefs}
    <radialGradient id="face" cx=".38" cy=".32" r=".8">
      <stop offset="0" stop-color="${base[0]}"/><stop offset=".6" stop-color="${base[1]}"/><stop offset="1" stop-color="${base[2]}"/>
    </radialGradient>
    <radialGradient id="shine" cx=".3" cy=".22" r=".45">
      <stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5"/></filter>
  </defs>
  <ellipse cx="51" cy="55" rx="44" ry="42" fill="#000" opacity=".55" filter="url(#sh)"/>
  <circle cx="50" cy="50" r="45" fill="${edge}"/>
  <circle cx="50" cy="49" r="43" fill="url(#face)"/>
  <circle cx="50" cy="49" r="36" fill="none" stroke="${rim}" stroke-width="2.5" stroke-opacity=".7"/>
  <circle cx="50" cy="49" r="31" fill="none" stroke="${rim}" stroke-width="1" stroke-opacity=".5"/>
  ${Array.from({ length: 12 }, (_, i) => { const t = i * Math.PI / 6; return `<circle cx="${(50 + 33.5 * Math.cos(t)).toFixed(1)}" cy="${(49 + 33.5 * Math.sin(t)).toFixed(1)}" r="1.6" fill="${dot}"/>`; }).join('')}
  <polygon points="${star(50, 49, 22, 12, 8)}" fill="${inlay}" stroke="${C.goldDark}" stroke-width="1"/>
  <polygon points="${star(50, 49, 11, 6, 8, -Math.PI / 2 + Math.PI / 8)}" fill="${inlay2}"/>
  <circle cx="50" cy="49" r="3" fill="${C.goldLight}"/>
  <circle cx="50" cy="49" r="43" fill="url(#shine)"/>`);
}
checker('checker_w', ['#fffaf0', C.ivory, '#c7af80'], '#a88d5c', C.goldDark, 'url(#goldG)', C.turq, C.goldDark);
checker('checker_b', ['#5a3a28', C.ebony, C.ebonyDeep], '#0b0503', C.gold, C.turq, 'url(#goldG)', C.goldLight);

// 4. Focus and target marks (no heavy outlines: soft glows and light fills)
save('glow_ring', 130, 130, `
  <defs><radialGradient id="g" cx=".5" cy=".5" r=".5">
    <stop offset=".55" stop-color="${C.goldLight}" stop-opacity="0"/><stop offset=".72" stop-color="${C.goldLight}" stop-opacity=".95"/>
    <stop offset=".85" stop-color="${C.gold}" stop-opacity=".45"/><stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
  </radialGradient></defs>
  <circle cx="65" cy="65" r="65" fill="url(#g)"/>`);
save('target', 100, 100, `
  <defs>${goldDefs}<radialGradient id="g" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".8" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </radialGradient></defs>
  <circle cx="50" cy="50" r="44" fill="url(#g)"/>
  <polygon points="${star(50, 50, 18, 9, 8)}" fill="url(#goldG)" opacity=".95"/>`);
const glowTri = (name, up) => save(name, 110, 380, `
  <defs><linearGradient id="g" x1="0" y1="${up ? 1 : 0}" x2="0" y2="${up ? 0 : 1}">
    <stop offset="0" stop-color="${C.goldLight}" stop-opacity=".85"/><stop offset=".7" stop-color="${C.goldLight}" stop-opacity=".35"/><stop offset="1" stop-color="${C.goldLight}" stop-opacity=".05"/>
  </linearGradient></defs>
  <path d="${up ? 'M4 380 L55 0 L106 380 Z' : 'M4 0 L55 380 L106 0 Z'}" fill="url(#g)"/>`);
glowTri('glow_up', true);
glowTri('glow_down', false);
save('glow_tray', 80, 400, `
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.goldLight}" stop-opacity=".05"/><stop offset=".5" stop-color="${C.goldLight}" stop-opacity=".55"/><stop offset="1" stop-color="${C.goldLight}" stop-opacity=".05"/>
  </linearGradient></defs><rect x="0" y="0" width="80" height="400" rx="12" fill="url(#g)"/>`);

// 5. Checkers in the tray, seen from the side
const sliver = (name, a, b, line) => save(name, 76, 18, `
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect x="1" y="1" width="74" height="16" rx="7" fill="url(#g)" stroke="#000" stroke-opacity=".5"/>
  <line x1="8" y1="9" x2="68" y2="9" stroke="${line}" stroke-width="1.5" stroke-opacity=".8"/>`);
sliver('off_w', '#fffaf0', C.ivoryDark, C.goldDark);
sliver('off_b', '#5a3a28', C.ebonyDeep, C.gold);

// 6. Bone dice with red pips (the 1 and the 4 in red, the others dark, as on old Persian dice)
const pipsFor = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
for (let n = 1; n <= 6; n++) {
  const red = n === 1 || n === 4;
  const pips = pipsFor[n].map(([x, y]) => `<circle cx="${48 + x * 21}" cy="${46 + y * 21}" r="${n === 1 ? 11 : 8}" fill="url(#pip)"/><circle cx="${48 + x * 21 - 2}" cy="${46 + y * 21 - 2}" r="${n === 1 ? 3.5 : 2.5}" fill="#fff" opacity=".25"/>`).join('');
  save('dice' + n, 96, 96, `
  <defs>
    <linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".6" stop-color="${C.ivory}"/><stop offset="1" stop-color="#bfa774"/></linearGradient>
    <radialGradient id="pip" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="${red ? '#c8323a' : '#4a2e22'}"/><stop offset="1" stop-color="${red ? '#6e0e14' : '#160b06'}"/></radialGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <rect x="7" y="9" width="84" height="84" rx="18" fill="#000" opacity=".5" filter="url(#sh)"/>
  <rect x="4" y="2" width="84" height="84" rx="18" fill="#a48b5a"/>
  <rect x="5" y="3" width="81" height="80" rx="16" fill="url(#face)"/>
  <rect x="9" y="6" width="70" height="18" rx="9" fill="#fff" opacity=".35"/>
  ${pips}`);
}

// 7. The title: «تخته‌نرد» in Nastaliq gold, with a small Latin subtitle and arabesque flourishes
function flourish(x, y, dir) {
  return `<path d="M${x} ${y} c${dir * 40} -30 ${dir * 90} -30 ${dir * 120} 0 c${dir * 20} 20 ${dir * 50} 20 ${dir * 70} 0 M${x + dir * 60} ${y - 12} c${dir * 10} -18 ${dir * 30} -18 ${dir * 36} -4" fill="none" stroke="url(#goldH)" stroke-width="3" stroke-linecap="round"/>
  <polygon points="${star(x + dir * 200, y, 9, 4.5, 8)}" fill="url(#goldG)"/>`;
}
// mode: 'fa' (the Persian name big, BACKGAMMON small under it), 'en' (BACKGAMMON only),
// 'both' (English-first: BACKGAMMON big, the Persian name smaller under it; the first-launch screen)
const ENG = `font-family="Georgia, 'Times New Roman', serif" font-weight="700"`;
function title(name, W, H, size, mode) {
  let body;
  if (mode === 'fa') {
    body = `<text x="${W / 2}" y="${H * 0.62}" font-family="Noto Nastaliq Urdu" font-weight="700" font-size="${size}" text-anchor="middle" fill="url(#goldG)" stroke="${C.goldDark}" stroke-width="1.5" direction="rtl">تخته‌نرد</text>`;
  } else if (mode === 'en') {
    body = `<text x="${W / 2}" y="${H * 0.66}" ${ENG} font-size="${size * 0.62}" letter-spacing="${size * 0.06}" text-anchor="middle" fill="url(#goldG)" stroke="${C.goldDark}" stroke-width="1.5">BACKGAMMON</text>`;
  } else {
    body = `<text x="${W / 2}" y="${H * 0.46}" ${ENG} font-size="${size * 0.62}" letter-spacing="${size * 0.06}" text-anchor="middle" fill="url(#goldG)" stroke="${C.goldDark}" stroke-width="1.5">BACKGAMMON</text>
    <text x="${W / 2}" y="${H * 0.86}" font-family="Noto Nastaliq Urdu" font-weight="700" font-size="${size * 0.42}" text-anchor="middle" fill="${C.goldLight}" direction="rtl">تخته‌نرد</text>`;
  }
  const fx = mode === 'fa' ? size * 1.55 : size * 2.55;
  save(name, W, H, `
  <defs>${goldDefs}<filter id="sh" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity=".8"/></filter></defs>
  <g filter="url(#sh)">
    ${body}
    ${mode === 'fa' ? flourish(W / 2 - fx, H * 0.55, -1) + flourish(W / 2 + fx, H * 0.55, 1) : ''}
    ${mode === 'en' ? `<polygon points="${star(W / 2 - size * 3.35, H * 0.55, size * 0.17, size * 0.085, 8)}" fill="url(#goldG)" stroke="${C.goldDark}"/><polygon points="${star(W / 2 + size * 3.35, H * 0.55, size * 0.17, size * 0.085, 8)}" fill="url(#goldG)" stroke="${C.goldDark}"/>
    <rect x="${W / 2 - size * 3}" y="${H * 0.78}" width="${size * 6}" height="${size * 0.05}" fill="url(#goldH)" opacity=".8"/>
    <polygon points="${star(W / 2, H * 0.79, size * 0.12, size * 0.06, 8)}" fill="${C.turq}" stroke="${C.goldLight}"/>` : ''}
  </g>`);
}
title('title_big', 1100, 380, 150, 'both');
title('title_big_fa', 1100, 380, 150, 'fa');
title('title_big_en', 1100, 380, 150, 'en');
title('title_small_fa', 560, 120, 52, 'fa');
title('title_small_en', 560, 120, 70, 'en');

// 8. Panels: a lapis cartouche with gold edging (score boxes, the status line, menu buttons)
function cartouche(w, h, fill, fillOp, edge) {
  const r = h / 2;
  return `M${r} 2 L${w - r} 2 Q${w - r * 0.35} 2 ${w - 2} ${h / 2} Q${w - r * 0.35} ${h - 2} ${w - r} ${h - 2} L${r} ${h - 2} Q${r * 0.35} ${h - 2} 2 ${h / 2} Q${r * 0.35} 2 ${r} 2 Z`;
}
function panel(name, w, h, opts) {
  const d = cartouche(w, h);
  save(name, w, h, `
  <defs>${goldDefs}${khatamPattern('kp', 10)}
    <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${opts.top}"/><stop offset="1" stop-color="${opts.bottom}"/></linearGradient>
  </defs>
  <path d="${d}" fill="url(#fill)" fill-opacity="${opts.op}"/>
  ${opts.edge ? `<path d="${d}" fill="none" stroke="url(#goldH)" stroke-width="${opts.edge}"/>` : ''}
  ${opts.inner ? `<path d="${d}" transform="translate(${w * 0.015} ${h * 0.09}) scale(${1 - 0.03} ${1 - 0.18})" fill="none" stroke="${C.gold}" stroke-opacity=".55" stroke-width="1"/>` : ''}
  ${opts.stars ? `<polygon points="${star(h * 0.42, h / 2, h * 0.16, h * 0.08, 8)}" fill="url(#goldG)"/><polygon points="${star(w - h * 0.42, h / 2, h * 0.16, h * 0.08, 8)}" fill="url(#goldG)"/>` : ''}`);
}
panel('status_bar', 1240, 72, { top: '#13245a', bottom: '#081236', op: 0.92, edge: 2.5, inner: true, stars: true });
panel('score_panel', 360, 96, { top: '#13245a', bottom: '#081236', op: 0.92, edge: 2.5, inner: true, stars: false });
panel('button', 560, 92, { top: '#13245a', bottom: '#0a1640', op: 0.75, edge: 1.2, inner: false, stars: false });
panel('button_focus', 560, 92, { top: C.goldLight, bottom: C.gold, op: 1, edge: 0, inner: false, stars: true });
panel('callout', 420, 90, { top: '#4a0f18', bottom: '#2a050b', op: 0.95, edge: 2.5, inner: true, stars: true });

// 9. A big shamseh for the menu and the end of a game, and small stars for celebrations / thinking
save('medallion', 900, 900, `<defs>${goldDefs}</defs>
  ${rosette(450, 450, 440, 330, 32, C.lapisDeep, C.gold, 2)}
  <circle cx="450" cy="450" r="335" fill="none" stroke="${C.gold}" stroke-width="3"/>
  ${shamseh(450, 450, 320, { petal: C.lapis, petal2: C.turqDeep, ring: C.lapisDeep, core: '#06102e' })}`);
save('star_gold', 48, 48, `<defs>${goldDefs}</defs><polygon points="${star(24, 24, 22, 11, 8)}" fill="url(#goldG)" stroke="${C.goldDark}"/><circle cx="24" cy="24" r="4" fill="${C.turq}"/>`);
save('star_turq', 40, 40, `<defs>${goldDefs}</defs><polygon points="${star(20, 20, 18, 9, 8)}" fill="${C.turq}" stroke="${C.goldLight}"/>`);
save('petal', 30, 46, `<path d="M15 2 C28 16 28 30 15 44 C2 30 2 16 15 2 Z" fill="#c8323a" stroke="${C.goldLight}" stroke-width="1"/>`);

// 10. App icons and splash for the Roku home screen
function icon(name, W, H) {
  save(name, W, H, `<defs>${goldDefs}${woodDefs('walnut', '#7a4520', '#3c1d09', 3)}${khatamPattern('kp', W / 30)}
    <radialGradient id="bgG" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#1d3478"/><stop offset="1" stop-color="#060d2a"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bgG)"/>
    <rect x="0" y="0" width="${W}" height="${H * 0.08}" fill="url(#kp)"/><rect x="0" y="${H * 0.92}" width="${W}" height="${H * 0.08}" fill="url(#kp)"/>
    <g opacity=".35">${shamseh(W / 2, H / 2, H * 0.42)}</g>
    <text x="${W / 2}" y="${H * 0.5}" ${ENG} font-size="${H * 0.125}" letter-spacing="${H * 0.004}" text-anchor="middle" fill="url(#goldG)" stroke="${C.goldDark}" stroke-width="1">BACKGAMMON</text>
    <text x="${W / 2}" y="${H * 0.8}" font-family="Noto Nastaliq Urdu" font-weight="700" font-size="${H * 0.12}" text-anchor="middle" fill="${C.goldLight}">تخته‌نرد</text>`);
}
icon('icon_fhd', 540, 405);
// 11. Google Play / Android TV art (art/play/*.svg, turned into PNGs by tools/make-play-art.js; not part of the Roku app)
fs.mkdirSync(path.join(ART, 'play'), { recursive: true });
function playArt(name, W, H, k) {
  save('play/' + name, W, H, `<defs>${goldDefs}${khatamPattern('kp', Math.max(W, H) / 30)}
    <radialGradient id="bgG" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#1d3478"/><stop offset="1" stop-color="#060d2a"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bgG)"/>
    <rect x="0" y="0" width="${W}" height="${H * 0.08}" fill="url(#kp)"/><rect x="0" y="${H * 0.92}" width="${W}" height="${H * 0.08}" fill="url(#kp)"/>
    <g opacity=".35">${shamseh(W / 2, H / 2, H * 0.42)}</g>
    <text x="${W / 2}" y="${H * 0.5}" ${ENG} font-size="${H * k}" letter-spacing="${H * k * 0.03}" text-anchor="middle" fill="url(#goldG)" stroke="${C.goldDark}" stroke-width="1">BACKGAMMON</text>
    <text x="${W / 2}" y="${H * 0.8}" font-family="Noto Nastaliq Urdu" font-weight="700" font-size="${H * 0.12}" text-anchor="middle" fill="${C.goldLight}">تخته‌نرد</text>`);
}
playArt('icon', 512, 512, 0.098);
playArt('banner', 1280, 720, 0.125);
playArt('feature', 1024, 500, 0.125);

icon('icon_hd', 290, 218);
save('splash', 1920, 1080, `<defs>${goldDefs}<radialGradient id="bgG" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#1d3478"/><stop offset="1" stop-color="#040a1f"/></radialGradient></defs>
  <rect width="1920" height="1080" fill="url(#bgG)"/>
  <g opacity=".3">${shamseh(960, 540, 420)}</g>
  <text x="960" y="560" ${ENG} font-size="150" letter-spacing="10" text-anchor="middle" fill="url(#goldG)" stroke="${C.goldDark}" stroke-width="2">BACKGAMMON</text>
  <text x="960" y="730" font-family="Noto Nastaliq Urdu" font-weight="700" font-size="90" text-anchor="middle" fill="${C.goldLight}">تخته‌نرد</text>`);

console.log('art written to', ART);
