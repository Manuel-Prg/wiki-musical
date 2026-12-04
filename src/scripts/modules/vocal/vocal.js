import { GS } from '../guitar-suite/engine.js';
import { ctx, tone } from '../../audio/engine.js';
import { $, showToast } from '../../core/constants.js';
import { S, appState, nn } from '../../core/state.js';
import { autoCorrelatePitch } from '../academy/mic-teacher.js';
import { getLoopSelectedChain } from '../tree/engine.js';
import { voices } from '../dictionary/voicings.js';

export const VOC={
  bpm:80,
  octaveShift:0, // -12 for lower male voice, 0 for mid/high voice
  playGuide:true,
  playing:false,
  micOn:false,
  lessonKey:'mamemimomu',
  steps:[],
  curStepIdx:0,
  stepStartTime:0,
  userPitchMidi:null,
  userFreq:0,
  pitchTrail:[], // {x, midi, status}
  hits:0,
  totalChecks:0,
  animId:null,
  micStream:null,
  micAnalyser:null
};

export function buildVocalLessons(shift=0){
  return{
    mamemimomu:{
      title:'Vocalización Clásica: Ma - Me - Mi - Mo - Mu',
      steps:[
        {midi:60+shift,syl:'Ma',dur:2},
        {midi:62+shift,syl:'Me',dur:2},
        {midi:64+shift,syl:'Mi',dur:2},
        {midi:62+shift,syl:'Mo',dur:2},
        {midi:60+shift,syl:'Mu',dur:3}
      ]
    },
    doremifasol:{
      title:'Escala de Entonación: Do - Re - Mi - Fa - Sol',
      steps:[
        {midi:60+shift,syl:'Do',dur:1.5},
        {midi:62+shift,syl:'Re',dur:1.5},
        {midi:64+shift,syl:'Mi',dur:1.5},
        {midi:65+shift,syl:'Fa',dur:1.5},
        {midi:67+shift,syl:'Sol',dur:2},
        {midi:65+shift,syl:'Fa',dur:1.5},
        {midi:64+shift,syl:'Mi',dur:1.5},
        {midi:62+shift,syl:'Re',dur:1.5},
        {midi:60+shift,syl:'Do',dur:3}
      ]
    },
    arpegio_triada:{
      title:'Arpegio de Resonancia (1 - 3 - 5 - 3 - 1)',
      steps:[
        {midi:60+shift,syl:'Ma (Do)',dur:2},
        {midi:64+shift,syl:'Me (Mi)',dur:2},
        {midi:67+shift,syl:'Mi (Sol)',dur:2.5},
        {midi:64+shift,syl:'Mo (Mi)',dur:2},
        {midi:60+shift,syl:'Mu (Do)',dur:3}
      ]
    },
    saltos_intervalo:{
      title:'Precisión de Intervalos (Do con grados)',
      steps:[
        {midi:60+shift,syl:'Do',dur:1.5},
        {midi:62+shift,syl:'Re',dur:1.5},
        {midi:60+shift,syl:'Do',dur:1.5},
        {midi:64+shift,syl:'Mi',dur:1.5},
        {midi:60+shift,syl:'Do',dur:1.5},
        {midi:65+shift,syl:'Fa',dur:1.5},
        {midi:60+shift,syl:'Do',dur:1.5},
        {midi:67+shift,syl:'Sol',dur:2.5}
      ]
    },
    sirena_melancolica:{
      title:'Lamento Menor (Entonación en Re Menor)',
      steps:[
        {midi:62+shift,syl:'Ah (Re)',dur:2},
        {midi:65+shift,syl:'Eh (Fa)',dur:2},
        {midi:69+shift,syl:'Ih (La)',dur:2},
        {midi:67+shift,syl:'Oh (Sol)',dur:2},
        {midi:65+shift,syl:'Uh (Fa)',dur:2},
        {midi:61+shift,syl:'Ah (Do#)',dur:2},
        {midi:62+shift,syl:'Mm (Re)',dur:3}
      ]
    },
    tab_karaoke:{
      title:'Melodía y Letra de mi Canción (Guitar Suite)',
      steps:buildVocalStepsFromGuitarSuite(shift)
    }
  };
}

