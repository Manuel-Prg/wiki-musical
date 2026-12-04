import { $, showToast } from '../../core/constants.js';
import { ctx } from '../../audio/engine.js';
import { appState, nn } from '../../core/state.js';
import { renderLessonStep } from './exercises.js';

let micStream=null,micAnalyser=null,micAnimId=null,micActive=false,micHoldFrames=0,micLastAdvanceTime=0;

export async function toggleMicTeacher(){
  const btn=$('btn-mic-teacher');
  const panel=$('mic-teacher-panel');
  if(micActive){
    stopMicTeacher();
    return;
  }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({
      audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false}
    });
    ctx();if(appState.ac.state==='suspended')await appState.ac.resume();
    micStream=stream;
    const src=appState.ac.createMediaStreamSource(stream);
    micAnalyser=appState.ac.createAnalyser();
    micAnalyser.fftSize=2048;
    src.connect(micAnalyser);
    micActive=true;
    micHoldFrames=0;
    panel.hidden=false;
    btn.textContent='⏹️ Desconectar Micrófono';
    btn.classList.replace('green','hot');
    showToast('🎙️ Micrófono conectado. ¡Toca la nota actual en tu guitarra!');
    detectPitchLoop();
  }catch(err){
    showToast('No se pudo acceder al micrófono. Verifica los permisos del navegador.');
  }
}

export function stopMicTeacher(){
  micActive=false;
  if(micAnimId){cancelAnimationFrame(micAnimId);micAnimId=null}
  if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null}
  if($('mic-teacher-panel'))$('mic-teacher-panel').hidden=true;
  const btn=$('btn-mic-teacher');
  if(btn){
    btn.textContent='🎙️ Modo Maestro (Conectar Micrófono)';
    btn.classList.replace('hot','green');
  }
}

export function autoCorrelatePitch(buf,sampleRate){
  let size=buf.length;
  let rms=0;
  for(let i=0;i<size;i++)rms+=buf[i]*buf[i];
  rms=Math.sqrt(rms/size);
  if(rms<0.015)return -1; // Too quiet

  let r1=0,r2=size-1,thres=0.2;
  for(let i=0;i<size/2;i++){if(Math.abs(buf[i])<thres){r1=i;break}}
  for(let i=1;i<size/2;i++){if(Math.abs(buf[size-i])<thres){r2=size-i;break}}
  buf=buf.slice(r1,r2);
  size=buf.length;

  const c=new Float32Array(size);
  for(let i=0;i<size;i++){
    for(let j=0;j<size-i;j++)c[i]=c[i]+buf[j]*buf[j+i];
  }
  let d=0;while(c[d]>c[d+1])d++;
  let maxval=-1,maxpos=-1;
  for(let i=d;i<size;i++){
    if(c[i]>maxval){maxval=c[i];maxpos=i}
  }
  let T0=maxpos;
  return sampleRate/T0;
}

export function detectPitchLoop(){
  if(!micActive||!micAnalyser)return;
  const buf=new Float32Array(micAnalyser.fftSize);
  micAnalyser.getFloatTimeDomainData(buf);
  const freq=autoCorrelatePitch(buf,appState.ac.sampleRate);

  if(freq>65&&freq<1100){
    const midi=Math.round(12*(Math.log(freq/440)/Math.log(2))+69);
    const pitchClass=((midi%12)+12)%12;
    $('mic-detected-note').textContent=nn(pitchClass);
    $('mic-detected-hz').textContent=`(${Math.round(freq)} Hz)`;

    if(appState.activeStepsList.length){
      const targetStep=appState.activeStepsList[appState.currentLessonStep];
      const now=performance.now();
      if(pitchClass===targetStep.p&&(now-micLastAdvanceTime)>550){
        micHoldFrames++;
        if(micHoldFrames>=3){
          micHoldFrames=0;
          micLastAdvanceTime=now;
          $('mic-feedback-msg').innerHTML=`<span style="color:var(--g)">✅ ¡Excelente! Tocaste <b>${nn(pitchClass)}</b> · Avanzando a la siguiente nota...</span>`;
          appState.currentLessonStep=(appState.currentLessonStep+1)%appState.activeStepsList.length;
          renderLessonStep(0);
        }
      }else{
        micHoldFrames=Math.max(0,micHoldFrames-1);
      }
    }
  }
  micAnimId=requestAnimationFrame(detectPitchLoop);
}
