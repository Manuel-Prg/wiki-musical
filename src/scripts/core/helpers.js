import { $, I18N, TUN, showToast } from './constants.js';
import { R, S, appState, cn, li, nn } from './state.js';
import { detail, onDictSearchInput, rKey } from '../modules/dictionary/dictionary.js';
import { renderTree } from '../modules/tree/canvas-renderer.js';
import { renderLoopStepsStrip, renderTreeInstrument } from '../modules/tree/visor.js';
import { pushTreeUndo, updateUndoBtnState } from '../modules/tree/undo-random.js';
import { renderCircleOfFifths } from '../modules/circle-of-fifths.js';
import { renderLessonStep } from '../modules/academy/exercises.js';
import { renderGuitarSuite } from '../modules/guitar-suite/lyrics.js';
import { rh } from '../modules/ai/copilot-rag.js';
import { populateAcademySelectors } from '../modules/academy/academy.js';
import { renderGuitarSuiteSheet } from '../modules/guitar-suite/renderer.js';
import { autoArrangeAllLoops, createInitialDefaultLoop, getLoopSelectedChain } from '../modules/tree/engine.js';
import { compareSectionNames, normalizeSectionName } from './sections.js';
import { gSvg } from '../modules/dictionary/voicings.js';
import { ctx, ensureRecordDest } from '../audio/engine.js';
import { RH, rhApplyZoom, rhLoadPrefs, rhSetBpm } from '../modules/rehearsal/rehearsal.js';
import { stopPlayback } from '../modules/tree/playback.js';
import { rhPrewarm } from '../modules/vocal/vocal.js';
import { initTreeCanvas } from '../modules/tree/canvas-events.js';

export function scrollChatToBottom(box){if(box)box.scrollTop=box.scrollHeight}

export function fitBottomPad(){
  const bars=['local-tr','acad-tr','gs-tr'].map(id=>$(id)).filter(el=>el&&!el.hidden);
  const h=bars.length?Math.max(...bars.map(el=>el.offsetHeight)):0;
  document.body.style.paddingBottom=(h?h+16:24)+'px';
}

window.addEventListener('resize',fitBottomPad);

export function populateTuningSelects(){
  ['tun','acad-tun','gs-tun'].forEach(id=>{
    const sel=$(id);
    if(!sel)return;
    sel.innerHTML=Object.keys(TUN).map(k=>`<option value="${k}" ${k===S.tuning?'selected':''}>${TUN[k][0][li()]}</option>`).join('');
  });
}

export function syncBpmControls(){
  ['bpm','acad-bpm','gs-bpm','rh-bpm-range'].forEach(id=>{if($(id))$(id).value=S.bpm});
  ['bv','acad-bv','gs-bv','rbv'].forEach(id=>{if($(id))$(id).textContent=S.bpm});
}

export function renderAllViews(){
  populateTuningSelects();
  syncBpmControls();
  if($('ts-num'))$('ts-num').value=S.ts;
  if($('ts-den'))$('ts-den').value=S.tsDen||4;
  rKey();detail();rProj();
  onDictSearchInput($('dict-search-in')?$('dict-search-in').value:'');
  if(appState.currentTab==='tree'&&appState.treeCanvas){
    renderTree();renderTreeInstrument();renderLoopStepsStrip();updateUndoBtnState();
  }
  if(appState.currentTab==='academy'){
    renderCircleOfFifths();
    if(appState.activeStepsList.length)renderLessonStep();
  }
  if(appState.currentTab==='gsuite')renderGuitarSuite();
  if(R.on)rh();
}

export function setLang(l){
  S.lang=l;
  if($('l-es'))$('l-es').classList.toggle('on',l==='es');
  if($('l-en'))$('l-en').classList.toggle('on',l==='en');
  document.documentElement.lang=l;
  document.querySelectorAll('[data-i]').forEach(el=>{
    const k=el.getAttribute('data-i');
    if(I18N[l]&&I18N[l][k]!==undefined)el.textContent=I18N[l][k];
  });
  const activeBtn=$('tb-'+appState.currentTab);
  if(activeBtn&&$('current-section-title')){
    const lbl=activeBtn.querySelector('span');
    if(lbl)$('current-section-title').textContent=lbl.textContent;
  }
  renderAllViews();
}

