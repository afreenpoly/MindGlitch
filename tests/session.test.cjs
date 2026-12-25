// Core session transitions under a controllable monotonic clock. Real layout is checked separately.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function player(disabled=false) {
  let now=0;
  const els=new Map(), storage=new Map(), listeners={};
  const find=sel=>{
    if(!els.has(sel))els.set(sel,{
      style:{setProperty(){}},classList:{add(){},toggle(){},remove(){}},dataset:{},
      setAttribute(){},querySelector:find,focus(){},
      showModal(){this.open=true;},close(){this.open=false;},innerHTML:''
    });
    return els.get(sel);
  };
  const sandbox=vm.createContext({
    window:{scrollTo(){},addEventListener(){}},
    document:{querySelector:find,querySelectorAll(){return [];},body:find('body'),
      addEventListener(key,fn){listeners[key]=fn;}},
    requestAnimationFrame:()=>1,cancelAnimationFrame(){},matchMedia:()=>({matches:false}),
    performance:{now:()=>now},localStorage:{
      getItem(k){if(disabled)throw Error();return storage.get(k)??null;},
      setItem(k,v){if(disabled)throw Error();storage.set(k,v);},
      removeItem(k){storage.delete(k);}
    }
  });
  function run(s){return vm.runInContext(s,sandbox);}
  for(const f of ['engine','art','cards','challenge','results','app']){
    run(fs.readFileSync(path.join(__dirname,'../dist/'+f+'.js'),'utf8'));
  }
  function advance(ms) {now+=ms;run('loop(performance.now())');}
  function start(mode){run("lobby('"+mode+"');start()");advance(1800);}
  return {run,start,advance,add:ms=>now+=ms,find,storage,listeners};
}

