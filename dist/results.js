'use strict';
const historyKey='games.v1', limit=100;
let sessions, currentGame, filter='easy';
const dateLabel=at=>new Date(at).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const asTime=v=>v==null?'—':v>=1000?(v/1000).toFixed(2)+' s':v+' ms';
const asPercent=v=>v==null?'—':v+'%';
const activeTime=ms=>{
  const seconds=Math.floor(ms/1000), pad=n=>String(n).padStart(2,'0');
  return (seconds>=3600?Math.floor(seconds/3600)+'h ':'')+pad(Math.floor(seconds/60)%60)+'m '+pad(seconds%60)+'s';
};
function validSummary(s) {
  const positive=n=>Number.isSafeInteger(n)&&n>=0;
  return s && ['total','score','right','best','streak','ms','quality','width'].every(k=>positive(s[k])) &&
    s.total>detailLimit && s.right<=s.total && s.width>0 &&
    (s.firstMiss===null||['match','conflict'].includes(s.firstMiss)||Object.hasOwn(Cards.fields,s.firstMiss)) &&
    ['match','conflict'].every(k=>Array.isArray(s[k])&&s[k].length===2&&s[k].every(positive)) &&
    Array.isArray(s.bins)&&s.bins.length<=16&&s.bins.every(b=>b&&positive(b.ms)&&positive(b.quality)&&positive(b.count)&&b.count) &&
    s.bins.reduce((sum,b)=>sum+b.count,0)===s.total;
}
function readSessions() {
  const list=storage.read(historyKey,[]);
  if (!Array.isArray(list)) return [];
  return list.filter(s=>s && Object.hasOwn(modes,s.mode) && Number.isSafeInteger(s.date) &&
    (s.zen===undefined || typeof s.zen==='boolean') &&
    (!s.zen || Number.isFinite(s.played)&&s.played>=0) &&
    (s.summary===undefined || (s.zen && validSummary(s.summary))) &&
    Array.isArray(s.rows) && s.rows.length && s.rows.length<=(s.zen?detailLimit:600) && s.rows.every(r=>r &&
      typeof r.correct==='boolean' && Number.isFinite(r.ms) && r.ms>=0 && (s.zen||r.ms<=duration) &&
      Number.isFinite(r.quality) && r.quality>=0 && r.quality<=100 && Number.isFinite(r.at) &&
      (['match','conflict'].includes(r.condition)||Object.hasOwn(Cards.fields,r.condition)))).slice(0,limit);
}
const aggregateGame=g=>g.summary||Mind.aggregate(g.rows);
const gameStats=g=>Mind.metrics(aggregateGame(g));
function results(played) {
  const s=Mind.metrics(totals);
  if(storage.available)sessions=readSessions();
  const earlier=sessions.filter(g=>g.mode===mode&&!!g.zen===zen);
  const best=!zen && earlier.length && s.score>Math.max(...earlier.map(g=>gameStats(g).score));
  if(s.total){
    currentGame={mode,zen,played,rows,date:Date.now()};
    if(s.total>rows.length) currentGame.summary=totals;
    sessions=[currentGame,...sessions].slice(0,limit);
    storage.write(historyKey,sessions);
  }
  $('#board').innerHTML=`<div class="done">${icon('trophy')}<h2>${zen?'Zen session complete':best?'New personal best!':'Time’s up!'}</h2>
    ${zen?`<b>${activeTime(played)} of active play</b>`:''}
    <p>${s.total?`${s.right} of ${s.total} correct · ${asTime(s.speed)} average · Best streak ${s.best}`:'No answers recorded. Try a new round when you’re ready.'}</p>
    ${s.total?button('charts','View results','chart','secondary'):''}</div>`;
  if(s.total)$('#charts').onclick=()=>details(currentGame,false);
  $('#note').textContent=!s.total?'':storage.available?'Saved in History on this device.':'Storage unavailable. Results will last until this tab closes.';
}
function metric(label,value) {return `<div><span>${label}</span><strong>${value}</strong></div>`;}
function graph(data, baseline, type) {
  if(!data.length)return '';
  const high=type==='quality'?100:Math.max(1,...data,baseline||0);
  const x=i=>data.length===1?150:5+290*i/(data.length-1);
  const y=v=>104-v/high*93;
  const color=type==='quality'?'#119867':'#4973ed',dash=type==='quality'?'#ed9124':'#9965d9';
  const fmt=type==='speed'?asTime:v=>String(v);
  const points=data.map((v,i)=>x(i)+','+y(v)).join(' ');
  const svg=`<svg class="plot" viewBox="0 0 300 112" aria-hidden="true">
    <path d="M0 11h300M0 57h300M0 104h300" stroke="#dedcec" stroke-width="1" stroke-dasharray="2 3"/>
    ${data.length>1?`<polygon points="5,104 ${points} 295,104" fill="${color}" opacity=".08"/>`:''}
    ${baseline===null?'':`<path d="M0 ${y(baseline)}h300" stroke="${dash}" stroke-width="1.7" stroke-dasharray="6 4"/>`}
    <polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>
    ${data.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3.1" stroke="white" stroke-width="1" fill="${color}"><title>${fmt(v)}</title></circle>`).join('')}
  </svg>`;
  return `<div class="graph" role="img" aria-label="${type} trend, in order. ${data.map(fmt).join(', ')}">
  <div class="axis"><span>${fmt(high)}</span><span>0</span></div>${svg}</div>
  <div class="ends"><span>${type==='score'?'Oldest':'Start'}</span><span>${type==='score'?'Latest':'End'}</span></div>
  ${baseline===null?'':`<div class="baseline"><i style="border-color:${dash}"></i>Earlier average · ${fmt(baseline)}</div>`}`;
}
function insight(g) {
  const s=aggregateGame(g);
  if(g.mode==='difficult'){
    const trouble=s.firstMiss;
    return trouble?`Your first miss was on <b>${Cards.fields[trouble]?.[0]||'a card'}</b>. Try that label in the card guide.`:'Every answer was correct. Try to solve more sets in your next round.';
  }
  const speed=kind=>s[kind][1]?Math.round(s[kind][0]/s[kind][1]):null;
  const match=speed('match'),conflict=speed('conflict');
  if(match===null||conflict===null)return 'Answer both matching and conflicting words correctly for a speed comparison.';
  return `On correct answers, matching words took <b>${asTime(match)}</b> on average and conflicting words took <b>${asTime(conflict)}</b>. ${match===conflict?'Your averages were equal.':`Conflicting words were ${asTime(Math.abs(match-conflict))} ${conflict>match?'slower':'faster'} this round.`}`;
}
function details(g,back) {
  const full=aggregateGame(g),s=Mind.metrics(full);
  const prior=sessions.filter(t=>t.date<g.date && t.mode===g.mode && !!t.zen===!!g.zen).map(aggregateGame);
  const count=prior.reduce((sum,x)=>sum+x.total,0);
  const baseline=key=>count?Math.round(prior.reduce((sum,x)=>sum+x[key],0)/count):null;
  const size=full.width;
  const series=key=>full.bins.map(bin=>Math.round(bin[key]/bin.count));
  const line=(key,title,desc)=>`<h3 class="row">${title}<b>${key==='ms'?asTime(s.speed):s.quality+'/100'}</b></h3>
    <p>${desc}</p>${graph(series(key),baseline(key),key==='ms'?'speed':'quality')}`;
  show(modes[g.mode].name+(g.zen?' · Zen results':' results'),`<p>${dateLabel(g.date)} · ${g.zen?activeTime(g.played):'60 seconds'} · ${s.right} of ${s.total} correct</p>
    <div class="metrics">${metric('Score',s.score)}${metric('Accuracy',asPercent(s.accuracy))}${metric('Best streak',s.best)}</div>
    <div class="insight">${insight(g)}</div>
    ${line('quality','Response quality','Higher is better. Faster correct answers earn more. Misses count as zero.')}
    ${line('ms','Response speed',g.mode==='difficult'?'From the card reveal to each final selection. Lower is faster.':'Lower is faster. Includes correct answers and misses.')}
    <p class="fine">${size===1?'Each dot is one answer.':`Each dot averages up to ${size} consecutive answers.`} ${prior.length?'Dashed lines average all earlier answers in this mode.':'Play this mode again to compare with your previous average.'}</p>
    <details><summary>Review ${s.total>g.rows.length?'last ':''}${g.rows.length} answers</summary><table><thead><tr><th>Time</th><th>Prompt</th><th>Speed</th><th>Result</th></tr></thead>
    <tbody>${g.rows.map(r=>`<tr><td>${(r.at/1000).toFixed(1)}s</td><td>${Cards.fields[r.condition]?.[0]||(r.condition==='match'?'Match':'Conflict')}</td><td>${asTime(r.ms)}</td><td class="${r.correct?'hit':'miss'}">${r.correct?'Hit':r.timeout?'Time up':'Miss'}</td></tr>`).join('')}</tbody></table></details>
    <div class="actions">${button('records',back?'Back to history':'View history','history','secondary')}${button('retry','Play again','replay')}</div>`);
  $('#records').onclick=()=>historyView(g.mode,!!g.zen);
  $('#retry').onclick=()=>{closeDialog();lobby(g.mode);start(!!g.zen);};
}
function historyView(selected=mode,showZen=zen) {
  if(storage.available)sessions=readSessions();
  filter=selected;
  const sameFormat=sessions.filter(g=>!!g.zen===showZen);
  const list=sameFormat.filter(g=>g.mode===filter);
  const summaries=list.map(gameStats);
  const title=modes[filter].name;
  show('History',`<div class="format-switch" role="group" aria-label="Session type">
    <button id="timed-history" aria-pressed="${!showZen}">${icon('time')}60 seconds</button>
    <button id="zen-history" aria-pressed="${showZen}">${icon('infinity')}Zen mode</button>
  </div><div class="history-switch">${Object.entries(modes).map(([key,m])=>`<button data-filter="${key}" aria-pressed="${filter===key}">${m.name} (${sameFormat.filter(g=>g.mode===key).length})</button>`).join('')}</div>
    ${list.length?`<div class="metrics">${metric('Games',list.length)}${showZen?metric('Best streak',Math.max(...summaries.map(s=>s.best))):metric('Best score',Math.max(...summaries.map(s=>s.score)))}${metric('Avg. accuracy',Mind.mean(summaries.map(s=>s.accuracy))+'%')}</div>
    ${list.length>1?`<h3>Recent ${showZen?'streaks':'scores'}</h3>${graph(summaries.slice(0,15).map(s=>showZen?s.best:s.score).reverse(),null,'score')}`:''}
    <h3>Past games</h3><div class="records">${list.map((g,i)=>`<button data-record="${i}"><span>${dateLabel(g.date)}<small>${showZen?activeTime(g.played)+' · ':''}${summaries[i].accuracy}% accuracy · ${asTime(summaries[i].speed)} avg.</small></span><b>${summaries[i].score} pts</b>${icon('chart')}</button>`).join('')}</div>`:
      `<div class="empty">${icon('history')}<h3>No ${title}${showZen?' Zen':''} games yet</h3><p>${showZen?'Finish a Zen session':'Complete a 60-second game'} to see your scores and reaction times here.</p>${button('trygame','Play '+title+(showZen?' Zen':''),'play')}</div>`}
    <p class="fine">${storage.available?'The last 100 completed games with answers stay on this device.':'Storage unavailable. Results last only in this tab.'}</p>
    ${sessions.length?button('erase','Clear all history','','clear'):''}`);
  $('#timed-history').onclick=()=>historyView(filter,false);
  $('#zen-history').onclick=()=>historyView(filter,true);
  $('.history-switch').onclick=e=>{if(e.target.dataset.filter)historyView(e.target.dataset.filter,showZen);};
  if($('#trygame'))$('#trygame').onclick=()=>{closeDialog();lobby(filter);start(showZen);};
  if($('.records'))$('.records').onclick=e=>{
    const b=e.target.closest('[data-record]');
    if(b)details(list[Number(b.dataset.record)],true);
  };
  if($('#erase'))$('#erase').onclick=()=>{
    show('Clear all history?',`<p>Remove all ${sessions.length} saved games across every mode from this device? This cannot be undone.</p><div class="actions">${button('keep','Cancel','','secondary')}${button('confirm','Clear history','','primary danger')}</div>`);
    $('#keep').onclick=()=>historyView(filter,showZen);
    $('#confirm').onclick=()=>{
      try {localStorage.removeItem('mg:'+historyKey);}catch {storage.available=false;}
      sessions=[]; currentGame=null;
      if(phase==='done')lobby();
      historyView(filter,showZen);
    };
  };
}
