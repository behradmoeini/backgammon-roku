// Turns every art/*.svg into images/<name>.png at the size given in the SVG (width/height attributes).
// Uses the convert-svg-to-png package that UBB already has installed.
const path = require('path');
const fs = require('fs');
const { convert } = require(path.join(process.env.HOME, 'Documents/projects/UBB/node_modules/convert-svg-to-png'));
(async () => {
  const dir = path.join(__dirname, '..', 'art');
  const only = process.argv.slice(2);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.svg'))) {
    if (only.length && !only.includes(f.replace('.svg', ''))) continue;
    const svg = fs.readFileSync(path.join(dir, f), 'utf8');
    const png = await convert(svg, { launch: { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--no-sandbox'] } });
    fs.writeFileSync(path.join(__dirname, '..', 'images', f.replace('.svg', '.png')), png);
    console.log('images/' + f.replace('.svg', '.png'));
  }
})().catch(e => { console.error(e); process.exit(1); });
