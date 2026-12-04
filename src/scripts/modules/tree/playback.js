import { $, TY } from '../../core/constants.js';
import { R, S, appState, cn } from '../../core/state.js';
import { click, ctx, tone } from '../../audio/engine.js';
import { getLoopSelectedChain } from './engine.js';
import { compareSectionNames, normalizeSectionName } from '../../core/sections.js';
import { renderTree } from './canvas-renderer.js';
import { dots } from '../../core/helpers.js';
import { renderLoopStepsStrip, renderTreeInstrument } from './visor.js';
import { rh, rhBeat } from '../ai/copilot-rag.js';
import { DRUM, scheduleDrumBeat } from '../../audio/drums.js';

export function pnotes(c){
  const iv=TY[c.t]||[0,4,7];
  const rootMidi=48+c.r;
  const notes=iv.map(i=>{
    let m=rootMidi+i;
    while(m>76)m-=12;
    return m;
  }).sort((a,b)=>a-b);
  const bassPitch=(c.slash!==undefined&&c.slash!==null)?c.slash:c.r;
  const bassMidi=36+bassPitch;
  return [bassMidi,...notes];
}

export function playPatternBeat(c,time,beat,barBeatCount,style='bolero',inst='nylon'){
  if(!c||c.silence)return;
  const notes=pnotes(c);
  const bassMidi=notes[0];
  const fifthMidi=bassMidi+7;
  const lowerStrings=notes.slice(1);
  const bt=(60/S.bpm)*(4/(S.tsDen||4));

  if(style==='strum'){
    if(beat===0||beat===2||(barBeatCount===3&&beat===1)){
      notes.forEach((m,idx)=>tone(440*2**((m-69)/12),time+idx*0.018,bt*0.85,inst,0.085));
    }
  }else if(style==='updown'){
    notes.forEach((m,idx)=>tone(440*2**((m-69)/12),time+idx*0.012,bt*0.42,inst,beat===0?0.1:0.075));
    const upTime=time+bt*0.5;
    lowerStrings.slice().reverse().forEach((m,idx)=>tone(440*2**((m-69)/12),upTime+idx*0.01,bt*0.35,inst,0.055));
  }else if(style==='bolero'){
    if(beat===0){
      tone(440*2**((bassMidi-69)/12),time,bt*1.5,'bass',0.2);
      lowerStrings.forEach((m,i)=>tone(440*2**((m-69)/12),time+(bt*0.5)+i*0.024,bt*0.55,inst,0.075));
    }else if(beat===1){
      const n1=lowerStrings[0]||60,n2=lowerStrings[1]||64,n3=lowerStrings[lowerStrings.length-1]||67;
      tone(440*2**((n1-69)/12),time,bt*0.45,inst,0.085);
      tone(440*2**((n2-69)/12),time+0.015,bt*0.45,inst,0.075);
      tone(440*2**((n3-69)/12),time+bt*0.5,bt*0.45,inst,0.09);
    }else if(beat===2){
      tone(440*2**((fifthMidi-69)/12),time,bt*1.1,'bass',0.17);
      lowerStrings.slice().reverse().forEach((m,i)=>tone(440*2**((m-69)/12),time+bt*0.5+i*0.02,bt*0.45,inst,0.07));
    }else{
      tone(440*2**((bassMidi-69)/12),time,bt*0.8,'bass',0.14);
      lowerStrings.forEach((m,i)=>tone(440*2**((m-69)/12),time+bt*0.5+(i*0.07),bt*0.4,inst,0.075));
    }
  }else if(style==='arp16'){
    const sub=4;
    const stepDur=bt/sub;
    if(beat===0)tone(440*2**((bassMidi-69)/12),time,bt*2,'bass',0.16);
    const pattern=[0,1,2,1];
    for(let s=0;s<sub;s++){
      const m=lowerStrings[(pattern[s]+beat)%lowerStrings.length]||60;
      tone(440*2**((m-69)/12),time+s*stepDur,stepDur*1.4,inst,s===0?0.095:0.065);
    }
  }else if(style==='ballad'){
    if(beat===0){
      tone(440*2**((bassMidi-69)/12),time,bt*barBeatCount*0.95,'bass',0.19);
      lowerStrings.forEach(m=>tone(440*2**((m-69)/12),time,bt*1.8,inst,0.085));
    }else{
      lowerStrings.forEach(m=>tone(440*2**((m-69)/12),time,bt*0.85,inst,0.06));
    }
  }else if(style==='bassline'){
    const walk=[bassMidi,bassMidi+4,fifthMidi,bassMidi+2];
    const m=walk[beat%walk.length];
    tone(440*2**((m-69)/12),time,bt*0.9,'bass',0.2);
    if(beat===1||beat===3){
      lowerStrings.forEach(n=>tone(440*2**((n-69)/12),time,bt*0.35,inst,0.05));
    }
  }
}

