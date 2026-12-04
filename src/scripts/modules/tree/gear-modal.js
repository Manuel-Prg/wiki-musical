import { getTrackMeta, getUnlockedSectionOptions, getUnlockedTrackOptions, normalizeSectionName, parseSectionName } from '../../core/sections.js';
import { $, showToast } from '../../core/constants.js';
import { S, appState } from '../../core/state.js';
import { getActiveLoop } from './engine.js';
import { renderTree } from './canvas-renderer.js';
import { renderLoopStepsStrip } from './visor.js';
import { playSingleLoop, stopPlayback } from './playback.js';
import { unlinkClosedLoop } from './canvas-events.js';
import { pushTreeUndo } from './undo-random.js';

let gearModalLoopId=null;

export function populateGearSectionDropdown(selectedName){
  const normSel=normalizeSectionName(selectedName||'Verso 1');
  const unlocked=getUnlockedSectionOptions(normSel);
  const selEl=$('gm-section');
  if(!selEl)return;
  selEl.innerHTML=unlocked.map(n=>`<option value="${n}" ${n===normSel?'selected':''}>${n}</option>`).join('');
}

export function populateGearTrackDropdown(selectedCh=1){
  const selEl=$('gm-channel');
  if(!selEl)return;
  const opts=getUnlockedTrackOptions(selectedCh||1);
  selEl.innerHTML=opts.map(t=>`<option value="${t.ch}" ${t.ch===(selectedCh||1)?'selected':''}>${t.name} (Color ${t.ch===1?'Verde':t.ch===2?'Violeta':t.ch===3?'Naranja':t.ch===4?'Rosa':'Propio'})</option>`).join('');
}

export function openGearModalForLoop(loopId){
  const loop=S.loops.find(l=>l.id===loopId)||getActiveLoop();
  if(!loop)return;
  loop.name=normalizeSectionName(loop.name);
  if(!loop.channel)loop.channel=1;
  gearModalLoopId=loop.id;
  appState.activeLoopId=loop.id;

  populateGearSectionDropdown(loop.name);
  populateGearTrackDropdown(loop.channel);
  $('gm-rhythm').value=loop.rhythm;
  $('gm-inst').value=loop.inst||'nylon';
  $('gm-repeats').value=loop.repeats||2;
  updateGearParallelNotice();
  $('loop-gear-modal').hidden=false;
}

export function closeGearModal(){
  $('loop-gear-modal').hidden=true;
}

export function updateGearParallelNotice(){
  const sec=normalizeSectionName($('gm-section').value);
  const ch=+($('gm-channel')?$('gm-channel').value:1);
  const tMeta=getTrackMeta(ch);
  const others=S.loops.filter(l=>l.id!==gearModalLoopId&&normalizeSectionName(l.name)===sec);
  const el=$('gm-parallel-notice');
  const p=parseSectionName(sec);
  const nextUnlocked=`${p.family} ${p.num+1}`;
  if(others.length>0){
    el.innerHTML=`<span style="color:${tMeta.color}">● <b>${tMeta.name}</b></span> · ⚡ Ya tienes <b>${others.length} loop(s)</b> asignados a <b>"${sec}"</b>. Estos instrumentos se tocarán <b>juntos en paralelo</b> y al traerlos a Guitar Suite cada uno irá a su propia Pista.`;
  }else{
    el.innerHTML=`<span style="color:${tMeta.color}">● <b>${tMeta.name}</b></span> · ✨ Se reproducirá en <b>"${sec}"</b>. <small class="m">(Al usar Pista ${ch} se desbloquea Pista ${ch+1}, y al usar "${sec}" se desbloquea "${nextUnlocked}")</small>`;
  }
}

