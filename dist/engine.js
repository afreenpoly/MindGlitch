/** Pure game rules. Elapsed times are in milliseconds of active play. */
(function (root) {
  'use strict';
  const palette = {
    Red:'#f04450', Blue:'#3167f5', Green:'#12b579', Black:'#202339', Yellow:'#ffbf20',
    Purple:'#9542da', White:'#ffffff', Orange:'#ff8121'
  };
  const inks = Object.keys(palette).slice(0, 5);
  const duration = 60000;
  function pick(list, except) {
    const candidates = list.filter(v => v !== except);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length-1; i > 0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  // A shuffled bag keeps both trial types represented in short sessions.
  function words() {
    let bag = [], last;
    return function next() {
      if (!bag.length) bag = shuffle([true,true,true,false,false,false,false,false]);
      const congruent = bag.pop();
      let ink, word;
      do {
        ink = pick(inks);
        word = congruent ? ink : pick(inks, ink);
      } while (last && ink === last.ink && word === last.word);
      last = {word, ink, congruent, choices: inks, answer:ink};
      return last;
    };
  }
  function response(mode, correct, ms, at, condition) {
    ms = Math.max(1, Math.round(ms));
    const scale = mode === 'difficult' ? 4000 : 1250;
    const quality = correct ? Math.round(50 + 50 * scale / (scale + ms)) : 0;
    return {correct, ms, at:Math.round(at), condition, quality};
  }
  function mean(values) {
    return values.length ? Math.round(values.reduce((a,b)=>a+b,0) / values.length) : null;
  }
  function stats(rows) {
    let score = 0, right = 0, streak = 0, best = 0;
    for (const row of rows) {
      if (row.correct) {
        score += row.quality;
        right++;
        best = Math.max(best, ++streak);
      } else {
        streak = 0;
        score = Math.max(0, score-25);
      }
    }
    return {score,right,best,streak,total:rows.length,accuracy:rows.length ? Math.round(right*100/rows.length) : null,
      speed:mean(rows.map(r=>r.ms)),quality:mean(rows.map(r=>r.quality))};
  }
  class Clock {
    constructor(start) { this.start = start; this.frozen = null; }
    elapsed(now) { return Math.max(0, Math.min(duration, (this.frozen ?? now) - this.start)); }
    pause(now) { if (this.frozen === null) this.frozen = now; }
    resume(now) {
      if (this.frozen !== null) this.start += now - this.frozen;
      this.frozen = null;
    }
  }
  const engine = {palette, inks, duration, pick, shuffle, words, response, mean, stats, Clock};
  if (typeof module !== 'undefined') module.exports = engine;
  root.Mind = engine;
})(globalThis);
