import { $, TUN, showToast } from '../../core/constants.js';
import { S, appState } from '../../core/state.js';
import { renderGuitarSuiteFretboard, renderGuitarSuiteSheet, renderGuitarSuiteTracksDock } from './renderer.js';
import { initTreeCanvas } from '../tree/canvas-events.js';
import { renderTree } from '../tree/canvas-renderer.js';
import { renderGuitarSuite } from './lyrics.js';

export const GS={
  title:'Depresivos Anónimos · Estudio I',
  inst:'drive',
  inputView:'fretboard', // 'fretboard' or 'piano'
  playStyle:'pick',
  metronome:true,
  split34:false,
  showFretboard:true,
  barsPerRow:3,
  activeTrackIdx:0,
  selM:0,      // Selected measure index
  selS:0,      // Selected step column index
  selStr:0,    // Selected string index (0 = 1st string high, 3 or 5 = lowest string)
  defaultDur:0.5, // 0.5 beats = 1/8th note (Corchea)
  tracks:[],
  get measures(){
    if(!this.tracks.length)return[];
    return this.tracks[this.activeTrackIdx]?.measures||this.tracks[0].measures;
  },
  set measures(val){
    if(!this.tracks.length){
      this.tracks=[{name:'E.Guitar I',inst:this.inst||'drive',color:'#e07a5f',muted:false,solo:false,measures:val}];
      this.activeTrackIdx=0;
    }else{
      this.tracks[this.activeTrackIdx].measures=val;
    }
  }
};

export function gsIsBassTrack(tr=GS.tracks[GS.activeTrackIdx]){
  if(!tr)return false;
  return tr.inst==='bass'||/bass|bajo/i.test(tr.name||'');
}

export function gsGetTrackTuningMidis(tr=GS.tracks[GS.activeTrackIdx]){
  if(gsIsBassTrack(tr))return [28,33,38,43]; // 4-string Bass standard E1 A1 D2 G2 (low to high)
  return TUN[S.tuning][2]; // 6-string Guitar low to high
}

export function gsSetInputView(mode){
  GS.inputView=(mode==='piano'?'piano':'fretboard');
  if($('gs-in-fret'))$('gs-in-fret').classList.toggle('active',GS.inputView==='fretboard');
  if($('gs-in-piano'))$('gs-in-piano').classList.toggle('active',GS.inputView==='piano');
  if($('gs-input-hint')){
    $('gs-input-hint').textContent=GS.inputView==='piano'
      ?'🎹 Haz clic en cualquier tecla del piano para colocar o quitar esa nota en el pulso actual'
      :'Pasa el cursor para previsualizar la nota y haz clic para pisarla (solo se muestran las notas activas)';
  }
  renderGuitarSuiteFretboard();
}

export function toggleTreeAiPanel(){
  const aside=$('tree-ai-aside');
  if(!aside)return;
  aside.hidden=!aside.hidden;
  const isVis=!aside.hidden;
  if($('btn-toggle-tree-ai'))$('btn-toggle-tree-ai').classList.toggle('on',isVis);
  if($('tree-bot-llm-btn'))$('tree-bot-llm-btn').classList.toggle('on',isVis);
  setTimeout(()=>{initTreeCanvas();renderTree()},30);
  showToast(isVis?'🤖 Maestro Musical IA activado':'🤖 Maestro Musical IA oculto');
}

export function createBlankStep(dur=0.5){
  return{
    dur,
    chord:'', // Optional chord symbol above the beat (e.g. "Dm", "F5", "A7")
    lyric:'', // Optional syllable/lyric under the beat
    pm:false, // Palm mute marker
    slide:false,
    vib:false,
    frets:[null,null,null,null,null,null], // index 0 = 1ª cuerda (aguda), index 5 = 6ª cuerda (grave)
    arts:[null,null,null,null,null,null]   // per-string articulation: 'x' (mute), 'ghost' ((n))
  };
}

export function createBlankMeasure(stepsCount=8,dur=0.5,lyricText=''){
  const steps=[];
  for(let s=0;s<stepsCount;s++)steps.push(createBlankStep(dur));
  return{steps,lyric:lyricText||''};
}

