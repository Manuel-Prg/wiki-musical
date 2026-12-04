import { $, showToast } from '../../core/constants.js';
import { S, appState } from '../../core/state.js';
import { arrangeLoopNodesInCircle, createInitialDefaultLoop, getActiveLoop, getLoopCentroid, getLoopSelectedChain } from './engine.js';
import { renderTree } from './canvas-renderer.js';
import { pushTreeUndo } from './undo-random.js';
import { openGearModalForLoop } from './gear-modal.js';
import { renderLoopStepsStrip, treeSelectInspect } from './visor.js';
import { openChordWizard } from './chord-wizard.js';
import { audition } from './playback.js';

export function initTreeCanvas(){
  appState.treeCanvas=$('tree-canvas');
  if(!appState.treeCanvas)return;
  appState.treeCtx=appState.treeCanvas.getContext('2d');
  const dpr=window.devicePixelRatio||1;
  const rect=appState.treeCanvas.parentElement.getBoundingClientRect();
  appState.treeCanvas.width=rect.width*dpr;
  appState.treeCanvas.height=rect.height*dpr;
  appState.treeCtx.setTransform(dpr,0,0,dpr,0,0);

  if(!S.loops.length){
    createInitialDefaultLoop();
    appState.treeTransform={x:rect.width/2-140,y:rect.height/2+10,scale:1};
  }

  appState.treeCanvas.onmousedown=onTreePointerDown;
  appState.treeCanvas.ondblclick=onTreeDoubleClick;
  appState.treeCanvas.oncontextmenu=onTreeRightClick;
  appState.treeCanvas.onwheel=onTreeWheel;

  if(!appState.treeCanvas.dataset.touchBound){
    appState.treeCanvas.dataset.touchBound='1';
    let pinchDist=0;
    appState.treeCanvas.addEventListener('touchstart',(e)=>{
      if(e.touches.length===2){
        e.preventDefault();
        const dx=e.touches[0].clientX-e.touches[1].clientX;
        const dy=e.touches[0].clientY-e.touches[1].clientY;
        pinchDist=Math.hypot(dx,dy);
      }else if(e.touches.length===1){
        e.preventDefault();
        const t=e.touches[0];
        onTreePointerDown({clientX:t.clientX,clientY:t.clientY,button:0});
      }
    },{passive:false});
    appState.treeCanvas.addEventListener('touchmove',(e)=>{
      if(e.touches.length===2&&pinchDist>0){
        e.preventDefault();
        const t0=e.touches[0],t1=e.touches[1];
        const newDist=Math.hypot(t0.clientX-t1.clientX,t0.clientY-t1.clientY);
        const ratio=newDist/pinchDist;
        pinchDist=newDist;
        const rect=appState.treeCanvas.getBoundingClientRect();
        const midX=(t0.clientX+t1.clientX)/2-rect.left;
        const midY=(t0.clientY+t1.clientY)/2-rect.top;
        const wx=(midX-appState.treeTransform.x)/appState.treeTransform.scale;
        const wy=(midY-appState.treeTransform.y)/appState.treeTransform.scale;
        const nextScale=Math.max(0.35,Math.min(2.4,appState.treeTransform.scale*ratio));
        appState.treeTransform.scale=nextScale;
        appState.treeTransform.x=midX-wx*nextScale;
        appState.treeTransform.y=midY-wy*nextScale;
        renderTree();
      }else if(e.touches.length===1){
        e.preventDefault();
        const t=e.touches[0];
        window.dispatchEvent(new MouseEvent('mousemove',{clientX:t.clientX,clientY:t.clientY}));
      }
    },{passive:false});
    appState.treeCanvas.addEventListener('touchend',(e)=>{
      if(e.touches.length<2)pinchDist=0;
      if(e.touches.length===0&&e.changedTouches[0]){
        const t=e.changedTouches[0];
        window.dispatchEvent(new MouseEvent('mouseup',{clientX:t.clientX,clientY:t.clientY}));
      }
    });
  }
}

