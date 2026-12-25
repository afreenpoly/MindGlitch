'use strict';
const $ = s=>document.querySelector(s);
const {inks,palette,stats,Clock,duration,response} = Mind;
const modes = {
  easy: {name:'Easy',rule:'Match the <b>ink color</b> and ignore the word.'},
  medium: {name:'Medium',rule:'Follow the <b>ink color</b>. Ignore the cat and the background.'},
  difficult:{name:'Difficult',rule:'Remember the <b>original numbers</b>. Use them to find each card.'}
};
const storage = {
  available:true,
  read(key, fallback) {
    try {return JSON.parse(localStorage.getItem('mg:'+key)) ?? fallback;}
    catch {this.available=false;return fallback;}
  },
  write(key,value) {
    try {localStorage.setItem('mg:'+key, JSON.stringify(value));return true;}
    catch {this.available=false;return false;}
  }
};
let mode = 'easy', phase = 'idle', rows = [], clock, task, nextWord;
let zen=false, totals=Mind.summary();
const detailLimit=256;
function record(...answers) {
  for(const row of answers) {
    Mind.add(totals,row);
    rows.push(row);
    if(zen && rows.length>detailLimit)rows.shift();
  }
}
let started = 0, due = 0, beforePause, raf, audio, previousFocus;
let sound = storage.read('sound', true);
const modal = $('#modal');
function updateSound() {
  $('#sound').innerHTML = icon(sound?'sound':'muted');
  $('#sound').setAttribute('aria-pressed', String(sound));
  $('#sound').title = sound?'Mute sounds':'Enable sounds';
}
function unlock() {
  if (!sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(()=>{});
  } catch { /* Play stays available without an audio device. */ }
}
function tick(ok) {
  if (!sound || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = ok ? 'sine':'triangle';
  o.frequency.setValueAtTime(ok?670:210,t);
  o.frequency.exponentialRampToValueAtTime(ok?970:105,t+.08);
  g.gain.setValueAtTime(.09,t);
  g.gain.exponentialRampToValueAtTime(.0001,t+.115);
  o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t+.12);
}
// Short, dry clicks. The game clock drives these, so a stalled frame never
// queues a burst of overdue sounds or leaves a timer playing behind a dialog.
function clockClick(urgent) {
  if(!sound || !audio || audio.state!=='running')return;
  const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime;
  o.type='triangle';
  o.frequency.setValueAtTime(urgent?2000:1550,t);
  o.frequency.exponentialRampToValueAtTime(520,t+.028);
  g.gain.setValueAtTime(urgent ? .13 : .095,t);
  g.gain.exponentialRampToValueAtTime(.0001,t+.04);
  o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.045);
}
function toggleSound() {
  sound=!sound;updateSound();storage.write('sound',sound);unlock();tick(true);
}
$('#sound').onclick=toggleSound;
updateSound();
const button = (id,label,svg='',cls='primary')=>`<button id="${id}" class="${cls}">${svg?icon(svg):''}${label}</button>`;
function show(title, html, dismissable=true) {
  if (!modal.open) previousFocus = document.activeElement;
  $('.modal-content').innerHTML=`<div class="modal-head"><h2 id="modal-title">${title}</h2>${dismissable?`<button aria-label="Close" id="close">${icon('close')}</button>`:''}</div>${html}`;
  modal.dataset.locked = String(!dismissable);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  if ($('#close')) $('#close').onclick=closeDialog;
  modal.querySelector('button')?.focus({preventScroll:true});
}
function closeDialog() {
  modal.close();
  if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
}
modal.oncancel=e=>{e.preventDefault(); if(modal.dataset.locked!=='true')closeDialog();};
modal.onclick=e=>{if(e.target===modal && modal.dataset.locked!=='true')closeDialog();};
function help() {
  show('How to play',`<p>Choose any difficulty. <b>Start game</b> gives you 60 seconds after a short countdown. <b>Zen mode</b> lasts until you press <b>Finish</b>. In Difficult Zen, each set has its own timer.</p>
  <div class="example"><strong>Black</strong>The ink is blue. Tap <b>Blue</b> or press <b>2</b>.</div>
  <h3>Easy</h3><p>Pick the ink color. Sometimes the color and the word agree. Use the buttons or the number keys in the same order, 1 to 5.</p>
  <h3>Medium</h3><p>Follow the ink as the word moves and the cat crosses it. The background changes color and can match the word to throw you off. Still mode stops the movement and keeps the background neutral.</p>
  <h3>Difficult</h3><p>Memorize four positions in 3.5 seconds. Once the cards turn over, use the <b>original</b> numbers to find your cards. The large digits have changed.</p>
  <p><b>60 seconds</b> · Pick one answer per row in either order. Use keys <b>1–4</b> for the first row and <b>5–8</b> for the second. You can change your first choice. Both answers submit together. Incomplete pairs do not count.</p>
  <p><b>Zen</b> · One question asks for two things, then three from set 4 and four from set 7. You have <b>15 seconds</b> after the flip. Tap a choice or type its name for the highlighted part. Tap a slot to edit it. The last answer submits the set.</p>
  <p>Each part scores separately. Get every part right and the next set starts immediately. After a mistake or timeout, review the answers and tap <b>Next set</b>. Blanks count as misses when time runs out. The sound button mutes the clock and feedback.</p>
  ${button('help-reader','Explore a sample card','book','secondary')}
  <h3>Scoring</h3><p>A correct answer earns 50–100 points. Faster responses earn more. A mistake costs 25 points, down to zero. Accuracy is the percentage you get right.</p>
  <p>Press Escape or use Pause to take a break. Leaving this tab also pauses the game.</p>
  <h3>Why is it tricky?</h3><p>Reading a familiar word can compete with naming its ink color. That interference is the Stroop effect. This is a game for practice, not a clinical assessment.</p>`);
  $('#help-reader').onclick=guide;
}
function renderModes() {
  $('#modes').innerHTML=Object.entries(modes).map(([id,m],i)=>`<button data-mode="${id}" aria-pressed="${mode===id}">${levelIcon(i)}${m.name}</button>`).join('');
  $('#rule').innerHTML=modes[mode].rule;
  document.body.dataset.mode=mode;
}
function hud(ms) {
  const s=Mind.metrics(totals);
  $('#score').textContent=s.score;
  $('#accuracy').textContent=(s.accuracy??0)+'%';
  updateTime(ms);
}
function updateTime(ms) {
  if(zen) {
    $('#time').textContent=totals.total;
    return;
  }
  const left=duration-ms;
  const time=Math.ceil(left/1000)+'s';
  if ($('#time').textContent!==time) $('#time').textContent=time;
  $('#progress').style.transform='scaleX('+left/duration+')';
  $('#progress').classList.toggle('low',left<=10000);
}
function feedback(text='', good=true) {
  $('#feedback').classList.toggle('wrong',!good);
  $('#feedback').textContent=text;
}
const motionPref=matchMedia('(prefers-reduced-motion: reduce)');
let still=storage.read('still',motionPref.matches);
function updateMotion() {
  document.body.classList.toggle('still',still);
  const b=$('#motion');
  if (b) { b.innerHTML=icon('motion')+(still?'Still mode on':'Still mode off');b.setAttribute('aria-pressed',String(still));}
}
const tints={Red:'#ff9caa',Blue:'#8cbaff',Green:'#70deb5',Black:'#596179',Yellow:'#ffda64'};
let backdrop;
function wordBoard() {
  backdrop=null;
  $('#board').innerHTML=`<div class="stimulus">${mode==='medium'?cat:''}<div class="word"></div></div>
  <div class="inks">${inks.map((color,i)=>`<button class="ink" data-value="${color}" aria-label="${color}" aria-keyshortcuts="${i+1}"><span class="orb" style="--paint:${palette[color]}">${color}</span><kbd aria-hidden="true">${i+1}</kbd></button>`).join('')}</div>`;
  if(mode==='medium')$('.stimulus').style.setProperty('--cat-direction',Math.random()<.5?'normal':'reverse');
}
function paint() {
  const el=$('.word');
  if (mode==='medium') {
    // Favor the misleading word. Neither background color gives away the ink.
    const decoys=inks.filter(color=>color!==task.ink);
    backdrop=decoys.includes(task.word) && task.word!==backdrop ? task.word : Mind.pick(decoys,backdrop);
    const panel=$('.stimulus');
    panel.style.setProperty('--tint',tints[backdrop]);
    panel.style.setProperty('--sweep',tints[Mind.pick(decoys,backdrop)]);
  }
  el.textContent=task.word;
  el.style.color=palette[task.ink];
  if (task.ink==='Yellow') el.style.color='#e6a000';
}
function setFormat(isZen) {
  zen=isZen;
  document.body.classList.toggle('zen',zen);
  $('#clock-label').textContent=zen?'Answers':'Time left';
  $('[data-icon=time]').innerHTML=icon(zen?'infinity':'time');
}
function lobby(selected=mode) {
  cancelAnimationFrame(raf);
  phase='idle';rows=[];totals=Mind.summary();mode=selected;setFormat(false);
  document.body.classList.remove('running');
  renderModes();hud(0);feedback();
  $('#action').innerHTML=button('start','Start game','play')+button('zen','Zen mode','infinity','secondary');
  $('#zen').title=mode==='difficult'?'Unlimited sets · 15 seconds per question':'Play without a time limit';
  $('#start').onclick=()=>start(false);
  $('#zen').onclick=()=>start(true);
  $('#note').innerHTML=matchMedia('(pointer:coarse), (max-width:360px)').matches?'Tap a color to try the example.':icon('keyboard')+'Use keys 1–5 or click a color to play';
  if(mode==='difficult') return cardLobby();
  if(mode==='medium') {
    $('#note').innerHTML=button('motion','','','plain');
    $('#motion').onclick=()=>{still=!still;storage.write('still',still);updateMotion();};
    updateMotion();
  }
  task=mode==='medium'?{word:'Yellow',ink:'Red',answer:'Red',choices:inks}:{word:'Black',ink:'Blue',answer:'Blue',choices:inks};
  wordBoard();paint();
}
function start(isZen=false) {
  unlock(); cancelAnimationFrame(raf);
  document.body.classList.add('running');
  nextWord=Mind.words(); rows=[];totals=Mind.summary();phase='count';
  setFormat(isZen);
  hud(0);feedback();
  window.scrollTo(0,0);
  $('#note').textContent=modes[mode].name+(zen?' · Zen mode · '+(mode==='difficult'?'Unlimited sets':'No time limit'):' · 60 seconds');
  if(zen) return begin(performance.now());
  $('#board').innerHTML=`<div class="done"><h2>Get ready</h2><div class="count">3</div></div>`;
  $('#action').innerHTML=button('cancel','Cancel','','secondary');
  $('#cancel').onclick=()=>lobby();
  due=performance.now()+1800;
  raf=requestAnimationFrame(loop);
}
function nextTask(ms) {
  started=ms;
  phase='answer';task=nextWord();paint();
}
function begin(now) {
  clock=new Clock(now,zen);
  $('#action').innerHTML=button('pause','Pause','pause','secondary')+(zen?button('finish','Finish','check'):'');
  $('#pause').onclick=pause;
  if(zen)$('#finish').onclick=()=>finish();
  if(mode==='difficult') return memorize(0);
  wordBoard();
  nextTask(0);
}
function loop(now) {
  if (phase==='count') {
    if (now>=due) begin(now);
    else $('.count').textContent=Math.ceil((due-now)/600);
  } else {
    const ms=clock.elapsed(now);
    if (clock.expired(now)) return finish();
    if(!zen)updateTime(ms);
    if(mode==='difficult') cardTimer(ms);
  }
  if(!zen || (mode==='difficult' && phase!=='review'))raf=requestAnimationFrame(loop);
}
function answer(value,promptIndex) {
  if (!['idle','answer'].includes(phase)||modal.open) return;
  if (mode==='difficult') {
    if(phase!=='answer')return;
    const ms=clock.elapsed(performance.now());
    if(ms>=clock.limit)return finish();
    if(zen && ms>=due)return reviewCards(due,true);
    if(ms-started>=100)chooseCard(promptIndex,value,ms);
    return;
  }
  if(!task.choices.includes(value))return;
  const correct=value===task.answer;
  if (phase==='idle') {
    unlock();tick(correct);
    feedback(correct?`Correct! The ink is ${task.answer.toLowerCase()}.`:`Look at the ink. Try ${task.answer}.`,correct);
    return;
  }
  const ms=clock.elapsed(performance.now());
  if (ms>=clock.limit) return finish();
  if (ms-started<100) return;
  const row=response(mode,correct,ms-started,ms,task.congruent?'match':'conflict');
  record(row);hud(ms);tick(correct);
  feedback(correct?`+${row.quality} points  ·  ${row.ms} ms`:`The answer was ${task.answer}`,correct);
  nextTask(ms);
}
function finish() {
  cancelAnimationFrame(raf);
  const played=clock.elapsed(performance.now());
  if(zen && mode==='difficult' && phase==='answer' && played>=due) reviewCards(due,true);
  phase='done';hud(played);feedback();
  results(played);
  $('#action').innerHTML=button('again','Play again','replay')+button('menu','Change mode','','secondary');
  $('#again').onclick=()=>start(zen);$('#menu').onclick=()=>lobby();
  window.scrollTo(0,0);
}
function pause() {
  if (phase==='count') return lobby();
  if (!['answer','memory','review'].includes(phase)) return;
  const now=performance.now();
  if(clock.expired(now))return finish();
  if(zen && mode==='difficult' && phase==='answer' && clock.elapsed(now)>=due)reviewCards(due,true);
  beforePause=phase;phase='paused';clock.pause(now);
  cancelAnimationFrame(raf);
  $('#board').style.visibility='hidden';
  const cardsInZen=zen && mode==='difficult';
  show('Game paused',`<p>${modes[mode].name} · ${zen?'Zen mode · '+totals.total+' answers':Math.ceil((duration-clock.elapsed(now))/1000)+' seconds left'}. Quitting discards this round.</p>
    ${cardsInZen?button('paused-sound',$('#sound').title,sound?'sound':'muted','secondary'):''}
    <div class="actions">${button('resume','Resume','play')}${zen?button('saveZen','Finish','check','secondary'):''}${button('quit','Quit game','','secondary')}</div>`,false);
  if(cardsInZen) {
    $('#paused-sound').onclick=()=>{
      toggleSound();
      $('#paused-sound').innerHTML=icon(sound?'sound':'muted')+$('#sound').title;
    };
    $('#resume').focus({preventScroll:true});
  }
  if(zen)$('#saveZen').onclick=()=>{closeDialog();$('#board').style.visibility='';finish();};
  $('#resume').onclick=()=>{
    closeDialog(); $('#board').style.visibility='';
    clock.resume(performance.now());phase=beforePause;
    if(!zen || (mode==='difficult' && phase!=='review'))raf=requestAnimationFrame(loop);
  };
  $('#quit').onclick=()=>{closeDialog();$('#board').style.visibility='';lobby();};
}
function playing(){return !['idle','done'].includes(phase);}
$('#home').onclick=()=>playing()?pause():lobby('easy');
$('#help').onclick=()=>{if (phase==='count')lobby(); if(!playing())help();};
$('#history').onclick=()=>{if (phase==='count')lobby(); if(!playing())historyView();};
$('#modes').onclick=e=>{
  const b=e.target.closest('[data-mode]');
  if (b && !playing()) {lobby(b.dataset.mode);$('#modes [aria-pressed=true]').focus({preventScroll:true});}
};
$('#board').onclick=e=>{const b=e.target.closest('[data-value]');if (b) answer(b.dataset.value,Number(b.dataset.prompt));};
document.addEventListener('keydown',e=>{
  if (e.repeat||e.altKey||e.ctrlKey||e.metaKey||modal.open) return;
  if (e.key==='Escape' && playing()) {e.preventDefault();pause();}
  if(zen && mode==='difficult' && phase==='answer')return zenKey(e);
  if (/^[1-9]$/.test(e.key) && (phase==='answer'||phase==='idle')) {
    if(mode==='difficult' && phase==='idle')return;
    const index=Number(e.key)-1, group=Math.floor(index/4);
    const value=mode==='difficult'?round.prompts[group]?.choices[index%4]:task.choices[index];
    if(value) {e.preventDefault();answer(value,group);}
  }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('pagehide',pause);
sessions=readSessions();
lobby('easy');
