const test = require('node:test');
const assert = require('node:assert/strict');
const {words, response, stats, Clock, inks} = require('../dist/engine.js');
test('words require the ink and never repeat the identical display', () => {
  const next = words();
  let last;
  for(let i=0;i<200;i++) {
    let matches=0;
    for(let j=0;j<8;j++) {
      const row = next();
      assert(inks.includes(row.word) && row.choices.includes(row.answer));
      assert.equal(row.answer,row.ink);
      assert.equal(row.congruent, row.ink===row.word);
      assert.notDeepEqual(row,last);
      matches+=Number(row.congruent);
      last=row;
    }
    assert.equal(matches,3);
  }
});
test('score rewards speed and accuracy, breaks streaks, never goes negative', () => {
  const good = response('easy',true,500,500,'match');
  const miss = response('easy',false,200,700,'match');
  assert(good.quality > response('easy',true,1800,1800,'match').quality);
  const result = stats([miss,good,good,miss,good]);
  assert.equal(result.score, 3*good.quality-25);
  assert.equal(result.accuracy,60);
  assert.equal(result.best,2);
  assert.equal(result.streak,1);
  assert.equal(result.speed,380);
  assert.equal(stats([miss,miss]).score,0);
  assert.equal(stats([]).accuracy,null);
  assert.equal(stats([]).speed,null);
});
test('repeated pause excludes time and the session clamps at 60s', () => {
  const c = new Clock(3000);
  assert.equal(c.elapsed(0),0);
  c.pause(4000); c.pause(4500);
  assert.equal(c.elapsed(500000),1000);
  c.resume(204000);
  assert.equal(c.elapsed(205000),2000);
  assert.equal(c.elapsed(900000),60000);
});
