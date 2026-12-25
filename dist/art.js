'use strict';
const drawings = {
  help:'<circle cx="12" cy="12" r="9.3"/><path d="M9.1 9a3 3 0 0 1 5.9.6c0 2.4-3 2.3-3 4.1M12 17h.01"/>',
  history:'<path d="M3 5v5h5M3 10a9 9 0 1 1 1.9 8M12 7.5V12l3.3 2"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9a4.5 4.5 0 0 1 0 6M19 5.5a9 9 0 0 1 0 13"/>',
  muted:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  time:'<circle cx="12" cy="13.5" r="8"/><path d="M10 2h4m-2 0v3m6 2 1.5-1.5M12 9v5l3 1.5"/>',
  target:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.3"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  trophy:'<path d="M6.5 4h11v4q0 7-5.5 7T6.5 8zM6 6H2.5c0 4 1 6 5.2 6M18 6h3.5c0 4-1 6-5.2 6M12 15v4m-4 2h8m-6-2h4"/>',
  play:'<path fill="currentColor" stroke-width="1.4" d="M6 4.7q0-2 2-1l12 7.2q2 1.1 0 2.2L8 20.3q-2 1-2-1z"/>',
  infinity:'<path d="M12 12c-2.3-3-4.1-5-6.3-5a5 5 0 0 0 0 10c4.5 0 8-10 12.6-10a5 5 0 0 1 0 10c-2.2 0-4-2-6.3-5Z"/>',
  pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  keyboard:'<rect x="1" y="5" width="22" height="14" rx="3"/><path d="M5 9h.01M9.5 9h.01M14 9h.01M18.5 9h.01M5 12.4h.01M9.5 12.4h.01M14 12.4h.01M18.5 12.4h.01M9 16h6"/>',
  replay:'<path d="M3 6v6h6M3 12a9 9 0 1 1 3 6"/>',
  chart:'<path d="M4 4v16h16M8 14l4-5 3 2 5-6"/>',
  check:'<path d="M4 13l5 5L20 6"/>',
  motion:'<path d="M3 8h8M5 12h5m-7 4h8"/><circle cx="16" cy="12" r="5"/>',
  book:'<path d="M12 6C9 4 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>'
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`;
}
function levelIcon(n) {
  return `<svg class="level" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">${[0,1,2].map(i=>`<rect x="${2+i*6}" y="${12-i*4.5}" width="4" height="${6+i*4.5}" rx="1.3" opacity="${i<=n?1:.26}"/>`).join('')}</svg>`;
}
// Hand-drawn sprites live outside the hit area. The eyes animate independently.
const blossom = `<svg class="buddy flower" viewBox="0 0 200 204" fill="none" stroke="#242039" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round">
<ellipse cx="99" cy="188" rx="65" ry="7" fill="#dfdcfa" stroke="none"/>
<path d="M77 139q7 23-13 39m44-37q-2 22 16 36" stroke-width="7"/>
<path d="M71 173q6 8-1 13l-26-1c-2-13 16-18 27-12m45 0q13-8 25 5l1 7h-30q-2-7 4-12" fill="#28233d"/>
<g transform="rotate(-12 96 90)">
<path d="M44 106q-29 3-26 30m126-38q27-5 35-28" stroke-width="6"/>
<path d="M20 129q-12-2-12 11l3 8 9-1 7-8-1-7zm155-52q-12-4-7-16l6-10q5-2 5 7l6-9q6-4 5 4l-3 9q8-8 9-1-1 12-13 17z" fill="#fff" stroke-width="3.6"/>
<path d="M96 32C116 1 155 21 146 57c36-1 41 48 9 54 20 29-12 60-41 40-9 35-56 26-55-7-34 12-55-30-27-51-32-21-13-61 20-53 4-30 35-33 44-8Z" fill="#9670ff"/>
<path d="M32 97c-13 25 5 47 34 36-4 31 36 40 48 13 26 18 52-8 42-29-1 25-29 26-47 16-13 21-31 8-33-9-21 5-41-8-44-27" fill="#7750e4" stroke="none"/>
<path d="M65 32q7-10 16-6m-51 39q1-9 10-12" stroke="#c9b6ff" stroke-width="7"/>
<g class="eyes"><ellipse cx="83" cy="77" rx="16" ry="23" fill="white" stroke-width="3.4"/><ellipse cx="116" cy="76" rx="16" ry="23" fill="white" stroke-width="3.4"/>
<g fill="#242039" stroke="none"><ellipse cx="90" cy="78" rx="8" ry="14"/><ellipse cx="123" cy="77" rx="8" ry="14"/><circle cx="93" cy="73" r="2.6" fill="#fff"/><circle cx="126" cy="72" r="2.6" fill="#fff"/></g></g>
<path d="M84 108q15 16 30-1" stroke-width="4.5"/><path d="m58 102-5 4m14-4-5 5m70-6-4 5m13-5-4 4" stroke="#ffbadc" stroke-width="4.8"/>
</g></svg>`;
const star = `<svg class="buddy star" viewBox="0 0 200 205" fill="none" stroke="#25203b" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round">
<ellipse cx="103" cy="190" rx="68" ry="7" fill="#dfdcfa" stroke="none"/>
<path d="M82 144q3 15-14 34m53-33q-1 16 12 33" stroke-width="7"/>
<path d="M75 174q6 5 0 12H44q-1-13 17-15zM127 173q14-7 24 6l2 7h-31q1-9 5-13" fill="#25203b"/>
<g transform="rotate(11 102 90)">
<path d="M54 108q-20 12-36-8m135 4q25-2 28 21" stroke-width="6"/>
<path d="M26 103c-3 5-11 6-15 0L4 93q-1-4 6-1l-1-7q4-5 10 6l2-4q7 0 5 16zm149 19q10-8 15 5l-2 10-10 1-6-7z" fill="#fff" stroke-width="3.6"/>
<path d="M119 21l16 35 41 6c16 3 20 19 7 31l-30 28 6 35c3 17-10 24-25 17l-32-17-35 16c-15 7-28-3-25-19l8-36-27-27c-12-13-5-29 10-30l38-4 18-36q14-23 30 1Z" fill="#ffca36"/>
<path d="M45 151c-2 15 8 23 21 17l36-16 36 18c14 4 20-2 18-16l-5-22c-1 12-7 20-21 17l-28-11-35 15q-15 5-18-19Z" fill="#ffab21" stroke="none"/>
<path d="m87 49 10-21m-56 44 20-2" stroke="#fff19b" stroke-width="7"/>
<g class="eyes"><ellipse cx="79" cy="91" rx="15" ry="22" fill="white" stroke-width="3.4"/><ellipse cx="111" cy="91" rx="15" ry="22" fill="white" stroke-width="3.4"/>
<g fill="#242039" stroke="none"><ellipse cx="73" cy="90" rx="8" ry="13"/><ellipse cx="105" cy="90" rx="8" ry="13"/><circle cx="75" cy="84" r="2.6" fill="#fff"/><circle cx="107" cy="84" r="2.6" fill="#fff"/></g></g>
<path d="M83 120q11 2 23-1c-1 16-21 19-23 1Z" fill="#302239" stroke-width="3"/><path d="M88 127q6-4 13 0-5 6-13 0" fill="#ff8a9e" stroke="none"/>
<path d="M55 114h9m62 0h9" stroke="#ff8571" stroke-width="8"/>
</g></svg>`;
const doodles = `<svg class="squiggle" viewBox="0 0 66 40"><path d="M5 28C12-10 26 63 34 19S54 43 62 6" stroke="#ac91ff" stroke-width="7" fill="none" stroke-linecap="round"/></svg>
<svg class="bolt" viewBox="0 0 47 60"><path d="M26 4L5 34l15-2-3 24 25-35-16 3Z" fill="#ffce52" stroke="#ebaa28" stroke-width="3.5" stroke-linejoin="round"/></svg>
<svg class="ring" viewBox="0 0 30 30"><circle cx="15" cy="15" r="11" fill="none" stroke="#76daba" stroke-width="6"/></svg>
${['spark1','spark2','spark3','spark4'].map(c=>`<svg class="${c}" viewBox="0 0 42 42"><path d="M21 3Q22 19 39 21 22 23 21 39 19 23 3 21 19 19 21 3Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`).join('')}`;
document.querySelector('.decor').innerHTML = blossom + star + doodles;
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const cat = `<svg viewBox="0 0 100 90" class="cat" aria-hidden="true" stroke="#302034" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
<path fill="#ffb56c" d="M12 45 10 10q1-5 7-2l21 14q11-4 24 0L85 8q6-3 6 3l-3 33C112 94-10 96 12 45Z"/>
<path d="m17 20 13 8-11 7zm66 0-13 8 11 7z" fill="#ff8584" stroke="none"/>
<path d="M45 24v7m7-8v11m7-10v5" stroke="#d57931"/>
<path fill="#fff3dd" stroke="none" d="M16 63q-3-17 15-18 14 1 19 9 6-10 22-9 17 1 12 19-10 12-34 13-26 0-34-14z"/>
<g fill="#2d263d"><ellipse cx="32" cy="47" rx="6" ry="8"/><ellipse cx="68" cy="47" rx="6" ry="8"/><path d="m47 54 3 3 4-3Z"/></g>
<path d="M50 57q-1 10-9 5m9-5q1 10 9 5M3 52l14 3M2 63l16-3m65-5 14-4m-14 9 14 2"/>
<g fill="white" stroke="none"><circle cx="34" cy="44" r="2.4"/><circle cx="70" cy="44" r="2.4"/></g>
</svg>`;
