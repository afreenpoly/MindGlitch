/** Four-card memory challenge. The position map stays private until review. */
(function(root) {
  const {pick,shuffle,palette}=typeof module==='undefined'?root.Mind:require('./engine.js');
  const shapes=['Circle','Triangle','Square','Rectangle'];
  const colors=Object.keys(palette);
  const numbers=['1','2','3','4'];
  // label, possible answers, highlighted area in the card reader
  const fields={
    bg:['Card background',colors,'base'],
    shape:['Outer shape',shapes,'outer'],
    shapeInk:['Outer shape color',colors,'outer'],
    inner:['Inner shape',shapes,'inner'],
    innerInk:['Inner shape color',colors,'inner'],
    digit:['Visible number',numbers,'number'],
    digitInk:['Number color',colors,'number'],
    top:['Color word',colors,'top'],
    topInk:['Color word ink',colors,'top'],
    topBg:['Color word background',colors,'top'],
    bottom:['Shape word',shapes,'bottom'],
    bottomInk:['Shape word ink',colors,'bottom'],
    bottomBg:['Shape word background',colors,'bottom']
  };
  function card(digit) {
    const bg=pick(colors),shapeInk=pick(colors,bg),innerInk=pick(colors,shapeInk);
    const shape=pick(shapes),inner=pick(shapes,shape);
    const topBg=pick(colors,shapeInk),bottomBg=pick(colors,shapeInk);
    return {bg,shape,shapeInk,inner,innerInk,digit,digitInk:pick(colors,innerInk),
      top:pick(colors),topInk:pick(colors,topBg),topBg,
      bottom:pick(shapes),bottomInk:pick(colors,bottomBg),bottomBg};
  }
  // The timed game keeps its two independent rows. Zen builds one longer
  // question every three sets, starting with the most visible features.
  const simple=['bg','shape','shapeInk','inner','digit','digitInk'];
  function makeRound(zenSet=0) {
    const order=shuffle(numbers);
    // Derange the overlay numbers so looking for the visible digit never locates the right card.
    const shift=pick([1,2,3]);
    const cards=order.map((_,i)=>card(order[(i+shift)%4]));
    const count=zenSet>6?4:zenSet>3?3:2;
    const keys=shuffle(zenSet && count===2?simple:Object.keys(fields));
    const prompts=shuffle(numbers).slice(0,count).map((id,i)=>{
      const key=keys[i], index=order.indexOf(id),answer=cards[index][key];
      const choices=zenSet?fields[key][1]:shuffle([answer,...shuffle(fields[key][1].filter(v=>v!==answer)).slice(0,3)]);
      return {id,key,index,label:fields[key][0],choices,answer};
    });
    return {order,cards,prompts};
  }
  const example={bg:'Black',shape:'Triangle',shapeInk:'Purple',inner:'Rectangle',innerInk:'Blue',digit:'1',digitInk:'Black',top:'Orange',topInk:'Blue',topBg:'White',bottom:'Circle',bottomInk:'Yellow',bottomBg:'Black'};
  const sample=[
    {...example,bg:'Green',shape:'Circle',shapeInk:'White',inner:'Triangle',innerInk:'Orange',digit:'3',topBg:'Purple',top:'Green',topInk:'White',bottomBg:'Blue',bottom:'Square'},
    {...example,bg:'Red',shape:'Rectangle',shapeInk:'Yellow',inner:'Circle',innerInk:'Green',digit:'2',digitInk:'White',top:'Green',topInk:'Red',bottom:'Triangle',bottomInk:'Green',bottomBg:'White'},
    example,
    {...example,bg:'White',shape:'Square',shapeInk:'Green',inner:'Square',innerInk:'Yellow',digit:'4',digitInk:'Purple',top:'Red',topInk:'Black',topBg:'Orange',bottom:'Rectangle',bottomBg:'Black',bottomInk:'White'}
  ];
  function geometry(shape,small) {
    const d=small?46:164;
    if(shape==='Circle')return `<circle cx="100" cy="100" r="${d/2}"/>`;
    if(shape==='Triangle')return small?'<path d="M100 74 56 124H144Z"/>':'<path d="M100 10 8 184H192Z"/>';
    const w=shape==='Rectangle'?(small?98:178):d, h=shape==='Rectangle'?(small?41:117):d;
    return `<rect x="${100-w/2}" y="${100-h/2}" width="${w}" height="${h}" rx="1"/>`;
  }
  function draw(c,highlight='') {
    const region=fields[highlight]?.[2];
    const area=(kind,content)=>`<g opacity="${!region||region===kind?1:.36}">${content}</g>`;
    const text=(v,y,size,ink)=>`<text x="100" y="${y}" fill="${palette[ink]}" font-size="${size}" font-weight="bold" text-anchor="middle" stroke="${['Black','Purple','Blue','Red'].includes(ink)?'white':'#161322'}" stroke-width="${size*.10}" stroke-linejoin="round" paint-order="stroke fill">${v.toUpperCase()}</text>`;
    const label=(key,y)=>area(key,`<rect x="24" y="${y-22}" width="152" height="30" rx="5" stroke="#17142b" stroke-width="1.4" fill="${palette[c[key+'Bg']]}"/>${text(c[key],y+1,c[key].length>8?20:23,c[key+'Ink'])}`);
    return `<svg class="memory-card" viewBox="0 0 200 200" role="img" aria-label="Card showing ${c.top}, ${c.digit}, ${c.bottom}">
      ${area('base',`<rect x="1" y="1" width="198" height="198" rx="13" stroke="#1b1934" stroke-width="2" fill="${palette[c.bg]}"/>`)}
      ${area('outer',`<g stroke="#14152b" stroke-width="1.25" fill="${palette[c.shapeInk]}">${geometry(c.shape,false)}</g>`)}
      ${area('inner',`<g stroke="#14152b" stroke-width="1.3" fill="${palette[c.innerInk]}">${geometry(c.inner,true)}</g>`)}
      ${area('number',text(c.digit,113,39,c.digitInk))}
      ${label('top',59)}${label('bottom',156)}
    </svg>`;
  }
  const api={makeRound,draw,fields,example,sample,numbers,shapes};
  if(typeof module!=='undefined') module.exports=api;
  root.Cards=api;
})(globalThis);