export function onTreeWheel(e){
  e.preventDefault();
  if(!appState.treeCanvas)return;
  const rect=appState.treeCanvas.getBoundingClientRect();
  const mouseX=e.clientX-rect.left;
  const mouseY=e.clientY-rect.top;

  // World coordinates under mouse before zoom
  const worldX=(mouseX-appState.treeTransform.x)/appState.treeTransform.scale;
  const worldY=(mouseY-appState.treeTransform.y)/appState.treeTransform.scale;

  const zoomFactor=e.deltaY<0?1.11:0.9;
  const newScale=Math.max(0.35,Math.min(2.4,appState.treeTransform.scale*zoomFactor));

  // Keep world point under mouse cursor stationary
  appState.treeTransform.scale=newScale;
  appState.treeTransform.x=mouseX-worldX*newScale;
  appState.treeTransform.y=mouseY-worldY*newScale;
  renderTree();
}

window.addEventListener('resize',()=>{
  if(appState.currentTab==='tree'&&appState.treeCanvas){
    const dpr=window.devicePixelRatio||1;
    const rect=appState.treeCanvas.parentElement.getBoundingClientRect();
    appState.treeCanvas.width=rect.width*dpr;
    appState.treeCanvas.height=rect.height*dpr;
    appState.treeCtx.setTransform(dpr,0,0,dpr,0,0);
    renderTree();
  }
});

export function screenToTreeCoords(clientX,clientY){
  const rect=appState.treeCanvas.getBoundingClientRect();
  return{
    x:(clientX-rect.left-appState.treeTransform.x)/appState.treeTransform.scale,
    y:(clientY-rect.top-appState.treeTransform.y)/appState.treeTransform.scale
  };
}

export function hitTestCanvas(wx,wy){
  // 1. Check Center Gears (⚙️) of closed loops first
  for(let i=S.loops.length-1;i>=0;i--){
    const loop=S.loops[i];
    if(loop.closed){
      const c=getLoopCentroid(loop);
      if(Math.hypot(wx-c.x,wy-c.y)<=24){
        return{type:'gear',loop};
      }
    }
  }

  // 2. Check (+) Connector handles on nodes of open loops
  for(let i=S.loops.length-1;i>=0;i--){
    const loop=S.loops[i];
    if(!loop.closed){
      for(let j=loop.nodes.length-1;j>=0;j--){
        const n=loop.nodes[j];
        const plusX=n.x+24,plusY=n.y-22;
        if(Math.hypot(wx-plusX,wy-plusY)<=11){
          return{type:'plus',loop,node:n};
        }
      }
    }
  }

  // 3. Check Chord Nodes
  for(let i=S.loops.length-1;i>=0;i--){
    const loop=S.loops[i];
    for(let j=loop.nodes.length-1;j>=0;j--){
      const n=loop.nodes[j];
      if(Math.hypot(wx-n.x,wy-n.y)<=28){
        return{type:'node',loop,node:n};
      }
    }
  }
  return null;
}

export function onTreePointerDown(e){
  if(e.button===2)return;
  const pt=screenToTreeCoords(e.clientX,e.clientY);
  const hit=hitTestCanvas(pt.x,pt.y);
  appState.pointerDownPos={x:e.clientX,y:e.clientY};
  appState.pointerMovedDist=0;

  if(hit){
    pushTreeUndo();
    appState.activeLoopId=hit.loop.id;
    if(hit.type==='gear'){
      appState.draggingGearLoop={loop:hit.loop,lastX:pt.x,lastY:pt.y};
    }else if(hit.type==='plus'){
      appState.draggingPlusFromNode={loop:hit.loop,node:hit.node};
      appState.plusDragMouseWorld={x:pt.x,y:pt.y};
      renderTree();
    }else if(hit.type==='node'){
      appState.draggingNode={loop:hit.loop,node:hit.node};
    }
  }else{
    appState.isPanningTree=true;
    appState.panStartOffset={x:e.clientX-appState.treeTransform.x,y:e.clientY-appState.treeTransform.y};
  }
}

