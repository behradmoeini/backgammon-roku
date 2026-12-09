// The computer's move, worked out off the page's thread (the Roku AiTask): post { id, board, dice, level },
// get back { id, path }.
importScripts('engine.js');
self.onmessage = function (e) {
  var r = e.data;
  self.postMessage({ id: r.id, path: self.Bg.chooseMove(r.board, 'b', r.dice, r.level) });
};
