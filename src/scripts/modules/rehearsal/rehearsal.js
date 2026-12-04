import { S, appState, cn, nn } from '../../core/state.js';
import { ACADEMY_LESSONS } from '../academy/academy.js';
import { compareSectionNames, normalizeSectionName } from '../../core/sections.js';
import { getLoopSelectedChain } from '../tree/engine.js';
import { $, SC, TY } from '../../core/constants.js';
import { voices } from '../dictionary/voicings.js';
import { rh } from '../ai/copilot-rag.js';

const RHL={
  es:{exit:'Salir',loop:'Repetir sección',panels:'Paneles',hide:'Ocultar panel',showAll:'Mostrar todos',structure:'Estructura',
    p1:'Guitarra rítmica · pisadas',p2:'Piano · pisadas',p3:'Guitarra líder · escala',p4:'Guitarra líder · frase / arpegio',p5:'Bajo · nota que suena',p6:'Bajo · escala completa',
    scNat:'Natural',scPent:'Pentatónica',scHarm:'Armónica',tonic:'Tónica',auto:'Auto',pos:'Traste base',fit:'Compatible con la pisada del acorde',autoStar:'★ Auto',
    srcArp:'Arpegio del acorde actual',srcScale:'Escala en la posición elegida',sound:'🔊 Sonar',string:'Cuerda',fret:'Traste',finger:'Dedo',open:'Al aire',
    root:'Raíz',fifth:'Quinta',bass:'Bajo (slash)',major:'Mayor',minor:'menor',next:'Sigue',lap:'Vuelta',
    legTonic:'Tónica',legChord:'Nota del acorde',legScale:'Escala',legOut:'Fuera de escala',phrIn:'Frase escrita para Re menor, afinación estándar',
    none:'Aún no hay estructura. Construye loops en el Árbol de Progresión (Módulo 1) y vuelve a abrir el Ensayo.',silence:'Silencio',scaleOf:'Escala de'},
  en:{exit:'Exit',loop:'Loop section',panels:'Panels',hide:'Hide panel',showAll:'Show all',structure:'Structure',
    p1:'Rhythm guitar · voicings',p2:'Piano · voicings',p3:'Lead guitar · scale',p4:'Lead guitar · phrase / arpeggio',p5:'Bass · sounding note',p6:'Bass · full scale',
    scNat:'Natural',scPent:'Pentatonic',scHarm:'Harmonic',tonic:'Tonic',auto:'Auto',pos:'Base fret',fit:'Fits the chord voicing',autoStar:'★ Auto',
    srcArp:'Current chord arpeggio',srcScale:'Scale in chosen position',sound:'🔊 Sound',string:'String',fret:'Fret',finger:'Finger',open:'Open',
    root:'Root',fifth:'Fifth',bass:'Bajo (slash)',major:'Major',minor:'minor',next:'Next',lap:'Round',
    legTonic:'Tonic',legChord:'Chord tone',legScale:'Scale',legOut:'Outside scale',phrIn:'Phrase written for D minor, standard tuning',
    none:'No structure yet. Build loops in the Progression Tree (Module 1) and reopen Rehearsal.',silence:'Rest',scaleOf:'Scale of'}
};

export const rt=k=>((RHL[S.lang]||RHL.es)[k])??RHL.es[k]??k;

export const RH={
  sel:null,
  manualIdx:0,
  loopSec:null,
  zoom:1,
  hidden:{},
  pos:0,posAuto:false,
  scaleType:'nat',tonicOv:'auto',
  src:'arp',phr:null,phrIdx:0,phrCtr:0,phrSound:false,
  bassPc:null
};

const RH_SCALES={
  nat:{M:[0,2,4,5,7,9,11],m:[0,2,3,5,7,8,10]},
  pent:{M:[0,2,4,7,9],m:[0,3,5,7,10]},
  harm:{M:[0,2,4,5,7,8,11],m:[0,2,3,5,7,8,11]}
};

const RH_MINOR_T=new Set(['m','m6','m7','m9','madd9','m7b5','dim','dim7']);

export const RH_BASS_TU=[28,33,38,43];

