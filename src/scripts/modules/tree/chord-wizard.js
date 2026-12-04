import { $, NS } from '../../core/constants.js';
import { S, appState, cn, nn } from '../../core/state.js';
import { audition } from './playback.js';
import { getActiveLoop, getLoopSelectedChain } from './engine.js';
import { regenerateCandidateChildren } from './canvas-events.js';
import { treeSelectInspect } from './visor.js';
import { detail } from '../dictionary/dictionary.js';

let wizState={target:'treeRoot',step:1,r:2,quality:'m',ext:'m',slash:null};

const EXT_OPTIONS_MAJ=[
  {k:'',lbl:'Mayor'},{k:'7',lbl:'7 Dom'},{k:'maj7',lbl:'maj7'},{k:'6',lbl:'6 Sexta'},
  {k:'9',lbl:'9 Novena'},{k:'maj9',lbl:'maj9'},{k:'add9',lbl:'add9'},{k:'sus4',lbl:'sus4'},
  {k:'sus2',lbl:'sus2'},{k:'7sus4',lbl:'7sus4'},{k:'aug',lbl:'Aum'},{k:'7b9',lbl:'7(b9)'},{k:'7b13',lbl:'7(b13)'}
];

const EXT_OPTIONS_MIN=[
  {k:'m',lbl:'Menor'},{k:'m7',lbl:'m7'},{k:'m6',lbl:'m6'},{k:'m9',lbl:'m9'},
  {k:'madd9',lbl:'m(add9)'},{k:'dim',lbl:'Disminuido'},{k:'dim7',lbl:'Dim 7'},
  {k:'m7b5',lbl:'m7b5'},{k:'sus4',lbl:'sus4'},{k:'sus2',lbl:'sus2'}
];

export function openChordWizard(target='treeRoot',initialChord=null){
  wizState.target=target;
  const base=initialChord||appState.treeInspectedChord||{r:2,t:'m',slash:null};
  wizState.r=base.r||0;
  const isMin=base.t&&(base.t.startsWith('m')&&!base.t.startsWith('maj')||base.t.startsWith('dim'));
  wizState.quality=isMin?'m':'M';
  wizState.ext=base.t||'';
  wizState.slash=base.slash!==undefined?base.slash:null;

  wizRenderNotes();
  wizGoStep(1);
  $('chord-wizard').hidden=false;
}

export function closeChordWizard(){$('chord-wizard').hidden=true}

export function wizGoStep(n){
  wizState.step=n;
  [1,2,3].forEach(i=>{
    $('wiz-screen-'+i).hidden=(i!==n);
    $('wiz-pill-'+i).classList.toggle('active',i===n);
  });
  if(n===1)wizRenderNotes();
  else if(n===2){
    $('wiz-sel-root-lbl').textContent=NS[S.nt].dual[wizState.r];
    $('wiz-q-maj').classList.toggle('on',wizState.quality==='M');
    $('wiz-q-min').classList.toggle('on',wizState.quality==='m');
  }else if(n===3)wizRenderExtensions();
}

export function wizRenderNotes(){
  const order=[2,3,4,5,6,7,8,9,10,11,0,1];
  $('wiz-notes-container').innerHTML=order.map(pitch=>{
    const mainName=NS[S.nt].dual[pitch];
    const altName=NS[S.nt==='do'?'c':'do'].dual[pitch];
    return`<button class="wiz-note-btn ${wizState.r===pitch?'on':''}" onclick="wizSelectRoot(${pitch})">
      <span>${mainName}</span><small>${altName}</small>
    </button>`;
  }).join('');
}

export function wizSelectRoot(pitch){
  wizState.r=pitch;
  audition({r:pitch,t:wizState.quality==='m'?'m':'',slash:null});
  wizGoStep(2);
}

export function wizSelectQuality(q){
  wizState.quality=q;
  wizState.ext=(q==='m'?'m':'');
  audition({r:wizState.r,t:wizState.ext,slash:wizState.slash});
  wizGoStep(3);
}

export function wizRenderExtensions(){
  const list=wizState.quality==='m'?EXT_OPTIONS_MIN:EXT_OPTIONS_MAJ;
  if(!list.some(x=>x.k===wizState.ext))wizState.ext=list[0].k;
  const previewChord={r:wizState.r,t:wizState.ext,slash:wizState.slash};
  $('wiz-preview-lbl').textContent=cn(previewChord);

  $('wiz-ext-container').innerHTML=list.map(item=>`
    <button class="b ${wizState.ext===item.k?'on':''}" style="padding:8px 6px;font-weight:700" onclick="wizSelectExt('${item.k}')">
      ${nn(wizState.r)}${item.k}<br><small style="font-weight:400;opacity:.75">${item.lbl}</small>
    </button>
  `).join('');

  $('wiz-slash-container').innerHTML=`<button class="b ${wizState.slash===null?'on':''}" onclick="wizSelectSlash(null)">Sin Bajo Extra</button>`+
    [2,3,4,5,6,7,8,9,10,11,0,1].map(p=>`<button class="b ${wizState.slash===p?'on':''}" onclick="wizSelectSlash(${p})">/${nn(p)}</button>`).join('');
}

export function wizSelectExt(extKey){wizState.ext=extKey;wizRenderExtensions();wizAudition()}

export function wizSelectSlash(slashPitch){wizState.slash=slashPitch;wizRenderExtensions();wizAudition()}

export function wizAudition(){audition({r:wizState.r,t:wizState.ext,slash:wizState.slash})}

export function wizConfirm(){
  const chosen={r:wizState.r,t:wizState.ext,slash:wizState.slash,bars:1,silence:false};
  closeChordWizard();
  const loop=getActiveLoop();

  if(wizState.target==='treeRoot'&&loop){
    const rootNode=loop.nodes.find(n=>n.isRoot)||loop.nodes[0];
    rootNode.chord={...chosen,bars:rootNode.chord.bars||1};
    if(!loop.closed&&getLoopSelectedChain(loop).length===1){
      regenerateCandidateChildren(loop,rootNode);
    }
    treeSelectInspect(loop,rootNode);
  }else if(wizState.target==='treeEdit'&&loop){
    const node=loop.nodes.find(n=>n.id===appState.treeSelectedNodeId)||loop.nodes[0];
    if(node){
      node.chord={...chosen,bars:node.chord.bars||1};
      if(!loop.closed&&getLoopSelectedChain(loop).slice(-1)[0]?.id===node.id){
        regenerateCandidateChildren(loop,node);
      }
      treeSelectInspect(loop,node);
    }
  }else if(wizState.target==='treeAddCustom'&&loop){
    // Add custom chord as next selected step in open loop
    const chain=getLoopSelectedChain(loop);
    const last=chain[chain.length-1];
    const cands=loop.nodes.filter(n=>n.parentId===last.id&&n.status==='candidate').map(n=>n.id);
    loop.nodes=loop.nodes.filter(n=>!cands.includes(n.id));
    loop.links=loop.links.filter(l=>!cands.includes(l.to));
    const newNode={
      id:loop.id+'_cust_'+Date.now(),
      chord:{...chosen},
      label:'Personalizado',
      x:last.x+160,
      y:last.y,
      level:last.level+1,
      parentId:last.id,
      status:'selected'
    };
    loop.nodes.push(newNode);
    loop.links.push({from:last.id,to:newNode.id});
    regenerateCandidateChildren(loop,newNode);
    treeSelectInspect(loop,newNode);
  }else{
    appState.cur={...chosen};
    detail();
  }
}