window.addEventListener('mousemove',e=>{
  if(appState.currentTab!=='tree')return;
  const dist=Math.hypot(e.clientX-appState.pointerDownPos.x,e.clientY-appState.pointerDownPos.y);
  appState.pointerMovedDist=Math.max(appState.pointerMovedDist,dist);

  if(appState.draggingGearLoop){
    const pt=screenToTreeCoords(e.clientX,e.clientY);
    const dx=pt.x-appState.draggingGearLoop.lastX;
    const dy=pt.y-appState.draggingGearLoop.lastY;
    appState.draggingGearLoop.loop.nodes.forEach(n=>{
      n.x+=dx;
      n.y+=dy;
    });
    appState.draggingGearLoop.lastX=pt.x;
    appState.draggingGearLoop.lastY=pt.y;
    renderTree();
  }else if(appState.draggingPlusFromNode){
    appState.plusDragMouseWorld=screenToTreeCoords(e.clientX,e.clientY);
    renderTree();
  }else if(appState.draggingNode){
    const pt=screenToTreeCoords(e.clientX,e.clientY);
    appState.draggingNode.node.x=pt.x;
    appState.draggingNode.node.y=pt.y;
    renderTree();
  }else if(appState.isPanningTree){
    appState.treeTransform.x=e.clientX-appState.panStartOffset.x;
    appState.treeTransform.y=e.clientY-appState.panStartOffset.y;
    renderTree();
  }
});

window.addEventListener('mouseup',e=>{
  if(appState.currentTab!=='tree')return;

  // 1. Released Center Gear (⚙️): if clicked without dragging, open the Loop Gear Modal!
  if(appState.draggingGearLoop){
    const loop=appState.draggingGearLoop.loop;
    appState.draggingGearLoop=null;
    if(appState.pointerMovedDist<6&&e.button===0){
      openGearModalForLoop(loop.id);
    }
    renderLoopStepsStrip();
    return;
  }

  // 2. Released (+) Connector Handle: check if dropped onto a node to unite/close progression!
  if(appState.draggingPlusFromNode){
    const {loop,node}=appState.draggingPlusFromNode;
    appState.draggingPlusFromNode=null;
    const pt=screenToTreeCoords(e.clientX,e.clientY);
    const targetHit=hitTestCanvas(pt.x,pt.y);

    if(targetHit&&targetHit.type==='node'&&targetHit.loop.id===loop.id&&targetHit.node.id!==node.id){
      // If user dragged (+) from a candidate, first promote that candidate
      if(node.status==='candidate'){
        promoteCandidateNode(loop,node);
      }
      // If dropped onto the Root node (or any earlier selected node), close the loop!
      if(targetHit.node.isRoot||targetHit.node.status==='selected'){
        closeSpecificLoop(loop);
        showToast('🔒 Progresión unida y cerrada manualmente');
      }else if(targetHit.node.status==='candidate'){
        promoteCandidateNode(loop,targetHit.node);
      }
    }else if(appState.pointerMovedDist<6){
      // Simple click on (+): if it's a candidate, select it; if already selected, open wizard to add custom chord
      if(node.status==='candidate'){
        promoteCandidateNode(loop,node);
      }else{
        openChordWizard('treeAddCustom');
      }
    }
    renderTree();
    renderLoopStepsStrip();
    return;
  }

  // 3. Released Chord Node
  if(appState.draggingNode){
    const {loop,node}=appState.draggingNode;
    appState.draggingNode=null;
    if(appState.pointerMovedDist<6&&e.button===0){
      treeSelectInspect(loop,node);
      if(!node.chord.silence)audition(node.chord);
    }
  }
  appState.isPanningTree=false;
});

export function onTreeDoubleClick(e){
  const pt=screenToTreeCoords(e.clientX,e.clientY);
  const hit=hitTestCanvas(pt.x,pt.y);
  if(!hit)return;

  if(hit.type==='gear'){
    openGearModalForLoop(hit.loop.id);
    return;
  }

  if(hit.type==='node'){
    const {loop,node}=hit;
    appState.activeLoopId=loop.id;
    if(node.status==='candidate'){
      promoteCandidateNode(loop,node);
    }else{
      openChordWizard(node.isRoot?'treeRoot':'treeEdit',node.chord);
    }
  }
}

export function onTreeRightClick(e){
  e.preventDefault();
  const pt=screenToTreeCoords(e.clientX,e.clientY);
  const hit=hitTestCanvas(pt.x,pt.y);
  const loop=hit?hit.loop:getActiveLoop();
  if(!loop)return;
  appState.activeLoopId=loop.id;

  if(loop.closed){
    unlinkClosedLoop(loop);
  }else{
    treeStepBack(loop);
  }
}

