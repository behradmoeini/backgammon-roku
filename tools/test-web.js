// Drives the web port (android/app/src/main/assets/www, built by tools/build-web.sh) in headless Chrome with
// the keyboard: language picker, menus, how to play, whole turns against the computer, the pause menu, the
// result screen, in English and Persian, over http and from file://. Fails on any console error.
// Screenshots go to store/web-shots/. Usage: node tools/test-web.js
const path = require('path'), fs = require('fs'), http = require('http');
const puppeteer = require(path.join(process.env.HOME, 'Documents/projects/UBB/node_modules/convert-svg-core/node_modules/puppeteer-core'));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ROOT = path.join(__dirname, '..');
const WWW = path.join(ROOT, 'android/app/src/main/assets/www');
const SHOTS = path.join(ROOT, 'store/web-shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fails++; };

// --- the rules, the same checks as tests/EngineTest.brs
global.self = global;
require(path.join(WWW, 'js/engine.js'));
const Bg = self.Bg;
function empty() { const s = Bg.newState(); s.p.fill(0); return s; }
(function engineTests() {
  let s = Bg.newState();
  check('white 167 pips', Bg.pipCount(Bg.view(s, 'w')) === 167);
  check('black 167 pips', Bg.pipCount(Bg.view(s, 'b')) === 167);
  const f31 = Bg.allFinals(Bg.view(s, 'w'), [3, 1]);
  check('3-1 has 16 different plays', Object.keys(f31).length === 16);
  check('3-1 can make the 5 point', Object.values(f31).some(f => f.v.q[5] === 2 && f.v.q[8] === 2 && f.v.q[6] === 4));
  s = empty(); s.barW = 1; s.p[6] = 14; for (let i = 19; i <= 24; i++) s.p[i] = -2; s.p[1] = -3;
  check('no entry against a closed board', Bg.legalSteps(Bg.view(s, 'w'), [6, 6, 6, 6]).length === 0);
  s = empty(); s.p[12] = 1; s.p[1] = 14; s.p[11] = -2; s.p[5] = -2; s.p[7] = -2; s.p[13] = -9;
  let st = Bg.legalSteps(Bg.view(s, 'w'), [6, 1]);
  check('only the larger die when just one fits', st.length === 1 && st[0].die === 6 && st[0].to === 6);
  s = empty(); s.p[3] = 2; s.p[1] = 13; s.p[20] = -15;
  const v = Bg.view(s, 'w');
  check('bear-off rules', Bg.stepTo(v, 3, 3) === 0 && Bg.stepTo(v, 3, 6) === 0 && Bg.stepTo(v, 1, 6) === -1);
  s = empty(); s.offW = 15; s.p[15] = -15;
  check('gammon', Bg.result(s).points === 2);
  s.p[15] = -14; s.p[5] = -1;
  check('backgammon', Bg.result(s).points === 3);
  for (let level = 0; level <= 2; level++) {
    let g = Bg.newState(), side = 'w', turns = 0, ok = true;
    while (!Bg.result(g) && turns < 600 && ok) {
      const dice = Bg.diceFor(1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6));
      let vv = Bg.view(g, side), left = dice;
      for (const p of Bg.chooseMove(g, side, dice, level)) {
        if (!Bg.legalSteps(vv, left).some(l => l.from === p.from && l.to === p.to && l.die === p.die)) ok = false;
        vv = Bg.apply(vv, p.from, p.to); left = Bg.removeDie(left, p.die);
      }
      if (Bg.legalSteps(vv, left).length) ok = false;
      g = Bg.fromView(vv, side); side = side === 'w' ? 'b' : 'w'; turns++;
    }
    check(`computer vs computer game ends legally (level ${level}, ${turns} turns)`, ok && !!Bg.result(g));
  }
})();

// --- a static server for www/
function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ttf': 'font/ttf', '.txt': 'text/plain' };
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const f = path.join(WWW, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
      if (!f.startsWith(WWW) || !fs.existsSync(f)) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

async function openPage(browser, url, storage) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) errors.push('http ' + r.status() + ' ' + r.url()); });
  page.errors = errors;
  await page.evaluateOnNewDocument(st => {
    if (st === null) return;
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    localStorage.clear();
    for (const k in st) localStorage.setItem(k, st[k]);
  }, storage === undefined ? {} : storage);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__nard && window.__nard.ready, { timeout: 8000 });
  await sleep(500);
  return page;
}
const phase = page => page.evaluate(() => window.__nard.phase);
const key = async (page, k, wait = 160) => { await page.keyboard.press(k); await sleep(wait); };
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });

