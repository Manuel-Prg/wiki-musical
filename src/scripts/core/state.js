import { $, NS, showToast } from './constants.js';

export const appState = {
  currentTab: 'home',
  dv: 0,
  vc: {},
  cur: {r:2,t:'m',slash:null,bars:1,silence:false},
  altVoiceIdx: 0,
  ac: undefined,
  pl: 0,
  playingLoopId: null,
  nt0: undefined,
  stp: 0,
  tm: undefined,
  isRecording: false,
  mediaRecorder: undefined,
  audioChunks: [],
  masterOutNode: null,
  pluckNoiseBuffer: null,
  gsPlaying: false,
  gsPlayTimer: null,
  gsPlayM: -1,
  gsPlayS: -1,
  gsDigitBuffer: '',
  gsDigitTimeout: null,
  activeLoopId: null,
  treeSelectedNodeId: null,
  treeInspectedChord: {r:2,t:'m',slash:null,bars:1,silence:false},
  treeInstMode: 'guitar',
  treeCanvas: undefined,
  treeCtx: undefined,
  treeTransform: {x:90,y:250,scale:1},
  draggingNode: null,
  draggingGearLoop: null,
  draggingPlusFromNode: null,
  plusDragMouseWorld: {x:0,y:0},
  isPanningTree: false,
  pointerDownPos: {x:0,y:0},
  panStartOffset: {x:0,y:0},
  pointerMovedDist: 0,
  activeStepsList: [],
  currentLessonStep: 0,
  reqAutoInterval: null,
  reqStepStartTime: 0,
  reqStepDurationMs: 650,
  reqOsuAnimId: null,
};

export const S={
  appTitle:'Wiki Musical',
  name:'Mi Canción',
  theme:'light',
  root:2, // Re
  mode:'m',
  ts:4,
  tsDen:4,
  bpm:90,
  tuning:'std',
  nt:'do',
  lang:'es',
  loops:[]
};

export const R={on:0,pent:0};

export const FL=[5,10,3,8,1,6];

export const li=()=>S.lang==='es'?0:1;

export const nn=p=>NS[S.nt][FL.includes((S.root+(S.mode==='m'?3:0))%12)?'f':'s'][((p%12)+12)%12];

export const cn=c=>{
  if(!c)return'—';
  if(c.silence)return'𝄽 Silencio';
  return nn(c.r)+c.t+(c.slash!==undefined&&c.slash!==null?'/'+nn(c.slash):'');
};

export function setAppTitle(newTitle){
  S.appTitle=newTitle;
  $('app-title-text').textContent=newTitle;
  document.title=newTitle+' · Power By Manuel-Prg';
  showToast('Nombre actualizado a: '+newTitle);
}