export function setNt(n){
  S.nt=n;
  if($('n-do'))$('n-do').classList.toggle('on',n==='do');
  if($('n-c'))$('n-c').classList.toggle('on',n==='c');
  appState.vc={};
  renderAllViews();
  if(appState.currentTab==='academy')populateAcademySelectors();
}

export function setCustomTs(num,den){
  S.ts=Math.max(1,Math.min(16,num||4));
  S.tsDen=Math.max(2,Math.min(16,den||4));
  if($('ts-num'))$('ts-num').value=S.ts;
  if($('ts-den'))$('ts-den').value=S.tsDen;
  dots(-1);
  if(appState.currentTab==='gsuite')renderGuitarSuiteSheet();
}

export function dots(b){
  ['dots','rdots'].forEach(id=>{
    const el=$(id);
    if(!el)return;
    let h='';
    for(let i=0;i<S.ts;i++)h+=`<span class="dot ${i===b?('on'+(i===0?'':' f')):''}"></span>`;
    el.innerHTML=h;
  });
}

const PROJ_KEY='wikiMusicalProjects';

export function getProjects(){
  try{return JSON.parse(localStorage.getItem(PROJ_KEY)||'[]')}catch(e){return[]}
}

export function save(){
  const name=(S.name||'').trim()||'Mi Canción';
  const list=getProjects().filter(p=>p.name!==name);
  list.unshift({name,bpm:S.bpm,root:S.root,mode:S.mode,ts:S.ts,tsDen:S.tsDen,tuning:S.tuning,loops:S.loops});
  try{
    localStorage.setItem(PROJ_KEY,JSON.stringify(list.slice(0,30)));
    showToast(`💾 "${name}" guardado en el navegador`);
  }catch(e){showToast('No se pudo guardar en el navegador')}
  rProj();
}

export function loadProj(i){
  const p=getProjects()[i];
  if(!p)return;
  S.name=p.name;S.bpm=p.bpm||S.bpm;S.root=p.root!==undefined?p.root:S.root;S.mode=p.mode||S.mode;
  S.ts=p.ts||4;S.tsDen=p.tsDen||4;
  if(p.tuning&&TUN[p.tuning])S.tuning=p.tuning;
  S.loops=p.loops||[];
  if(!S.loops.length)createInitialDefaultLoop();
  appState.activeLoopId=S.loops[0].id;
  appState.treeSelectedNodeId=null;
  appState.vc={};
  if($('pn'))$('pn').value=S.name;
  renderAllViews();
  showToast(`📂 "${p.name}" cargado`);
}

export function delProj(i){
  const list=getProjects();
  list.splice(i,1);
  try{localStorage.setItem(PROJ_KEY,JSON.stringify(list))}catch(e){}
  rProj();
}

export function rProj(){
  const box=$('pj');
  if(!box)return;
  const list=getProjects();
  if(!list.length){box.innerHTML='<span class="m">Aún no hay canciones guardadas.</span>';return}
  box.innerHTML=list.map((p,i)=>`<div class="wrap" style="justify-content:space-between;background:var(--p2);border:1px solid var(--brd);border-radius:8px;padding:6px 10px;margin-bottom:6px">
    <b>${String(p.name).replace(/</g,'&lt;')}</b>
    <span class="wrap" style="gap:4px"><button class="b" onclick="loadProj(${i})">Cargar</button><button class="b ghost" style="color:var(--r)" onclick="delProj(${i})">✕</button></span>
  </div>`).join('');
}

export function exportMelodyFile(){
  const payload={app:'WikiMusical_Tree',name:S.name,bpm:S.bpm,root:S.root,mode:S.mode,ts:S.ts,tsDen:S.tsDen,tuning:S.tuning,loops:S.loops};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=((S.name||'cancion').replace(/\s+/g,'_'))+'.json';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  showToast('💾 Canción descargada (.json)');
}