export function duplicateLoopFromGearModal(){
  const srcLoop=S.loops.find(l=>l.id===gearModalLoopId);
  if(!srcLoop)return;

  // Save current modal edits to source before cloning
  srcLoop.name=normalizeSectionName($('gm-section').value);
  srcLoop.channel=+($('gm-channel')?$('gm-channel').value:(srcLoop.channel||1));
  srcLoop.rhythm=$('gm-rhythm').value;
  srcLoop.inst=$('gm-inst').value;
  srcLoop.repeats=+($('gm-repeats').value||2);

  const newLoopId='loop_'+Date.now();
  const idMap={};
  const offsetX=310,offsetY=25;

  const clonedNodes=srcLoop.nodes.map((n,idx)=>{
    const nid=newLoopId+'_n'+idx;
    idMap[n.id]=nid;
    return{
      ...JSON.parse(JSON.stringify(n)),
      id:nid,
      x:n.x+offsetX,
      y:n.y+offsetY
    };
  });
  clonedNodes.forEach(n=>{
    if(n.parentId&&idMap[n.parentId])n.parentId=idMap[n.parentId];
  });

  const clonedLinks=srcLoop.links.map(l=>({
    from:idMap[l.from]||l.from,
    to:idMap[l.to]||l.to,
    isLoopEdge:l.isLoopEdge
  }));

  // Suggest next unlocked section number for the copy (e.g. Verso 1 -> Verso 2)
  const parsed=parseSectionName(srcLoop.name);
  const suggestedCopyName=`${parsed.family} ${parsed.num+1}`;

  const clonedLoop={
    id:newLoopId,
    name:suggestedCopyName,
    channel:srcLoop.channel||1,
    rhythm:srcLoop.rhythm,
    inst:srcLoop.inst,
    repeats:srcLoop.repeats,
    closed:srcLoop.closed,
    nodes:clonedNodes,
    links:clonedLinks
  };

  S.loops.push(clonedLoop);
  appState.activeLoopId=newLoopId;
  gearModalLoopId=newLoopId;
  appState.treeSelectedNodeId=clonedNodes[0]?.id||null;

  populateGearSectionDropdown(clonedLoop.name);
  populateGearTrackDropdown(clonedLoop.channel);
  updateGearParallelNotice();
  renderTree();
  renderLoopStepsStrip();
  showToast(`📋 Loop copiado como "${clonedLoop.name}" (puedes cambiar su estructura o Pista aquí mismo)`);
}

export function saveGearModalChanges(){
  const loop=S.loops.find(l=>l.id===gearModalLoopId);
  if(loop){
    loop.name=normalizeSectionName($('gm-section').value);
    loop.channel=+($('gm-channel')?$('gm-channel').value:(loop.channel||1));
    loop.rhythm=$('gm-rhythm').value;
    loop.inst=$('gm-inst').value;
    loop.repeats=+($('gm-repeats').value||2);
  }
  closeGearModal();
  renderTree();
  renderLoopStepsStrip();
  showToast(`⚙️ Configuración de "${loop.name}" (Pista ${loop.channel||1}) actualizada`);
}

export function testLoopFromGearModal(){
  const loop=S.loops.find(l=>l.id===gearModalLoopId);
  if(!loop)return;
  loop.name=$('gm-section').value;
  loop.channel=+($('gm-channel')?$('gm-channel').value:(loop.channel||1));
  loop.rhythm=$('gm-rhythm').value;
  loop.inst=$('gm-inst').value;
  loop.repeats=+($('gm-repeats').value||2);
  if(appState.pl&&appState.playingLoopId===loop.id){
    stopPlayback();
    $('gm-btn-test').textContent='▶ Probar Loop';
  }else{
    playSingleLoop(loop.id);
    $('gm-btn-test').textContent='■ Detener Prueba';
  }
}

export function unlinkLoopFromGearModal(){
  const loop=S.loops.find(l=>l.id===gearModalLoopId);
  closeGearModal();
  if(loop)unlinkClosedLoop(loop);
}

export function deleteLoopFromGearModal(){
  if(S.loops.length<=1){
    showToast('Debes conservar al menos un loop en el lienzo');
    return;
  }
  pushTreeUndo();
  S.loops=S.loops.filter(l=>l.id!==gearModalLoopId);
  appState.activeLoopId=S.loops[0].id;
  closeGearModal();
  renderTree();
  renderLoopStepsStrip();
  showToast('🗑️ Loop eliminado');
}