export function gsLoadDemoTab(){
  GS.title='Depresivos Anónimos · Pieza I';
  if($('gs-title-in'))$('gs-title-in').value=GS.title;

  // Track 1: Pista 1 (Guitarra Rítmica) con letra de ejemplo para el Karaoke
  const m1=createBlankMeasure(8,0.5,'Se nos hizo tarde para tener veinte años...');
  m1.steps[0].chord='Dm';
  [0,1,2,3].forEach(i=>{m1.steps[i].frets=[null,null,7,7,5,null]});
  m1.steps[4].chord='Dm/C';
  [4,5,6,7].forEach(i=>{m1.steps[i].frets=[null,6,7,7,3,null]});

  const m2=createBlankMeasure(8,0.5,'el piso sigue frío y no hay a quién rezar...');
  m2.steps[0].chord='Bbdim7';
  [0,1,2,3].forEach(i=>{m2.steps[i].frets=[null,5,6,5,1,null]});
  m2.steps[4].chord='A7(b13)';
  m2.steps[4].frets=[null,2,0,2,0,null];
  m2.steps[5].frets=[1,2,0,2,0,null]; // Adorno traste 1 en 1ra cuerda
  m2.steps[6].frets=[0,2,0,2,0,null];
  m2.steps[7].frets=[0,2,0,2,0,null];

  const m3=createBlankMeasure(8,0.5,'naufragando en círculos dentro del bar...');
  m3.steps[0].chord='Gm9';
  m3.steps[0].frets=[5,3,3,3,null,3];
  m3.steps[1].frets=[null,3,3,null,null,null];
  m3.steps[2].frets=[5,null,null,null,null,null];
  m3.steps[3].frets=[3,null,null,null,null,null];
  m3.steps[4].chord='Fmaj7';
  m3.steps[4].frets=[0,1,2,3,null,1];
  m3.steps[5].frets=[0,1,2,null,null,null];
  m3.steps[6].frets=[null,1,2,3,null,null];
  m3.steps[7].frets=[0,null,null,null,null,null];

  const m4=createBlankMeasure(8,0.5,'somos depresivos anónimos buscando paz.');
  m4.steps[0].chord='Em7b5';
  m4.steps[0].frets=[null,8,7,8,7,null];
  m4.steps[1].frets=[null,8,7,8,7,null];
  m4.steps[2].frets=[null,8,7,8,7,null];
  m4.steps[2].arts=[null,'x','x','x','x',null];
  m4.steps[3].frets=[null,8,7,8,7,null];
  m4.steps[4].chord='A7';
  m4.steps[4].frets=[5,5,6,5,7,5];
  m4.steps[5].frets=[6,5,6,5,null,null];
  m4.steps[5].arts=['ghost',null,null,null,null,null];
  m4.steps[6].frets=[5,5,6,5,null,null];
  m4.steps[7].frets=[5,5,6,5,7,5];

  // Track 2: Pista 2 (Requinto / Lead)
  const r1=createBlankMeasure(8,0.5);
  r1.steps[0].chord='Dm';
  r1.steps[0].frets=[10,null,null,null,null,null];
  r1.steps[1].frets=[9,null,null,null,null,null];
  r1.steps[2].frets=[10,null,null,null,null,null];
  r1.steps[3].frets=[null,10,null,null,null,null];
  r1.steps[4].frets=[null,8,null,null,null,null];
  r1.steps[5].frets=[5,null,null,null,null,null];
  r1.steps[6].frets=[1,null,null,null,null,null];
  r1.steps[7].frets=[0,null,null,null,null,null];

  const r2=createBlankMeasure(8,0.5);
  r2.steps[0].chord='Bbdim7';
  r2.steps[0].frets=[6,null,null,null,null,null];
  r2.steps[1].frets=[5,null,null,null,null,null];
  r2.steps[2].frets=[3,null,null,null,null,null];
  r2.steps[3].frets=[null,6,null,null,null,null];
  r2.steps[4].chord='A7';
  r2.steps[4].frets=[null,5,null,null,null,null];
  r2.steps[5].frets=[1,null,null,null,null,null];
  r2.steps[6].frets=[0,null,null,null,null,null];
  r2.steps[7].frets=[null,3,2,0,null,null];

  // Track 3: Pista 3 (Bajo Eléctrico 4 cuerdas)
  const b1=createBlankMeasure(8,0.5);
  b1.steps[0].chord='Dm';
  b1.steps[0].frets=[null,null,5,null,null,null];
  b1.steps[2].frets=[null,7,null,null,null,null];
  b1.steps[4].chord='Dm/C';
  b1.steps[4].frets=[null,null,3,null,null,null];
  b1.steps[6].frets=[null,7,null,null,null,null];

  const b2=createBlankMeasure(8,0.5);
  b2.steps[0].chord='Bbdim7';
  b2.steps[0].frets=[null,null,1,null,null,null];
  b2.steps[4].chord='A7';
  b2.steps[4].frets=[null,null,0,null,null,null];
  b2.steps[6].frets=[null,null,4,null,null,null];

  GS.tracks=[
    {name:'Pista 1 · E.Guitar I',channel:1,inst:'clean',color:'#46b881',muted:false,solo:false,measures:[m1,m2,m3,m4]},
    {name:'Pista 2 · Requinto',channel:2,inst:'nylon',color:'#a855f7',muted:false,solo:false,measures:[r1,r2,createBlankMeasure(8,0.5),createBlankMeasure(8,0.5)]},
    {name:'Pista 3 · E.Bass (Bajo)',channel:3,inst:'bass',color:'#f97316',muted:false,solo:false,measures:[b1,b2,createBlankMeasure(8,0.5),createBlankMeasure(8,0.5)]}
  ];
  GS.activeTrackIdx=0;
  GS.inst=GS.tracks[0].inst;
  GS.selM=0;GS.selS=0;GS.selStr=0;
  if(appState.currentTab==='gsuite')renderGuitarSuite();
}

