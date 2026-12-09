// Takhte Nard: the game scene, ported from components/GameScene.xml + GameScene.brs (Roku). You play White
// (bone checkers, home bottom right) against the computer (ebony).
//
// Phases: menu, help, opening (each throws one die), roll (your turn, waiting for OK), rolling (dice in the
// air), move (choosing a checker, then where it goes), anim (a checker flying), ai (the computer's turn),
// pass/aipass/endwait (short waits), over (the end-of-game screen).
//
// Input: arrows, Enter (OK); Back through window.tvBack() (also Escape/Backspace for desktop testing);
// MediaPlayPause or p = Play, ContextMenu or o = Options (*), MediaRewind or r = Replay.
(function () {
  'use strict';
  var Bg = window.Bg, Sfx = window.Sfx;
  var stage = document.getElementById('stage');
  var m = {};

  // ---------------------------------------------------------------------------------------------------------
  // small scene-graph helpers: a node is an element placed with a transform, like a Roku Poster/Group

  function Node(el, ox, oy) {
    this.el = el; this.x = 0; this.y = 0; this.s = 1; this.r = 0; this.shown = true;
    if (ox !== undefined) el.style.transformOrigin = ox + 'px ' + oy + 'px';
  }
  Node.prototype.tf = function (x, y, s, r) {
    var t = 'translate(' + x + 'px,' + y + 'px)';
    if (r) t += ' rotate(' + (-r) + 'rad)'; // Roku: positive rotation is counter-clockwise
    if (s !== 1) t += ' scale(' + s + ')';
    return t;
  };
  Node.prototype.upd = function () { this.el.style.transform = this.tf(this.x, this.y, this.s, this.r); return this; };
  Node.prototype.at = function (x, y) { this.x = x; this.y = y; return this.upd(); };
  Node.prototype.scale = function (s) { if (this.s !== s) { this.s = s; this.upd(); } return this; };
  Node.prototype.rot = function (r) { this.r = r; return this.upd(); };
  Node.prototype.show = function (b) { if (this.shown !== b) { this.shown = b; this.el.classList.toggle('hide', !b); } return this; };
  Node.prototype.alpha = function (o) { if (this.o !== o) { this.o = o; this.el.style.opacity = o; } return this; };
  Node.prototype.src = function (u) { if (this.u !== u) { this.u = u; this.el.src = u; } return this; };

  function el(tag, parent, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    (parent.el || parent).appendChild(e);
    return e;
  }
  function group(parent, x, y, ox, oy) { return new Node(el('div', parent, 'n'), ox, oy).at(x || 0, y || 0); }
  function poster(parent, uri, w, h, x, y, ox, oy) {
    var e = el('img', parent, 'n');
    e.alt = '';
    e.draggable = false;
    if (w) { e.style.width = w + 'px'; e.style.height = h + 'px'; }
    var n = new Node(e, ox, oy);
    n.src(uri);
    return n.at(x || 0, y || 0);
  }
  // a Label: { x, y, w, h, size, color, reg (regular weight), align, vc (vertically centred) }
  function label(parent, o) {
    var e = el('div', parent, 'n lbl' + (o.vc ? ' vc' : '') + (o.reg ? ' reg' : ''));
    e.style.width = (o.w || 1920) + 'px';
    if (o.h) e.style.height = o.h + 'px';
    e.style.fontSize = o.size + 'px';
    e.style.color = o.color;
    var inner = o.vc ? el('span', e) : e;
    var n = new Node(e).at(o.x || 0, o.y || 0);
    n.inner = inner;
    n.align = o.align || 'left';
    inner.style.textAlign = n.align;
    return n;
  }
  Node.prototype.text = function (t, dir) {
    var d = dir || (m.lang === 'en' ? 'ltr' : 'rtl');
    if (this.t !== t || this.d !== d) {
      this.t = t; this.d = d;
      this.inner.textContent = t;
      this.inner.dir = d;
    }
    return this;
  };
  Node.prototype.setAlign = function (a) { this.align = a; this.inner.style.textAlign = a; return this; };

  // Roku Timer nodes, pausable while the app is in the background
  var timers = [];
  function Timer(ms, fn, repeat) { this.ms = ms; this.fn = fn; this.repeat = repeat; this.id = null; this.rem = null; timers.push(this); }
  Timer.prototype.run = function (ms) {
    var self = this;
    this.due = Date.now() + ms;
    this.id = setTimeout(function () {
      self.id = null;
      if (self.repeat) self.run(self.ms);
      self.fn();
    }, ms);
  };
  Timer.prototype.start = function () { this.stop(); this.run(this.ms); };
  Timer.prototype.stop = function () { if (this.id !== null) clearTimeout(this.id); this.id = null; this.rem = null; };
  Timer.prototype.pause = function () {
    if (this.id !== null) { clearTimeout(this.id); this.id = null; this.rem = Math.max(0, this.due - Date.now()); }
  };
  Timer.prototype.resume = function () { if (this.rem !== null) { var r = this.rem; this.rem = null; this.run(r); } };

  function rnd(n) { return n === 0 ? Math.random() : 1 + Math.floor(Math.random() * n); } // BrightScript Rnd()
  function img(n) { return 'images/' + n; }

  // the registry section "nard", in localStorage
  var reg = {
    has: function (k) { try { return localStorage.getItem('nard.' + k) !== null; } catch (e) { return false; } },
    read: function (k) { try { return localStorage.getItem('nard.' + k); } catch (e) { return null; } },
    write: function (k, v) { try { localStorage.setItem('nard.' + k, String(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('nard.' + k); } catch (e) {} }
  };
  function regInt(k, def) { var v = reg.read(k); if (v === null) return def; var n = parseInt(v, 10); return isNaN(n) ? 0 : n; }

  // ---------------------------------------------------------------------------------------------------------
  // layout (screen pixels)
  function pointX(i) {
    if (i <= 6) return 1575 - (i - 1) * 110;
    if (i <= 12) return 795 - (i - 7) * 110;
    if (i <= 18) return 245 + (i - 13) * 110;
    return 1025 + (i - 19) * 110;
  }

  // The centre of the k-th checker (0 = the one on the board) of n on a point, the bar (25) or the tray (0).
  function checkerXY(point, k, n, side) {
    var stp;
    if (point === 25) {
      stp = 62;
      if (n > 1 && (n - 1) * stp > 200) stp = 200 / (n - 1);
      return side === 'w' ? [910, 660 + k * stp] : [910, 460 - k * stp];
    }
    if (point === 0) return side === 'w' ? [1690, 941 - k * 19] : [1690, 167 + k * 19];
    stp = 90;
    if (n > 1 && (n - 1) * 90 > 290) stp = 290 / (n - 1);
    if (point <= 12) return [pointX(point), 970 - 47 - k * stp];
    return [pointX(point), 150 + 47 + k * stp];
  }

  // ---------------------------------------------------------------------------------------------------------
  // the scene, back to front (GameScene.xml)

  function buildScene() {
    m.bg = poster(stage, img('bg.jpg'), 1920, 1080);
    m.titleSmall = poster(stage, img('title_small_fa.png'), 560, 120, 680, -8);

    function panel(x, ck) {
      var g = group(stage, x, 10);
      poster(g, img('score_panel.png'), 360, 96);
      var turn = poster(g, img('glow_ring.png'), 130, 130, -8, -17).alpha(0);
      poster(g, img(ck), 66, 66, 24, 15);
      var name = label(g, { x: 100, y: 14, w: 150, h: 40, size: 30, color: '#F3D589', align: 'right' });
      var pips = label(g, { x: 100, y: 54, w: 150, h: 28, size: 19, color: '#C9B98F', reg: true, align: 'right' });
      var score = label(g, { x: 262, y: 14, w: 80, h: 68, size: 46, color: '#FFFFFF', align: 'center', vc: true });
      return { g: g, turn: turn, name: name, pips: pips, score: score };
    }
    var you = panel(150, 'checker_w.png'), cpu = panel(1410, 'checker_b.png');
    m.youTurn = you.turn; m.youName = you.name; m.youPips = you.pips; m.youScore = you.score;
    m.cpuTurn = cpu.turn; m.cpuName = cpu.name; m.cpuPips = cpu.pips; m.cpuScore = cpu.score;
    m.thinking = group(cpu.g, -64, 24).alpha(0);
    m.thinking.el.style.width = '48px'; m.thinking.el.style.height = '48px';
    m.thinkingImg = el('img', m.thinking, 'spinner');
    m.thinkingImg.id = 'thinkingImg';
    m.thinkingImg.src = img('star_gold.png');

    m.board = poster(stage, img('board.jpg'), 1620, 900, 150, 110);
    m.glows = group(stage);
    m.checkers = group(stage);
    m.targets = group(stage);
    m.targets.el.id = 'targets';
    m.focusRing = poster(stage, img('glow_ring.png'), 130, 130).show(false);
    m.focusRing.el.id = 'focusRing';
    m.diceLayer = group(stage);

    m.callout = group(stage, 0, 0, 210, 45).alpha(0);
    m.callout.el.classList.add('callout');
    poster(m.callout, img('callout.png'), 420, 90);
    m.calloutText = label(m.callout, { w: 420, h: 90, size: 40, color: '#F3D589', align: 'center', vc: true });

    m.status = group(stage, 340, 1006);
    poster(m.status, img('status_bar.png'), 1240, 72);
    m.statusFa = label(m.status, { x: 70, y: 0, w: 1100, h: 72, size: 27, color: '#F3D589', align: 'center', vc: true });

    // start menu
    m.menu = group(stage).show(false);
    rect(m.menu, 'rgba(4,10,31,0.902)');
    m.menuMedallion = group(m.menu, 510, 90).alpha(0.22);
    m.menuMedallion.el.style.width = '900px'; m.menuMedallion.el.style.height = '900px';
    m.menuMedallionImg = el('img', m.menuMedallion, 'spinner medal');
    m.menuMedallionImg.id = 'menuMedallionImg';
    m.menuMedallionImg.src = img('medallion.png');
    m.titleBig = poster(m.menu, img('title_big.png'), 1100, 380, 410, 40);
    m.menuButtons = group(m.menu, 680, 420);
    m.menuFooter = label(m.menu, { x: 0, y: 1020, w: 1920, h: 40, size: 18, color: '#8A94B8', reg: true, align: 'center' });

    // how to play
    m.help = group(stage).show(false);
    rect(m.help, 'rgba(4,10,31,0.949)');
    poster(m.help, img('medallion.png'), 700, 700, 1370, 560).alpha(0.12);
    m.helpTitle = poster(m.help, img('title_small_fa.png'), 560, 120, 680, 30);
    m.helpLines = group(m.help, 200, 190);

    // end of a game
    m.result = group(stage).show(false);
    rect(m.result, 'rgba(4,10,31,0.8)');
    m.resultMedallion = group(m.result, 610, 140).alpha(0.5);
    m.resultMedallion.el.style.width = '700px'; m.resultMedallion.el.style.height = '700px';
    m.resultMedallionImg = el('img', m.resultMedallion, 'spinner medal');
    m.resultMedallionImg.id = 'resultMedallionImg';
    m.resultMedallionImg.src = img('medallion.png');
    m.resultFa = label(m.result, { y: 330, w: 1920, h: 130, size: 104, color: '#F3D589', align: 'center', vc: true });
    m.resultEn = label(m.result, { y: 460, w: 1920, h: 50, size: 38, color: '#FFFFFF', align: 'center' });
    m.resultPoints = label(m.result, { y: 530, w: 1920, h: 50, size: 32, color: '#F3D589', reg: true, align: 'center' });
    m.resultScore = label(m.result, { y: 600, w: 1920, h: 60, size: 44, color: '#FFFFFF', align: 'center' });
    var nb = group(m.result, 680, 900);
    poster(nb, img('button_focus.png'), 560, 92);
    m.resultNext = label(nb, { w: 560, h: 92, size: 30, color: '#1A1206', align: 'center', vc: true });

    m.confetti = group(stage);

    // the splash (the Roku manifest's splash_screen_fhd, shown at least 1.2 s)
    m.splash = poster(stage, img('splash.jpg'), 1920, 1080);
    m.splash.el.style.transition = 'opacity 0.4s ease-out';
  }

  function rect(parent, color) {
    var e = el('div', parent, 'n');
    e.style.width = '1920px'; e.style.height = '1080px'; e.style.background = color;
  }

  // The checkers (15 a side), the tray slivers, the flying checker, the point glows and the target marks.
  function buildBoardNodes() {
    m.wPosters = []; m.bPosters = []; m.wOff = []; m.bOff = [];
    for (var i = 0; i <= 14; i++) {
      m.wPosters.push(poster(m.checkers, img('checker_w.png'), 100, 100, 0, 0, 50, 50).show(false));
      m.bPosters.push(poster(m.checkers, img('checker_b.png'), 100, 100, 0, 0, 50, 50).show(false));
      m.wOff.push(poster(m.checkers, img('off_w.png'), 76, 18).show(false));
      m.bOff.push(poster(m.checkers, img('off_b.png'), 76, 18).show(false));
    }
    m.flyer = poster(m.checkers, img('checker_w.png'), 100, 100, 0, 0, 50, 50).show(false);
    m.flyer.el.classList.add('flyer');

    m.glowNodes = [null];
    for (i = 1; i <= 24; i++) {
      var g = i <= 12 ? poster(m.glows, img('glow_up.png'), 110, 380, pointX(i) - 55, 590)
                      : poster(m.glows, img('glow_down.png'), 110, 380, pointX(i) - 55, 150);
      m.glowNodes.push(g.show(false));
    }
    m.barGlow = poster(m.glows, img('glow_tray.png'), 100, 380, 860, 580).show(false);
    m.trayGlow = poster(m.glows, img('glow_tray.png'), 80, 400, 1650, 568).show(false);

    m.targetNodes = [];
    for (i = 0; i <= 7; i++) m.targetNodes.push(poster(m.targets, img('target.png'), 100, 100, 0, 0, 50, 50).show(false));

    m.diceNodes = [];
    for (i = 0; i <= 3; i++) {
      var d = poster(m.diceLayer, img('dice1.png'), 96, 96, 0, 0, 48, 48).show(false);
      d.el.classList.add('die');
      m.diceNodes.push(d);
    }
  }

  // ---------------------------------------------------------------------------------------------------------
  // starting up

  function init() {
    buildScene();
    buildBoardNodes();
    m.level = regInt('level', 1);
    m.musicOn = regInt('music', 1) === 1;
    // 2026-12-07 (owner): the game asks for the language first, so English speakers can play too.
    m.lang = reg.has('lang') ? reg.read('lang') : '';
    m.scoreYou = regInt('scoreYou', 0);
    m.scoreCpu = regInt('scoreCpu', 0);

    m.rollTimer = new Timer(60, onRollTick, true);
    m.aiStepTimer = new Timer(120, onAiStep, false);
    m.endTurnTimer = new Timer(400, onEndTurn, false);
    m.passTimer = new Timer(1600, onPass, false);

    m.s = Bg.newState();
    m.phase = 'menu';
    m.dice = [];
    m.left = [];
    m.history = [];
    render();
    applyLang();
    if (m.lang === '') showLangPicker();
    else if (savedGame() !== null) showResumePrompt();
    else showMenu();
  }

  // ---------------------------------------------------------------------------------------------------------
  // drawing the position

  function render() {
    m.at = { w: {}, b: {} }; // point -> posters on it, bottom to top
    var wi = 0, bi = 0, i, k, n;
    for (i = 1; i <= 24; i++) {
      n = m.s.p[i];
      if (n > 0) for (k = 0; k < n; k++) placeChecker(m.wPosters[wi++], i, k, n, 'w');
      else if (n < 0) for (k = 0; k < -n; k++) placeChecker(m.bPosters[bi++], i, k, -n, 'b');
    }
    for (k = 0; k < m.s.barW; k++) placeChecker(m.wPosters[wi++], 25, k, m.s.barW, 'w');
    for (k = 0; k < m.s.barB; k++) placeChecker(m.bPosters[bi++], 25, k, m.s.barB, 'b');
    while (wi < 15) m.wPosters[wi++].show(false);
    while (bi < 15) m.bPosters[bi++].show(false);
    for (k = 0; k <= 14; k++) {
      placeOff(m.wOff[k], k, k < m.s.offW, 'w');
      placeOff(m.bOff[k], k, k < m.s.offB, 'b');
    }
    updatePips();
  }

  function placeChecker(p, point, k, n, side) {
    var xy = checkerXY(point, k, n, side);
    p.x = xy[0] - 50; p.y = xy[1] - 50; p.s = 1; p.upd().show(true);
    (m.at[side][point] = m.at[side][point] || []).push(p);
  }

  function placeOff(p, k, shown, side) {
    p.show(shown);
    if (shown) { var xy = checkerXY(0, k, 15, side); p.at(xy[0] - 38, xy[1] - 9); }
  }

  function topPoster(side, point) {
    var a = m.at[side][point];
    return a && a.length ? a[a.length - 1] : null;
  }

  // The text in the chosen language.
  function L(fa, en) { return m.lang === 'en' ? en : fa; }
  function faDigits(n) { return String(n).replace(/[0-9]/g, function (c) { return String.fromCharCode(0x06F0 + (+c)); }); }
  function num(n) { return m.lang === 'en' ? String(n) : faDigits(n); }

  // Redraws everything that carries words after the language is chosen or changed.
  function applyLang() {
    document.documentElement.lang = m.lang === 'en' ? 'en' : 'fa';
    if (m.lang === 'en') {
      m.titleSmall.src(img('title_small_en.png'));
      m.helpTitle.src(img('title_small_en.png'));
      m.titleBig.src(img('title_big_en.png'));
      m.board.src(img('board_en.jpg'));
    } else if (m.lang === 'fa') {
      m.titleSmall.src(img('title_small_fa.png'));
      m.helpTitle.src(img('title_small_fa.png'));
      m.titleBig.src(img('title_big_fa.png'));
      m.board.src(img('board.jpg'));
    } else {
      m.titleBig.src(img('title_big.png'));
    }
    m.youName.text(L('شما', 'You'));
    m.cpuName.text(L('رایانه', 'Computer'));
    var align = m.lang === 'en' ? 'left' : 'right';
    [m.youName, m.youPips, m.cpuName, m.cpuPips].forEach(function (n) { n.setAlign(align); });
    if (m.lastStatus) setStatus(m.lastStatus[0], m.lastStatus[1]);
    updatePips();
    updateScores();
  }

  function updatePips() {
    var w = Bg.pipCount(Bg.view(m.s, 'w')), b = Bg.pipCount(Bg.view(m.s, 'b'));
    m.youPips.text(L(faDigits(w) + ' خانه', w + ' pips'));
    m.cpuPips.text(L(faDigits(b) + ' خانه', b + ' pips'));
  }

  function updateScores() {
    m.youScore.text(num(m.scoreYou));
    m.cpuScore.text(num(m.scoreCpu));
  }

  function setStatus(fa, en) {
    m.lastStatus = [fa, en];
    m.statusFa.text(L(fa, en));
  }

  function setTurnGlow(side) {
    m.youTurn.alpha(side === 'w' ? 1 : 0);
    m.cpuTurn.alpha(side === 'b' ? 1 : 0);
  }

  function play(s) { Sfx.play(s); }

  // ---------------------------------------------------------------------------------------------------------
  // dice

  // The dice for `side` (w on the right half, b on the left half); dim the ones already used.
  function showDice(side, dice, used) {
    var i, d;
    for (i = 0; i < 4; i++) { d = m.diceNodes[i]; d.show(false); d.r = 0; }
    if (dice.length === 0) return;
    var cxh = side === 'b' ? 520 : 1300;
    var faces = dice;
    if (dice.length === 2 && dice[0] === dice[1]) faces = [dice[0], dice[0], dice[0], dice[0]];
    var n = faces.length, gap = 140, sc = 1;
    if (n === 4) { gap = 92; sc = 0.82; }
    var x0 = cxh - (n - 1) * gap / 2;
    for (i = 0; i < n; i++) {
      d = m.diceNodes[i];
      d.src(img('dice' + faces[i] + '.png'));
      d.x = x0 + i * gap - 48; d.y = 512; d.s = sc; d.r = 0;
      d.upd().show(true).alpha(1);
    }
    // the used dice: grey out as many of each value as have been played
    used.forEach(function (u) {
      for (var j = 0; j < n; j++) {
        if (faces[j] === u && m.diceNodes[j].o === 1) { m.diceNodes[j].alpha(0.32); break; }
      }
    });
  }

  // The dice still to play are m.left; the rolled pair is m.dice.
  function usedDice() {
    var full = Bg.diceFor(m.dice[0], m.dice[1]), used = [], rest = m.left.slice();
    full.forEach(function (d) {
      var i = rest.indexOf(d);
      if (i >= 0) rest.splice(i, 1); else used.push(d);
    });
    return used;
  }

  function startRoll(side) {
    m.rollSide = side;
    m.rollTicks = 0;
    m.phase = 'rolling';
    m.dice = [rnd(6), rnd(6)];
    play('dice');
    m.rollTimer.start();
  }

  function onRollTick() {
    m.rollTicks++;
    var cxh = m.rollSide === 'b' ? 520 : 1300, i, d;
    for (i = 0; i <= 1; i++) {
      d = m.diceNodes[i];
      d.show(true).alpha(1);
      d.s = 1;
      d.src(img('dice' + rnd(6) + '.png'));
      if (m.rollSide === 'open') {
        // the opening throw: one die each, yours on the right, the computer's on the left
        d.r = (rnd(0) - 0.5) * 1.2;
        d.x = (i === 0 ? 1300 : 520) - 48 + rnd(16) - 8;
        d.y = 512 + rnd(16) - 8;
      } else {
        d.r = (rnd(0) - 0.5) * 1.4;
        d.x = cxh - 70 + i * 140 - 48 + rnd(20) - 10;
        d.y = 512 + rnd(24) - 12;
      }
      d.upd();
    }
    m.diceNodes[2].show(false);
    m.diceNodes[3].show(false);
    if (m.rollTicks >= 11) {
      m.rollTimer.stop();
      onRollDone();
    }
  }

  function onRollDone() {
    if (m.rollSide === 'open') { onOpeningRolled(); return; }
    m.left = Bg.diceFor(m.dice[0], m.dice[1]);
    showDice(m.rollSide, m.dice, []);
    showCallout(rollName(m.dice[0], m.dice[1]), m.rollSide);
    if (m.rollSide === 'w') beginHumanMoves();
    else runAi();
  }

  // The Persian name of a roll, as players call it: «شش و بش», «جفت سه».
  function rollName(a, b) {
    var names = ['', 'یک', 'دو', 'سه', 'چهار', 'بش', 'شش'];
    var namesEn = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
    var pluralEn = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
    if (a === b) return L('جفت ' + names[a], 'Double ' + pluralEn[a]);
    var hi = Math.max(a, b), lo = Math.min(a, b);
    return L(names[hi] + ' و ' + names[lo], namesEn[hi] + '-' + namesEn[lo].toLowerCase());
  }

  function showCallout(text, side) {
    m.calloutText.text(text);
    var x = side === 'b' ? 520 : side === 'open' ? 910 : 1300;
    var co = m.callout;
    co.at(x - 210, 395);
    if (m.calloutAnim) m.calloutAnim.cancel();
    var t07 = co.tf(co.x, co.y, 0.7, 0), t1 = co.tf(co.x, co.y, 1, 0);
    // opacity [0, .12, .75, 1] -> [0, 1, 1, 0]; scale [0, .12, 1] -> [.7, 1, 1]; 1.8 s linear
    m.calloutAnim = co.el.animate([
      { offset: 0, opacity: 0, transform: t07 },
      { offset: 0.12, opacity: 1, transform: t1 },
      { offset: 0.75, opacity: 1, transform: t1 },
      { offset: 1, opacity: 0, transform: t1 }
    ], { duration: 1800, easing: 'linear' });
  }

  // ---------------------------------------------------------------------------------------------------------
  // starting a game

  function newGame() {
    m.s = Bg.newState();
    m.history = [];
    m.dice = [];
    m.left = [];
    reg.del('game');
    render();
    clearMarks();
    showDice('w', [], []);
    hideOverlays();
    m.phase = 'opening';
    setTurnGlow('');
    setStatus('برای پرتاب تاس آغاز بازی OK را بزنید', 'Press OK to throw for who starts');
  }

  function onOpeningRolled() {
    var a = m.dice[0], b = m.dice[1]; // yours, the computer's
    var d0 = m.diceNodes[0], d1 = m.diceNodes[1];
    d0.src(img('dice' + a + '.png')); d1.src(img('dice' + b + '.png'));
    d0.r = 0; d1.r = 0;
    d0.at(1300 - 48, 512); d1.at(520 - 48, 512);
    if (a === b) {
      m.phase = 'opening';
      showCallout(L('مساوی!', 'A tie!'), 'open');
      setStatus('مساوی شد، دوباره OK را بزنید', 'A tie: press OK to throw again');
      return;
    }
    m.dice = [a, b];
    m.left = Bg.diceFor(a, b);
    if (a > b) {
      showCallout(L('شما شروع می‌کنید', 'You start'), 'open');
      showDice('w', m.dice, []);
      beginHumanMoves();
    } else {
      showCallout(L('رایانه شروع می‌کند', 'The computer starts'), 'open');
      setStatus('رایانه شروع می‌کند…', 'The computer starts…');
      saveGame('b');
      showDice('b', m.dice, []);
      setTurnGlow('b');
      m.phase = 'ai';
      thinkingOn();
      runAi();
    }
  }

  // ---------------------------------------------------------------------------------------------------------
  // your turn

  function beginHumanRoll() {
    m.phase = 'roll';
    m.history = [];
    clearMarks();
    setTurnGlow('w');
    showDice('w', [], []);
    saveGame();
    setStatus('نوبت شماست — برای ریختن تاس OK را بزنید', 'Your turn — press OK to roll');
  }

  function beginHumanMoves() {
    setTurnGlow('w');
    saveGame('w', m.dice);
    m.turnStart = Bg.copyState(m.s);
    m.history = [];
    nextHumanStage();
  }

  // After a roll or a move: choose the next checker, or end the turn when no move is left.
  function nextHumanStage() {
    m.legal = Bg.legalSteps(Bg.view(m.s, 'w'), m.left);
    showDice('w', m.dice, usedDice());
    if (m.legal.length === 0) {
      clearMarks();
      if (m.history.length === 0) {
        m.phase = 'pass';
        setStatus('با این تاس حرکتی ممکن نیست', 'No legal move with this roll');
        m.passTimer.start();
      } else {
        m.phase = 'endwait';
        setStatus('حرکت شما تمام شد — Back برای برگرداندن', 'Move done — Back to take it back');
        m.endTurnTimer.start();
      }
      return;
    }
    m.phase = 'move';
    m.stage = 'src';
    m.sel = -1;
    var seen = {};
    m.cands = [];
    m.legal.forEach(function (st) {
      if (!seen[st.from]) { seen[st.from] = true; m.cands.push({ point: st.from }); }
    });
    m.cands.forEach(function (c) { c.xy = sourceXY(c.point); });
    if (m.cands.length === 1 && m.cands[0].point === 25) {
      // a hit checker must come in first: pick it straight away
      m.sel = 25;
      beginTargets();
      return;
    }
    // focus the candidate closest to the last one used, else the rearmost
    m.ci = 0;
    if (m.lastFocus) {
      var best = 1e9;
      for (var i = 0; i < m.cands.length; i++) {
        var dx = m.cands[i].xy[0] - m.lastFocus[0], dy = m.cands[i].xy[1] - m.lastFocus[1], d = dx * dx + dy * dy;
        if (d < best) { best = d; m.ci = i; }
      }
    }
    if (m.s.barW > 0) setStatus('اول مهرهٔ زده‌شده را وارد کنید', 'Bring your hit checker back in first');
    else setStatus('مهره‌ای را انتخاب کنید و OK بزنید', 'Choose a checker with the arrows, then press OK');
    drawMarks();
  }

  function sourceXY(point) {
    var a = m.at.w[point], n = a ? a.length : 1;
    return checkerXY(point, n - 1, n, 'w');
  }

  // Where the selected checker can go: one die, or several dice by the same checker (a combined move).
  function beginTargets() {
    m.stage = 'dst';
    m.cands = [];
    var seen = {}, v = Bg.view(m.s, 'w');
    // breadth first over the dice: each target keeps the shortest path to it;
    // smaller dice first, so a checker that either die could bear off uses the smaller one
    var dice = m.left.slice().sort(function (a, b) { return a - b; });
    var frontier = [{ v: v, left: dice, path: [], at: m.sel }];
    while (frontier.length > 0) {
      var nextF = [];
      frontier.forEach(function (f) {
        Bg.legalSteps(f.v, f.left).forEach(function (st) {
          if (st.from === f.at) {
            var np = f.path.concat([st]);
            if (!seen[st.to]) {
              seen[st.to] = true;
              m.cands.push({ point: st.to, path: np });
              if (st.to !== 0) nextF.push({ v: Bg.apply(f.v, st.from, st.to), left: Bg.removeDie(f.left, st.die), path: np, at: st.to });
            }
          }
        });
      });
      frontier = nextF;
    }
    m.cands.forEach(function (c) { c.xy = landingXY(c.point); });
    m.ci = 0;
    setStatus('جای مهره را انتخاب کنید — Back برای انتخاب دوباره', 'Choose where it goes, then OK — Back to pick another');
    drawMarks();
  }

  function landingXY(point) {
    if (point === 0) return [1690, 760];
    var a = m.at.w[point], n = a ? a.length : 0;
    return checkerXY(point, n, n + 1, 'w');
  }

  // The glows: every candidate softly, the focused one brightly with a pulsing ring.
  function drawMarks() {
    clearMarks();
    if (m.phase !== 'move') return;
    var i, g, c, top, t;
    if (m.stage === 'src') {
      for (i = 0; i < m.cands.length; i++) {
        g = glowFor(m.cands[i].point);
        if (g) g.show(true).alpha(i === m.ci ? 0.75 : 0.22);
      }
      c = m.cands[m.ci];
      m.focusRing.at(c.xy[0] - 65, c.xy[1] - 65).show(true);
      top = topPoster('w', c.point);
      if (top) top.scale(1.1);
    } else {
      // the chosen checker stays lifted and ringed
      top = topPoster('w', m.sel);
      if (top) {
        top.scale(1.1);
        var xy = sourceXY(m.sel);
        m.focusRing.at(xy[0] - 65, xy[1] - 65).show(true);
      }
      for (i = 0; i < m.cands.length; i++) {
        c = m.cands[i];
        t = m.targetNodes[i];
        t.x = c.xy[0] - 50; t.y = c.xy[1] - 50;
        t.show(true);
        if (i === m.ci) {
          t.s = 1.3; t.upd().alpha(1);
          g = glowFor(c.point);
          if (g) g.show(true).alpha(0.6);
        } else {
          t.s = 0.85; t.upd().alpha(0.5);
        }
      }
    }
  }

  function glowFor(point) {
    if (point === 0) return m.trayGlow;
    if (point === 25) return m.barGlow;
    return m.glowNodes[point];
  }

  function clearMarks() {
    for (var i = 1; i <= 24; i++) m.glowNodes[i].show(false);
    m.barGlow.show(false);
    m.trayGlow.show(false);
    m.targetNodes.forEach(function (t) { t.show(false); });
    m.focusRing.show(false);
    m.wPosters.forEach(function (p) { p.scale(1); });
  }

  // Arrow keys move between candidates by where they are on the screen (so Left is always left, in both
  // languages).
  function moveFocus(key) {
    if (m.cands.length === 0) return;
    var cur = m.cands[m.ci].xy, best = -1, bestScore = 1e9;
    for (var i = 0; i < m.cands.length; i++) {
      if (i === m.ci) continue;
      var xy = m.cands[i].xy, dx = xy[0] - cur[0], dy = xy[1] - cur[1], ok = false;
      if (key === 'left') ok = dx < -10;
      else if (key === 'right') ok = dx > 10;
      else if (key === 'up') ok = dy < -60;
      else if (key === 'down') ok = dy > 60;
      if (ok) {
        var score = (key === 'left' || key === 'right') ? Math.abs(dx) + Math.abs(dy) * 3 : Math.abs(dy) + Math.abs(dx) * 1.5;
        if (score < bestScore) { bestScore = score; best = i; }
      }
    }
    if (best >= 0) {
      m.ci = best;
      play('tick');
      drawMarks();
    }
  }

  function onOkMove() {
    var c = m.cands[m.ci];
    if (m.stage === 'src') {
      m.sel = c.point;
      m.lastFocus = c.xy;
      beginTargets();
      return;
    }
    // play the chosen path, step by step
    m.history.push({ s: Bg.copyState(m.s), left: m.left });
    clearMarks();
    m.queue = c.path.slice();
    m.queueSide = 'w';
    m.lastFocus = c.xy;
    m.phase = 'anim';
    playNextQueued();
  }

  function onBackMove() {
    if (m.stage === 'dst' && !(m.s.barW > 0)) { nextHumanStage(); return; }
    if (m.history.length > 0) { undoStep(); return; }
    showMenu();
  }

  function undoStep() {
    m.endTurnTimer.stop();
    var h = m.history.pop();
    m.s = h.s;
    m.left = h.left;
    render();
    play('tick');
    nextHumanStage();
  }

  function onEndTurn() {
    if (m.phase !== 'endwait') return;
    if (checkGameOver()) return;
    beginAiTurn();
  }

  function onPass() {
    if (m.phase === 'pass') beginAiTurn();
    else if (m.phase === 'aipass') beginHumanRoll();
  }

  // ---------------------------------------------------------------------------------------------------------
  // moving a checker (yours or the computer's), with the flight animation (0.32 s, inOutCubic, lifted 40 px
  // and grown to 1.18 half way)

  function playNextQueued() {
    if (m.queue.length === 0) { onQueueDone(); return; }
    var st = m.queue.shift(), side = m.queueSide;
    var from = Bg.boardPoint(st.from, side), dest = Bg.boardPoint(st.to, side);
    m.flyStep = st;
    var top = topPoster(side, from);
    if (!top) { applyQueued(); return; }
    var start = [top.x, top.y];
    top.show(false);
    // where it lands: on top of what is there now (an opposing blot is about to be hit, so it lands on the point)
    var endXY;
    if (dest === 0) endXY = checkerXY(0, side === 'b' ? m.s.offB : m.s.offW, 15, side);
    else {
      var a = m.at[side][dest], n = a ? a.length : 0;
      endXY = checkerXY(dest, n, n + 1, side);
    }
    var end = [endXY[0] - 50, endXY[1] - 50];
    var mid = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2 - 40];
    var f = m.flyer;
    f.src(img(side === 'w' ? 'checker_w.png' : 'checker_b.png'));
    f.s = 1; f.at(end[0], end[1]).show(true);
    var anim = f.el.animate([
      { transform: f.tf(start[0], start[1], 1, 0) },
      { transform: f.tf(mid[0], mid[1], 1.18, 0) },
      { transform: f.tf(end[0], end[1], 1, 0) }
    ], { duration: 320, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
    m.moveAnim = anim;
    anim.onfinish = function () {
      if (m.moveAnim !== anim) return;
      m.moveAnim = null;
      if (m.flyer.shown) { m.flyer.show(false); applyQueued(); }
    };
  }

  function applyQueued() {
    var st = m.flyStep, side = m.queueSide, v = Bg.view(m.s, side), hitBefore = v.oppBar;
    v = Bg.apply(v, st.from, st.to);
    m.s = Bg.fromView(v, side);
    if (side === 'w') m.left = Bg.removeDie(m.left, st.die);
    else m.aiLeft = Bg.removeDie(m.aiLeft, st.die);
    render();
    play(v.oppBar > hitBefore ? 'hit' : 'clack');
    if (side === 'w') {
      showDice('w', m.dice, usedDice());
      playNextQueued();
    } else {
      showDice('b', m.dice, aiUsed());
      m.aiStepTimer.start(); // a breath between the computer's steps
    }
  }

  function onQueueDone() {
    if (m.queueSide === 'w') {
      if (Bg.result(m.s)) { checkGameOver(); return; }
      nextHumanStage();
    } else {
      if (checkGameOver()) return;
      beginHumanRoll();
    }
  }

  // ---------------------------------------------------------------------------------------------------------
  // the computer's turn (worked out in a Web Worker, the Roku AiTask; on the page if workers are unavailable)

  var worker = null, aiSeq = 0, aiPending = null;
  try {
    worker = new Worker('js/ai-worker.js');
    worker.onmessage = function (e) { if (aiPending && e.data.id === aiPending.id) aiDone(e.data.path); };
    worker.onerror = function (e) {
      if (e && e.preventDefault) e.preventDefault();
      worker = null;
      if (aiPending) aiLocal(aiPending);
    };
  } catch (e) { worker = null; }

  function aiLocal(req) {
    setTimeout(function () {
      if (aiPending !== req) return;
      aiDone(Bg.chooseMove(req.board, 'b', req.dice, req.level));
    }, 0);
  }

  function runAi() {
    var req = { id: ++aiSeq, board: Bg.copyState(m.s), dice: m.left.slice(), level: m.level };
    aiPending = req;
    if (worker) {
      try { worker.postMessage(req); return; } catch (e) { worker = null; }
    }
    aiLocal(req);
  }

  var aiHeld = null; // a result that arrived while the app was in the background
  function aiDone(path) {
    aiPending = null;
    if (document.hidden) { aiHeld = path; return; }
    onAiPath(path);
  }

  function beginAiTurn() {
    saveGame('b');
    clearMarks();
    setTurnGlow('b');
    thinkingOn();
    setStatus('نوبت رایانه…', "The computer's turn…");
    m.phase = 'ai';
    startRoll('b');
  }

  function thinkingOn() { m.thinking.alpha(1); m.thinkingImg.classList.add('on'); }
  function thinkingOff() { m.thinking.alpha(0); m.thinkingImg.classList.remove('on'); }

  function onAiPath(path) {
    if (m.phase !== 'ai' && m.phase !== 'rolling') return;
    thinkingOff();
    m.aiLeft = m.left.slice();
    if (!path || path.length === 0) {
      m.phase = 'aipass';
      setStatus('رایانه حرکتی ندارد', 'The computer has no legal move');
      m.passTimer.start();
      return;
    }
    setStatus('رایانه بازی می‌کند…', 'The computer is moving…');
    m.queue = path.slice();
    m.queueSide = 'b';
    m.phase = 'anim';
    m.aiStepTimer.start();
  }

  function onAiStep() {
    if (m.queueSide === 'b' && m.phase === 'anim') playNextQueued();
  }

  function aiUsed() {
    var saved = m.left;
    m.left = m.aiLeft;
    var u = usedDice();
    m.left = saved;
    return u;
  }

  // ---------------------------------------------------------------------------------------------------------
  // the end of a game

  function checkGameOver() {
    var r = Bg.result(m.s);
    if (!r) return false;
    m.phase = 'over';
    clearMarks();
    showDice('w', [], []);
    setTurnGlow('');
    thinkingOff();
    reg.del('game');
    if (r.winner === 'w') {
      m.scoreYou += r.points;
      reg.write('scoreYou', m.scoreYou);
      m.resultFa.text(L('بردید!', 'You win!'));
      play('win');
      startConfetti();
    } else {
      m.scoreCpu += r.points;
      reg.write('scoreCpu', m.scoreCpu);
      m.resultFa.text(L('رایانه برد', 'The computer wins'));
      play('lose');
    }
    m.resultEn.text('');
    var kind = 'برد ساده — ۱ امتیاز', kindEn = 'Single game: 1 point';
    if (r.points === 2) { kind = 'مارس! — ۲ امتیاز'; kindEn = 'Gammon! 2 points'; }
    else if (r.points === 3) { kind = 'مارس سه‌برابر! — ۳ امتیاز'; kindEn = 'Backgammon! 3 points'; }
    m.resultPoints.text(L(kind, kindEn));
    m.resultScore.text(L('شما ' + faDigits(m.scoreYou) + '   —   ' + faDigits(m.scoreCpu) + ' رایانه',
      'You ' + m.scoreYou + '   —   ' + m.scoreCpu + ' Computer'));
    m.resultNext.text(L('OK: بازی بعد', 'OK: next game'));
    updateScores();
    m.result.show(true);
    m.resultMedallionImg.classList.add('on');
    setStatus('برای بازی بعد OK را بزنید', 'Press OK for the next game');
    return true;
  }

  // Gold stars and pomegranate petals falling over the board (4 s).
  function startConfetti() {
    clearConfetti();
    var uris = ['star_gold.png', 'star_turq.png', 'petal.png'];
    for (var i = 0; i <= 39; i++) {
      var p = poster(m.confetti, img(uris[i % 3]), 0, 0, 0, 0, 20, 20);
      p.el.classList.add('cf');
      var x = rnd(1880), y0 = -60 - rnd(500), drift = rnd(240) - 120, y1 = 1120 + rnd(200), r1 = (rnd(0) - 0.5) * 12;
      p.at(x + drift, y1);
      p.el.animate([{ transform: p.tf(x, y0, 1, 0) }, { transform: p.tf(x + drift, y1, 1, r1) }], { duration: 4000, easing: 'linear' });
    }
  }
  function clearConfetti() { m.confetti.el.textContent = ''; }

  function afterGameOver() {
    m.result.show(false);
    m.resultMedallionImg.classList.remove('on');
    clearConfetti();
    newGame(); // 2026-12-09 (owner): no ads for now; this was the ad break between games
  }

  // ---------------------------------------------------------------------------------------------------------
  // saving and continuing

  // 2026-12-08 (owner): the game is saved at every turn, with whose turn it is and the dice you are moving,
  // so leaving the app and coming back picks up exactly there.
  function saveGame(turn, dice) {
    var rec = { s: m.s, turn: turn || 'w' };
    if (dice) rec.dice = dice;
    reg.write('game', JSON.stringify(rec));
  }

  // { s, turn, dice? } or null; an older save holds only the board
  function savedGame() {
    if (!reg.has('game')) return null;
    var rec;
    try { rec = JSON.parse(reg.read('game')); } catch (e) { return null; }
    if (!rec) return null;
    if (!rec.s && rec.p) rec = { s: rec, turn: 'w' };
    if (!rec.s || !rec.s.p || rec.s.p.length !== 26) return null;
    if (!rec.turn) rec.turn = 'w';
    return rec;
  }

  function continueSaved() {
    var rec = savedGame();
    hideOverlays();
    if (!rec) { newGame(); return; }
    m.s = rec.s;
    m.history = [];
    render();
    updatePips();
    if (rec.turn === 'b') beginAiTurn();
    else if (rec.dice && rec.dice.length === 2) {
      m.dice = [rec.dice[0], rec.dice[1]];
      m.left = Bg.diceFor(m.dice[0], m.dice[1]);
      showDice('w', m.dice, []);
      beginHumanMoves();
    } else beginHumanRoll();
  }

  // On launch with an unfinished game: continue it or start a new one.
  function showResumePrompt() {
    m.prevPhase = 'menu';
    m.phase = 'menu';
    showMenuLayer();
    m.menuItems = ['continue', 'new'];
    m.menuFocus = 0;
    drawMenu();
    m.menuFooter.text(L('یک بازی نیمه‌تمام دارید — ادامه می‌دهید یا بازی تازه؟', 'You have an unfinished game. Continue it, or start a new one?'));
    if (m.musicOn) Sfx.setMusic(true);
  }

  // ---------------------------------------------------------------------------------------------------------
  // menu and help

  function showMenuLayer() {
    m.menu.show(true);
    m.menuMedallionImg.classList.add('on');
  }

  function menuItemsFor(prev) {
    var items = [];
    if (prev !== 'menu' && prev !== 'over' && prev !== 'ad') items.push('resume');
    else if (savedGame() !== null) items.push('continue');
    return items.concat(['new', 'level', 'music', 'language', 'help']);
  }

  function showMenu() {
    m.prevPhase = m.phase;
    m.phase = 'menu';
    showMenuLayer();
    m.menuItems = menuItemsFor(m.prevPhase);
    m.menuFocus = 0;
    drawMenu();
    if (m.lang === 'en') {
      m.menuFooter.text('Score: you ' + m.scoreYou + '  ·  computer ' + m.scoreCpu + '      ·      Back: exit');
    } else {
      m.menuFooter.text('امتیاز شما ' + faDigits(m.scoreYou) + '  ·  رایانه ' + faDigits(m.scoreCpu) + '      ·      Back: خروج');
    }
    if (m.musicOn) Sfx.setMusic(true);
  }

  function drawMenu() {
    m.menuButtons.el.textContent = '';
    var levelsFa = ['آسان', 'متوسط', 'سخت'], levelsEn = ['Easy', 'Normal', 'Hard'];
    for (var i = 0; i < m.menuItems.length; i++) {
      var it = m.menuItems[i], fa = '', en = '';
      if (it === 'resume') { fa = 'ادامهٔ بازی'; en = 'Resume'; }
      else if (it === 'continue') { fa = 'ادامهٔ بازی قبلی'; en = 'Continue last game'; }
      else if (it === 'new') { fa = 'بازی تازه'; en = 'New game'; }
      else if (it === 'level') { fa = 'سطح: ' + levelsFa[m.level]; en = 'Level: ' + levelsEn[m.level]; }
      else if (it === 'music') { fa = m.musicOn ? 'موسیقی: روشن' : 'موسیقی: خاموش'; en = m.musicOn ? 'Music: on' : 'Music: off'; }
      else if (it === 'help') { fa = 'راهنمای بازی'; en = 'How to play'; }
      else if (it === 'language') { fa = 'زبان: فارسی'; en = 'Language: English'; }
      var focused = i === m.menuFocus;
      var g = group(m.menuButtons, 0, i * 98, 280, 42);
      if (focused) g.scale(1.06);
      poster(g, img(focused ? 'button_focus.png' : 'button.png'), 560, 84);
      var lf = label(g, { w: 560, h: 84, size: 32, color: focused ? '#1A1206' : '#F3D589', align: 'center', vc: true });
      if (it === 'pick_fa') lf.text('فارسی', 'rtl'); // each language names itself
      else if (it === 'pick_en') lf.text('English', 'ltr');
      else lf.text(L(fa, en));
    }
  }

  function menuOk() {
    var it = m.menuItems[m.menuFocus];
    if (it === 'resume') {
      hideOverlays();
      m.phase = m.prevPhase;
      if (m.phase === 'move') drawMarks();
    } else if (it === 'continue') {
      continueSaved();
    } else if (it === 'new') {
      hideOverlays();
      newGame();
    } else if (it === 'level') {
      m.level = (m.level + 1) % 3;
      reg.write('level', m.level);
      drawMenu();
    } else if (it === 'music') {
      m.musicOn = !m.musicOn;
      reg.write('music', m.musicOn ? 1 : 0);
      Sfx.setMusic(m.musicOn);
      drawMenu();
    } else if (it === 'help') {
      showHelp();
    } else if (it === 'language') {
      setLang(m.lang === 'en' ? 'fa' : 'en');
      showMenuKeepPrev();
      m.menuFocus = m.menuItems.length - 2;
      drawMenu();
    } else if (it === 'pick_fa' || it === 'pick_en') {
      setLang(it === 'pick_fa' ? 'fa' : 'en');
      m.phase = 'menu';
      if (savedGame() !== null) showResumePrompt(); else showMenu();
    }
  }

  function setLang(lang) {
    m.lang = lang;
    reg.write('lang', lang);
    applyLang();
  }

  // First launch: the two languages, each written in itself.
  function showLangPicker() {
    m.prevPhase = 'menu';
    m.phase = 'menu';
    showMenuLayer();
    m.menuItems = ['pick_fa', 'pick_en'];
    m.menuFocus = 0;
    drawMenu();
    // Persian on the left, English on the right, as on Roku
    m.menuFooter.text('⁧زبان را انتخاب کنید⁩      ·      Choose your language', 'ltr');
  }

  function hideOverlays() {
    m.menu.show(false);
    m.menuMedallionImg.classList.remove('on');
    m.help.show(false);
    m.result.show(false);
  }

  function showHelp() {
    m.phase = 'help';
    m.menu.show(false);
    m.menuMedallionImg.classList.remove('on');
    m.help.show(true);
    m.helpLines.el.textContent = '';
    var lines = [
      ['راهنمای بازی', 'How to play', true],
      ['شما با مهره‌های استخوانی بازی می‌کنید و رایانه با مهره‌های آبنوسی.', 'You play the bone checkers; the computer plays the ebony ones.', false],
      ['همهٔ مهره‌ها را به خانهٔ خود (پایین راست) ببرید و از صفحه بیرون ببرید.', 'Bring all fifteen home (bottom right), then bear them off.', false],
      ['OK تاس را می‌ریزد. با پیکان‌ها مهره را انتخاب کنید و OK بزنید.', 'OK rolls. Pick a checker with the arrows and press OK.', false],
      ['ستاره‌های طلایی جاهای مجاز را نشان می‌دهند؛ دورتر یعنی هر دو تاس.', 'Gold stars show where it may go; the far ones use both dice.', false],
      ['Back حرکت را برمی‌گرداند. مهرهٔ تنها را می‌شود زد.', 'Back takes a move back. A lone checker can be hit.', false],
      ['مارس (هیچ مهره‌ای بیرون نرفته) دو امتیاز دارد.', 'A gammon (none borne off) is worth two points.', false],
      ['OK یا Back برای بازگشت', 'OK or Back to return', true]
    ];
    var y = 0;
    lines.forEach(function (ln) {
      var lf = label(m.helpLines, { x: 0, y: y, w: 1520, size: ln[2] ? 38 : 32, color: ln[2] ? '#F3D589' : '#E6DFC8', align: m.lang === 'en' ? 'left' : 'right' });
      lf.text(L(ln[0], ln[1]));
      y += 88;
    });
  }

  // Back from help returns to the menu as it was (keeping Resume if a game was paused).
  function showMenuKeepPrev() {
    var prev = m.prevPhase;
    showMenu();
    m.prevPhase = prev;
    m.menuItems = menuItemsFor(prev);
    m.menuFocus = m.menuItems.length - 1;
    drawMenu();
  }

  // ---------------------------------------------------------------------------------------------------------
  // keys (Roku's onKeyEvent)

  function onKeyEvent(key) {
    if (m.phase === 'ad') return true;
    if (m.phase === 'menu') {
      if (key === 'up' && m.menuFocus > 0) {
        m.menuFocus--;
        play('tick');
        drawMenu();
      } else if (key === 'down' && m.menuFocus < m.menuItems.length - 1) {
        m.menuFocus++;
        play('tick');
        drawMenu();
      } else if (key === 'OK') {
        menuOk();
      } else if (key === 'back') {
        if (isPauseMenu()) {
          // Back in the pause menu returns to the game
          m.menuFocus = 0;
          menuOk();
        } else {
          return false; // exit the app
        }
      }
      return true;
    }
    if (m.phase === 'help') {
      if (key === 'OK' || key === 'back') {
        m.help.show(false);
        showMenuKeepPrev();
      }
      return true;
    }
    if (m.phase === 'over') {
      if (key === 'OK') afterGameOver();
      else if (key === 'back') {
        m.result.show(false);
        m.resultMedallionImg.classList.remove('on');
        showMenu();
      }
      return true;
    }
    if (key === 'options' && (m.phase === 'roll' || m.phase === 'move' || m.phase === 'opening')) {
      showMenu();
      return true;
    }
    if (m.phase === 'opening') {
      if (key === 'OK') startRoll('open');
      else if (key === 'back') showMenu();
      return true;
    }
    if (m.phase === 'roll') {
      if (key === 'OK' || key === 'play') {
        clearMarks();
        startRoll('w');
      } else if (key === 'back') showMenu();
      return true;
    }
    if (m.phase === 'move') {
      if (key === 'left' || key === 'right' || key === 'up' || key === 'down') moveFocus(key);
      else if (key === 'OK') onOkMove();
      else if (key === 'back') onBackMove();
      return true;
    }
    if (m.phase === 'endwait') {
      if (key === 'back' && m.history.length > 0) undoStep();
      else if (key === 'OK') {
        m.endTurnTimer.stop();
        onEndTurn();
      }
      return true;
    }
    // rolling, anim, ai, pass: wait
    return true;
  }

  function isPauseMenu() {
    return m.prevPhase !== 'menu' && m.prevPhase !== 'over' && m.prevPhase !== 'ad' && m.menuItems[0] === 'resume';
  }

  var KEYS = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Up: 'up', Down: 'down', Left: 'left', Right: 'right',
    Enter: 'OK', NumpadEnter: 'OK', Select: 'OK', ' ': 'OK',
    Escape: 'back', Backspace: 'back', GoBack: 'back', BrowserBack: 'back',
    MediaPlayPause: 'play', p: 'play', P: 'play',
    ContextMenu: 'options', o: 'options', O: 'options',
    MediaRewind: 'replay', r: 'replay', R: 'replay'
  };

  // The Android wrapper calls this for the remote's Back button: true = the game used it, false = the user is
  // on the main menu (or the language/continue screen) and the app should close.
  window.tvBack = function () {
    Sfx.unlock();
    if (!m.ready) return true;
    return onKeyEvent('back') !== false;
  };

  document.addEventListener('keydown', function (e) {
    var key = KEYS[e.key];
    if (!key && e.keyCode === 13) key = 'OK';
    if (!key) return;
    e.preventDefault();
    Sfx.unlock();
    if (!m.ready) return;
    var arrow = key === 'up' || key === 'down' || key === 'left' || key === 'right';
    if (e.repeat && !arrow) return;
    if (key === 'back') { window.tvBack(); return; }
    onKeyEvent(key);
  }, true);

  // In the background (WebView.onPause): silence, and hold the timers and animations; resume on return.
  var heldAnims = [];
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      timers.forEach(function (t) { t.pause(); });
      heldAnims = [];
      if (document.getAnimations) {
        document.getAnimations().forEach(function (a) {
          if (a.playState === 'running') { a.pause(); heldAnims.push(a); }
        });
      }
      Sfx.setHidden(true);
    } else {
      Sfx.setHidden(false);
      heldAnims.forEach(function (a) { try { a.play(); } catch (e) {} });
      heldAnims = [];
      timers.forEach(function (t) { t.resume(); });
      if (aiHeld) { var p = aiHeld; aiHeld = null; onAiPath(p); }
    }
  });

  // ---------------------------------------------------------------------------------------------------------
  // the stage: 1920x1080, scaled to fit, centred, black bars

  function fit() {
    // the TV app's window can change size just after start (system bars hiding), so measure the real box
    var el = document.documentElement;
    var w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight, s = Math.min(w / 1920, h / 1080);
    stage.style.transform = 'translate(' + Math.round((w - 1920 * s) / 2) + 'px,' + Math.round((h - 1080 * s) / 2) + 'px) scale(' + s + ')';
  }
  window.addEventListener('resize', fit);
  document.addEventListener('visibilitychange', fit);
  fit();
  [100, 400, 1000, 2500].forEach(function (t) { setTimeout(fit, t); });

  init();

  // show the stage once the fonts and the first pictures are in (at most 3 s), the splash for at least 1.2 s
  var t0 = Date.now();
  var waits = [];
  if (document.fonts && document.fonts.load) {
    waits.push(document.fonts.load('700 30px Vazirmatn', 'آب'), document.fonts.load('400 30px Vazirmatn', 'آب'));
  }
  Array.prototype.forEach.call(stage.querySelectorAll('img'), function (i) {
    if (!i.complete) waits.push(new Promise(function (res) { i.onload = i.onerror = res; }));
  });
  var shown = false;
  function reveal() {
    if (shown) return;
    shown = true;
    stage.classList.add('ready');
    setTimeout(function () {
      m.ready = true;
      m.splash.alpha(0);
      setTimeout(function () { m.splash.show(false); }, 450);
    }, Math.max(0, 1200 - (Date.now() - t0)));
  }
  Promise.all(waits.map(function (p) { return p.catch ? p.catch(function () {}) : p; })).then(reveal, reveal);
  setTimeout(reveal, 3000);

  // for the automated tests
  window.__nard = m;
})();
