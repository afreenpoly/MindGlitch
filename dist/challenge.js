'use strict';
let round, selections, setNumber, activePart, typed, lastBeat;
const memoryTime=3500, reviewTime=1600, answerTime=15000;
function cardGrid(items) {
  return `<div class="card-grid">${items.map(item=>`<div>${item}</div>`).join('')}</div>`;
}
function cardLobby() {
  $('#board').innerHTML=`<div class="sample-title">Memorize the order, then read the cards</div>
    ${cardGrid(Cards.sample.map((c,i)=>`<div class="original">Original ${[1,4,2,3][i]}</div>${Cards.draw(c)}`))}
    <p class="sample-line">On original <b>2</b>, the inner shape is a <b>blue rectangle</b>.</p>`;
  $('#feedback').innerHTML=button('reader','How to read a card','book','plain');
  $('#reader').onclick=guide;
  $('#note').textContent='Zen · 15 seconds per set · 2 to 4 answers';
}
function guide() {
  const descriptions={
    bg:'Look at the corners of the card, outside the large shape.',
    shape:'Find the largest geometric shape behind the labels.',
    shapeInk:'Look at the fill inside the large shape.',
    inner:'Find the small shape directly behind the digit.',
    innerInk:'Look at the fill of the small shape behind the digit.',
    digit:'Read the large digit only when asked for the visible number.',
    digitInk:'Name the color of the digit in the middle.',
    top:'Read the top word, regardless of its ink.',
    topInk:'Name the ink used to print the top word.',
    topBg:'Name the strip behind the top word.',
    bottom:'Read the word in the bottom strip.',
    bottomInk:'Name the ink used to print the bottom word.',
    bottomBg:'Name the strip behind the bottom word.'
  };
  show('How to read a card',`<p>Suppose you memorized this order. Where is original <b>2</b>?</p>
    <div class="order">${[1,4,2,3].map(n=>`<b class="${n===2?'chosen':''}">${n}</b>`).join('')}</div>
    <p>It’s the <b>third card</b>. The new digit is a decoy. Pick a label below to highlight that part of the card.</p>
    <div class="inspector"><div id="demo-card"></div><div id="caption" aria-live="polite"></div></div>
    <div class="parts">${Object.entries(Cards.fields).map(([key,[name]])=>`<button data-part="${key}">${name}</button>`).join('')}</div>
    <div class="actions">${button('gotit','Got it','check')}</div>`);
  function highlight(key) {
    $('#demo-card').innerHTML=Cards.draw(Cards.example,key);
    $('#caption').innerHTML=`<b>${Cards.fields[key][0]}</b><strong>${Cards.example[key]}</strong><p>${descriptions[key]}</p>`;
    document.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.part===key)));
  }
  $('.parts').onclick=e=>{if(e.target.dataset.part) highlight(e.target.dataset.part);};
  $('#gotit').onclick=closeDialog;
  highlight('inner');
}
function memorize(ms,set=1) {
  setNumber=set;
  phase='memory';round=Cards.makeRound(zen?set:0);due=ms+memoryTime;
  selections=round.prompts.map(()=>null);
  feedback();
  $('#board').innerHTML=`<div class="memorize"><div class="sample-title">${zen?'Set '+set+' · ':''}Memorize these positions</div>
    ${cardGrid(round.order.map(v=>`<div class="back">${v}</div>`))}
    <div class="memory-meter"><div></div></div>
    ${zen?button('flip','Show cards','','secondary'):''}
    <p class="sample-line">Use this order after the cards turn over.</p></div>`;
  if(zen) {
    feedback(`${round.prompts.length} answers · 15 seconds after the flip`);
    $('#flip').onclick=()=>revealCards(clock.elapsed(performance.now()));
    raf=requestAnimationFrame(loop);
  }
}
function cardTimer(ms) {
  if(phase==='memory') {
    if(ms>=due) revealCards(ms);
    else $('.memory-meter div').style.transform='scaleX('+Math.min(1,(due-ms)/memoryTime)+')';
  } else if(zen && phase==='answer') {
    if(ms>=due)return reviewCards(due,true);
    const left=due-ms, urgent=left<=3000;
    const seconds=Math.ceil(left/1000)+'s';
    if($('#set-time').textContent!==seconds)$('#set-time').textContent=seconds;
    $('#set-bar').style.transform='scaleX('+left/answerTime+')';
    $('.set-clock').classList.toggle('urgent',urgent);
    const beat=Math.floor((ms-started)*3/1000);
    if(beat!==lastBeat) {
      lastBeat=beat;
      clockClick(urgent);
    }
  } else if(!zen && phase==='review' && ms>=due) memorize(ms);
}
function revealCards(ms) {
  if(phase!=='memory')return;
  phase='answer';started=ms;
  if(zen) {
    due=ms+answerTime;lastBeat=-1;
    $('#board').innerHTML=`<div class="zen-board">
      ${cardGrid(round.cards.map(c=>Cards.draw(c)))}
      <div class="set-clock"><b>Set ${setNumber}</b><div><div id="set-bar"></div></div><b id="set-time" role="timer" aria-label="Time left"></b></div>
      <div class="compound"></div>
      <div class="slots" role="group" aria-label="Edit an answer"></div>
      <div class="choices" role="group" aria-labelledby="active-part"></div>
    </div>`;
    selectPart(0);
    cardTimer(ms);
    return;
  }
  $('#board').innerHTML=`<div class="pair-board">
    ${cardGrid(round.cards.map(c=>Cards.draw(c)))}
    <div class="questions">${round.prompts.map((p,n)=>`
      <div class="prompt" role="group" aria-labelledby="prompt-${n}">
        <div class="question" id="prompt-${n}"><b>Original ${p.id}</b> ${p.label}?</div>
        <div class="choices">${p.choices.map((value,i)=>{
          const key=4*n+i+1;
          return `<button class="choice" data-prompt="${n}" data-value="${value}" aria-pressed="false" aria-keyshortcuts="${key}"><kbd aria-hidden="true">${key}</kbd>${value}</button>`;
        }).join('')}</div>
      </div>`).join('')}</div></div>`;
  feedback('Pick one answer in each row.');
}
function selectPart(n) {
  activePart=n;typed='';
  const parts=round.prompts;
  $('.compound').innerHTML='Find the '+parts.map((p,i)=>{
    const join=i===0?'':i===parts.length-1?' and ':', ';
    return join+`<span${i===n?' id="active-part"':''}>${p.label.toLowerCase()} <b>(${p.id})</b></span>`;
  }).join('')+'.';
  $('.slots').innerHTML=parts.map((p,i)=>`
    <button data-slot="${i}" aria-pressed="${n===i}" aria-label="${p.label} on original ${p.id}, ${selections[i]?.value||'unanswered'}">${selections[i]?.value||'…'}</button>`).join('');
  $('.slots').onclick=e=>{
    const slot=e.target.closest('[data-slot]');
    if(slot && phase==='answer')selectPart(Number(slot.dataset.slot));
  };
  $('.zen-board .choices').innerHTML=parts[n].choices.map((value,i)=>`
    <button class="choice" data-prompt="${n}" data-value="${value}" aria-keyshortcuts="${i+1}" aria-pressed="${selections[n]?.value===value}"><kbd aria-hidden="true">${i+1}</kbd>${value}</button>`).join('');
  feedback(`Part ${n+1} of ${parts.length} · Use original ${parts[n].id}`);
}
function zenKey(e) {
  const choices=round.prompts[activePart].choices;
  if(/^[1-8]$/.test(e.key)) {
    e.preventDefault();
    return answer(choices[Number(e.key)-1],activePart);
  }
  if(e.key==='Backspace') {
    e.preventDefault();
    if(!typed)return selectPart(Math.max(0,activePart-1));
    typed=typed.slice(0,-1);
  } else if(/^[a-z]$/i.test(e.key)) {
    e.preventDefault();
    const prefix=typed+e.key.toLowerCase();
    const match=choices.find(v=>v.toLowerCase().startsWith(prefix));
    if(!match)return;
    if(match.length===prefix.length)return answer(match,activePart);
    typed=prefix;
  } else return;
  $('.slots [aria-pressed=true]').textContent=typed||selections[activePart]?.value||'…';
}
function chooseCard(n,value,ms) {
  const prompt=round.prompts[n];
  if(!prompt || !prompt.choices.includes(value))return;
  selections[n]={value,at:ms};
  if(selections.some(s=>!s)) {
    if(zen)return selectPart(selections.indexOf(null));
    document.querySelectorAll(`[data-prompt="${n}"]`).forEach(b=>
      b.setAttribute('aria-pressed',String(b.dataset.value===value)));
    feedback('Pick the other answer to submit both.');
    return;
  }
  reviewCards(ms);
}
function reviewCards(ms,expired=false) {
  if(zen)cancelAnimationFrame(raf);
  // All parts share one reveal time. A blank costs a miss at the deadline.
  const answers=round.prompts.map((p,i)=>{
    const choice=selections[i];
    const at=choice?.at??ms;
    const row=response(mode,choice?.value===p.answer,at-started,at,p.key);
    if(!choice)row.timeout=true;
    return row;
  });
  record(...answers.slice().sort((a,b)=>a.at-b.at));
  const hits=answers.filter(r=>r.correct).length;
  const perfect=hits===answers.length;
  hud(ms);tick(perfect);
  if(zen && perfect)return memorize(ms,setNumber+1);
  phase='review';due=ms+reviewTime;
  feedback((expired?'Time’s up · ':'')+(perfect?'All correct!':`${hits} of ${answers.length} correct`),perfect);
  $('#board').innerHTML=`<div class="solutions"><div class="sample-title">Original order</div>
    ${cardGrid(round.cards.map((c,i)=>`<div class="original">Original ${round.order[i]}</div>${Cards.draw(c)}`))}
    <div class="review">${round.prompts.map((p,i)=>`<span class="${answers[i].correct?'hit':'miss'}">${answers[i].correct?'✓':'✗'} ${p.id} · ${p.label} — ${zen&&!answers[i].correct?(selections[i]?.value||'Blank')+' → ':''}<b>${p.answer}</b></span>`).join('')}</div>
    ${zen?button('nextSet','Next set','','secondary'):''}</div>`;
  if(zen)$('#nextSet').onclick=()=>memorize(clock.elapsed(performance.now()),setNumber+1);
}