export function rhLoadPrefs(){
  try{
    const p=JSON.parse(localStorage.getItem('wikiRhPrefs')||'{}');
    if(p.hidden)RH.hidden=p.hidden;
    if(p.zoom)RH.zoom=Math.max(0.5,Math.min(1.8,p.zoom));
    if(typeof p.pos==='number')RH.pos=p.pos;
    if(p.posAuto!==undefined)RH.posAuto=!!p.posAuto;
    if(p.scaleType)RH.scaleType=p.scaleType;
    if(p.src&&(p.src==='arp'||p.src==='scale'||ACADEMY_LESSONS[p.src]))RH.src=p.src;
    if(p.phrSound!==undefined)RH.phrSound=!!p.phrSound;
  }catch(e){}
}

export function rhSavePrefs(){
  try{localStorage.setItem('wikiRhPrefs',JSON.stringify({hidden:RH.hidden,zoom:RH.zoom,pos:RH.pos,posAuto:RH.posAuto,scaleType:RH.scaleType,src:RH.src,phrSound:RH.phrSound}))}catch(e){}
}

export function rhSections(){
  S.loops.forEach(l=>l.name=normalizeSectionName(l.name));
  return [...new Set(S.loops.map(l=>l.name))].sort(compareSectionNames);
}

export function rhSectionLoop(name){
  return S.loops.find(l=>l.name===name&&getLoopSelectedChain(l).length)||null;
}

export function rhChordPcs(c){
  if(!c||c.silence)return[];
  const pcs=(TY[c.t]||[0,4,7]).map(i=>(c.r+i)%12);
  if(c.slash!==null&&c.slash!==undefined&&!pcs.includes(c.slash))pcs.push(c.slash);
  return pcs;
}

export function rhDetectKey(chords){
  const cs=chords.filter(c=>c&&!c.silence);
  if(!cs.length)return{t:S.root,mode:S.mode};
  let best=null;
  const tonics=RH.tonicOv==='auto'?[0,1,2,3,4,5,6,7,8,9,10,11]:[+RH.tonicOv];
  tonics.forEach(t=>['M','m'].forEach(mode=>{
    const sc=new Set(SC[mode].map(i=>(t+i)%12));
    if(mode==='m')sc.add((t+11)%12);
    let s=0;
    cs.forEach(c=>(TY[c.t]||[0,4,7]).forEach(i=>{s+=sc.has((c.r+i)%12)?1:-1.5}));
    const f=cs[0],l=cs[cs.length-1];
    if(f.r===t){s+=2.5;if(RH_MINOR_T.has(f.t)===(mode==='m'))s+=1.5}
    if(l.r===t)s+=0.8;
    if(cs.some(c=>c.r===(t+7)%12&&(c.t==='7'||c.t==='9')))s+=1;
    if(t===S.root&&mode===S.mode)s+=0.5;
    if(!best||s>best.s)best={t,mode,s};
  }));
  return best;
}

export function rhScalePcs(key){
  return (RH_SCALES[RH.scaleType]||RH_SCALES.nat)[key.mode].map(i=>(key.t+i)%12);
}

export function rhKeyLabel(key){
  const sc={nat:rt('scNat'),pent:rt('scPent'),harm:rt('scHarm')}[RH.scaleType];
  return `${nn(key.t)} ${key.mode==='M'?rt('major'):rt('minor')} · ${sc}`;
}

export function rhState(){
  const secs=rhSections();
  let name=null,rep=null,nodeId=null;
  if(appState.pl&&window._playingRepeatInfo&&secs.includes(window._playingRepeatInfo.secName)){
    rep=window._playingRepeatInfo;name=rep.secName;nodeId=window._playingNodeId;
    if(RH.sel!==name){RH.sel=name;RH.manualIdx=0}
  }else{
    if(!RH.sel||!secs.includes(RH.sel))RH.sel=secs[0]||null;
    name=RH.sel;
  }
  const loop=name?rhSectionLoop(name):null;
  const chain=loop?getLoopSelectedChain(loop):[];
  let idx=0;
  if(appState.pl&&nodeId){const i=chain.findIndex(n=>n.id===nodeId);idx=i>=0?i:0}
  else idx=Math.min(RH.manualIdx||0,Math.max(0,chain.length-1));
  const node=chain[idx]||null;
  let nextId=null,nextTxt='';
  if(appState.pl&&window._nextNodeId){
    nextId=window._nextNodeId;
    let nx=null;S.loops.forEach(l=>l.nodes.forEach(n=>{if(n.id===nextId)nx=n}));
    if(nx)nextTxt=cn(nx.chord)+(window._nextTransitionHint?` · ${window._nextTransitionHint}`:'');
  }else if(chain.length>1){
    const nx=chain[(idx+1)%chain.length];nextId=nx.id;nextTxt=cn(nx.chord);
  }
  const key=chain.length?rhDetectKey(chain.map(n=>n.chord)):{t:S.root,mode:S.mode};
  return{secs,name,rep,loop,chain,idx,node,chord:node?node.chord:null,nextId,nextTxt,key};
}

