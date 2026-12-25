'use strict';
const $ = s=>document.querySelector(s);
const {inks,palette,stats,Clock,duration,response} = Mind;
const modes = {
  easy: {name:'Easy',rule:'Match the <b>ink color</b> and ignore the word.'},
  medium: {name:'Medium',rule:'Follow the <b>ink color</b>. Ignore the cat and the background.'},
  difficult:{name:'Difficult',rule:'Remember the <b>original numbers</b>. Answer both questions together.'}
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
$('#sound').onclick=()=>{sound=!sound;updateSound();storage.write('sound',sound);unlock();tick(true);};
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
  show('How to play',`<p>Choose a difficulty and press <b>Start game</b>. You get 60 seconds of active play. The countdown before the round is free.</p>
  <div class="example"><strong>Black</strong>The ink is blue. Tap <b>Blue</b> or press <b>2</b>.</div>
  <h3>Easy</h3><p>Pick the ink color. Sometimes the color and the word agree. Use the buttons or the number keys in the same order, 1 to 5.</p>
  <h3>Medium</h3><p>The same ink rule applies while the word moves, the background shifts and a cat jumps in front of the letters. Tap the ink color even when the cat covers part of the word. Use Still mode to stop movement.</p>
  <h3>Difficult</h3><p>Memorize four positions in 3.5 seconds. Once the cards turn over, use the <b>original</b> numbers to find your cards. Both questions appear together. Pick one answer per row, in either order. Use keys <b>1–4</b> for the first row and <b>5–8</b> for the second. You can change your first choice until you pick from the other row. Both answers submit together and score separately. Incomplete pairs do not count.</p>
  ${button('reader','Explore a sample card','book','secondary')}
  <h3>Scoring</h3><p>A correct answer earns 50–100 points. Faster responses earn more. A mistake costs 25 points, down to zero. Accuracy is the percentage you get right.</p>
  <p>Press Escape or use Pause to take a break. Leaving this tab also pauses the game.</p>
  <h3>Why is it tricky?</h3><p>Reading a familiar word can compete with naming its ink color. That interference is the Stroop effect. This is a game for practice, not a clinical assessment.</p>`);
  $('#reader').onclick=guide;
}
function renderModes() {
  $('#modes').innerHTML=Object.entries(modes).map(([id,m],i)=>`<button data-mode="${id}" aria-pressed="${mode===id}">${levelIcon(i)}${m.name}</button>`).join('');
  $('#rule').innerHTML=modes[mode].rule;
  document.body.dataset.mode=mode;
}
function hud(ms) {
  const s=stats(rows);
  $('#score').textContent=s.score;
  $('#accuracy').textContent=(s.accuracy??0)+'%';
  updateTime(ms);
}
function updateTime(ms) {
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
let catDirection='normal';
function wordBoard() {
  catDirection=Math.random()<.5?'normal':'reverse';
  $('#board').innerHTML=`<div class="stimulus">${mode==='medium'?cat:''}<div class="word"></div></div>
  <div class="inks">${inks.map((color,i)=>`<button class="ink" data-value="${color}" aria-label="${color}" aria-keyshortcuts="${i+1}"><span class="orb" style="--paint:${palette[color]}">${color}</span><kbd aria-hidden="true">${i+1}</kbd></button>`).join('')}</div>`;
}
function paint() {
  const el=$('.word');
  if (mode==='medium') {
    $('.stimulus').style.setProperty('--cat-direction',catDirection);
    $('.stimulus').style.setProperty('--tint',['#e3eaff','#fff2cf','#ffe1e1','#e0faec','#f3e2ff'][rows.length%5]);
  }
  el.textContent=task.word;
  el.style.color=palette[task.ink];
  if (task.ink==='Yellow') el.style.color='#e6a000';
}
function lobby(selected=mode) {
  cancelAnimationFrame(raf);
  phase='idle';rows=[];mode=selected;
  document.body.classList.remove('running');
  renderModes();hud(0);feedback();
  $('#action').innerHTML=button('start','Start game','play');
  $('#start').onclick=start;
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
function start() {
  unlock(); cancelAnimationFrame(raf);
  document.body.classList.add('running');
  nextWord=Mind.words(); rows=[]; phase='count';
  hud(0);feedback();
  $('#board').innerHTML=`<div class="done"><h2>Get ready</h2><div class="count">3</div></div>`;
  $('#action').innerHTML=button('cancel','Cancel','','secondary');
  $('#cancel').onclick=()=>lobby();
  $('#note').textContent=modes[mode].name+' · 60 seconds';
  due=performance.now()+1800;
  window.scrollTo(0,0);
  raf=requestAnimationFrame(loop);
}
function nextTask(ms) {
  started=ms;
  phase='answer';task=nextWord();paint();
}
function begin(now) {
  clock=new Clock(now);
  $('#action').innerHTML=button('pause','Pause','pause','secondary');
  $('#pause').onclick=pause;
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
    if (ms>=duration) return finish();
    updateTime(ms);
    if(mode==='difficult') cardTimer(ms);
  }
  raf=requestAnimationFrame(loop);
}
function answer(value,promptIndex) {
  if (!['idle','answer'].includes(phase)||modal.open) return;
  if (mode==='difficult') {
    if(phase!=='answer')return;
    const ms=clock.elapsed(performance.now());
    if(ms>=duration)return finish();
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
  if (ms>=duration) return finish();
  if (ms-started<100) return;
  const row=response(mode,correct,ms-started,ms,task.congruent?'match':'conflict');
  rows.push(row);hud(ms);tick(correct);
  feedback(correct?`+${row.quality} points  ·  ${row.ms} ms`:`The answer was ${task.answer}`,correct);
  nextTask(ms);
}
function finish() {
  cancelAnimationFrame(raf);
  phase='done';hud(duration);feedback();
  results();
  $('#action').innerHTML=button('again','Play again','replay')+button('menu','Change mode','','secondary');
  $('#again').onclick=start;$('#menu').onclick=()=>lobby();
  window.scrollTo(0,0);
}
function pause() {
  if (phase==='count') return lobby();
  if (!['answer','memory','review'].includes(phase)) return;
  const now=performance.now();
  if(clock.elapsed(now)>=duration)return finish();
  beforePause=phase;phase='paused';clock.pause(now);
  cancelAnimationFrame(raf);
  $('#board').style.visibility='hidden';
  show('Game paused',`<p>${modes[mode].name} · ${Math.ceil((duration-clock.elapsed(now))/1000)} seconds left. Quitting discards this round.</p>
    <div class="actions">${button('resume','Resume','play')}${button('quit','Quit game','','secondary')}</div>`,false);
  $('#resume').onclick=()=>{
    closeDialog(); $('#board').style.visibility='';
    clock.resume(performance.now());phase=beforePause;raf=requestAnimationFrame(loop);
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
