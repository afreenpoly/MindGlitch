'use strict';
let round, selections;
const memoryTime=3500, reviewTime=1600;
function cardGrid(items) {
  return `<div class="card-grid">${items.map(item=>`<div>${item}</div>`).join('')}</div>`;
}
function cardLobby() {
  $('#board').innerHTML=`<div class="sample-title">Memorize the order, then read the cards</div>
    ${cardGrid(Cards.sample.map((c,i)=>`<div class="original">Original ${[1,4,2,3][i]}</div>${Cards.draw(c)}`))}
    <p class="sample-line">On original <b>2</b>, the inner shape is a <b>blue rectangle</b>.</p>`;
  $('#feedback').innerHTML=button('reader','How to read a card','book','plain');
  $('#reader').onclick=guide;
  $('#note').textContent='Four cards · Both questions appear together';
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
function memorize(ms) {
  phase='memory';round=Cards.makeRound();selections=[null,null];due=ms+memoryTime;
  feedback();
  $('#board').innerHTML=`<div class="sample-title">Memorize these positions</div>
    ${cardGrid(round.order.map(v=>`<div class="back">${v}</div>`))}
    ${zen?button('flip','Show cards','','secondary'):'<div class="memory-meter"><div></div></div>'}
    <p class="sample-line">Use this order after the cards turn over.</p>`;
  if(zen)$('#flip').onclick=()=>askPair(clock.elapsed(performance.now()));
}
function cardTimer(ms) {
  if(zen)return;
  if(phase==='memory') {
    if(ms>=due) askPair(ms);
    else $('.memory-meter div').style.transform='scaleX('+Math.min(1,(due-ms)/memoryTime)+')';
  } else if(phase==='review' && ms>=due) memorize(ms);
}
function askPair(ms) {
  phase='answer';started=ms;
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
function chooseCard(n,value,ms) {
  const prompt=round.prompts[n];
  if(!prompt || !prompt.choices.includes(value))return;
  selections[n]={value,at:ms};
  if(selections.some(s=>!s)) {
    document.querySelectorAll(`[data-prompt="${n}"]`).forEach(b=>
      b.setAttribute('aria-pressed',String(b.dataset.value===value)));
    feedback('Pick the other answer to submit both.');
    return;
  }
  // Both prompts share the same reveal time. Save the last choice in each row.
  const answers=round.prompts.map((p,i)=>{
    const choice=selections[i];
    return response(mode,choice.value===p.answer,choice.at-started,choice.at,p.key);
  });
  record(...answers.slice().sort((a,b)=>a.at-b.at));
  const hits=answers.filter(r=>r.correct).length;
  phase='review';due=ms+reviewTime;
  hud(ms);tick(hits===2);
  feedback(hits===2?'Both correct!':`${hits} of 2 correct`,hits===2);
  $('#board').innerHTML=`<div class="sample-title">Original order</div>
    ${cardGrid(round.cards.map((c,i)=>`<div class="original">Original ${round.order[i]}</div>${Cards.draw(c)}`))}
    <div class="review">${round.prompts.map((p,i)=>`<span class="${answers[i].correct?'hit':'miss'}">${answers[i].correct?'✓':'✗'} ${p.id} · ${p.label} — <b>${p.answer}</b></span>`).join('')}</div>
    ${zen?button('nextSet','Next set','','secondary'):''}`;
  if(zen)$('#nextSet').onclick=()=>memorize(clock.elapsed(performance.now()));
}
