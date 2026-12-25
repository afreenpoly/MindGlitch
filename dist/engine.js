/** Pure game rules. Elapsed times are in milliseconds of active play. */
(function (root) {
  'use strict';
  const palette = {
    Red:'#f04450', Blue:'#3167f5', Green:'#12b579', Black:'#202339', Yellow:'#ffbf20',
    Purple:'#9542da', White:'#ffffff', Orange:'#ff8121'
  };
  const inks = ['Red','Blue','Green','Black','Yellow'];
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
  // Fold answers into a bounded summary. Compact chart bins in pairs so even
  // an open-ended session keeps its complete trend without retaining every tap.
  function summary() {
    return {score:0,right:0,streak:0,best:0,total:0,ms:0,quality:0,
      match:[0,0],conflict:[0,0],firstMiss:null,width:1,bins:[]};
  }
  function add(s,row) {
    if(row.correct) {
      s.score+=row.quality;
      s.right++;s.best=Math.max(s.best,++s.streak);
      if(['match','conflict'].includes(row.condition)) {
        s[row.condition][0]+=row.ms;s[row.condition][1]++;
      }
    } else {
      s.streak=0;s.score=Math.max(0,s.score-25);
      s.firstMiss??=row.condition;
    }
    s.total++;s.ms+=row.ms;s.quality+=row.quality;
    if(!s.bins.length || s.bins.at(-1).count===s.width) {
      if(s.bins.length===16) {
        const merged=[];
        for(let i=0;i<16;i+=2) {
          const a=s.bins[i], b=s.bins[i+1];
          merged.push({count:a.count+b.count,ms:a.ms+b.ms,quality:a.quality+b.quality});
        }
        s.width*=2;
        s.bins=merged;
      }
      s.bins.push({count:0,ms:0,quality:0});
    }
    const bin=s.bins.at(-1);
    bin.count++;bin.ms+=row.ms;bin.quality+=row.quality;
    return s;
  }
  function metrics(s) {
    const {score,right,streak,best,total}=s;
    const average=value=>total?Math.round(value/total):null;
    return {score,right,best,streak,total,accuracy:average(right*100),speed:average(s.ms),quality:average(s.quality)};
  }
  function aggregate(rows) {return rows.reduce(add,summary());}
  function stats(rows) {return metrics(aggregate(rows));}
  class Clock {
    constructor(start,zen=false) { this.start = start; this.frozen = null; this.limit=zen?Infinity:duration; }
    elapsed(now) { return Math.max(0, Math.min(this.limit, (this.frozen ?? now) - this.start)); }
    expired(now) { return this.elapsed(now)>=this.limit; }
    pause(now) { if (this.frozen === null) this.frozen = now; }
    resume(now) {
      if (this.frozen !== null) this.start += now - this.frozen;
      this.frozen = null;
    }
  }
  const engine = {palette, inks, duration, pick, shuffle, words, response, mean, stats, summary, aggregate, add, metrics, Clock};
  if (typeof module !== 'undefined') module.exports = engine;
  root.Mind = engine;
})(globalThis);