export function rhBassAt(c,b,rhythm){
  if(!c||c.silence)return null;
  const base=(c.slash!==null&&c.slash!==undefined)?c.slash:c.r,fifth=(base+7)%12;
  switch(rhythm){
    case 'bolero':return b===0?base:b===2?fifth:b===3?base:null;
    case 'bassline':return [base,(base+4)%12,fifth,(base+2)%12][b%4];
    case 'updown':return base;
    case 'strum':return(b===0||b===2||(S.ts===3&&b===1))?base:null;
    default:return b===0?base:null;
  }
}

export function rhCompatPositions(c){
  if(!c||c.silence)return[];
  const set=new Set();
  voices(c).forEach(a=>{
    const fr=a.filter(x=>x>0),lo=fr.length?Math.min(...fr):0;
    set.add(lo<=2?0:Math.min(lo,12));
  });
  return[...set].sort((a,b)=>a-b);
}

export function rhBestCols(n,W,H,asp,lab){
  if(!W||!H)return Math.min(n,2);
  let best=1,bs=-1;
  for(let c=1;c<=n;c++){
    const r=Math.ceil(n/c),cw=(W-(c-1)*6)/c,ch=(H-(r-1)*6)/r-lab;
    const s=Math.min(cw,ch*asp);
    if(s>bs){bs=s;best=c}
  }
  return best;
}