export function audition(c=appState.cur){
  if(!c||c.silence)return;
  try{
    ctx();if(appState.ac.state==='suspended')appState.ac.resume();
    const ns=pnotes(c);
    ns.forEach((m,i)=>tone(440*2**((m-69)/12),appState.ac.currentTime+i*0.03,1.15,i===0?'bass':'nylon',i===0?0.17:0.1));
  }catch(e){}
}

export function buildPlaybackTimeline(){
  const barsList=[];

  if(appState.playingLoopId){
    const loop=S.loops.find(l=>l.id===appState.playingLoopId);
    if(!loop)return barsList;
    const chain=getLoopSelectedChain(loop);
    const totalReps=loop.repeats||1;
    for(let rep=1;rep<=totalReps;rep++){
      chain.forEach((n,stepIdx)=>{
        const cnt=n.chord.bars||1;
        for(let k=0;k<cnt;k++){
          barsList.push({
            secName:normalizeSectionName(loop.name),
            repeatCur:rep,
            repeatTotal:totalReps,
            stepIdx,
            loopIds:[loop.id],
            primaryNodeId:n.id,
            nodeIds:[n.id],
            activeChords:[{nodeId:n.id,chord:n.chord,rhythm:loop.rhythm,inst:loop.inst||'nylon'}]
          });
        }
      });
    }
    return barsList;
  }

  // Normalize and group all canvas loops by section name in logical song order
  S.loops.forEach(l=>l.name=normalizeSectionName(l.name));
  const presentSections=[...new Set(S.loops.map(l=>l.name))].sort(compareSectionNames);

  presentSections.forEach(secName=>{
    const parallelLoops=S.loops.filter(l=>l.name===secName);
    if(!parallelLoops.length)return;
    const reps=Math.max(...parallelLoops.map(l=>l.repeats||1));

    const expandedTracks=parallelLoops.map(loop=>{
      const exp=[];
      getLoopSelectedChain(loop).forEach((n,stepIdx)=>{
        const cnt=n.chord.bars||1;
        for(let k=0;k<cnt;k++){
          exp.push({nodeId:n.id,stepIdx,chord:n.chord,rhythm:loop.rhythm,inst:loop.inst||'nylon'});
        }
      });
      return exp;
    }).filter(e=>e.length>0);

    if(!expandedTracks.length)return;
    const cycleBars=Math.max(1,...expandedTracks.map(e=>e.length));

    for(let r=0;r<reps;r++){
      for(let b=0;b<cycleBars;b++){
        const nowPlaying=expandedTracks.map(exp=>exp[b%exp.length]);
        barsList.push({
          secName,
          repeatCur:r+1,
          repeatTotal:reps,
          stepIdx:nowPlaying[0].stepIdx,
          loopIds:parallelLoops.map(l=>l.id),
          primaryNodeId:nowPlaying[0].nodeId,
          nodeIds:nowPlaying.map(x=>x.nodeId),
          activeChords:nowPlaying
        });
      }
    }
  });

  return barsList;
}

export function findNextChordTransition(timeline,currentBarIndex){
  if(!timeline.length)return null;
  const curBar=timeline[currentBarIndex%timeline.length];
  for(let offset=1;offset<=timeline.length;offset++){
    const candidate=timeline[(currentBarIndex+offset)%timeline.length];
    if(candidate.primaryNodeId!==curBar.primaryNodeId||candidate.secName!==curBar.secName||candidate.repeatCur!==curBar.repeatCur){
      return{nextBar:candidate,barsRemaining:offset};
    }
  }
  return{nextBar:timeline[(currentBarIndex+1)%timeline.length],barsRemaining:1};
}

let osuAnimFrame=null;

export function runOsuCanvasLoop(){
  if(!appState.pl){osuAnimFrame=null;return}
  if(appState.currentTab==='tree')renderTree();
  osuAnimFrame=requestAnimationFrame(runOsuCanvasLoop);
}

export function playSingleLoop(loopId){
  if(appState.pl)stopPlayback();
  appState.playingLoopId=loopId;
  startEngine();
}

export function playSong(){
  if(appState.pl&&!appState.playingLoopId){stopPlayback();return}
  if(appState.pl)stopPlayback();
  appState.playingLoopId=null;
  startEngine();
}

export function startEngine(startBar=0){
  ctx();appState.ac.resume();
  appState.pl=1;appState.stp=(startBar||0)*S.ts;appState.nt0=appState.ac.currentTime+0.06;
  window._lastTransitionKey=null;
  window._currentChordStartTime=appState.nt0;
  window._nextChordStartTime=appState.nt0+2;
  updatePlayButtons();
  tick();
  if(!osuAnimFrame)osuAnimFrame=requestAnimationFrame(runOsuCanvasLoop);
}

