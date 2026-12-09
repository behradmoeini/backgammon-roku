// A mock-up of the game screen from images/*.png (the start position), to check the art and layout.
const fs = require('fs'), path = require('path');
const img = n => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', 'images', n + '.png')).toString('base64');
const cx = i => i <= 6 ? 1575 - (i - 1) * 110 : i <= 12 ? 795 - (i - 7) * 110 : i <= 18 ? 245 + (i - 13) * 110 : 1025 + (i - 19) * 110;
const p = Array(26).fill(0); p[24] = 2; p[13] = 5; p[8] = 3; p[6] = 5; p[1] = -2; p[12] = -5; p[17] = -3; p[19] = -5;
let out = `<image href="${img('bg')}" width="1920" height="1080"/><image href="${img('board')}" x="150" y="110" width="1620" height="900"/>`;
for (let i = 1; i <= 24; i++) {
  const n = Math.abs(p[i]); if (!n) continue;
  const step = n > 1 ? Math.min(90, (380 - 90) / (n - 1)) : 0;
  for (let k = 0; k < n; k++) {
    const x = cx(i), y = i <= 12 ? 970 - 45 - k * step : 150 + 45 + k * step;
    out += `<image href="${img(p[i] > 0 ? 'checker_w' : 'checker_b')}" x="${x - 50}" y="${y - 50}" width="100" height="100"/>`;
  }
}
out += `<image href="${img('glow_up')}" x="${cx(6) - 55}" y="590" width="110" height="380" opacity=".5"/>`;
out += `<image href="${img('glow_ring')}" x="${cx(6) - 65}" y="${970 - 45 - 4 * 72.5 - 65}" width="130" height="130"/>`;
out += `<image href="${img('target')}" x="${cx(3) - 50}" y="${970 - 45 - 50}" width="100" height="100" opacity=".9"/>`;
out += `<image href="${img('dice6')}" x="1180" y="512" width="96" height="96"/><image href="${img('dice5')}" x="1300" y="512" width="96" height="96"/>`;
out += `<image href="${img('title_small')}" x="680" y="-10" width="560" height="120"/>`;
out += `<image href="${img('score_panel')}" x="150" y="12" width="360" height="96"/><image href="${img('score_panel')}" x="1410" y="12" width="360" height="96"/>`;
out += `<image href="${img('status_bar')}" x="340" y="1004" width="1240" height="72"/>`;
for (let k = 0; k < 3; k++) out += `<image href="${img('off_b')}" x="1652" y="${160 + k * 20}" width="76" height="18"/>`;
fs.writeFileSync(path.join(__dirname, '..', 'art', 'zz_preview.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">${out}</svg>`);
