import { S, appState, nn } from '../../core/state.js';
import { $, showToast } from '../../core/constants.js';
import { renderAllViews } from '../../core/helpers.js';
import { arrangeLoopNodesInCircle, autoArrangeAllLoops } from './engine.js';

const treeUndoStack=[];

export function pushTreeUndo(){
  try{
    const snap=JSON.stringify({
      loops:S.loops,
      activeLoopId: appState.activeLoopId,
      treeSelectedNodeId: appState.treeSelectedNodeId,
      bpm:S.bpm,
      root:S.root,
      mode:S.mode
    });
    if(treeUndoStack.length&&treeUndoStack[treeUndoStack.length-1]===snap)return;
    treeUndoStack.push(snap);
    if(treeUndoStack.length>30)treeUndoStack.shift();
    updateUndoBtnState();
  }catch(e){}
}

export function popTreeUndo(){
  if(!treeUndoStack.length){
    showToast('No hay pasos anteriores para deshacer');
    return;
  }
  try{
    const prev=JSON.parse(treeUndoStack.pop());
    S.loops=prev.loops;
    appState.activeLoopId=prev.activeLoopId||(S.loops[0]&&S.loops[0].id);
    appState.treeSelectedNodeId=prev.treeSelectedNodeId;
    S.bpm=prev.bpm||S.bpm;
    S.root=prev.root!==undefined?prev.root:S.root;
    S.mode=prev.mode||S.mode;
    updateUndoBtnState();
    renderAllViews();
    showToast('↩️ Paso anterior restaurado');
  }catch(e){}
}

export function updateUndoBtnState(){
  const btn=$('btn-tree-undo');
  if(btn)btn.style.opacity=treeUndoStack.length?'1':'0.5';
}

export function openRandomMelodyModal(){
  if($('rnd-bpm'))$('rnd-bpm').value=S.bpm||88;
  $('random-melody-modal').hidden=false;
}

export function closeRandomMelodyModal(){
  $('random-melody-modal').hidden=true;
}

export function onRndStylePresetChange(st){
  const bpmMap={bolero:84,teatral:80,pop:96,jazz:76,rock:112,random:90};
  if($('rnd-bpm')&&bpmMap[st])$('rnd-bpm').value=bpmMap[st];
}

export function buildClosedLoopObject(id,secName,rootPitch,chordsSpec,rhythm,inst,repeats,centerX,channelNum=1){
  const nodes=chordsSpec.map((spec,idx)=>({
    id:`${id}_n${idx}`,
    chord:{
      r:(rootPitch+spec.deg+12)%12,
      t:spec.t,
      slash:spec.slash!==undefined&&spec.slash!==null?(rootPitch+spec.slash+12)%12:null,
      bars:spec.bars||1,
      silence:!!spec.silence
    },
    label:spec.label||`Paso ${idx+1}`,
    x:0,
    y:0,
    level:idx,
    parentId:idx===0?null:`${id}_n${idx-1}`,
    isRoot:idx===0,
    status:'selected'
  }));
  const loopObj={
    id,
    name:secName,
    channel:channelNum||1,
    rhythm,
    inst,
    repeats,
    closed:true,
    nodes,
    links:[]
  };
  arrangeLoopNodesInCircle(loopObj,centerX,0);
  return loopObj;
}