export function rhNeck(o){
  const tu=o.tu,n=tu.length,nf=o.nf,g=o.g,fw=o.fw,x0=34,top=20;
  const W=x0+nf*fw+14,H=top+(n-1)*g+36;
  const yOf=i=>top+(n-1-i)*g;
  let h=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="color:var(--t)">`;
  if(o.win){
    const a=o.win[0],b=o.win[1];
    const x1=a<=0?x0-26:x0+(a-1)*fw,x2=x0+Math.min(nf,b)*fw;
    h+=`<rect x="${x1}" y="${top-14}" width="${x2-x1}" height="${(n-1)*g+28}" rx="8" fill="rgba(216,155,60,.10)" stroke="#d89b3c" stroke-width="1.5" stroke-dasharray="5,3"/>`;
  }
  [3,5,7,9,12,15].forEach(f=>{
    if(f>nf)return;
    const cx=x0+f*fw-fw/2,cy=top+((n-1)*g)/2;
    if(f===12)h+=`<circle cx="${cx}" cy="${cy-g*0.9}" r="5" fill="rgba(128,128,128,.2)"/><circle cx="${cx}" cy="${cy+g*0.9}" r="5" fill="rgba(128,128,128,.2)"/>`;
    else h+=`<circle cx="${cx}" cy="${cy}" r="5" fill="rgba(128,128,128,.2)"/>`;
  });
  for(let f=0;f<=nf;f++){
    h+=`<line x1="${x0+f*fw}" x2="${x0+f*fw}" y1="${top}" y2="${top+(n-1)*g}" stroke="currentColor" stroke-width="${f?1:5}" opacity=".45"/>`;
    if(f&&[1,3,5,7,9,12,15].includes(f))h+=`<text x="${x0+f*fw-fw/2}" y="${H-8}" text-anchor="middle" font-size="12" fill="#a69683">${f}</text>`;
  }
  tu.forEach((m,i)=>{
    const y=yOf(i);
    h+=`<line x1="${x0}" x2="${x0+nf*fw}" y1="${y}" y2="${y}" stroke="currentColor" stroke-width="${1+i*0.22}" opacity=".7"/>`;
    for(let f=0;f<=nf;f++){
      const d=o.dot((m+f)%12,i,f);
      if(!d)continue;
      const x=f?x0+f*fw-fw/2:x0-16;
      h+=`<g opacity="${d.op===undefined?1:d.op}"><circle cx="${x}" cy="${y}" r="${d.r||11}" fill="${d.fill||'#46b881'}" ${d.stroke?`stroke="${d.stroke}" stroke-width="${d.sw||2}"`:''} ${d.dash?'stroke-dasharray="3,2"':''}/>`+
        (d.label?`<text x="${x}" y="${y+3.8}" text-anchor="middle" font-size="${d.fs||10}" font-weight="800" fill="${d.tc||'#120f0d'}">${d.label}</text>`:'')+`</g>`;
    }
  });
  return h+'</svg>';
}

export function rhBuildShell(){
  $('rh-exit').textContent=rt('exit');
  $('rh-loop').textContent='🔁 '+rt('loop');
  $('rh-panels-btn').textContent='👁 '+rt('panels');
  const tun=(RH.scaleType);
  const scaleSel=`<select onchange="rhSetScaleType(this.value)">
      <option value="nat" ${tun==='nat'?'selected':''}>${rt('scNat')}</option>
      <option value="pent" ${tun==='pent'?'selected':''}>${rt('scPent')}</option>
      <option value="harm" ${tun==='harm'?'selected':''}>${rt('scHarm')}</option></select>`;
  const tonicSel=`<select onchange="rhSetTonic(this.value)" title="${rt('tonic')}">
      <option value="auto">${rt('tonic')}: ${rt('auto')}</option>`+
      [0,1,2,3,4,5,6,7,8,9,10,11].map(p=>`<option value="${p}" ${String(RH.tonicOv)===String(p)?'selected':''}>${nn(p)}</option>`).join('')+`</select>`;
  const srcSel=`<select onchange="rhSetSrc(this.value)">
      <option value="arp" ${RH.src==='arp'?'selected':''}>🎼 ${rt('srcArp')}</option>
      <option value="scale" ${RH.src==='scale'?'selected':''}>🪜 ${rt('srcScale')}</option>`+
      Object.keys(ACADEMY_LESSONS).map(k=>`<option value="${k}" ${RH.src===k?'selected':''}>🎸 ${ACADEMY_LESSONS[k].title}</option>`).join('')+`</select>`+
      `<button class="b ${RH.phrSound?'on':'ghost'}" id="rh4-snd" onclick="rhToggleSound()">${rt('sound')}</button>`;
  const defs=[
    {i:1,ctl:'',body:`<div class="fill rh-grid2" id="rh1-grid"></div>`},
    {i:2,ctl:'',body:`<div class="fill rh-grid2" id="rh2-grid"></div>`},
    {i:3,ctl:scaleSel+tonicSel,body:`<div class="rh-pos" id="rh3-pos"></div><div class="rh-neckwrap" id="rh3-neck"></div><div class="rh-leg" id="rh3-leg"></div>`},
    {i:4,ctl:srcSel,body:`<div class="rh-info" id="rh4-info"></div><div class="rh-neckwrap" id="rh4-neck"></div><div class="rh-leg" id="rh4-leg"></div>`},
    {i:5,ctl:'',body:`<div class="rh5-top"><div class="rh-bassbig" id="rh5-note">—</div><div class="m" id="rh5-role" style="font-size:14px"></div></div><div class="rh-neckwrap" id="rh5-neck"></div>`},
    {i:6,ctl:'',body:`<div class="m" id="rh6-cap" style="font-size:12px"></div><div class="rh-neckwrap" id="rh6-neck"></div><div class="rh-leg" id="rh6-leg"></div>`}
  ];
  $('rhg').innerHTML=defs.map(p=>`<section class="rhp" id="rhp-${p.i}">
    <div class="rhp-h"><span>${p.i} · ${rt('p'+p.i)}</span>
    <span class="rhp-ctl">${p.ctl}<button class="b ghost rhp-x" onclick="rhHidePanel(${p.i})" title="${rt('hide')}">✕</button></span></div>
    <div class="rhp-b" id="rhb-${p.i}">${p.body}</div></section>`).join('');
  rhBuildMenu();
}

export function rhBuildMenu(){
  const m=$('rh-menu');
  m.innerHTML=[1,2,3,4,5,6].map(i=>`<label><input type="checkbox" ${RH.hidden[i]?'':'checked'} onchange="rhSetPanel(${i},this.checked)"> ${i} · ${rt('p'+i)}</label>`).join('')+
    `<label><input type="checkbox" ${RH.hidden.struct?'':'checked'} onchange="rhSetPanel('struct',this.checked)"> ${rt('structure')}</label>`+
    `<label><input type="checkbox" ${RH.hidden.karaoke?'':'checked'} onchange="rhSetPanel('karaoke',this.checked)"> 🎤 Karaoke / Letra</label>`+
    `<button class="b on" onclick="rhShowAll()">${rt('showAll')}</button>`;
}

export function rhTogglePanelMenu(e){
  if(e)e.stopPropagation();
  const m=$('rh-menu');m.hidden=!m.hidden;
}

export function rhSetPanel(i,on){RH.hidden[i]=!on;rhSavePrefs();rhLayout();rh()}

export function rhHidePanel(i){RH.hidden[i]=true;rhSavePrefs();rhBuildMenu();rhLayout();rh()}

export function rhShowAll(){RH.hidden={};rhSavePrefs();rhBuildMenu();rhLayout();rh()}

export function rhToggleKaraokeBar(){
  RH.hidden.karaoke=!RH.hidden.karaoke;
  if($('rh-karaoke-btn'))$('rh-karaoke-btn').classList.toggle('on',!RH.hidden.karaoke);
  rhSavePrefs();rhBuildMenu();rhLayout();rh();
}

export function rhLayout(){
  const vis=[1,2,3,4,5,6].filter(i=>!RH.hidden[i]);
  const n=vis.length,g=$('rhg'),effW=window.innerWidth/RH.zoom;
  let cols=1,rows=1;
  if(effW<820){g.classList.add('stack')}
  else{
    g.classList.remove('stack');
    cols=n<=3?Math.max(1,n):(n===4?2:3);
    rows=Math.max(1,Math.ceil(n/cols));
  }
  g.style.setProperty('--cols',cols);g.style.setProperty('--rows',rows);
  [1,2,3,4,5,6].forEach(i=>{const el=$('rhp-'+i);if(el)el.style.display=RH.hidden[i]?'none':''});
  $('rhs').style.display=RH.hidden.struct?'none':'';
  if($('rh-karaoke-bar'))$('rh-karaoke-bar').hidden=!!RH.hidden.karaoke;
}

export function rhApplyZoom(){
  const z=RH.zoom,b=$('rh-box');
  b.style.transform=`scale(${z})`;
  b.style.width=(window.innerWidth/z)+'px';
  b.style.height=(window.innerHeight/z)+'px';
  $('rh-zv').textContent=Math.round(z*100)+'%';
  rhLayout();
}

export function rhZoom(d){
  RH.zoom=Math.max(0.5,Math.min(1.8,Math.round((RH.zoom+d)*10)/10));
  rhSavePrefs();rhApplyZoom();setTimeout(rh,30);
}

export function rhFullscreen(){
  try{
    if(document.fullscreenElement)document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  }catch(e){}
}

export function rhSetBpm(v){
  S.bpm=Math.max(40,Math.min(220,v));
  $('bpm').value=S.bpm;$('bv').textContent=S.bpm;
  if($('acad-bpm'))$('acad-bpm').value=S.bpm;
  if($('acad-bv'))$('acad-bv').textContent=S.bpm;
  $('rbv').textContent=S.bpm;
}

export function rhToggleClick(){$('ck').checked=!$('ck').checked;rhSyncToggles()}

export function rhToggleAudio(){$('cs').checked=!$('cs').checked;rhSyncToggles()}

export function rhSyncToggles(){
  $('rh-click').classList.toggle('on',$('ck').checked);
  $('rh-audio').classList.toggle('on',$('cs').checked);
  $('rh-loop').classList.toggle('on',!!RH.loopSec);
}
