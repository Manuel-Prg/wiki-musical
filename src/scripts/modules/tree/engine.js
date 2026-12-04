import { S, appState, cn } from '../../core/state.js';
import { compareSectionNames, getNextSuggestedSectionName, normalizeSectionName } from '../../core/sections.js';
import { regenerateCandidateChildren } from './canvas-events.js';
import { renderTree } from './canvas-renderer.js';
import { renderLoopStepsStrip, treeSelectInspect } from './visor.js';
import { $, showToast } from '../../core/constants.js';
import { pushTreeUndo } from './undo-random.js';
import { audition } from './playback.js';

export function createInitialDefaultLoop(){
  const loopId='loop_1';
  const n0={id:'L1_n0',chord:{r:2,t:'m',slash:null,bars:1,silence:false},label:'Acorde 1',x:0,y:0,level:0,parentId:null,isRoot:true,status:'selected'};
  const n1={id:'L1_n1',chord:{r:2,t:'m',slash:0,bars:1,silence:false},label:'Bajo /Do',x:130,y:-90,level:1,parentId:'L1_n0',isRoot:false,status:'selected'};
  const n2={id:'L1_n2',chord:{r:10,t:'dim7',slash:null,bars:1,silence:false},label:'Disminuido',x:260,y:0,level:2,parentId:'L1_n1',isRoot:false,status:'selected'};
  const n3={id:'L1_n3',chord:{r:9,t:'7',slash:null,bars:1,silence:false},label:'Dominante V7',x:130,y:90,level:3,parentId:'L1_n2',isRoot:false,status:'selected'};

  const loop1={
    id:loopId,
    name:'Verso 1',
    channel:1,
    rhythm:'bolero',
    inst:'nylon',
    repeats:2,
    closed:true,
    nodes:[n0,n1,n2,n3],
    links:[
      {from:'L1_n0',to:'L1_n1',isLoopEdge:true},
      {from:'L1_n1',to:'L1_n2',isLoopEdge:true},
      {from:'L1_n2',to:'L1_n3',isLoopEdge:true},
      {from:'L1_n3',to:'L1_n0',isLoopEdge:true}
    ]
  };
  S.loops=[loop1];
  appState.activeLoopId=loopId;
  appState.treeSelectedNodeId='L1_n0';
  appState.treeInspectedChord={...n0.chord};
  arrangeLoopNodesInCircle(loop1,170,0);
}

export function getActiveLoop(){
  return S.loops.find(l=>l.id===appState.activeLoopId)||S.loops[0];
}

export function getLoopSelectedChain(loop){
  if(!loop)return[];
  return loop.nodes.filter(n=>n.status==='selected').sort((a,b)=>a.level-b.level);
}

export function getLoopCentroid(loop){
  const sel=getLoopSelectedChain(loop);
  if(!sel.length)return{x:0,y:0};
  const sx=sel.reduce((acc,n)=>acc+n.x,0)/sel.length;
  const sy=sel.reduce((acc,n)=>acc+n.y,0)/sel.length;
  return{x:sx,y:sy};
}

export function arrangeLoopNodesInCircle(loop,centerX,centerY){
  const chain=getLoopSelectedChain(loop);
  const count=chain.length;
  if(!count)return;
  const rx=Math.min(145,Math.max(88,count*26));
  const ry=Math.min(115,Math.max(78,count*22));
  chain.forEach((n,i)=>{
    const ang=(-Math.PI/2)+(i*(2*Math.PI/count));
    n.x=centerX+Math.cos(ang)*rx;
    n.y=centerY+Math.sin(ang)*ry;
  });
  loop.links=[];
  for(let i=0;i<count;i++){
    loop.links.push({
      from:chain[i].id,
      to:chain[(i+1)%count].id,
      isLoopEdge:true
    });
  }
}

