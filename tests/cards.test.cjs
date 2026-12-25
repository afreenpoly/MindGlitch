const {makeRound,draw,fields,example,numbers}=require('../dist/cards.js');
const test=require('node:test'),assert=require('node:assert/strict');
test('2000 boards resolve original IDs and give exactly one answer per question',()=>{
  const keys=new Set();
  for(let i=0;i<2000;i++){
    const {order,cards,prompts}=makeRound();
    assert.deepEqual(order.slice().sort(),numbers);
    assert.deepEqual(cards.map(c=>c.digit).sort(),numbers);
    assert.notEqual(prompts[0].key,prompts[1].key);
    assert.notEqual(prompts[0].id,prompts[1].id);
    cards.forEach((c,j)=>{
      assert.notEqual(order[j],c.digit);
      for(const [a,b] of [['shapeInk','bg'],['innerInk','shapeInk'],['digitInk','innerInk'],['topBg','topInk'],['bottomBg','bottomInk']]) assert.notEqual(c[a],c[b]);
    });
    for(const p of prompts){
      keys.add(p.key);
      assert.equal(cards[order.indexOf(p.id)][p.key],p.answer);
      assert.equal(new Set(p.choices).size,4);
      assert(p.choices.includes(p.answer));
      assert(p.choices.every(v=>fields[p.key][1].includes(v)));
    }
  }
  assert.equal(keys.size,Object.keys(fields).length);
});
test('the illustrated sample distinguishes text, ink, shape and background',()=>{
  assert.equal(example.inner,'Rectangle');
  assert.equal(example.innerInk,'Blue');
  assert.equal(example.shape,'Triangle');
  assert.equal(example.topInk,'Blue');
  assert.equal(example.top,'Orange');
  assert.equal(example.topBg,'White');
  for(const key of Object.keys(fields))assert(!draw(example,key).includes('undefined'));
});