export function unlinkClosedLoop(loop){
  pushTreeUndo();
  loop.closed=false;
  const chain=getLoopSelectedChain(loop);
  // Remove the closing edge from last back to root
  loop.links=[];
  for(let i=0;i<chain.length-1;i++){
    loop.links.push({from:chain[i].id,to:chain[i+1].id,isLoopEdge:false});
  }
  const last=chain[chain.length-1];
  if(last){
    regenerateCandidateChildren(loop,last);
    treeSelectInspect(loop,last);
  }
  renderTree();
  renderLoopStepsStrip();
  showToast('🔓 Loop desvinculado. Puedes seguir agregando más acordes a partir del último.');
}

export function promoteCandidateNode(loop,candidateNode){
  pushTreeUndo();
  const parentId=candidateNode.parentId;
  // Remove unselected sibling candidates
  const siblings=loop.nodes.filter(n=>n.parentId===parentId&&n.id!==candidateNode.id).map(n=>n.id);
  loop.nodes=loop.nodes.filter(n=>!siblings.includes(n.id));
  loop.links=loop.links.filter(l=>!siblings.includes(l.to)&&!siblings.includes(l.from));

  candidateNode.status='selected';
  treeSelectInspect(loop,candidateNode);
  if(!candidateNode.chord.silence)audition(candidateNode.chord);

  // Spawn next level of candidate branches (we do NOT force-lock at 4 chords so the user can make 8-chord progressions if desired, or close via button / (+) drag!)
  regenerateCandidateChildren(loop,candidateNode);
  renderTree();
  renderLoopStepsStrip();
}

export function closeActiveLoop(){
  const loop=getActiveLoop();
  if(loop)closeSpecificLoop(loop);
}

export function closeSpecificLoop(loop){
  const chain=getLoopSelectedChain(loop);
  if(chain.length<2){
    showToast('Selecciona al menos 2 acordes para cerrar el loop');
    return;
  }
  pushTreeUndo();
  loop.closed=true;
  // Remove all candidate nodes
  const candIds=loop.nodes.filter(n=>n.status==='candidate').map(n=>n.id);
  loop.nodes=loop.nodes.filter(n=>n.status==='selected');
  loop.links=loop.links.filter(l=>!candIds.includes(l.from)&&!candIds.includes(l.to));

  const c=getLoopCentroid(loop);
  arrangeLoopNodesInCircle(loop,c.x,c.y);
  renderTree();
  renderLoopStepsStrip();
  showToast(`🔒 Loop "${loop.name}" cerrado. Haz clic en su engrane central (⚙️) para configurarlo.`);
}

export function treeStepBack(loop=getActiveLoop()){
  if(!loop)return;
  if(loop.closed){
    unlinkClosedLoop(loop);
    return;
  }
  const chain=getLoopSelectedChain(loop);
  if(chain.length<=1){
    showToast('Estás en el primer acorde del loop');
    return;
  }
  const lastSel=chain[chain.length-1];
  const parent=loop.nodes.find(n=>n.id===lastSel.parentId);
  if(!parent)return;

  const toDel=new Set();
  const collect=id=>{
    toDel.add(id);
    loop.nodes.filter(n=>n.parentId===id).forEach(ch=>collect(ch.id));
  };
  loop.nodes.filter(n=>n.parentId===parent.id).forEach(ch=>collect(ch.id));

  loop.nodes=loop.nodes.filter(n=>!toDel.has(n.id));
  loop.links=loop.links.filter(l=>!toDel.has(l.from)&&!toDel.has(l.to));

  regenerateCandidateChildren(loop,parent);
  treeSelectInspect(loop,parent);
  if(!parent.chord.silence)audition(parent.chord);
  renderTree();
  renderLoopStepsStrip();
}

export function addSilenceStepToActiveLoop(){
  const loop=getActiveLoop();
  if(!loop)return;
  const chain=getLoopSelectedChain(loop);
  const last=chain[chain.length-1];
  if(!last)return;

  if(!loop.closed){
    const cands=loop.nodes.filter(n=>n.parentId===last.id&&n.status==='candidate').map(n=>n.id);
    loop.nodes=loop.nodes.filter(n=>!cands.includes(n.id));
    loop.links=loop.links.filter(l=>!cands.includes(l.to));
  }

  const silNode={
    id:loop.id+'_sil_'+Date.now(),
    chord:{r:last.chord.r,t:last.chord.t,slash:null,bars:1,silence:true},
    label:'Silencio',
    x:last.x+155,
    y:last.y,
    level:last.level+1,
    parentId:last.id,
    status:'selected'
  };
  loop.nodes.push(silNode);

  if(loop.closed){
    const c=getLoopCentroid(loop);
    arrangeLoopNodesInCircle(loop,c.x,c.y);
  }else{
    loop.links.push({from:last.id,to:silNode.id});
    regenerateCandidateChildren(loop,silNode);
  }
  treeSelectInspect(loop,silNode);
  renderTree();
  renderLoopStepsStrip();
  showToast('𝄽 Compás en silencio agregado');
}