export function autoArrangeAllLoops(){
  if(!S.loops.length)return;
  // Normalize and sort loops in logical song flow order
  S.loops.forEach(l=>l.name=normalizeSectionName(l.name));
  S.loops.sort((a,b)=>compareSectionNames(a.name,b.name));

  let cursorX=140;
  S.loops.forEach(loop=>{
    if(loop.closed){
      arrangeLoopNodesInCircle(loop,cursorX,0);
      cursorX+=360;
    }else{
      const chain=getLoopSelectedChain(loop);
      chain.forEach((n,idx)=>{
        n.x=cursorX+idx*160;
        n.y=0;
      });
      const last=chain[chain.length-1];
      if(last)regenerateCandidateChildren(loop,last);
      cursorX+=chain.length*160+280;
    }
  });

  const rect=appState.treeCanvas?appState.treeCanvas.getBoundingClientRect():{width:900,height:540};
  appState.treeTransform={x:60,y:rect.height/2+15,scale:S.loops.length>2?0.82:0.95};
  renderTree();
  renderLoopStepsStrip();
  showToast('📐 Loops ordenados de izquierda a derecha por estructura');
}

export function spawnNewLoopOnCanvas(customRootChord=null){
  pushTreeUndo();
  // Find rightmost X on canvas
  let maxX=0;
  S.loops.forEach(l=>l.nodes.forEach(n=>{if(n.x>maxX)maxX=n.x}));
  const startX=S.loops.length?maxX+240:0;

  // Suggest next unlocked section name
  const nextSec=getNextSuggestedSectionName();

  // Suggest bridge chord from last loop's final chord
  const prevLoop=S.loops[S.loops.length-1];
  let rootChord=customRootChord?{...customRootChord}:{r:S.root,t:S.mode==='M'?'':'m',slash:null,bars:1,silence:false};
  if(!customRootChord&&prevLoop){
    const prevChain=getLoopSelectedChain(prevLoop).filter(n=>!n.chord.silence);
    if(prevChain.length){
      const lastC=prevChain[prevChain.length-1].chord;
      rootChord={r:(lastC.r+5)%12,t:'m',slash:null,bars:1,silence:false};
      showBridgeSuggestionsFrom(lastC);
    }
  }

  const newLoopId='loop_'+Date.now();
  const rootNodeId=newLoopId+'_n0';
  const rootNode={
    id:rootNodeId,
    chord:rootChord,
    label:'Inicio '+nextSec,
    x:startX,
    y:0,
    level:0,
    parentId:null,
    isRoot:true,
    status:'selected'
  };

  const newLoop={
    id:newLoopId,
    name:nextSec,
    rhythm:'bolero',
    inst:'clean',
    repeats:2,
    closed:false,
    nodes:[rootNode],
    links:[]
  };

  S.loops.push(newLoop);
  appState.activeLoopId=newLoopId;
  regenerateCandidateChildren(newLoop,rootNode);
  treeSelectInspect(newLoop,rootNode);

  // Pan view slightly toward the new loop
  const rect=appState.treeCanvas?appState.treeCanvas.getBoundingClientRect():{width:900,height:540};
  appState.treeTransform.x=Math.min(120,rect.width/2-startX*appState.treeTransform.scale-80);
  renderTree();
  renderLoopStepsStrip();
  showToast(`🌱 Nuevo loop (${nextSec}) creado en el lienzo`);
}

export function showBridgeSuggestionsFrom(lastChord){
  const r=lastChord.r;
  const suggestions=[
    {r:(r+5)%12,t:'m',slash:null,why:'Subdominante / +4ta'},
    {r:(r+8)%12,t:'maj7',slash:null,why:'Apertura bVImaj7'},
    {r:S.root,t:S.mode==='M'?'':'m',slash:null,why:'Tónica'},
    {r:(r+7)%12,t:'7',slash:null,why:'Dominante V7'}
  ];
  $('bridge-suggest-lbl').textContent=`🔗 Enlace sugerido tras ${cn(lastChord)}:`;
  $('bridge-suggest-btns').innerHTML=suggestions.map(sg=>`
    <button class="b" onclick="applyBridgeToActiveLoop(${sg.r},'${sg.t}')" title="${sg.why}">
      <b>${cn(sg)}</b> <small class="m">(${sg.why})</small>
    </button>
  `).join('');
  $('bridge-suggest-bar').hidden=false;
}

export function applyBridgeToActiveLoop(r,t){
  const loop=getActiveLoop();
  if(!loop)return;
  const rootNode=loop.nodes.find(n=>n.isRoot);
  if(!rootNode)return;
  rootNode.chord={r,t,slash:null,bars:1,silence:false};
  audition(rootNode.chord);
  if(!loop.closed&&getLoopSelectedChain(loop).length===1){
    regenerateCandidateChildren(loop,rootNode);
  }
  treeSelectInspect(loop,rootNode);
  renderTree();
}