export function confirmGenerateRandomMelody(){
  pushTreeUndo();
  let style=$('rnd-style').value;
  if(style==='random'){
    const pool=['bolero','teatral','pop','jazz','rock'];
    style=pool[Math.floor(Math.random()*pool.length)];
  }
  const rootSel=+($('rnd-root').value);
  const rootPitch=rootSel>=0?rootSel:[0,2,4,5,7,9,11][Math.floor(Math.random()*7)];
  const bpmVal=Math.max(40,Math.min(220,+($('rnd-bpm').value)||88));
  const arch=$('rnd-arch').value;

  S.root=rootPitch;
  S.bpm=bpmVal;

  const STYLE_TEMPLATES={
    bolero:{
      mode:'m',
      intro:[{deg:5,t:'m7',label:'iv7'},{deg:10,t:'7',label:'bVII7'},{deg:3,t:'maj7',label:'bIIImaj7'},{deg:7,t:'7b9',label:'V7(b9)'}],
      verses:[
        [{deg:0,t:'m',label:'Tónica'},{deg:0,t:'m',slash:10,label:'Bajo /7'},{deg:8,t:'dim7',label:'Disminuido'},{deg:7,t:'7',label:'Dominante V7'}],
        [{deg:0,t:'m9',label:'im9'},{deg:5,t:'m7',label:'iv7'},{deg:2,t:'m7b5',label:'iim7b5'},{deg:7,t:'7b13',label:'V7(b13)'}]
      ],
      chorus:[
        [{deg:3,t:'maj7',label:'Relativo Mayor'},{deg:8,t:'maj7',label:'bVImaj7'},{deg:5,t:'m6',label:'iv6'},{deg:7,t:'7',label:'V7'}],
        [{deg:5,t:'m9',label:'iv9'},{deg:10,t:'7',label:'bVII7'},{deg:3,t:'maj7',label:'bIIImaj7'},{deg:7,t:'7b9',label:'V7(b9)'}]
      ],
      rhythmV:'bolero',rhythmC:'arp16',instV:'nylon',instC:'clean',instP:'strings'
    },
    teatral:{
      mode:'m',
      intro:[{deg:0,t:'m',label:'Tónica'},{deg:8,t:'maj7',label:'bVImaj7'},{deg:1,t:'maj7',label:'Frigio bII'},{deg:7,t:'7',label:'V7'}],
      verses:[
        [{deg:0,t:'m',label:'Tónica'},{deg:8,t:'maj7',label:'bVImaj7'},{deg:5,t:'m9',label:'iv9'},{deg:7,t:'7b13',label:'V7(b13)'}],
        [{deg:0,t:'m',label:'Tónica'},{deg:7,t:'m',slash:10,label:'vm/bVII'},{deg:8,t:'maj7',label:'bVImaj7'},{deg:7,t:'7',label:'V7'}]
      ],
      chorus:[
        [{deg:8,t:'maj7',label:'bVImaj7'},{deg:10,t:'',label:'bVII'},{deg:0,t:'m',label:'Tónica'},{deg:4,t:'7',label:'III7 Dramático'}],
        [{deg:3,t:'maj7',label:'bIIImaj7'},{deg:7,t:'7',label:'V7'},{deg:5,t:'m6',label:'iv6'},{deg:7,t:'7sus4',label:'V7sus4'}]
      ],
      rhythmV:'arp16',rhythmC:'updown',instV:'clean',instC:'drive',instP:'strings'
    },
    pop:{
      mode:'M',
      intro:[{deg:0,t:'maj7',label:'Imaj7'},{deg:5,t:'maj7',label:'IVmaj7'},{deg:9,t:'m7',label:'vi7'},{deg:7,t:'sus4',label:'Vsus4'}],
      verses:[
        [{deg:0,t:'add9',label:'Iadd9'},{deg:7,t:'',slash:11,label:'V/3ra'},{deg:9,t:'m7',label:'vi7'},{deg:5,t:'maj7',label:'IVmaj7'}],
        [{deg:9,t:'m7',label:'vi7'},{deg:5,t:'maj7',label:'IVmaj7'},{deg:0,t:'',label:'I'},{deg:7,t:'',label:'V'}]
      ],
      chorus:[
        [{deg:5,t:'maj7',label:'IVmaj7'},{deg:0,t:'',label:'I'},{deg:7,t:'',label:'V'},{deg:9,t:'m7',label:'vi7'}],
        [{deg:5,t:'maj7',label:'IVmaj7'},{deg:5,t:'m6',label:'iv6 Préstamo'},{deg:0,t:'maj7',label:'Imaj7'},{deg:7,t:'7',label:'V7'}]
      ],
      rhythmV:'arp16',rhythmC:'updown',instV:'clean',instC:'epiano',instP:'strings'
    },
    jazz:{
      mode:'m',
      intro:[{deg:2,t:'m7b5',label:'iim7b5'},{deg:7,t:'7b9',label:'V7b9'},{deg:0,t:'m9',label:'im9'},{deg:0,t:'m6',label:'im6'}],
      verses:[
        [{deg:0,t:'m9',label:'im9'},{deg:5,t:'m7',label:'iv7'},{deg:10,t:'9',label:'bVII9'},{deg:3,t:'maj9',label:'bIIImaj9'}],
        [{deg:2,t:'m7b5',label:'iim7b5'},{deg:7,t:'7b13',label:'V7b13'},{deg:0,t:'m9',label:'im9'},{deg:9,t:'m7b5',label:'vim7b5'}]
      ],
      chorus:[
        [{deg:5,t:'m9',label:'iv9'},{deg:10,t:'7',label:'bVII7'},{deg:3,t:'maj7',label:'bIIImaj7'},{deg:8,t:'maj7',label:'bVImaj7'}],
        [{deg:2,t:'m7b5',label:'iim7b5'},{deg:7,t:'7b9',label:'V7b9'},{deg:0,t:'m9',label:'im9'},{deg:7,t:'7b13',label:'V7b13'}]
      ],
      rhythmV:'ballad',rhythmC:'bassline',instV:'epiano',instC:'clean',instP:'bass'
    },
    rock:{
      mode:'m',
      intro:[{deg:0,t:'m',label:'i'},{deg:10,t:'',label:'bVII'},{deg:8,t:'',label:'bVI'},{deg:7,t:'sus4',label:'Vsus4'}],
      verses:[
        [{deg:0,t:'m',label:'i'},{deg:3,t:'',label:'bIII'},{deg:10,t:'',label:'bVII'},{deg:5,t:'m',label:'iv'}],
        [{deg:0,t:'m',label:'i'},{deg:10,t:'',label:'bVII'},{deg:5,t:'',label:'IV Dórico'},{deg:8,t:'maj7',label:'bVImaj7'}]
      ],
      chorus:[
        [{deg:8,t:'',label:'bVI'},{deg:10,t:'',label:'bVII'},{deg:0,t:'m',label:'i'},{deg:3,t:'',label:'bIII'}],
        [{deg:5,t:'m',label:'iv'},{deg:8,t:'',label:'bVI'},{deg:10,t:'',label:'bVII'},{deg:7,t:'7',label:'V7'}]
      ],
      rhythmV:'strum',rhythmC:'updown',instV:'clean',instC:'drive',instP:'bass'
    }
  };

  const tpl=STYLE_TEMPLATES[style]||STYLE_TEMPLATES.bolero;
  S.mode=tpl.mode;
  const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
  const vPick=pick(tpl.verses);
  const cPick=pick(tpl.chorus);

  const builtLoops=[];
  const tsNow=Date.now();

  if(arch==='vc'){
    builtLoops.push(buildClosedLoopObject('rnd_'+tsNow+'_v1','Verso 1',rootPitch,vPick,tpl.rhythmV,tpl.instV,2,140));
    builtLoops.push(buildClosedLoopObject('rnd_'+tsNow+'_c1','Coro 1',rootPitch,cPick,tpl.rhythmC,tpl.instC,2,500));
  }else{
    builtLoops.push(buildClosedLoopObject('rnd_'+tsNow+'_i1','Intro 1',rootPitch,tpl.intro,tpl.rhythmV,tpl.instV,1,140));
    builtLoops.push(buildClosedLoopObject('rnd_'+tsNow+'_v1','Verso 1',rootPitch,vPick,tpl.rhythmV,tpl.instV,2,500));
    if(arch==='parallel'){
      builtLoops.push(buildClosedLoopObject('rnd_'+tsNow+'_v1b','Verso 1',rootPitch,vPick,'ballad',tpl.instP,2,860));
    }
    builtLoops.push(buildClosedLoopObject('rnd_'+tsNow+'_c1','Coro 1',rootPitch,cPick,tpl.rhythmC,tpl.instC,2,arch==='parallel'?1220:860));
    builtLoops.push(buildClosedLoopObject('rnd_'+tsNow+'_v2','Verso 2',rootPitch,pick(tpl.verses),tpl.rhythmV,tpl.instV,2,arch==='parallel'?1580:1220));
  }

  S.loops=builtLoops;
  appState.activeLoopId=builtLoops[0].id;
  appState.treeSelectedNodeId=builtLoops[0].nodes[0].id;
  appState.treeInspectedChord={...builtLoops[0].nodes[0].chord};

  closeRandomMelodyModal();
  autoArrangeAllLoops();
  renderAllViews();
  showToast(`🎲 Melodía estilo ${style.toUpperCase()} en ${nn(rootPitch)}${S.mode==='m'?'m':''} generada`);
}