export function generateProgressionBranches(loop,chord){
  const r=chord.r;
  const isMinor=chord.t.startsWith('m')&&!chord.t.startsWith('maj')||chord.t.startsWith('dim');
  const rootNode=loop.nodes.find(n=>n.isRoot)||loop.nodes[0];
  const rootR=rootNode.chord.r;
  const rootT=rootNode.chord.t;

  const branches=[];
  if(isMinor){
    branches.push({r:r,t:'m',slash:(r+10)%12,label:'Bajo /7'});
    branches.push({r:(r+8)%12,t:'dim7',slash:null,label:'Disminuido'});
    branches.push({r:(r+7)%12,t:'7',slash:null,label:'Dominante V7'});
    branches.push({r:(r+5)%12,t:'m7',slash:null,label:'Subdominante iv7'});
    branches.push({r:(r+3)%12,t:'maj7',slash:null,label:'Relativo Mayor'});
    branches.push({r:(r+8)%12,t:'maj7',slash:null,label:'Sexto Grado bVI'});
  }else{
    branches.push({r:(r+7)%12,t:'7',slash:null,label:'Dominante V7'});
    branches.push({r:(r+5)%12,t:'maj7',slash:null,label:'Subdominante IV'});
    branches.push({r:(r+9)%12,t:'m7',slash:null,label:'Relativo menor vi'});
    branches.push({r:r,t:'',slash:(r+4)%12,label:'Bajo /3ra'});
    branches.push({r:(r+2)%12,t:'m7',slash:null,label:'Segundo grado ii7'});
    branches.push({r:(r+5)%12,t:'m6',slash:null,label:'Subdom. menor iv6'});
  }

  const domOfRoot=(rootR+7)%12;
  if(r===domOfRoot&&!branches.some(b=>b.r===rootR&&b.t===rootT)){
    branches[branches.length-1]={r:rootR,t:rootT,slash:rootNode.chord.slash,label:'Resolución Tónica'};
  }
  return branches;
}

export function canCloseToLoopRoot(loop,chord,level){
  if(level<1||chord.silence)return false;
  const rootNode=loop.nodes.find(n=>n.isRoot)||loop.nodes[0];
  const rootR=rootNode.chord.r;
  if(chord.r===rootR&&chord.t===rootNode.chord.t)return true;
  const iv=(chord.r-rootR+12)%12;
  if(iv===7&&(chord.t.includes('7')||chord.t===''))return true;
  if((iv===11||iv===10)&&chord.t.includes('dim'))return true;
  if(iv===5)return true;
  return false;
}

export function regenerateCandidateChildren(loop,parentNode){
  if(loop.closed)return;
  const oldCands=loop.nodes.filter(n=>n.parentId===parentNode.id&&n.status==='candidate').map(n=>n.id);
  loop.nodes=loop.nodes.filter(n=>!oldCands.includes(n.id));
  loop.links=loop.links.filter(l=>!oldCands.includes(l.to));

  const branches=generateProgressionBranches(loop,parentNode.chord);
  const spreadY=280;
  const startY=parentNode.y-spreadY/2;
  const stepY=spreadY/(branches.length-1);
  const stepX=165;

  branches.forEach((b,idx)=>{
    const childId=loop.id+'_c_'+Date.now()+'_'+idx+'_'+Math.floor(Math.random()*999);
    const childNode={
      id:childId,
      chord:{r:b.r,t:b.t,slash:b.slash,bars:1,silence:false},
      label:b.label,
      x:parentNode.x+stepX,
      y:startY+idx*stepY,
      level:parentNode.level+1,
      parentId:parentNode.id,
      status:'candidate'
    };
    loop.nodes.push(childNode);
    loop.links.push({from:parentNode.id,to:childId});
  });
}
