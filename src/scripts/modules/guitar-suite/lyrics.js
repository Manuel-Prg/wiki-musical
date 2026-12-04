import { GS, createBlankMeasure, gsGetTrackTuningMidis, gsIsBassTrack, gsLoadDemoTab } from './engine.js';
import { $, INST_NAMES, TUN, showToast } from '../../core/constants.js';
import { gsStopPlay, renderGuitarSuiteFretboard, renderGuitarSuiteSheet, renderGuitarSuiteTracksDock } from './renderer.js';
import { S, appState, cn } from '../../core/state.js';
import { compareSectionNames, getTrackMeta, normalizeSectionName } from '../../core/sections.js';
import { voice } from '../dictionary/voicings.js';
import { getLoopSelectedChain } from '../tree/engine.js';
import { ctx, tone } from '../../audio/engine.js';

export function gsOpenLyricEditorModal(focusMeasureIdx=GS.selM){
  const list=$('gs-lyric-inputs-list');
  if(!list)return;
  const refMeasures=GS.tracks[0]?.measures||GS.measures||[];
  list.innerHTML=refMeasures.map((m,mIdx)=>{
    const curLyric=(m.lyric||GS.measures[mIdx]?.lyric||'').replace(/"/g,'&quot;');
    const chordHint=m.steps.map(s=>s.chord).filter(Boolean).join(' · ')||'Sin acorde';
    return`<div style="display:flex;align-items:center;gap:10px;background:var(--p2);padding:8px 10px;border-radius:8px;border:1px solid ${mIdx===focusMeasureIdx?'var(--a)':'var(--brd)'}">
      <span style="min-width:115px;font-size:12px;font-weight:800;color:var(--a)">Compás ${mIdx+1}<br><small class="m" style="font-weight:400">${chordHint}</small></span>
      <input type="text" class="gs-lyric-row-in" data-midx="${mIdx}" value="${curLyric}" placeholder="Escribe la letra que se canta en el compás ${mIdx+1}..." style="flex:1;background:var(--p);padding:7px 10px;font-size:13px">
    </div>`;
  }).join('');
  $('gs-lyric-modal').hidden=false;
  setTimeout(()=>{
    const targetInput=list.querySelector(`input[data-midx="${focusMeasureIdx}"]`);
    if(targetInput)targetInput.focus();
  },40);
}

export function gsCloseLyricEditorModal(){
  $('gs-lyric-modal').hidden=true;
}

export function gsSaveLyricsFromModal(){
  const inputs=document.querySelectorAll('.gs-lyric-row-in');
  inputs.forEach(inp=>{
    const mIdx=+inp.getAttribute('data-midx');
    const txt=inp.value.trim();
    // Store lyric across all tracks at measure mIdx so any active track & Karaoke can read it
    GS.tracks.forEach(tr=>{
      if(tr.measures[mIdx])tr.measures[mIdx].lyric=txt;
    });
  });
  gsCloseLyricEditorModal();
  renderGuitarSuiteSheet();
  showToast('🎤 Letra guardada en la hoja TAB y sincronizada con el Karaoke de Ensayo');
}

export function gsSyncFromProgressionTree(){
  if(!S.loops.length){
    showToast('No hay loops en el Árbol de Progresión');
    return;
  }

  // 1. Preserve existing lyrics per measure index before rebuilding
  const savedLyricsByMeasure=(GS.tracks[0]?.measures||[]).map(m=>m.lyric||'');

  // 2. Find all unique sections in canonical song order and all Pistas (channels) present in S.loops
  S.loops.forEach(l=>{l.name=normalizeSectionName(l.name);if(!l.channel)l.channel=1});
  const orderedSections=[...new Set(S.loops.map(l=>l.name))].sort(compareSectionNames);
  const usedChannels=[...new Set(S.loops.map(l=>l.channel||1))].sort((a,b)=>a-b);
  const maxCh=Math.max(1,...usedChannels);

  // Helper to convert a chord into a TAB measure for a given instrument/track
  const buildMeasureFromChord=(c,rhythmStyle,isBassTrack,lyricTxt,secTitle='')=>{
    const m=createBlankMeasure(8,0.5,lyricTxt);
    m.steps[0].chord=secTitle?`[${secTitle}] ${cn(c)}`:cn(c);
    if(!c||c.silence)return m;

    if(isBassTrack){
      const bTu=[28,33,38,43];
      const rootPc=(c.slash!==null&&c.slash!==undefined)?c.slash:c.r;
      const fifthPc=(rootPc+7)%12;
      const rootFret=(rootPc-(bTu[1]%12)+12)%12; // 3ª cuerda (A)
      const fifthFret=(fifthPc-(bTu[2]%12)+12)%12; // 2ª cuerda (D)
      m.steps[0].frets[2]=rootFret;
      m.steps[2].frets[1]=fifthFret;
      m.steps[4].frets[2]=rootFret;
      m.steps[6].frets[1]= fifthFret;
      return m;
    }

    const v=voice(c);
    if(v){
      if(rhythmStyle==='arp16'||rhythmStyle==='bolero'){
        for(let s=0;s<6;s++)m.steps[0].frets[s]=(v[5-s]>=0?v[5-s]:null);
        const activeStrings=[5,4,3,2,1,0].filter(s=>m.steps[0].frets[s]!==null);
        for(let st=1;st<8;st++){
          const pickStr=activeStrings[st%activeStrings.length];
          if(pickStr!==undefined)m.steps[st].frets[pickStr]=m.steps[0].frets[pickStr];
        }
      }else{
        [0,2,4,6].forEach(st=>{
          for(let s=0;s<6;s++)m.steps[st].frets[s]=(v[5-s]>=0?v[5-s]:null);
        });
      }
    }
    return m;
  };

  // 3. Create one Guitar Suite Track per Pista (1..maxCh)
  const newTracks=[];
  for(let ch=1;ch<=maxCh;ch++){
    const chLoops=S.loops.filter(l=>(l.channel||1)===ch);
    const primaryInst=chLoops[0]?.inst||(ch===1?'nylon':(ch===2?'clean':'bass'));
    const tMeta=getTrackMeta(ch);
    newTracks.push({
      name:`Pista ${ch} · ${INST_NAMES[primaryInst]||'Instrumento'}`,
      channel:ch,
      inst:primaryInst,
      color:tMeta.color,
      muted:false,
      solo:false,
      measures:[]
    });
  }

  // 4. Populate each section across all tracks so Pista 1 goes to Pista 1, Pista 2 to Pista 2, etc.
  let globalMeasureIdx=0;
  orderedSections.forEach(secName=>{
    const secLoops=S.loops.filter(l=>l.name===secName);
    if(!secLoops.length)return;

    // Expand each channel's chord sequence in this section
    const expandedByChannel={};
    let maxBarsInSection=1;

    for(let ch=1;ch<=maxCh;ch++){
      const loopForCh=secLoops.find(l=>(l.channel||1)===ch);
      if(loopForCh){
        const exp=[];
        const chain=getLoopSelectedChain(loopForCh);
        chain.forEach(n=>{
          const barsCount=n.chord.bars||1;
          for(let b=0;b<barsCount;b++){
            exp.push({chord:n.chord,rhythm:loopForCh.rhythm,inst:loopForCh.inst});
          }
        });
        expandedByChannel[ch]=exp;
        if(exp.length>maxBarsInSection)maxBarsInSection=exp.length;
      }else{
        expandedByChannel[ch]=[];
      }
    }

    for(let b=0;b<maxBarsInSection;b++){
      const lyricTxt=savedLyricsByMeasure[globalMeasureIdx]||'';
      for(let ch=1;ch<=maxCh;ch++){
        const trObj=newTracks[ch-1];
        const chExp=expandedByChannel[ch];
        const isBass=gsIsBassTrack(trObj);
        if(chExp&&chExp.length){
          const item=chExp[b%chExp.length];
          trObj.measures.push(buildMeasureFromChord(item.chord,item.rhythm,isBass,lyricTxt,b===0?secName:''));
        }else{
          // Blank measure for this track during this section so all tracks stay time-aligned
          const emptyM=createBlankMeasure(8,0.5,lyricTxt);
          if(b===0)emptyM.steps[0].chord=`[${secName} · Silencio]`;
          trObj.measures.push(emptyM);
        }
      }
      globalMeasureIdx++;
    }
  });

  if(newTracks.length){
    GS.tracks=newTracks;
    GS.activeTrackIdx=0;
    GS.inst=newTracks[0].inst;
    GS.selM=0;GS.selS=0;GS.selStr=0;
    renderGuitarSuite();
    showToast(`🌳 ${newTracks.length} Pista(s) sincronizadas automáticamente (Pista 1 ➔ Pista 1, Pista 2 ➔ Pista 2...)`);
  }
}

export function gsResetBlankTab(){
  if(appState.gsPlaying)gsStopPlay();
  GS.measures=[createBlankMeasure(8,0.5),createBlankMeasure(8,0.5),createBlankMeasure(8,0.5)];
  GS.selM=0;GS.selS=0;GS.selStr=0;
  renderGuitarSuite();
  showToast('🧹 Hoja de tablatura limpia');
}

export function gsAddMeasure(){
  GS.tracks.forEach(tr=>{
    tr.measures.push(createBlankMeasure(8,GS.defaultDur));
  });
  GS.selM=GS.measures.length-1;
  GS.selS=0;
  renderGuitarSuite();
  showToast(`➕ Compás ${GS.measures.length} agregado`);
}

export function gsRemoveLastMeasure(){
  if(GS.measures.length<=1){
    showToast('Debes conservar al menos 1 compás');
    return;
  }
  GS.tracks.forEach(tr=>{
    if(tr.measures.length>1)tr.measures.pop();
  });
  GS.selM=Math.min(GS.selM,GS.measures.length-1);
  GS.selS=Math.min(GS.selS,GS.measures[GS.selM].steps.length-1);
  renderGuitarSuite();
}

export function gsSetStepDuration(durVal){
  GS.defaultDur=durVal;
  [4,2,1,0.5,0.25].forEach(d=>{
    const b=$('gs-d-'+d);
    if(b)b.classList.toggle('on',d===durVal);
  });
  const step=GS.measures[GS.selM]?.steps[GS.selS];
  if(step){
    step.dur=durVal;
    renderGuitarSuiteSheet();
  }
}

export function durSymbol(d){
  if(d>=4)return'𝅝';
  if(d>=2)return'𝅗𝅥';
  if(d>=1)return'♩';
  if(d>=0.5)return'♪';
  return'♬';
}

export function toggleGsLlmSplit(){
  GS.split34=!GS.split34;
  const layout=$('gs-main-layout');
  if(layout)layout.classList.toggle('split-3-4',GS.split34);
  if($('gs-top-llm-btn'))$('gs-top-llm-btn').classList.toggle('on',GS.split34);
  if($('gs-bot-llm-btn'))$('gs-bot-llm-btn').classList.toggle('on',GS.split34);
  renderGuitarSuiteSheet();
  showToast(GS.split34?'🤖 Asistente IA activado':'🤖 Asistente IA oculto');
}

export function gsClickFretboard(strIdxFromTop,fretNum){
  const m=GS.measures[GS.selM];
  if(!m)return;
  const step=m.steps[GS.selS];
  if(!step)return;

  GS.selStr=strIdxFromTop;
  if(step.frets[strIdxFromTop]===fretNum){
    step.frets[strIdxFromTop]=null;
  }else{
    step.frets[strIdxFromTop]=fretNum;
    gsAuditionSingleNote(strIdxFromTop,fretNum);
  }
  renderGuitarSuite();
}

export function gsClickPianoKey(midiNote){
  const m=GS.measures[GS.selM];
  if(!m)return;
  const step=m.steps[GS.selS];
  if(!step)return;
  const tu=gsGetTrackTuningMidis();
  const numStrings=tu.length;

  // Check if this MIDI note is already placed on any string in the current step
  for(let s=0;s<numStrings;s++){
    const f=step.frets[s];
    if(f!==null&&f!==undefined&&(tu[numStrings-1-s]+f)===midiNote){
      step.frets[s]=null;
      renderGuitarSuite();
      return;
    }
  }

  // Otherwise map MIDI note to the best available string & fret (0..20)
  let bestS=-1,bestFret=99;
  for(let s=0;s<numStrings;s++){
    const openMidi=tu[numStrings-1-s];
    const fret=midiNote-openMidi;
    if(fret>=0&&fret<=20&&step.frets[s]===null){
      if(fret<bestFret){bestFret=fret;bestS=s}
    }
  }
  if(bestS===-1){
    for(let s=0;s<numStrings;s++){
      const openMidi=tu[numStrings-1-s];
      const fret=midiNote-openMidi;
      if(fret>=0&&fret<=20){bestS=s;bestFret=fret;break}
    }
  }
  if(bestS>=0){
    GS.selStr=bestS;
    step.frets[bestS]=bestFret;
    gsAuditionSingleNote(bestS,bestFret);
    renderGuitarSuite();
  }else{
    showToast('Nota fuera del rango de trastes de este instrumento');
  }
}

export function gsAuditionSingleNote(strIdxFromTop,fretNum){
  if(fretNum===null||fretNum===undefined)return;
  const tu=gsGetTrackTuningMidis();
  const numStrings=tu.length;
  const openMidi=tu[numStrings-1-strIdxFromTop];
  const midi=openMidi+fretNum;
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  tone(440*Math.pow(2,(midi-69)/12),appState.ac.currentTime,0.65,GS.inst||'nylon',0.22);
}

export function gsAuditionStep(step,instOverride=null,trackOverride=null){
  if(!step)return;
  const tu=gsGetTrackTuningMidis(trackOverride);
  const numStrings=tu.length;
  const voiceInst=instOverride||GS.inst||'nylon';
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  let delay=0;
  for(let s=numStrings-1;s>=0;s--){
    const f=step.frets[s];
    const art=step.arts?step.arts[s]:null;
    if(f!==null&&f!==undefined){
      const openMidi=tu[numStrings-1-s];
      const midi=openMidi+f;
      if(art==='x'){
        tone(180,appState.ac.currentTime+delay,0.04,'click_lo',0.15);
      }else{
        const durSec=step.pm?0.14:Math.max(0.32,step.dur*0.65);
        const gainVal=(art==='ghost')?0.09:0.18;
        tone(440*Math.pow(2,(midi-69)/12),appState.ac.currentTime+delay,durSec,voiceInst,gainVal);
      }
      delay+=(GS.playStyle==='finger'?0.024:0.012);
    }
  }
}

export function gsSelectCell(mIdx,sIdx,strIdx){
  GS.selM=mIdx;
  GS.selS=sIdx;
  GS.selStr=strIdx;
  const step=GS.measures[mIdx]?.steps[sIdx];
  if(step){
    [4,2,1,0.5,0.25].forEach(d=>{
      const b=$('gs-d-'+d);
      if(b)b.classList.toggle('on',d===step.dur);
    });
    if($('gs-art-pm'))$('gs-art-pm').classList.toggle('on',!!step.pm);
    if($('gs-art-x'))$('gs-art-x').classList.toggle('on',step.arts&&step.arts[strIdx]==='x');
    if($('gs-art-ghost'))$('gs-art-ghost').classList.toggle('on',step.arts&&step.arts[strIdx]==='ghost');
    if(step.frets[strIdx]!==null)gsAuditionSingleNote(strIdx,step.frets[strIdx]);
  }
  renderGuitarSuite();
}

export function gsClearSelectedStep(){
  const step=GS.measures[GS.selM]?.steps[GS.selS];
  if(!step)return;
  if(step.frets[GS.selStr]!==null){
    step.frets[GS.selStr]=null;
    if(step.arts)step.arts[GS.selStr]=null;
  }else{
    step.frets=[null,null,null,null,null,null];
    step.arts=[null,null,null,null,null,null];
    step.chord='';
  }
  renderGuitarSuite();
}

export function gsInsertChordFromSelected(){
  const step=GS.measures[GS.selM]?.steps[GS.selS];
  if(!step)return;
  const v=voice(appState.cur);
  if(!v)return;
  step.chord=cn(appState.cur);
  for(let s=0;s<6;s++){
    const f=v[5-s];
    step.frets[s]=(f>=0?f:null);
  }
  gsAuditionStep(step);
  renderGuitarSuite();
  showToast(`🎸 Acorde ${cn(appState.cur)} estampado en Compás ${GS.selM+1}, Paso ${GS.selS+1}`);
}

export function renderGuitarSuite(){
  if(appState.currentTab!=='gsuite')return;
  if(!GS.tracks||!GS.tracks.length)gsLoadDemoTab();
  const isBass=gsIsBassTrack();
  const maxStr=isBass?3:5;
  if(GS.selStr>maxStr)GS.selStr=maxStr;
  if($('gs-Selected-info')){
    $('gs-Selected-info').textContent=`Compás ${GS.selM+1} · Paso ${GS.selS+1} · Cuerda ${GS.selStr+1}ª (${isBass?'Bajo 4 Cuerdas':'Guitarra 6 Cuerdas'})`;
  }
  if($('gs-insp-tuning-lbl')){
    $('gs-insp-tuning-lbl').textContent=isBass?'E A D G (Bajo 4 Cuerdas)':TUN[S.tuning][1];
  }
  renderGuitarSuiteFretboard();
  renderGuitarSuiteSheet();
  renderGuitarSuiteTracksDock();
}