export function gsToggleFretboardDrawer(){
  GS.showFretboard=!GS.showFretboard;
  const dr=$('gs-fretboard-drawer');
  if(dr)dr.style.display=GS.showFretboard?'block':'none';
}

export function gsUpdateActiveTrackMeta(){
  const tr=GS.tracks[GS.activeTrackIdx];
  if(!tr)return;
  if($('gs-track-name-in'))tr.name=$('gs-track-name-in').value||tr.name;
  tr.inst=GS.inst;
  renderGuitarSuiteTracksDock();
}

export function gsSelectTrack(tIdx){
  if(!GS.tracks[tIdx])return;
  GS.activeTrackIdx=tIdx;
  const tr=GS.tracks[tIdx];
  GS.inst=tr.inst||'clean';
  if($('gs-inst-sel'))$('gs-inst-sel').value=GS.inst;
  if($('gs-track-name-in'))$('gs-track-name-in').value=tr.name;
  const maxStr=gsIsBassTrack(tr)?3:5;
  GS.selStr=Math.min(GS.selStr,maxStr);
  GS.selM=Math.min(GS.selM,tr.measures.length-1);
  GS.selS=0;
  renderGuitarSuite();
}

export function gsAddNewTrack(){
  const idx=GS.tracks.length+1;
  const colors=['#e07a5f','#46b881','#eab308','#38bdf8','#a855f7'];
  const barCount=Math.max(2,GS.measures.length);
  const ms=[];
  for(let i=0;i<barCount;i++)ms.push(createBlankMeasure(8,0.5));
  GS.tracks.push({
    name:`${idx}. Pista ${idx}`,
    inst:'clean',
    color:colors[(idx-1)%colors.length],
    muted:false,
    solo:false,
    measures:ms
  });
  gsSelectTrack(GS.tracks.length-1);
  showToast(`➕ Pista ${idx} agregada`);
}

export function gsToggleArticulation(artType){
  const step=GS.measures[GS.selM]?.steps[GS.selS];
  if(!step)return;
  if(!step.arts)step.arts=[null,null,null,null,null,null];

  if(artType==='pm'){
    step.pm=!step.pm;
  }else if(artType==='slide'){
    step.slide=!step.slide;
  }else if(artType==='vib'){
    step.vib=!step.vib;
  }else if(artType==='x'){
    if(step.arts[GS.selStr]==='x'){
      step.arts[GS.selStr]=null;
    }else{
      step.arts[GS.selStr]='x';
      if(step.frets[GS.selStr]===null)step.frets[GS.selStr]=0;
    }
  }else if(artType==='ghost'){
    step.arts[GS.selStr]=(step.arts[GS.selStr]==='ghost'?null:'ghost');
  }
  renderGuitarSuite();
}

export function gsPromptChordName(){
  const step=GS.measures[GS.selM]?.steps[GS.selS];
  if(!step)return;
  const presets=['Dm','Dm/C','Bbdim7','A7','Gm9','Fmaj7','Em7b5','C','Am','E7','F5','Eb5','Ab5',''];
  const curIdx=presets.indexOf(step.chord||'');
  step.chord=presets[(curIdx+1)%presets.length];
  renderGuitarSuiteSheet();
  showToast(step.chord?`🏷️ Acorde "${step.chord}" colocado sobre el pulso`:'🏷️ Etiqueta de acorde quitada');
}
