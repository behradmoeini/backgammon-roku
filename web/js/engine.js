// Backgammon (Takhte Nard) rules and the computer player: a line-by-line port of source/Engine.brs.
// Loaded by the page (window.Bg) and by js/ai-worker.js (self.Bg).
//
// A state is seen from White, the human: p[1..24], positive = White checkers, negative = Black.
// White moves 24 -> 1 and bears off below point 1; Black moves 1 -> 24.
//   state = { p: [0..25], barW, barB, offW, offB }
// The rules are written once for "the side to move", on a VIEW turned to that side:
//   view = { q: [0..25], bar, oppBar, off, oppOff }
// A step moves one checker by one die: { from, to, die }; from 25 = from the bar, to 0 = borne off.
(function (root) {
  'use strict';

  function newState() {
    var p = [];
    for (var i = 0; i <= 25; i++) p.push(0);
    p[24] = 2; p[13] = 5; p[8] = 3; p[6] = 5;
    p[1] = -2; p[12] = -5; p[17] = -3; p[19] = -5;
    return { p: p, barW: 0, barB: 0, offW: 0, offB: 0 };
  }

  function copyState(s) {
    return { p: s.p.slice(), barW: s.barW, barB: s.barB, offW: s.offW, offB: s.offB };
  }

  function view(s, side) {
    var q = [], i;
    for (i = 0; i <= 25; i++) q.push(0);
    if (side === 'w') {
      for (i = 1; i <= 24; i++) q[i] = s.p[i];
      return { q: q, bar: s.barW, oppBar: s.barB, off: s.offW, oppOff: s.offB };
    }
    for (i = 1; i <= 24; i++) q[i] = -s.p[25 - i];
    return { q: q, bar: s.barB, oppBar: s.barW, off: s.offB, oppOff: s.offW };
  }

  function fromView(v, side) {
    var p = [], i;
    for (i = 0; i <= 25; i++) p.push(0);
    if (side === 'w') {
      for (i = 1; i <= 24; i++) p[i] = v.q[i];
      return { p: p, barW: v.bar, barB: v.oppBar, offW: v.off, offB: v.oppOff };
    }
    for (i = 1; i <= 24; i++) p[25 - i] = -v.q[i];
    return { p: p, barW: v.oppBar, barB: v.bar, offW: v.oppOff, offB: v.off };
  }

  // A point of the mover's view as a board point of the stored state (25/0 stay bar/off).
  function boardPoint(i, side) {
    if (side === 'w' || i === 0 || i === 25) return i;
    return 25 - i;
  }

  function copyView(v) {
    return { q: v.q.slice(), bar: v.bar, oppBar: v.oppBar, off: v.off, oppOff: v.oppOff };
  }

  // Where a checker on `from` lands with die d, or -1 if that step is not allowed.
  function stepTo(v, from, d) {
    var q = v.q, dest, i;
    if (v.bar > 0) {
      if (from !== 25) return -1;
      dest = 25 - d;
      return q[dest] >= -1 ? dest : -1;
    }
    if (from < 1 || from > 24) return -1;
    if (q[from] <= 0) return -1;
    dest = from - d;
    if (dest >= 1) return q[dest] >= -1 ? dest : -1;
    // bearing off: every checker must be home (points 1..6)
    for (i = 7; i <= 24; i++) if (q[i] > 0) return -1;
    if (dest === 0) return 0;
    // a die larger than needed may bear off only the rearmost checker
    for (i = from + 1; i <= 6; i++) if (q[i] > 0) return -1;
    return 0;
  }

  function apply(v, from, dest) {
    var n = copyView(v);
    if (from === 25) n.bar -= 1; else n.q[from] -= 1;
    if (dest === 0) n.off += 1;
    else if (n.q[dest] === -1) { n.q[dest] = 1; n.oppBar += 1; }
    else n.q[dest] += 1;
    return n;
  }

  function sources(v) {
    if (v.bar > 0) return [25];
    var out = [];
    for (var i = 24; i >= 1; i--) if (v.q[i] > 0) out.push(i);
    return out;
  }

  function key(v) {
    var k = '';
    for (var i = 1; i <= 24; i++) k += String.fromCharCode(80 + v.q[i]);
    return k + String.fromCharCode(80 + v.bar) + String.fromCharCode(80 + v.oppBar) + String.fromCharCode(80 + v.off);
  }

  function diceKey(dice) { return dice.join(''); }

  function removeDie(dice, d) {
    var out = [], removed = false;
    for (var i = 0; i < dice.length; i++) {
      if (!removed && dice[i] === d) removed = true; else out.push(dice[i]);
    }
    return out;
  }

  // The dice to play for a roll: four of a kind for doubles.
  function diceFor(d1, d2) { return d1 === d2 ? [d1, d1, d1, d1] : [d1, d2]; }

  // How many of the dice can be played from here, at most.
  function maxDepth(v, dice, memo) {
    if (dice.length === 0) return 0;
    var k = key(v) + '|' + diceKey(dice);
    if (Object.prototype.hasOwnProperty.call(memo, k)) return memo[k];
    var best = 0, seen = {}, srcs = sources(v);
    for (var a = 0; a < dice.length; a++) {
      var d = dice[a];
      if (best < dice.length && !seen[d]) {
        seen[d] = true;
        var rest = removeDie(dice, d);
        for (var b = 0; b < srcs.length; b++) {
          if (best < dice.length) {
            var dest = stepTo(v, srcs[b], d);
            if (dest >= 0) {
              var c = 1 + maxDepth(apply(v, srcs[b], dest), rest, memo);
              if (c > best) best = c;
            }
          }
        }
      }
    }
    memo[k] = best;
    return best;
  }

  // The steps the mover may take now with these dice: each must still let it play as many dice as it can in
  // all, and when only one of two different dice can be played at all, it must be the larger if possible.
  function legalSteps(v, dice, memo) {
    memo = memo || {};
    var total = maxDepth(v, dice, memo), steps = [];
    if (total === 0) return steps;
    var seen = {}, srcs = sources(v);
    for (var a = 0; a < dice.length; a++) {
      var d = dice[a];
      if (!seen[d]) {
        seen[d] = true;
        var rest = removeDie(dice, d);
        for (var b = 0; b < srcs.length; b++) {
          var dest = stepTo(v, srcs[b], d);
          if (dest >= 0 && 1 + maxDepth(apply(v, srcs[b], dest), rest, memo) === total) {
            steps.push({ from: srcs[b], to: dest, die: d });
          }
        }
      }
    }
    if (total === 1 && dice.length === 2 && dice[0] !== dice[1]) {
      var hi = Math.max(dice[0], dice[1]);
      var big = steps.filter(function (s) { return s.die === hi; });
      if (big.length > 0) steps = big;
    }
    return steps;
  }

  // Every different position the mover can end its turn in: key -> { v, path } (used by the tests).
  function allFinals(v, dice) {
    var out = {};
    walk(v, dice, [], {}, {}, out);
    return out;
  }
  function walk(v, dice, path, memo, visited, out) {
    var vk = key(v) + '|' + diceKey(dice);
    if (visited[vk]) return;
    visited[vk] = true;
    var steps = dice.length > 0 ? legalSteps(v, dice, memo) : [];
    if (steps.length === 0) {
      var k = key(v);
      if (!out[k]) out[k] = { v: v, path: path };
      return;
    }
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      walk(apply(v, s.from, s.to), removeDie(dice, s.die), path.concat([s]), memo, visited, out);
    }
  }

  function pipCount(v) {
    var n = v.bar * 25;
    for (var i = 1; i <= 24; i++) if (v.q[i] > 0) n += v.q[i] * i;
    return n;
  }

  // null = still playing; otherwise who won ("w"/"b") and how much: 1 single, 2 gammon, 3 backgammon.
  function result(s) {
    if (s.offW === 15) return { winner: 'w', points: winPoints(view(s, 'b'), s.offB) };
    if (s.offB === 15) return { winner: 'b', points: winPoints(view(s, 'w'), s.offW) };
    return null;
  }

  function winPoints(loser, loserOff) {
    if (loserOff > 0) return 1;
    if (loser.bar > 0) return 3;
    for (var i = 19; i <= 24; i++) if (loser.q[i] > 0) return 3;
    return 2;
  }

  // ---------------------------------------------------------------------------------------------------------
  // The computer player: it tries every position it can end the turn in and keeps the one this scores best.
  // `v` is the mover's view after its move (the opponent moves next).
  var SHOTS = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3];

  function evaluate(v) {
    var q = v.q, myPip = v.bar * 25, oppPip = v.oppBar * 25, lowestOpp = 25, highestMine = 0, i;
    for (i = 1; i <= 24; i++) {
      if (q[i] > 0) {
        myPip += q[i] * i;
        if (i > highestMine) highestMine = i;
      } else if (q[i] < 0) {
        oppPip -= q[i] * (25 - i);
        if (i < lowestOpp) lowestOpp = i;
      }
    }
    if (v.oppBar > 0) lowestOpp = 0;
    if (v.bar > 0) highestMine = 25;
    var score = oppPip - myPip;
    if (highestMine <= lowestOpp) return score * 2 + v.off * 4; // a pure race

    // points made: home board, the bar point, anchors in the opponent's home; a long prime counts extra
    var runLen = 0, bestRun = 0;
    for (i = 1; i <= 24; i++) {
      if (q[i] >= 2) {
        runLen++;
        if (runLen > bestRun) bestRun = runLen;
        if (i <= 6) score += 4;
        else if (i === 7) score += 3.5;
        else if (i >= 19) score += 2.5;
        else score += 1.5;
        if (q[i] > 4) score -= (q[i] - 4) * 0.8;
      } else {
        runLen = 0;
      }
    }
    score += bestRun * bestRun * 1.2;

    // blots: how many of the 36 rolls hit each one directly (from the bar too), and what being hit there costs
    for (i = 1; i <= 24; i++) {
      if (q[i] === 1) {
        var hits = 0;
        for (var j = 0; j <= i - 1; j++) {
          var dist = i - j;
          if (dist <= 12) {
            var has = j === 0 ? v.oppBar > 0 : q[j] < 0;
            if (has) hits += SHOTS[dist];
          }
        }
        if (hits > 36) hits = 36;
        if (hits > 0) score -= hits / 36 * (6 + i * 0.7);
      }
    }
    score += v.oppBar * 5 - v.bar * 5;
    return score;
  }

  // Every final position, found in one pass. Steps are tried in a fixed order so the same position is not
  // reached twice: with doubles each checker moved starts no higher than the one before, with two dice both
  // orders are tried. Then only the leaves that play the most dice are kept, and when just one of two
  // different dice can be played, the larger one if it can be.
  function fastFinals(v, dice) {
    var ctx = { leaves: [], maxUsed: 0 };
    if (dice.length === 4) fastWalk(v, dice[0], 4, 25, [], ctx);
    else if (dice.length === 2) {
      fastWalk2(v, dice[0], dice[1], ctx);
      fastWalk2(v, dice[1], dice[0], ctx);
    }
    var out = [], hiDie = 0, i, lf;
    if (ctx.maxUsed === 1 && dice.length === 2) {
      hiDie = Math.max(dice[0], dice[1]);
      var hasHi = false;
      for (i = 0; i < ctx.leaves.length; i++) {
        lf = ctx.leaves[i];
        if (lf.path.length === 1 && lf.path[0].die === hiDie) hasHi = true;
      }
      if (!hasHi) hiDie = 0;
    }
    for (i = 0; i < ctx.leaves.length; i++) {
      lf = ctx.leaves[i];
      if (lf.path.length === ctx.maxUsed && (hiDie === 0 || lf.path[0].die === hiDie)) out.push(lf);
    }
    return out;
  }

  // doubles: `left` steps of die d remain; the next checker moved starts at `maxFrom` or lower
  function fastWalk(v, d, left, maxFrom, path, ctx) {
    var moved = false;
    if (left > 0) {
      for (var from = maxFrom; from >= 1; from--) {
        if (from === 25 || v.q[from] > 0) {
          var dest = stepTo(v, from, d);
          if (dest >= 0) {
            moved = true;
            fastWalk(apply(v, from, dest), d, left - 1, from, path.concat([{ from: from, to: dest, die: d }]), ctx);
          }
        }
      }
    }
    if (!moved) leaf(v, path, ctx);
  }

  // two different dice: play a, then b
  function fastWalk2(v, a, b, ctx) {
    var moved = false, srcs = sources(v);
    for (var i = 0; i < srcs.length; i++) {
      var from = srcs[i], dest = stepTo(v, from, a);
      if (dest >= 0) {
        moved = true;
        var n = apply(v, from, dest), st = { from: from, to: dest, die: a }, moved2 = false, srcs2 = sources(n);
        for (var j = 0; j < srcs2.length; j++) {
          var dest2 = stepTo(n, srcs2[j], b);
          if (dest2 >= 0) {
            moved2 = true;
            leaf(apply(n, srcs2[j], dest2), [st, { from: srcs2[j], to: dest2, die: b }], ctx);
          }
        }
        if (!moved2) leaf(n, [st], ctx);
      }
    }
    if (!moved) leaf(v, [], ctx);
  }

  function leaf(v, path, ctx) {
    if (path.length > ctx.maxUsed) ctx.maxUsed = path.length;
    if (path.length === ctx.maxUsed) ctx.leaves.push({ v: v, path: path });
  }

  // The steps the computer plays. level: 0 easy, 1 normal, 2 hard (easier levels add noise to the scores).
  var NOISES = [30.0, 8.0, 0.0];
  function chooseMove(s, side, dice, level) {
    var finals = fastFinals(view(s, side), dice), noise = NOISES[level] || 0, best = null, bestScore = -1e9;
    for (var i = 0; i < finals.length; i++) {
      var sc = evaluate(finals[i].v);
      if (noise > 0) sc += Math.random() * noise;
      if (best === null || sc > bestScore) { best = finals[i]; bestScore = sc; }
    }
    return best === null ? [] : best.path;
  }

  root.Bg = {
    newState: newState, copyState: copyState, view: view, fromView: fromView, boardPoint: boardPoint,
    copyView: copyView, stepTo: stepTo, apply: apply, sources: sources, key: key, removeDie: removeDie,
    diceFor: diceFor, maxDepth: maxDepth, legalSteps: legalSteps, allFinals: allFinals, pipCount: pipCount,
    result: result, winPoints: winPoints, evaluate: evaluate, fastFinals: fastFinals, chooseMove: chooseMove
  };
})(typeof self !== 'undefined' ? self : this);