test('practice, empty and cancelled games never enter history',()=>{
  const p=player();
  p.run("answer('Blue')");
  assert.match(p.find('#feedback').textContent,/Correct/);
  p.start('easy');p.advance(60000);
  assert.equal(p.run('sessions.length'),0);
  p.start('medium');p.advance(350);p.run('answer(task.answer);pause()');
  p.find('#quit').onclick();
  assert.equal(p.run('sessions.length'),0);
  assert.equal(p.run('phase'),'idle');
});
for(const mode of ['easy','medium']){
  test(mode+' excludes pauses, rejects key repeat and refuses late answers',()=>{
    const p=player();p.start(mode);p.advance(1000);
    p.listeners.keydown({key:'2',repeat:true});
    assert.equal(p.run('rows.length'),0);
    p.run('document.hidden=true');p.listeners.visibilitychange();
    assert.equal(p.run('phase'),'paused');
    p.add(95000);
    p.find('#resume').onclick();p.advance(325);
    p.run('answer(task.answer);answer(task.answer)');
    assert.equal(p.run('rows.length'),1);
    assert.equal(p.run('rows[0].ms'),1325);
    p.add(60000-1325);
    p.run('answer(task.answer)');
    assert.equal(p.run('phase'),'done');
    assert.equal(p.run('sessions[0].rows.length'),1);
    assert.equal(p.run('readSessions()[0].mode'),mode);
  });
}
test('both card questions appear at reveal and commit in either order without leaking feedback',()=>{
  const p=player();p.start('difficult');p.advance(3499);
  p.run("answer('1',0)");assert.equal(p.run('phase'),'memory');
  p.advance(1);
  const board=p.find('#board').innerHTML;
  assert.equal(board.match(/class="prompt"/g).length,2);
  assert.equal(board.match(/class="choice"/g).length,8);
  p.advance(901);p.run('answer(round.prompts[1].answer,1)');
  assert.equal(p.run('rows.length'),0);
  assert.equal(p.find('#board').innerHTML,board);
  assert.equal(p.run('phase'),'answer');
  p.advance(1399);p.run('answer(round.prompts[0].choices.find(c=>c!==round.prompts[0].answer),0)');
  assert.equal(p.run('phase'),'review');
  assert.equal(p.run('stats(rows).speed'),1601);
  assert.equal(p.run('stats(rows).accuracy'),50);
  p.advance(1600);assert.equal(p.run('phase'),'memory');
  p.advance(60000);assert.equal(p.run('sessions[0].rows.length'),2);
});
test('1–4 and 5–8 address different prompts, allow edits and preserve choices through pause',()=>{
  const p=player();p.start('difficult');p.advance(3500);p.advance(500);
  const key=k=>p.listeners.keydown({key:String(k),preventDefault(){}});
  const first=p.run('round.prompts[0].choices.indexOf(round.prompts[0].answer)+1');
  key(first%4+1);p.advance(300);key(first);
  p.run('pause()');p.add(45000);p.find('#resume').onclick();
  p.advance(550);
  key(p.run('round.prompts[1].choices.indexOf(round.prompts[1].answer)+5'));
  assert.equal(p.run('stats(rows).accuracy'),100);
  assert.equal(p.run('rows[0].ms'),800);
  assert.equal(p.run('rows[1].ms'),1350);
});
test('partial card pairs are discarded at the deadline',()=>{
  const p=player();p.start('difficult');p.advance(3500);p.advance(700);
  p.run('answer(round.prompts[0].answer,0)');p.add(55800);
  p.run('answer(round.prompts[1].answer,1)');
  assert.equal(p.run('phase'),'done');assert.equal(p.run('rows.length'),0);
});
test('history compares only earlier answers in the same mode and can be cleared',()=>{
  const p=player();
  function play(mode,date){
    p.run('Date.now=()=>'+date);p.start(mode);p.advance(700);p.run('answer(task.answer)');p.advance(59300);
    p.find('#charts').onclick();const doc=p.find('.modal-content').innerHTML;p.run('closeDialog()');return doc;
  }
  assert.doesNotMatch(play('easy',1),/Earlier average/);
  assert.doesNotMatch(play('medium',2),/Earlier average/);
  assert.match(play('easy',3),/Earlier average/);
  p.run('historyView()');p.find('#erase').onclick();p.find('#keep').onclick();
  assert.equal(p.run('sessions.length'),3);
  p.find('#erase').onclick();p.find('#confirm').onclick();
  assert.equal(p.run('readSessions().length'),0);
});
test('private browsing or unavailable storage still permits play',()=>{
  const p=player(true);p.start('easy');p.advance(1300);p.run('answer(task.answer)');p.advance(60000);
  assert.equal(p.run('sessions.length'),1);
  assert.match(p.find('#note').textContent,/Storage unavailable/);
});
test('reject invalid persisted records and cap history at 100 games',()=>{
  const p=player();
  p.storage.set('mg:games.v1',JSON.stringify([{mode:'bad',date:15,rows:[{}]}]));
  assert.equal(p.run('readSessions().length'),0);
  for(let i=0;i<102;i++){p.start('easy');p.advance(270);p.run('answer(task.answer)');p.advance(60000);}
  assert.equal(p.run('readSessions().length'),100);
});
test('the offline cache and manifest refer to shipped assets',()=>{
  const root=path.join(__dirname,'../dist');
  const code=fs.readFileSync(path.join(root,'worker.js'),'utf8');
  const paths=vm.runInNewContext(code.slice(0,code.indexOf('const paths'))+';assets');
  for(const file of paths)assert(fs.existsSync(path.join(root,file)),file);
  for(const item of JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8')).icons)
    assert(paths.includes(item.src));
});
test('Medium changes the distraction without moving the five ink targets',()=>{
  const p=player();
  p.run("lobby('medium')");
  assert.match(p.find('#board').innerHTML,/class="cat"/);
  p.find('#motion').onclick();
  assert.equal(p.run('still'),true);
  p.start('medium');
  assert.deepEqual(Array.from(p.run('task.choices')),['Red','Blue','Green','Black','Yellow']);
  p.run('lobby("easy")');
  assert.doesNotMatch(p.find('#board').innerHTML,/class="cat"/);
});
