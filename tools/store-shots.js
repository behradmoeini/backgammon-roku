// Store screenshots (1920x1080) of the English version, composed from the game's own images and layout:
// store/shot1.png (a game in progress) and store/shot2.png (the menu).
const fs = require('fs'), path = require('path');
const { convert } = require(path.join(process.env.HOME, 'Documents/projects/UBB/node_modules/convert-svg-to-png'));
const root = path.join(__dirname, '..');
const img = n => { const j = path.join(root, 'images', n + '.jpg'); return fs.existsSync(j) ? 'data:image/jpeg;base64,' + fs.readFileSync(j).toString('base64') : 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'images', n + '.png')).toString('base64'); };
const font = f => fs.readFileSync(path.join(root, 'fonts', f)).toString('base64');
const FONTS = `<style>@font-face{font-family:VB;src:url(data:font/ttf;base64,${font('Vazirmatn-Bold.ttf')})}@font-face{font-family:VR;src:url(data:font/ttf;base64,${font('Vazirmatn-Regular.ttf')})}</style>`;
const cx = i => i <= 6 ? 1575 - (i - 1) * 110 : i <= 12 ? 795 - (i - 7) * 110 : i <= 18 ? 245 + (i - 13) * 110 : 1025 + (i - 19) * 110;
const txt = (x, y, s, size, fill, font = 'VB', anchor = 'middle') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${s}</text>`;

function header(youPips, cpuPips, you, cpu, turn) {
  let o = `<image href="${img('title_small_en')}" x="680" y="-8" width="560" height="120"/>`;
  for (const [x, ck, name, pips, sc, on] of [[150, 'checker_w', 'You', youPips, you, turn === 'w'], [1410, 'checker_b', 'Computer', cpuPips, cpu, turn === 'b']]) {
    o += `<image href="${img('score_panel')}" x="${x}" y="10" width="360" height="96"/>`;
    if (on) o += `<image href="${img('glow_ring')}" x="${x - 8}" y="-7" width="130" height="130"/>`;
    o += `<image href="${img(ck)}" x="${x + 24}" y="25" width="66" height="66"/>`;
    o += txt(x + 100, 54, name, 30, '#F3D589', 'VB', 'start') + txt(x + 100, 86, pips + ' pips', 19, '#C9B98F', 'VR', 'start') + txt(x + 302, 76, sc, 46, '#FFFFFF');
  }
  return o;
}
function checkers(p) {
  let o = '';
  for (let i = 1; i <= 24; i++) {
    const n = Math.abs(p[i]); if (!n) continue;
    const step = n > 1 ? Math.min(90, (380 - 90) / (n - 1)) : 0;
    for (let k = 0; k < n; k++) {
      const y = i <= 12 ? 970 - 45 - k * step : 150 + 45 + k * step;
      o += `<image href="${img(p[i] > 0 ? 'checker_w' : 'checker_b')}" x="${cx(i) - 50}" y="${y - 50}" width="100" height="100"/>`;
    }
  }
  return o;
}
const status = s => `<image href="${img('status_bar')}" x="340" y="1006" width="1240" height="72"/>` + txt(960, 1052, s, 30, '#F3D589');

// 1. a game in progress: you rolled 6-4, the checker on 13 is picked, gold stars show where it can go
const p = Array(26).fill(0);
Object.assign(p, { 24: 1, 22: 1, 13: 4, 8: 3, 6: 4, 5: 2 });
Object.assign(p, { 1: -2, 12: -4, 17: -3, 19: -4, 20: -2 });
let s1 = FONTS + `<image href="${img('bg')}" width="1920" height="1080"/><image href="${img('board_en')}" x="150" y="110" width="1620" height="900"/>`;
s1 += `<image href="${img('glow_up')}" x="${cx(13) - 55}" y="150" width="110" height="380" opacity=".55" transform="rotate(180 ${cx(13)} 340)"/>`;
s1 += checkers(p);
s1 += `<image href="${img('glow_ring')}" x="${cx(13) - 65}" y="${150 + 45 + 3 * 90 - 65}" width="130" height="130"/>`;
for (const t of [9, 7, 3]) s1 += `<image href="${img('target')}" x="${cx(t) - 50}" y="${970 - 45 - (Math.abs(p[t]) * 90) - 50}" width="100" height="100" opacity=".95"/>`;
s1 += `<image href="${img('dice6')}" x="1190" y="512" width="96" height="96"/><image href="${img('dice4')}" x="1310" y="512" width="96" height="96"/>`;
s1 += `<image href="${img('callout')}" x="1090" y="380" width="420" height="90"/>` + txt(1300, 440, 'Six-four', 40, '#F3D589');
s1 += header(142, 158, 2, 1, 'w') + status('Choose where it goes, then OK — Back to pick another');

// 2. the menu
let s2 = FONTS + `<image href="${img('bg')}" width="1920" height="1080"/><image href="${img('board_en')}" x="150" y="110" width="1620" height="900"/>` + checkers(Object.assign(Array(26).fill(0), { 24: 2, 13: 5, 8: 3, 6: 5, 1: -2, 12: -5, 17: -3, 19: -5 }));
s2 += `<rect width="1920" height="1080" fill="#040A1F" fill-opacity=".9"/><image href="${img('medallion')}" x="510" y="90" width="900" height="900" opacity=".22"/>`;
s2 += `<image href="${img('title_big_en')}" x="410" y="40" width="1100" height="380"/>`;
['Continue last game', 'New game', 'Level: Normal', 'Music: on', 'Language: English', 'How to play'].forEach((t, i) => {
  const y = 420 + i * 98, f = i === 0;
  s2 += f ? `<image href="${img('button_focus')}" x="663" y="${y - 3}" width="594" height="89"/>` : `<image href="${img('button')}" x="680" y="${y}" width="560" height="84"/>`;
  s2 += txt(960, y + 53, t, 32, f ? '#1A1206' : '#F3D589');
});
s2 += txt(960, 1050, 'Score: you 2  ·  computer 1      ·      Back: exit', 18, '#8A94B8', 'VR');

(async () => {
  for (const [n, body] of [['shot1', s1], ['shot2', s2]]) {
    const png = await convert(`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">${body}</svg>`, { launch: { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--no-sandbox'] } });
    fs.writeFileSync(path.join(root, 'store', n + '.png'), png);
    console.log('store/' + n + '.png');
  }
})().catch(e => { console.error(e); process.exit(1); });
