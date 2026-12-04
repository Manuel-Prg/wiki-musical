import { $, INST_NAMES, TY } from '../../core/constants.js';
import { renderTree } from './canvas-renderer.js';
import { bSvg, gSvg, mf, pSvg, voice, voices } from '../dictionary/voicings.js';
import { audition } from './playback.js';
import { S, appState, cn, nn } from '../../core/state.js';
import { getActiveLoop, getLoopSelectedChain } from './engine.js';
import { compareSectionNames, getTrackMeta, normalizeSectionName } from '../../core/sections.js';

export function treeSelectInspect(loop,node){
  if(!node)return;
  appState.activeLoopId=loop.id;
  appState.treeSelectedNodeId=node.id;
  appState.treeInspectedChord={...node.chord};
  appState.altVoiceIdx=0; // Reset alternative guitar position index when selecting a new chord
  if($('step-bars-select'))$('step-bars-select').value=node.chord.bars||1;
  renderTreeInstrument();
  renderTree();
  renderLoopStepsStrip();
}

export function setTreeInst(mode){
  appState.treeInstMode=mode;
  ['gt','pn','bs'].forEach(k=>$('ti-'+k).classList.remove('active'));
  if(mode==='guitar')$('ti-gt').classList.add('active');
  else if(mode==='piano')$('ti-pn').classList.add('active');
  else $('ti-bs').classList.add('active');
  $('guitar-alt-bar').style.display=(mode==='guitar'?'flex':'none');
  renderTreeInstrument();
}

export function cycleGuitarVoicing(dir){
  const c=appState.treeInspectedChord;
  if(!c||c.silence)return;
  const allVoicings=voices(c);
  if(!allVoicings.length)return;
  appState.altVoiceIdx=(appState.altVoiceIdx+dir+allVoicings.length)%allVoicings.length;
  renderTreeInstrument();
  audition(c);
}

export function renderTreeInstrument(){
  const c=appState.treeInspectedChord||{r:2,t:'m',slash:null};
  if(!$('tree-inst-panel'))return;
  $('tree-inst-title').textContent=cn(c);

  if(c.silence){
    $('tree-inst-notes').textContent='Compás en silencio';
    $('tree-inst-panel').innerHTML=`<div style="text-align:center;color:var(--m);padding:24px">
      <div style="font-size:38px">𝄽</div>
      <b>Compás en Silencio (${c.bars||1}c)</b>
    </div>`;
    $('guitar-alt-lbl').textContent='Silencio';
    return;
  }

  const pcs=(TY[c.t]||[0,4,7]).map(i=>nn((c.r+i)%12));
  $('tree-inst-notes').textContent=pcs.join(' · ')+(c.slash!==null&&c.slash!==undefined?` (Bajo en ${nn(c.slash)})`:'');

  if(appState.treeInstMode==='guitar'){
    const allVoicings=voices(c);
    const chosenVoicing=allVoicings[appState.altVoiceIdx%Math.max(1,allVoicings.length)]||voice(c);
    const minFret=chosenVoicing?mf(chosenVoicing):1;
    $('tree-inst-panel').innerHTML=gSvg(c,chosenVoicing);
    $('guitar-alt-lbl').textContent=`Posición ${(appState.altVoiceIdx%Math.max(1,allVoicings.length))+1}/${Math.max(1,allVoicings.length)} · Traste ${minFret||1}`;
  }else if(appState.treeInstMode==='piano'){
    $('tree-inst-panel').innerHTML=pSvg(c,false);
  }else{
    $('tree-inst-panel').innerHTML=bSvg(c);
  }
}

export function setSelectedNodeBars(barsCount){
  const loop=getActiveLoop();
  if(!loop)return;
  const node=loop.nodes.find(n=>n.id===appState.treeSelectedNodeId);
  if(!node)return;
  node.chord.bars=barsCount;
  appState.treeInspectedChord.bars=barsCount;
  renderTree();
  renderLoopStepsStrip();
}

export function toggleInspectedSilence(){
  const loop=getActiveLoop();
  if(!loop)return;
  const node=loop.nodes.find(n=>n.id===appState.treeSelectedNodeId);
  if(!node)return;
  node.chord.silence=!node.chord.silence;
  appState.treeInspectedChord={...node.chord};
  renderTree();
  renderTreeInstrument();
  renderLoopStepsStrip();
}

export function renderLoopStepsStrip(){
  const strip=$('loop-steps-strip');
  if(!strip)return;

  // Display loops ordered by logical song progression so user always sees the clean song structure
  const ordered=[...S.loops].sort((a,b)=>compareSectionNames(a.name,b.name)||(a.channel||1)-(b.channel||1));

  strip.innerHTML=ordered.map(loop=>{
    const chain=getLoopSelectedChain(loop);
    const isAct=(loop.id===appState.activeLoopId);
    const isPlayingLoop=(window._playingLoopIds||[]).includes(loop.id);
    const repBadge=(appState.pl&&isPlayingLoop&&window._playingRepeatInfo)?` · 🔁 ${window._playingRepeatInfo.cur}/${window._playingRepeatInfo.total}`:` · ${loop.repeats||1}x`;
    const tMeta=getTrackMeta(loop.channel||1);
    return`<div class="seq-loop-box ${isAct?'active':''} ${isPlayingLoop?'playing':''}" style="border-left:4px solid ${tMeta.color}" onclick="activeLoopId='${loop.id}';renderTree();renderLoopStepsStrip()">
      <span class="seq-loop-tag" style="color:${tMeta.color}" onclick="event.stopPropagation();openGearModalForLoop('${loop.id}')" title="Clic para configurar Pista o Estructura de este loop">
        ⚙️ ${normalizeSectionName(loop.name)} <small class="m">[${tMeta.name} · ${INST_NAMES[loop.inst]||'Gtr'}${repBadge}]</small>
      </span>
      ${chain.map(n=>{
        const playingNode=(window._playingNodeIds||[]).includes(n.id)||(window._playingNodeId===n.id);
        const nextNode=appState.pl&&((window._nextNodeIds||[]).includes(n.id)||(window._nextNodeId===n.id));
        return`<span class="step-chip ${playingNode?'playing':nextNode?'next-up':''} ${n.chord.silence?'silence':''}" style="${playingNode?`background:${tMeta.color};border-color:${tMeta.color}`:''}" onclick="event.stopPropagation();treeSelectInspect(S.loops.find(x=>x.id==='${loop.id}'),S.loops.find(x=>x.id==='${loop.id}').nodes.find(y=>y.id==='${n.id}'))">
          ${nextNode?'⏭️ ':''}${cn(n.chord)}
          <span class="bars-badge" onclick="event.stopPropagation();cycleNodeBars('${loop.id}','${n.id}')">${n.chord.bars||1}c</span>
        </span>`;
      }).join('<span style="color:var(--m);font-size:11px">➔</span>')}
    </div>`;
  }).join('');
}

export function cycleNodeBars(loopId,nodeId){
  const loop=S.loops.find(l=>l.id===loopId);
  if(!loop)return;
  const node=loop.nodes.find(n=>n.id===nodeId);
  if(!node)return;
  node.chord.bars=((node.chord.bars||1)%4)+1;
  if(node.id===appState.treeSelectedNodeId&&$('step-bars-select'))$('step-bars-select').value=node.chord.bars;
  renderTree();
  renderLoopStepsStrip();
}