export function importMelodyFile(e){
  const file=e.target.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=evt=>{
    try{
      const d=JSON.parse(evt.target.result);
      if(!d.loops||!Array.isArray(d.loops)||!d.loops.length)throw new Error('sin loops');
      pushTreeUndo();
      S.loops=d.loops;
      S.name=d.name||S.name;S.bpm=d.bpm||S.bpm;
      if(d.root!==undefined)S.root=d.root;
      if(d.mode)S.mode=d.mode;
      S.ts=d.ts||4;S.tsDen=d.tsDen||4;
      if(d.tuning&&TUN[d.tuning])S.tuning=d.tuning;
      appState.activeLoopId=S.loops[0].id;appState.treeSelectedNodeId=null;appState.vc={};
      renderAllViews();
      if(typeof autoArrangeAllLoops==='function'&&false)autoArrangeAllLoops();
      showToast(`📂 Canción "${S.name}" cargada`);
    }catch(err){showToast('El archivo no contiene una canción válida')}
    e.target.value='';
  };
  reader.readAsText(file);
}

export function mkPrint(){
  const p=$('print');
  if(!p)return;
  const loops=[...S.loops].sort((a,b)=>compareSectionNames(a.name,b.name));
  p.innerHTML=`<h1 style="color:#000">${String(S.name||'Mi Canción').replace(/</g,'&lt;')}</h1>
    <p>BPM ${S.bpm} · ${S.ts}/${S.tsDen||4} · ${nn(S.root)}${S.mode==='M'?'':'m'}</p>`+
    loops.map(l=>`<h3 style="color:#000;margin:14px 0 6px">${normalizeSectionName(l.name)} · Pista ${l.channel||1} · ${l.repeats||1}x</h3>
      <div class="pg">${getLoopSelectedChain(l).map(n=>`<div class="pc"><b>${cn(n.chord)}</b> <small>(${n.chord.bars||1}c)</small>${n.chord.silence?'':gSvg(n.chord)}</div>`).join('')}</div>`).join('');
}

export function toggleRecord(){
  const btn=$('rec-btn');
  if(appState.isRecording&&appState.mediaRecorder){appState.mediaRecorder.stop();return}
  try{
    ctx();
    const dest=ensureRecordDest();
    appState.audioChunks=[];
    appState.mediaRecorder=new MediaRecorder(dest.stream);
    appState.mediaRecorder.ondataavailable=ev=>{if(ev.data&&ev.data.size)appState.audioChunks.push(ev.data)};
    appState.mediaRecorder.onstop=()=>{
      appState.isRecording=false;
      if(btn){btn.textContent='🎙️ Grabar';btn.classList.remove('rec')}
      const blob=new Blob(appState.audioChunks,{type:appState.mediaRecorder.mimeType||'audio/webm'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;a.download=((S.name||'grabacion').replace(/\s+/g,'_'))+'.webm';
      document.body.appendChild(a);a.click();document.body.removeChild(a);
      showToast('🎙️ Grabación descargada');
    };
    appState.mediaRecorder.start();
    appState.isRecording=true;
    if(btn){btn.textContent='⏹️ Detener';btn.classList.add('rec')}
    showToast('🎙️ Grabando... pulsa Play para registrar el audio');
  }catch(err){showToast('Tu navegador no permite grabar audio aquí')}
}

export function openRh(){
  rhLoadPrefs();
  if(!S.loops.length)createInitialDefaultLoop();
  if(appState.pl&&appState.playingLoopId)stopPlayback();
  R.on=1;
  $('rh').hidden=false;
  RH.builtEmpty=true;
  rhPrewarm();
  rhApplyZoom();
  rh();
  setTimeout(rh,60);
}

export function closeRh(){
  R.on=0;
  if(appState.pl)stopPlayback();
  $('rh').hidden=true;
  try{if(document.fullscreenElement)document.exitFullscreen()}catch(e){}
  if(appState.currentTab==='tree'){setTimeout(()=>{initTreeCanvas();renderTree();renderLoopStepsStrip()},20)}
}

export function bpmAdj(d){rhSetBpm(S.bpm+d);rh()}

window.addEventListener('resize',()=>{if(R.on)rhApplyZoom()});

document.addEventListener('click',e=>{
  const m=$('rh-menu');
  if(m&&!m.hidden&&!e.target.closest('.rh-pop-wrap'))m.hidden=true;
});