export function stopPlayback(){
  appState.pl=0;appState.playingLoopId=null;
  clearTimeout(appState.tm);
  if(osuAnimFrame){cancelAnimationFrame(osuAnimFrame);osuAnimFrame=null}
  window._playingNodeId=null;
  window._playingNodeIds=[];
  window._nextNodeId=null;
  window._nextNodeIds=[];
  window._playingLoopIds=[];
  window._playingRepeatInfo=null;
  window._nextTransitionHint='';
  window._lastTransitionKey=null;
  if($('playback-hud-banner'))$('playback-hud-banner').hidden=true;
  updatePlayButtons();
  dots(-1);
  if(appState.currentTab==='tree'&&!R.on){renderTree();renderLoopStepsStrip()}
  if(R.on)rh();
}

export function updatePlayButtons(){
  $('pb').textContent=appState.pl?'■ Stop Canción':'▶ Play Canción';
  $('rpb').textContent=appState.pl?'■ Stop':'▶ Play';
  if($('gm-btn-test'))$('gm-btn-test').textContent=(appState.pl&&appState.playingLoopId)?'■ Detener Prueba':'▶ Probar Loop';
}

export function tick(){
  if(!appState.pl)return;
  const timeline=buildPlaybackTimeline();
  const bt=(60/S.bpm)*(4/(S.tsDen||4));

  while(appState.nt0<appState.ac.currentTime+0.22){
    const b=appState.stp%S.ts;
    const bar=Math.floor(appState.stp/S.ts);
    const barIdx=timeline.length?(bar%timeline.length):0;
    const barObj=timeline.length?timeline[barIdx]:null;
    const transInfo=timeline.length?findNextChordTransition(timeline,barIdx):null;
    const nextObj=transInfo?transInfo.nextBar:null;
    const barsRem=transInfo?transInfo.barsRemaining:1;
    const t=appState.nt0;

    if($('ck').checked)click(t,b===0);
    if(DRUM.enabled)scheduleDrumBeat(b,t,bt);
    if(barObj&&$('cs').checked){
      barObj.activeChords.forEach(item=>{
        playPatternBeat(item.chord,t,b,S.ts,item.rhythm,item.inst);
      });
    }

    setTimeout(()=>{
      if(!appState.pl)return;
      dots(b);
      if(b===0&&barObj){
        const curKey=`${barObj.secName}_${barObj.repeatCur}_${barObj.primaryNodeId}`;
        if(window._lastTransitionKey!==curKey){
          window._lastTransitionKey=curKey;
          window._currentChordStartTime=t;
          window._nextChordStartTime=t+(barsRem*S.ts*bt);
        }

        window._playingNodeId=barObj.primaryNodeId;
        window._playingNodeIds=barObj.nodeIds||[barObj.primaryNodeId];
        window._playingLoopIds=barObj.loopIds;
        window._playingRepeatInfo={cur:barObj.repeatCur,total:barObj.repeatTotal,secName:barObj.secName};

        if(nextObj){
          window._nextNodeId=nextObj.primaryNodeId;
          window._nextNodeIds=nextObj.nodeIds||[nextObj.primaryNodeId];
          if(nextObj.secName!==barObj.secName){
            window._nextTransitionHint=`pasa a ${nextObj.secName}`;
          }else if(nextObj.repeatCur!==barObj.repeatCur){
            window._nextTransitionHint=`Vuelta ${nextObj.repeatCur}/${nextObj.repeatTotal}`;
          }else{
            window._nextTransitionHint=`${nextObj.secName} · V${nextObj.repeatCur}/${nextObj.repeatTotal}`;
          }
        }

        if(barObj.activeChords[0]){
          appState.cur={...barObj.activeChords[0].chord};
          appState.treeInspectedChord={...appState.cur};
        }

        // Update top live HUD banner
        if($('playback-hud-banner')){
          $('playback-hud-banner').hidden=false;
          const parallelCount=barObj.activeChords.length;
          $('hud-now-playing').textContent=`Sonando: ${cn(barObj.activeChords[0]?.chord)} (${barObj.secName}${parallelCount>1?' · '+parallelCount+' inst.':''})`;
          $('hud-now-repeat').textContent=`🔁 Vuelta ${barObj.repeatCur} de ${barObj.repeatTotal}`;
          const nextChordLbl=nextObj&&nextObj.activeChords[0]?cn(nextObj.activeChords[0].chord):'—';
          $('hud-next-playing').textContent=`⏭️ Sigue: ${nextChordLbl} (${window._nextTransitionHint})`;
        }

        if(appState.currentTab==='tree'&&!R.on){renderTree();renderLoopStepsStrip();renderTreeInstrument()}
        if(R.on)rh();
      }
      if(R.on&&barObj)rhBeat(b,barObj);
    },Math.max(0,(t-appState.ac.currentTime)*1000));

    appState.nt0+=bt;appState.stp++;
  }
  appState.tm=setTimeout(tick,45);
}