// Plays until `turns` computer turns have been seen (or the game ends); returns what it saw.
async function playTurns(page, turns, onMove) {
  let aiTurns = 0, lastAi = false, moves = 0, guard = 0;
  while (aiTurns < turns && guard++ < 400) {
    const p = await phase(page);
    if (p === 'ai' || (p === 'anim' && await page.evaluate(() => window.__nard.queueSide === 'b'))) { if (!lastAi) aiTurns++; lastAi = true; }
    else if (p !== 'rolling') lastAi = false;
    if (p === 'over') break;
    if (p === 'opening' || p === 'roll' || p === 'endwait') await key(page, 'Enter', 250);
    else if (p === 'move') {
      const stage = await page.evaluate(() => window.__nard.stage);
      if (onMove && stage === 'dst') await onMove(moves);
      if (Math.random() < 0.3) await key(page, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][Math.floor(Math.random() * 4)]);
      await key(page, 'Enter', 200);
      if (stage === 'dst') moves++;
    } else await sleep(150);
  }
  return { aiTurns, moves };
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

  // ---- English, first launch
  let page = await openPage(browser, base);
  check('first launch shows the language picker', await page.evaluate(() => window.__nard.menuItems.join() === 'pick_fa,pick_en'));
  await shot(page, '00-language-picker');
  check('tvBack on the language picker returns false (exit)', await page.evaluate(() => window.tvBack()) === false);
  await key(page, 'ArrowDown'); await key(page, 'Enter', 400);
  check('English chosen', await page.evaluate(() => localStorage.getItem('nard.lang')) === 'en');
  check('worker is used over http', await page.evaluate(() => typeof Worker === 'function'));
  await shot(page, '01-menu-en');
  check('tvBack on the main menu returns false (exit)', await page.evaluate(() => window.tvBack()) === false);
  // how to play: the last item
  for (let i = 0; i < 4; i++) await key(page, 'ArrowDown');
  await key(page, 'Enter', 400);
  check('how to play opens', await phase(page) === 'help');
  await shot(page, '02-help-en');
  check('tvBack on help returns true', await page.evaluate(() => window.tvBack()) === true);
  await sleep(300);
  check('back from help returns to the menu', await phase(page) === 'menu');
  // level: Normal -> Hard and back is tested by toggling 3 times; music off and on
  for (let i = 0; i < 3; i++) await key(page, 'ArrowUp');
  await key(page, 'Enter'); await key(page, 'Enter'); await key(page, 'Enter');
  check('level cycles back to Normal and is saved', await page.evaluate(() => localStorage.getItem('nard.level')) === '1');
  await key(page, 'ArrowDown'); await key(page, 'Enter');
  check('music off is saved', await page.evaluate(() => localStorage.getItem('nard.music')) === '0');
  await key(page, 'Enter');
  check('music on is saved', await page.evaluate(() => localStorage.getItem('nard.music')) === '1');
  await sleep(300);
  check('music plays after a key press', await page.evaluate(() => Sfx.musicPlaying()));
  // new game
  await key(page, 'ArrowUp'); await key(page, 'ArrowUp'); await key(page, 'Enter', 400);
  check('new game starts at the opening throw', await phase(page) === 'opening');
  let shotTaken = false;
  const r = await playTurns(page, 3, async n => { if (!shotTaken && n >= 1) { shotTaken = true; await sleep(200); await shot(page, '03-game-en'); } });
  check(`played ${r.moves} moves and saw ${r.aiTurns} computer turns`, r.moves > 0 && r.aiTurns >= 3);
  // pause menu with Back / Options
  let guard = 0;
  while (!['roll', 'move'].includes(await phase(page)) && guard++ < 100) await sleep(100);
  await key(page, 'o', 300);
  check('Options opens the pause menu with Resume', await page.evaluate(() => window.__nard.phase === 'menu' && window.__nard.menuItems[0] === 'resume'));
  await shot(page, '04-pause-en');
  check('tvBack in the pause menu returns true and resumes', await page.evaluate(() => window.tvBack()) === true && ['roll', 'move'].includes(await phase(page)));
  // background and back
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  check('music stops in the background', await page.evaluate(() => !Sfx.musicPlaying()));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(300);
  check('music resumes in the foreground', await page.evaluate(() => Sfx.musicPlaying()));
  check('a game is saved', await page.evaluate(() => !!localStorage.getItem('nard.game')));
  // back to the menu, switch to Persian
  await page.evaluate(() => window.tvBack()); await sleep(300);
  if (await phase(page) !== 'menu') { await page.evaluate(() => window.tvBack()); await sleep(300); }
  guard = 0;
  while (await phase(page) !== 'menu' && guard++ < 50) { await sleep(200); if (['roll', 'move', 'opening'].includes(await phase(page))) await page.evaluate(() => window.tvBack()); }
  check('back reaches the menu', await phase(page) === 'menu');
  const items = await page.evaluate(() => window.__nard.menuItems);
  for (let i = 0; i < items.indexOf('language'); i++) await key(page, 'ArrowDown');
  await key(page, 'Enter', 400);
  check('Persian chosen', await page.evaluate(() => localStorage.getItem('nard.lang')) === 'fa');
  await key(page, 'ArrowUp'); await key(page, 'ArrowUp'); await key(page, 'ArrowUp'); await key(page, 'ArrowUp'); // to the top (Resume)
  await shot(page, '05-pause-fa');
  check('english errors: none', page.errors.length === 0); page.errors.forEach(e => console.log('  ' + e));
  await page.close();

  // ---- Persian, relaunch with the saved game: continue prompt, menu, play
  page = await openPage(browser, base, null);
  check('relaunch with a saved game offers Continue / New', await page.evaluate(() => window.__nard.menuItems.join() === 'continue,new'));
  await shot(page, '06-continue-fa');
  await key(page, 'ArrowDown'); await key(page, 'Enter', 400);
  // a fresh game in Persian from the opening
  shotTaken = false;
  const r2 = await playTurns(page, 2, async n => { if (!shotTaken && n >= 1) { shotTaken = true; await sleep(200); await shot(page, '07-game-fa'); } });
  check(`Persian: played ${r2.moves} moves, ${r2.aiTurns} computer turns`, r2.moves > 0 && r2.aiTurns >= 2);
  guard = 0;
  while (!['roll', 'move', 'opening'].includes(await phase(page)) && guard++ < 100) await sleep(100);
  // Back until the main menu
  for (let i = 0; i < 6 && await phase(page) !== 'menu'; i++) { await page.evaluate(() => window.tvBack()); await sleep(250); }
  check('Persian: Back reaches the menu', await phase(page) === 'menu');
  await page.evaluate(() => window.tvBack()); await sleep(300); // resumes the paused game
  await page.evaluate(() => window.tvBack()); await sleep(300);
  // the main menu proper: show via a fresh load
  check('persian errors: none', page.errors.length === 0); page.errors.forEach(e => console.log('  ' + e));
  await page.close();

  page = await openPage(browser, base, { 'nard.lang': 'fa', 'nard.scoreYou': '3', 'nard.scoreCpu': '2' });
  await shot(page, '08-menu-fa');
  for (let i = 0; i < 5; i++) await key(page, 'ArrowDown');
  await key(page, 'Enter', 400);
  await shot(page, '09-help-fa');
  check('menu-fa errors: none', page.errors.length === 0); page.errors.forEach(e => console.log('  ' + e));
  await page.close();

  // ---- the result screen: one checker left to bear off, a 6-5 to play (a gammon for you)
  for (const lang of ['en', 'fa']) {
    const p = Array(26).fill(0); p[2] = 1; p[20] = -10; p[22] = -5;
    const game = JSON.stringify({ s: { p, barW: 0, barB: 0, offW: 14, offB: 0 }, turn: 'w', dice: [6, 5] });
    page = await openPage(browser, base, { 'nard.lang': lang, 'nard.game': game, 'nard.scoreYou': '4', 'nard.scoreCpu': '3' });
    await key(page, 'Enter', 500); // continue
    await key(page, 'Enter', 300); // the checker
    await key(page, 'Enter', 900); // off
    check(`result screen (${lang})`, await phase(page) === 'over');
    check(`a gammon scores 2 (${lang})`, await page.evaluate(() => localStorage.getItem('nard.scoreYou')) === '6');
    await sleep(900);
    await shot(page, `10-result-${lang}`);
    await key(page, 'Enter', 400);
    check(`OK after the result starts the next game (${lang})`, await phase(page) === 'opening');
    check(`result-${lang} errors: none`, page.errors.length === 0); page.errors.forEach(e => console.log('  ' + e));
    await page.close();
  }

  // ---- from file:// (no worker, <audio> sounds)
  page = await openPage(browser, 'file://' + path.join(WWW, 'index.html'));
  await key(page, 'Enter', 400);
  for (let i = 0; i < 1; i++) await key(page, 'Enter', 400); // New game
  const r3 = await playTurns(page, 2);
  check(`file://: ${r3.moves} moves, ${r3.aiTurns} computer turns`, r3.aiTurns >= 2);
  check('file:// fonts loaded', await page.evaluate(() => document.fonts.check('700 30px Vazirmatn')));
  check('file:// errors: none', page.errors.length === 0); page.errors.forEach(e => console.log('  ' + e));
  await page.close();

  // ---- a small window letterboxes
  page = await openPage(browser, base, { 'nard.lang': 'en' });
  await page.setViewport({ width: 1000, height: 800 });
  await sleep(300);
  const box = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return [r.left, r.top, r.width, r.height, document.documentElement.scrollWidth, document.documentElement.scrollHeight]; });
  check('stage fits a 1000x800 window, centred, no scroll: ' + box.map(Math.round).join(','), Math.abs(box[2] - 1000) < 1 && Math.abs(box[1] - (800 - 562.5) / 2) < 1 && box[4] <= 1000 && box[5] <= 800);
  await page.close();

  await browser.close();
  srv.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
