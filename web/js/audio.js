// Sounds and music. Effects play through Web Audio when the page is served over http(s) (low latency), and
// through <audio> elements from file:// (where XHR of local files is blocked). Nothing plays until the first
// key press (the browser's autoplay rule); the music then starts if it is on.
(function () {
  'use strict';
  var NAMES = ['dice', 'clack', 'hit', 'tick', 'win', 'lose'];
  var unlocked = false, hidden = false, musicWanted = false;
  var ctx = null, buffers = {}, raw = {}, lastSrc = {}, els = {};
  var useWebAudio = /^https?:$/.test(location.protocol) && !!(window.AudioContext || window.webkitAudioContext);

  var music = new Audio('sounds/music.m4a');
  music.loop = true;
  music.preload = 'auto';

  function quiet(p) { if (p && p.catch) p.catch(function () {}); }

  if (useWebAudio) {
    NAMES.forEach(function (n) {
      var x = new XMLHttpRequest();
      x.open('GET', 'sounds/' + n + '.wav');
      x.responseType = 'arraybuffer';
      x.onload = function () { if (x.status === 200 || x.status === 0) { raw[n] = x.response; decode(n); } };
      x.onerror = function () {};
      x.send();
    });
  }
  // <audio> elements always exist as the fallback
  NAMES.forEach(function (n) { var a = new Audio('sounds/' + n + '.wav'); a.preload = 'auto'; els[n] = a; });

  function decode(n) {
    if (!ctx || !raw[n] || buffers[n]) return;
    var data = raw[n];
    raw[n] = null;
    try {
      var p = ctx.decodeAudioData(data, function (b) { buffers[n] = b; }, function () {});
      quiet(p);
    } catch (e) { /* keep the <audio> fallback */ }
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    if (useWebAudio) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        NAMES.forEach(decode);
      } catch (e) { ctx = null; }
    }
    syncMusic();
  }

  // Roku's Play(): stop the sound if it is playing, then play it from the start.
  function play(n) {
    if (!unlocked || hidden) return;
    if (ctx && buffers[n]) {
      if (ctx.state === 'suspended') quiet(ctx.resume());
      if (lastSrc[n]) { try { lastSrc[n].stop(); } catch (e) {} }
      var s = ctx.createBufferSource();
      s.buffer = buffers[n];
      s.connect(ctx.destination);
      s.start(0);
      lastSrc[n] = s;
      return;
    }
    var a = els[n];
    if (!a) return;
    try { a.pause(); a.currentTime = 0; } catch (e) {}
    quiet(a.play());
  }

  function stopAll() {
    NAMES.forEach(function (n) {
      if (lastSrc[n]) { try { lastSrc[n].stop(); } catch (e) {} lastSrc[n] = null; }
      try { els[n].pause(); } catch (e) {}
    });
  }

  function syncMusic() {
    if (musicWanted && unlocked && !hidden) {
      if (music.paused) quiet(music.play());
    } else if (!music.paused) {
      music.pause();
    }
  }

  // Roku's music.control = "play" / "stop"
  function setMusic(on, restart) {
    musicWanted = on;
    if (!on) { music.pause(); try { music.currentTime = 0; } catch (e) {} return; }
    syncMusic();
  }

  function setHidden(h) {
    hidden = h;
    if (h) {
      stopAll();
      if (ctx && ctx.state === 'running') quiet(ctx.suspend());
    } else if (ctx && ctx.state === 'suspended') {
      quiet(ctx.resume());
    }
    syncMusic();
  }

  window.Sfx = { unlock: unlock, play: play, setMusic: setMusic, setHidden: setHidden, musicPlaying: function () { return !music.paused; } };
})();