export function buildVocalStepsFromGuitarSuite(shift=0){
  const out=[];
  const refTrack=GS.tracks[0];
  if(refTrack&&refTrack.measures){
    refTrack.measures.forEach((m,mIdx)=>{
      const words=(m.lyric||`Compás ${mIdx+1}`).split(/\s+/).filter(Boolean);
      const baseMidis=[62,65,64,62,60,64,65,69];
      words.forEach((w,wIdx)=>{
        out.push({
          midi:baseMidis[(mIdx+wIdx)%baseMidis.length]+shift,
          syl:w,
          dur:1.5
        });
      });
    });
  }
  return out.length?out:[{midi:62+shift,syl:'Can-ta',dur:2},{midi:65+shift,syl:'tu',dur:2},{midi:69+shift,syl:'can-ción',dur:3}];
}

export function initVocalStudio(){
  selectVocalExercise(VOC.lessonKey||'mamemimomu');
  drawVocalSmuleCanvas();
}

export function selectVocalExercise(key){
  VOC.lessonKey=key;
  const catalog=buildVocalLessons(VOC.octaveShift);
  const les=catalog[key]||catalog.mamemimomu;
  VOC.steps=les.steps;
  VOC.curStepIdx=0;
  VOC.pitchTrail=[];
  VOC.hits=0;VOC.totalChecks=0;
  updateVocalReadout();
  drawVocalSmuleCanvas();
}

export async function toggleVocalMic(){
  if(VOC.micOn){
    stopVocalMic();
    return;
  }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({
      audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false}
    });
    ctx();if(appState.ac.state==='suspended')await appState.ac.resume();
    VOC.micStream=stream;
    const src=appState.ac.createMediaStreamSource(stream);
    VOC.micAnalyser=appState.ac.createAnalyser();
    VOC.micAnalyser.fftSize=2048;
    src.connect(VOC.micAnalyser);
    VOC.micOn=true;
    const btn=$('voc-mic-btn');
    if(btn){btn.textContent='⏹️ Desactivar Micrófono';btn.classList.replace('green','hot')}
    showToast('🎙️ Micrófono de canto activado');
    if(!VOC.animId)VOC.animId=requestAnimationFrame(vocalStudioLoop);
  }catch(e){
    showToast('No se pudo conectar el micrófono. Verifica permisos del navegador.');
  }
}

export function stopVocalMic(){
  VOC.micOn=false;
  if(VOC.micStream){VOC.micStream.getTracks().forEach(t=>t.stop());VOC.micStream=null}
  const btn=$('voc-mic-btn');
  if(btn){btn.textContent='🎙️ Activar Micrófono de Canto';btn.classList.replace('hot','green')}
}

export function toggleVocalExercisePlay(){
  if(VOC.playing)stopVocalExercisePlay();
  else startVocalExercisePlay();
}

export function startVocalExercisePlay(){
  if(!VOC.steps.length)selectVocalExercise(VOC.lessonKey);
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  VOC.playing=true;
  VOC.curStepIdx=0;
  VOC.pitchTrail=[];
  VOC.hits=0;VOC.totalChecks=0;
  VOC.stepStartTime=performance.now();
  const btn=$('voc-play-btn');
  if(btn){btn.textContent='■ Detener Ejercicio';btn.classList.replace('on','hot')}
  triggerVocalStepGuideTone(0);
  if(!VOC.animId)VOC.animId=requestAnimationFrame(vocalStudioLoop);
}

export function stopVocalExercisePlay(){
  VOC.playing=false;
  const btn=$('voc-play-btn');
  if(btn){btn.textContent='▶ Iniciar Ejercicio';btn.classList.replace('hot','on')}
  drawVocalSmuleCanvas();
}

