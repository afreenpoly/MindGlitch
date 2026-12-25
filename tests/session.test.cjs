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
      style:{setProperty(key,value){this[key]=value;}},classList:{add(){},toggle(){},remove(){}},dataset:{},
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
  assert.equal(p.find('.slots').innerHTML.match(/data-slot=/g).length,2);
  assert.equal(board.match(/class="choice"/g).length,16);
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
test('Names and literal digits use the same keypad, allow edits and preserve choices through pause',()=>{
  const p=player();p.start('difficult');p.advance(3500);p.advance(500);
  const key=k=>p.listeners.keydown({key:String(k),preventDefault(){}});
  key(3);assert.equal(p.run('selections[0].value'),'3');
  key('Backspace');p.advance(300);
  for(const letter of p.run('round.prompts[0].answer'))key(letter);
  p.run('pause()');p.add(45000);p.find('#resume').onclick();
  p.advance(550);
  for(const letter of p.run('round.prompts[1].answer'))key(letter);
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
test('Every word fill matches its labeled target in both modes',()=>{
  for(const mode of ['easy','medium']){
    const p=player();p.start(mode);
    for(const ink of ['Red','Blue','Green','Black','Yellow']){
      p.run(`task={word:'Blue',ink:'${ink}'};paint()`);
      const color=p.find('.word').style['--paint'];
      assert.equal(color,p.run('palette[task.ink]'));
      assert(p.find('#board').innerHTML.includes(`style="--paint:${color}">${ink}</span>`));
    }
  }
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
test('The keypad accepts off-category guesses without hints or reordering',()=>{
  const p=player();p.run('lobby("difficult");start(true)');
  p.find('#flip').onclick();p.advance(500);
  const board=p.find('#board').innerHTML;
  assert.equal(board.match(/class="choice"/g).length,16);
  p.run("answer(round.prompts[0].key==='digit'?'Blue':'4',0)");
  assert.equal(p.run('activePart'),1);
  assert.equal(p.run('rows.length'),0);
  assert.equal(p.find('#board').innerHTML,board);
  p.run('answer(round.prompts[1].answer,1)');
  assert.equal(p.run('stats(rows).accuracy'),50);
});
test('Medium changes both background cues without using the answer as a cue',()=>{
  const p=player();
  p.run("lobby('medium')");
  const style=p.find('.stimulus').style;
  assert.equal(style['--tint'],p.run('tints.Yellow'));
  for(const zen of [false,true]){
    if(zen)p.run('start(true)');
    else p.start('medium');
    let last;
    const buttons=p.find('#board').innerHTML;
    for(let i=0;i<50;i++){
      const tint=style['--tint'], sweep=style['--sweep'];
      const ink=p.run('tints[task.ink]');
      assert(tint && sweep && ink);
      assert.notEqual(tint,ink);
      assert.notEqual(sweep,ink);
      assert.notEqual(tint,sweep);
      assert.notEqual(tint,last);
      if(p.run('task.word!==task.ink') && p.run('tints[task.word]')!==last)
        assert.equal(tint,p.run('tints[task.word]'));
      last=tint;
      p.add(330);p.run('answer(task.answer)');
      assert.equal(p.find('#board').innerHTML,buttons);
    }
    assert.equal(p.run('totals.right'),50);
  }
});

for(const mode of ['easy','medium']){
  test(mode+' Zen has no deadline, saves by choice, and replays in the same format',()=>{
    const p=player();
    p.run('lobby("'+mode+'")');p.find('#zen').onclick();
    assert.equal(p.run('phase'),'answer');
    p.advance(181000);p.run('answer(task.answer)');
    assert.equal(p.run('phase'),'answer');
    assert.equal(p.run('rows[0].ms'),181000);
    p.run('pause()');p.add(95000);p.find('#resume').onclick();
    p.add(520);p.run('answer(task.answer)');
    p.find('#finish').onclick();
    assert.equal(p.run('phase'),'done');
    assert.equal(p.run('readSessions()[0].played'),181520);
    assert.equal(p.run('readSessions()[0].zen'),true);
    p.find('#again').onclick();
    assert.equal(p.run('zen'),true);
    assert.equal(p.run('rows.length'),0);
    p.run('pause()');p.find('#saveZen').onclick();
    assert.equal(p.run('readSessions().length'),1);
  });
}
test('Zen Difficult flips automatically, scores blanks once and waits for Next set',()=>{
  const p=player();p.run('lobby("difficult");start(true)');
  p.advance(3499);assert.equal(p.run('phase'),'memory');
  p.advance(1);assert.equal(p.run('phase'),'answer');
  assert.equal(p.find('#set-time').textContent,'15s');
  p.advance(2000);p.run('answer(round.prompts[0].answer,0)');
  p.advance(12999);assert.equal(p.run('phase'),'answer');
  assert.equal(p.find('#set-time').textContent,'1s');
  p.advance(1);assert.equal(p.run('phase'),'review');
  assert.match(p.find('#feedback').textContent,/Time’s up · 1 of 2/);
  assert.equal(p.run('rows[1].timeout'),true);
  assert.equal(p.run('rows[1].ms'),15000);
  p.advance(120000);assert.equal(p.run('phase'),'review');
  p.find('#nextSet').onclick();
  p.find('#flip').onclick();p.add(2000);p.run('answer(round.prompts[0].answer,0)');
  p.find('#finish').onclick();
  assert.equal(p.run('sessions[0].rows.length'),2);
  assert.equal(p.run('gameStats(readSessions()[0]).speed'),8500);
  assert.equal(p.run('gameStats(readSessions()[0]).accuracy'),50);
  p.find('#charts').onclick();
  assert.match(p.find('.modal-content').innerHTML,/Time up/);
});
test('Difficult Zen shows all parts together and advances perfect sets immediately through replay',()=>{
  const p=player();p.run('lobby("difficult");start(true)');
  const key=key=>p.listeners.keydown({key,preventDefault(){}});
  let set=1;
  for(const count of [2,2,2,3,3,3,4,4]){
    p.find('#flip').onclick();
    assert.equal(p.run('round.prompts.length'),count);
    assert.equal(p.find('.slots').innerHTML.match(/data-slot=/g).length,count);
    assert.match(p.find('.compound').innerHTML,/Find the .* and /);
    for(const {label,id} of p.run('round.prompts')){
      assert(p.find('.compound').innerHTML.includes(`${label.toLowerCase()} <b>(${id})</b>`));
    }
    for(let i=0;i<count;i++){
      assert.equal(p.run('activePart'),i);
      p.advance(400);
      if(i===0) {
        key('1');
        key('Backspace');
        assert.equal(p.run('activePart'),0);
      }
      const choice=p.run('round.prompts[activePart].answer');
      if(i%2===0)for(const letter of choice)key(letter);
      else p.find('#board').onclick({target:{closest:()=>({dataset:{value:choice}})}});
    }
    assert.equal(p.run('phase'),'memory');
    assert.equal(p.run('setNumber'),++set);
    assert.equal(p.run('due-clock.elapsed(performance.now())'),3500);
    assert(p.run('selections.every(s=>s===null)'));
    assert.doesNotMatch(p.find('#board').innerHTML,/nextSet|solutions/);
  }
  assert.equal(p.run('totals.total'),23);
  assert.equal(p.run('totals.right'),23);
  p.find('#finish').onclick();p.find('#again').onclick();
  assert.equal(p.run('setNumber'),1);
  assert.equal(p.run('round.prompts.length'),2);
});
test('one wrong Zen part keeps solutions open until Next set, then a perfect set auto-flips',()=>{
  const p=player();p.run('lobby("difficult");start(true)');
  p.advance(3500);p.advance(300);
  p.run('answer(round.prompts[0].choices.find(v=>v!==round.prompts[0].answer),0)');
  p.advance(200);p.run('answer(round.prompts[1].answer,1)');
  assert.equal(p.run('phase'),'review');
  assert.match(p.find('#feedback').textContent,/1 of 2 correct/);
  assert.match(p.find('#board').innerHTML,/class="solutions"/);
  assert.match(p.find('#board').innerHTML,/Next set/);
  p.advance(90000);assert.equal(p.run('phase'),'review');
  p.find('#nextSet').onclick();
  assert.equal(p.run('setNumber'),2);
  p.advance(3500);p.advance(300);
  p.run('answer(round.prompts[0].answer,0);answer(round.prompts[1].answer,1)');
  assert.equal(p.run('setNumber'),3);
  assert.equal(p.run('totals.total'),4);
  assert.equal(p.run('totals.right'),3);
  p.advance(3499);assert.equal(p.run('phase'),'memory');
  p.advance(1);assert.equal(p.run('phase'),'answer');
  assert.equal(p.find('#set-time').textContent,'15s');
});
test('perfect 60-second pairs still get their timed review',()=>{
  const p=player();p.start('difficult');p.advance(3500);p.advance(300);
  p.run('answer(round.prompts[0].answer,0);answer(round.prompts[1].answer,1)');
  assert.equal(p.run('phase'),'review');
  assert.doesNotMatch(p.find('#board').innerHTML,/Next set/);
  p.advance(1599);assert.equal(p.run('phase'),'review');
  p.advance(1);assert.equal(p.run('phase'),'memory');
});
test('Zen rejects late input even between animation frames, including pause or finish',()=>{
  for(const event of ['answer(round.prompts[0].answer,0)','pause()','finish()']){
    const p=player();p.run('lobby("difficult");start(true)');
    p.find('#flip').onclick();p.add(15000);
    p.run(event);
    assert.equal(p.run('rows.length'),2);
    assert.equal(p.run('rows.every(r=>r.timeout && r.ms===15000 && !r.correct)'),true);
  }
});
test('Zen ticks follow active play, stop on mute and review, and skip missed beats',()=>{
  const p=player();
  p.run(`let clicks=0;
    window.AudioContext=class {
      state='running';currentTime=0;
      createOscillator(){return {frequency:this.param(),connect(){},start(){clicks++},stop(){}}}
      createGain(){return {gain:this.param(),connect(){}}}
      param(){return {setValueAtTime(){},exponentialRampToValueAtTime(){}}}
    };
    lobby('difficult');start(true)`);
  p.advance(1000);assert.equal(p.run('clicks'),0);
  p.find('#flip').onclick();
  p.advance(333);assert.equal(p.run('clicks'),1);
  p.advance(1);assert.equal(p.run('clicks'),2);
  p.run('pause()');p.add(70000);p.find('#resume').onclick();
  p.advance(100);assert.equal(p.run('clicks'),2);
  p.advance(10000);assert.equal(p.run('clicks'),3);
  assert.equal(p.find('#set-time').textContent,'5s');
  p.find('#sound').onclick();p.advance(1000);
  assert.equal(p.run('clicks'),3);
  p.find('#sound').onclick();p.advance(1000);
  assert.equal(p.run('clicks'),5);
  p.advance(3000);assert.equal(p.run('phase'),'review');
  const end=p.run('clicks');p.advance(10000);
  assert.equal(p.run('clicks'),end);
});
test('Zen totals, charts and history survive 2500 answers in bounded storage',()=>{
  const p=player();p.run("start(true)");
  for(let i=0;i<2500;i++){
    p.add(1000);p.run(i%10?'answer(task.answer)':'answer(task.choices.find(c=>c!==task.answer))');
  }
  assert.equal(p.run('rows.length'),256);
  p.find('#finish').onclick();
  assert.equal(p.run('gameStats(readSessions()[0]).total'),2500);
  assert.equal(p.run('gameStats(readSessions()[0]).accuracy'),90);
  assert.equal(p.run('gameStats(readSessions()[0]).best'),9);
  assert.equal(p.run('gameStats(readSessions()[0]).speed'),1000);
  assert.equal(p.run('readSessions()[0].summary.bins.reduce((n,b)=>n+b.count,0)'),2500);
  p.find('#charts').onclick();
  assert.match(p.find('.modal-content').innerHTML,/Review last 256 answers/);
  assert.doesNotMatch(p.find('.modal-content').innerHTML,/NaN|undefined/);
});
test('legacy games stay timed and Zen comparisons only use earlier Zen results',()=>{
  const p=player();
  const earlier={date:1,mode:'easy',rows:[{ms:999,correct:true,quality:80,at:999,condition:'match'}]};
  p.storage.set('mg:games.v1',JSON.stringify([earlier]));
  for(let i=0;i<2;i++) {
    p.run("Date.now=()=>"+(i+2)+";start(true)");p.add(440);p.run('answer(task.answer);finish()');
    p.find('#charts').onclick();
    const doc=p.find('.modal-content').innerHTML;
    if(i===0)assert.doesNotMatch(doc,/Earlier average/);
    else assert.match(doc,/Earlier average · 440 ms/);
    p.run('closeDialog()');
  }
  p.run('historyView("easy",false)');
  assert.match(p.find('.modal-content').innerHTML,/Easy \(1\)/);
  p.find('#zen-history').onclick();
  assert.match(p.find('.modal-content').innerHTML,/Easy \(2\)/);
});