export function triggerVocalStepGuideTone(idx){
  const st=VOC.steps[idx];
  if(!st||!VOC.playGuide)return;
  const beatSec=60/Math.max(40,VOC.bpm||80);
  const durSec=st.dur*beatSec*0.9;
  const freq=440*Math.pow(2,(st.midi-69)/12);
  tone(freq,appState.ac.currentTime,durSec,'grand',0.2);
}

export function updateVocalReadout(){
  const st=VOC.steps[VOC.curStepIdx]||VOC.steps[0];
  if(!st)return;
  const oct=Math.floor(st.midi/12)-1;
  if($('voc-target-note'))$('voc-target-note').textContent=`${nn(st.midi%12)}${oct} ("${st.syl}")`;
}

export function vocalStudioLoop(){
  if(appState.currentTab!=='vocal'){VOC.animId=null;return}
  const now=performance.now();
  const beatMs=(60/Math.max(40,VOC.bpm||80))*1000;
  const curStep=VOC.steps[VOC.curStepIdx];

  // Advance exercise step on tempo
  if(VOC.playing&&curStep){
    const stepDurMs=curStep.dur*beatMs;
    if(now-VOC.stepStartTime>=stepDurMs){
      VOC.curStepIdx++;
      if(VOC.curStepIdx>=VOC.steps.length){
        VOC.curStepIdx=0;
        VOC.pitchTrail=[];
      }
      VOC.stepStartTime=now;
      updateVocalReadout();
      triggerVocalStepGuideTone(VOC.curStepIdx);
    }
  }

  // Read live microphone pitch
  if(VOC.micOn&&VOC.micAnalyser){
    const buf=new Float32Array(VOC.micAnalyser.fftSize);
    VOC.micAnalyser.getFloatTimeDomainData(buf);
    const freq=autoCorrelatePitch(buf,appState.ac.sampleRate);
    if(freq>75&&freq<950){
      VOC.userFreq=freq;
      VOC.userPitchMidi=12*Math.log2(freq/440)+69;
      const roundedMidi=Math.round(VOC.userPitchMidi);
      const oct=Math.floor(roundedMidi/12)-1;
      if($('voc-user-note'))$('voc-user-note').textContent=`${nn(((roundedMidi%12)+12)%12)}${oct} (${Math.round(freq)} Hz)`;

      if(curStep){
        // Compare against target note (also allowing octave equivalence if singer is 1 octave lower/higher)
        let diffSemis=VOC.userPitchMidi-curStep.midi;
        if(Math.abs(diffSemis+12)<Math.abs(diffSemis))diffSemis+=12;
        if(Math.abs(diffSemis-12)<Math.abs(diffSemis))diffSemis-=12;

        const statusEl=$('voc-pitch-status');
        let colorStatus='green';
        VOC.totalChecks++;

        if(Math.abs(diffSemis)<=0.45){
          VOC.hits++;
          colorStatus='green';
          if(statusEl){
            statusEl.style.borderColor='#46b881';
            statusEl.style.color='#46b881';
            statusEl.textContent=`🟢 ¡En Tono! Cantando "${curStep.syl}" afinado`;
          }
        }else if(diffSemis<0){
          colorStatus='low';
          if(statusEl){
            statusEl.style.borderColor='#38bdf8';
            statusEl.style.color='#38bdf8';
            statusEl.textContent=`🔵 Por Debajo (${Math.round(diffSemis*100)}c) · Sube un poco la entonación`;
          }
        }else{
          colorStatus='high';
          if(statusEl){
            statusEl.style.borderColor='#d95940';
            statusEl.style.color='#d95940';
            statusEl.textContent=`🔴 Por Encima (+${Math.round(diffSemis*100)}c) · Baja ligeramente el tono`;
          }
        }

        const pct=Math.round((VOC.hits/Math.max(1,VOC.totalChecks))*100);
        if($('voc-score-badge'))$('voc-score-badge').textContent=`Precisión: ${pct}%`;

        if(VOC.playing){
          const stepDurMs=curStep.dur*beatMs;
          const frac=Math.max(0,Math.min(1,(now-VOC.stepStartTime)/stepDurMs));
          VOC.pitchTrail.push({
            stepIdx:VOC.curStepIdx,
            frac,
            midi:curStep.midi+Math.max(-5,Math.min(5,diffSemis)),
            status:colorStatus
          });
          if(VOC.pitchTrail.length>260)VOC.pitchTrail.shift();
        }
      }
    }
  }

  drawVocalSmuleCanvas();
  if(VOC.playing||VOC.micOn){
    VOC.animId=requestAnimationFrame(vocalStudioLoop);
  }else{
    VOC.animId=null;
  }
}

export function drawVocalSmuleCanvas(){
  const cv=$('vocal-canvas');
  if(!cv)return;
  const dpr=window.devicePixelRatio||1;
  const rect=cv.parentElement.getBoundingClientRect();
  if(cv.width!==Math.floor(rect.width*dpr)||cv.height!==Math.floor(rect.height*dpr)){
    cv.width=rect.width*dpr;
    cv.height=rect.height*dpr;
  }
  const c=cv.getContext('2d');
  c.save();
  c.setTransform(dpr,0,0,dpr,0,0);
  const W=rect.width,H=rect.height;
  c.clearRect(0,0,W,H);

  const steps=VOC.steps||[];
  if(!steps.length){c.restore();return}

  const midis=steps.map(s=>s.midi);
  const minMidi=Math.min(...midis)-3;
  const maxMidi=Math.max(...midis)+3;
  const midiSpan=Math.max(8,maxMidi-minMidi);
  const yForMidi=m=>H-45-((m-minMidi)/midiSpan)*(H-85);

  // Horizontal pitch guide lines
  for(let m=minMidi;m<=maxMidi;m++){
    const y=yForMidi(m);
    c.strokeStyle='rgba(255,255,255,0.07)';
    c.lineWidth=1;
    c.beginPath();c.moveTo(50,y);c.lineTo(W-16,y);c.stroke();
    c.fillStyle='rgba(255,255,255,0.42)';
    c.font='bold 10px system-ui';
    c.fillText(`${nn(((m%12)+12)%12)}${Math.floor(m/12)-1}`,10,y+3);
  }

  // Draw Smule Target Pitch Bars + Syllables
  const padX=64;
  const availW=W-padX-24;
  const colW=availW/steps.length;

  steps.forEach((st,idx)=>{
    const x=padX+idx*colW;
    const y=yForMidi(st.midi);
    const bw=colW-10;
    const isCur=(idx===VOC.curStepIdx);

    c.fillStyle=isCur?'rgba(216,155,60,0.32)':'rgba(255,255,255,0.12)';
    c.strokeStyle=isCur?'#d89b3c':'rgba(255,255,255,0.3)';
    c.lineWidth=isCur?2.5:1.5;
    c.beginPath();
    c.roundRect(x,y-12,bw,24,12);
    c.fill();
    c.stroke();

    // Syllable & Note label inside/under bar
    c.fillStyle=isCur?'#fef08a':'#f5ede2';
    c.font='bold 13px Georgia,serif';
    c.textAlign='center';
    c.fillText(st.syl,x+bw/2,y+4);

    c.fillStyle='rgba(166,150,131,0.85)';
    c.font='bold 10px system-ui';
    c.fillText(nn(st.midi%12),x+bw/2,y+25);
  });

  // Draw User Pitch Trail (Green = in tune, Blue = flat, Red = sharp)
  VOC.pitchTrail.forEach(pt=>{
    const x=padX+(pt.stepIdx+pt.frac)*colW;
    const y=yForMidi(pt.midi);
    c.beginPath();
    c.arc(x,y,5.5,0,Math.PI*2);
    c.fillStyle=pt.status==='green'?'#46b881':(pt.status==='low'?'#38bdf8':'#d95940');
    c.fill();
  });

  c.restore();
}

export function rhPrewarm(){
  try{S.loops.forEach(l=>getLoopSelectedChain(l).forEach(n=>{if(!n.chord.silence)voices(n.chord)}))}catch(e){}
}
