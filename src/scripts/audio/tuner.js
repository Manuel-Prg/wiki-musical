import { S, appState, li, nn } from '../core/state.js';
import { $, BASS_TUN, TUN, showToast } from '../core/constants.js';
import { fitBottomPad, rProj, renderAllViews } from '../core/helpers.js';
import { syncHashForTab } from '../core/navigation-shortcuts.js';
import { ctx, tone } from './engine.js';
import { autoCorrelatePitch } from '../modules/academy/mic-teacher.js';
import { renderTree } from '../modules/tree/canvas-renderer.js';
import { renderGuitarSuite } from '../modules/guitar-suite/lyrics.js';
import { stopPlayback } from '../modules/tree/playback.js';
import { initAcademyLesson, reqStopAuto } from '../modules/academy/exercises.js';
import { gsStopPlay } from '../modules/guitar-suite/renderer.js';
import { VOC, initVocalStudio, stopVocalExercisePlay } from '../modules/vocal/vocal.js';
import { initTreeCanvas } from '../modules/tree/canvas-events.js';
import { renderLoopStepsStrip, renderTreeInstrument } from '../modules/tree/visor.js';
import { updateUndoBtnState } from '../modules/tree/undo-random.js';
import { detail, onDictSearchInput, rKey } from '../modules/dictionary/dictionary.js';
import { populateAcademySelectors } from '../modules/academy/academy.js';
import { renderCircleOfFifths } from '../modules/circle-of-fifths.js';
import { GS, gsLoadDemoTab } from '../modules/guitar-suite/engine.js';

let tunerMode='guitar';

let tunerPresetKey='std';

let tunerActiveStringIdx=0;

let tunerMicStream=null,tunerMicAnalyser=null,tunerMicAnim=null,tunerMicOn=false;

export function openTunerModal(){
  tunerPresetKey=(tunerMode==='guitar')?(S.tuning||'std'):'std4';
  renderTunerControls();
  $('tuner-modal').hidden=false;
}

export function closeTunerModal(){
  stopTunerMic();
  $('tuner-modal').hidden=true;
}

export function setTunerInstrumentMode(mode){
  tunerMode=mode;
  $('tun-mode-gt').classList.toggle('on',mode==='guitar');
  $('tun-mode-bs').classList.toggle('on',mode==='bass');
  tunerPresetKey=(mode==='guitar')?(S.tuning||'std'):'std4';
  tunerActiveStringIdx=0;
  if($('tuner-ref-voice'))$('tuner-ref-voice').value=(mode==='bass'?'bass':'nylon');
  renderTunerControls();
}

export function onTunerPresetChange(key){
  tunerPresetKey=key;
  tunerActiveStringIdx=0;
  if(tunerMode==='guitar'&&TUN[key]){
    S.tuning=key;
    appState.vc={};
    renderAllViews();
  }
  renderTunerStrings();
}

export function getTunerPresetObj(){
  if(tunerMode==='guitar')return TUN[tunerPresetKey]||TUN.std;
  return BASS_TUN[tunerPresetKey]||BASS_TUN.std4;
}

export function renderTunerControls(){
  const sel=$('tuner-preset-select');
  const dict=(tunerMode==='guitar')?TUN:BASS_TUN;
  sel.innerHTML=Object.keys(dict).map(k=>`<option value="${k}" ${k===tunerPresetKey?'selected':''}>${dict[k][0][li()]}</option>`).join('');
  renderTunerStrings();
}

export function renderTunerStrings(){
  const preset=getTunerPresetObj();
  const midis=preset[2];
  const total=midis.length;
  const row=$('tuner-strings-row');
  if(!row)return;

  row.innerHTML=midis.map((m,idx)=>{
    const strNum=total-idx; // e.g., 6ª down to 1ª
    const freq=440*Math.pow(2,(m-69)/12);
    const noteName=nn(m%12);
    const octave=Math.floor(m/12)-1;
    const isSel=(idx===tunerActiveStringIdx);
    return`<button class="tuner-string-btn ${isSel?'active':''}" onclick="selectAndPlayTunerString(${idx})">
      <small class="m">${strNum}ª Cuerda</small>
      <strong style="font-size:18px;color:var(--a)">${noteName}${octave}</strong>
      <small class="m">${freq.toFixed(1)} Hz</small>
    </button>`;
  }).join('');

  const curMidi=midis[tunerActiveStringIdx]||midis[0];
  const curFreq=440*Math.pow(2,(curMidi-69)/12);
  if(!tunerMicOn){
    $('tuner-big-note').textContent=`${nn(curMidi%12)}${Math.floor(curMidi/12)-1}`;
    $('tuner-freq-readout').textContent=`Referencia: ${curFreq.toFixed(1)} Hz · Haz clic para escuchar`;
  }
}

export function selectAndPlayTunerString(idx){
  tunerActiveStringIdx=idx;
  const preset=getTunerPresetObj();
  const midi=preset[2][idx];
  const freq=440*Math.pow(2,(midi-69)/12);
  const voiceType=$('tuner-ref-voice')?$('tuner-ref-voice').value:(tunerMode==='bass'?'bass':'nylon');
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  tone(freq,appState.ac.currentTime,2.1,voiceType,0.24);
  renderTunerStrings();
}

export function playAllTunerStringsArp(){
  const preset=getTunerPresetObj();
  const midis=preset[2];
  const voiceType=$('tuner-ref-voice')?$('tuner-ref-voice').value:(tunerMode==='bass'?'bass':'nylon');
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  midis.forEach((m,i)=>{
    const freq=440*Math.pow(2,(m-69)/12);
    tone(freq,appState.ac.currentTime+i*0.55,1.8,voiceType,0.22);
  });
}

export async function toggleTunerMic(){
  if(tunerMicOn){
    stopTunerMic();
    return;
  }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({
      audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false}
    });
    ctx();if(appState.ac.state==='suspended')await appState.ac.resume();
    tunerMicStream=stream;
    const src=appState.ac.createMediaStreamSource(stream);
    tunerMicAnalyser=appState.ac.createAnalyser();
    tunerMicAnalyser.fftSize=4096;
    src.connect(tunerMicAnalyser);
    tunerMicOn=true;
    const btn=$('btn-tuner-mic');
    btn.textContent='⏹️ Apagar Micrófono';
    btn.classList.replace('green','hot');
    $('tuner-status-pill').textContent='🎙️ Escuchando tu instrumento en vivo...';
    tunerDetectLoop();
  }catch(e){
    showToast('No se pudo conectar el micrófono. Revisa los permisos del navegador.');
  }
}

export function stopTunerMic(){
  tunerMicOn=false;
  if(tunerMicAnim){cancelAnimationFrame(tunerMicAnim);tunerMicAnim=null}
  if(tunerMicStream){tunerMicStream.getTracks().forEach(t=>t.stop());tunerMicStream=null}
  const btn=$('btn-tuner-mic');
  if(btn){
    btn.textContent='🎙️ Conectar Micrófono para Afinar';
    btn.classList.replace('hot','green');
  }
  if($('tuner-needle')){
    $('tuner-needle').style.left='50%';
    $('tuner-needle').style.background='var(--a)';
  }
}

export function tunerDetectLoop(){
  if(!tunerMicOn||!tunerMicAnalyser)return;
  const buf=new Float32Array(tunerMicAnalyser.fftSize);
  tunerMicAnalyser.getFloatTimeDomainData(buf);
  const freq=autoCorrelatePitch(buf,appState.ac.sampleRate);

  if(freq>28&&freq<1100){
    const preset=getTunerPresetObj();
    const midis=preset[2];

    // Find closest string in the selected tuning preset
    let bestIdx=0,minDiff=1e9;
    midis.forEach((m,idx)=>{
      const targetHz=440*Math.pow(2,(m-69)/12);
      const centsDiff=1200*Math.log2(freq/targetHz);
      if(Math.abs(centsDiff)<Math.abs(minDiff)){
        minDiff=centsDiff;
        bestIdx=idx;
      }
    });

    tunerActiveStringIdx=bestIdx;
    const targetMidi=midis[bestIdx];
    const targetHz=440*Math.pow(2,(targetMidi-69)/12);
    const cents=Math.max(-50,Math.min(50,1200*Math.log2(freq/targetHz)));
    const pct=50+(cents); // 0..100%

    const needle=$('tuner-needle');
    if(needle){
      needle.style.left=pct.toFixed(1)+'%';
      const inTune=Math.abs(cents)<=4;
      needle.style.background=inTune?'var(--g)':(Math.abs(cents)<=15?'var(--a)':'var(--r)');
    }

    const noteLbl=`${nn(targetMidi%12)}${Math.floor(targetMidi/12)-1}`;
    $('tuner-big-note').textContent=noteLbl;
    $('tuner-freq-readout').textContent=`Detectado: ${freq.toFixed(1)} Hz (Objetivo: ${targetHz.toFixed(1)} Hz) · ${cents>0?'+':''}${Math.round(cents)} cents`;

    const statusEl=$('tuner-status-pill');
    if(Math.abs(cents)<=4){
      statusEl.innerHTML=`<span style="color:var(--g)">Cuerda ${midis.length-bestIdx}ª (${noteLbl}) afinada</span>`;
    }else if(cents<0){
      statusEl.innerHTML=`<span style="color:var(--a)">Baja (${Math.round(cents)}c) · Aprieta un poco la cuerda ${midis.length-bestIdx}ª</span>`;
    }else{
      statusEl.innerHTML=`<span style="color:var(--r)">Alta (+${Math.round(cents)}c) · Afloja un poco la cuerda ${midis.length-bestIdx}ª</span>`;
    }
    renderTunerStrings();
  }
  tunerMicAnim=requestAnimationFrame(tunerDetectLoop);
}

export function toggleMobileNav(){
  const sb=$('app-sidebar'),bd=$('sb-backdrop');
  if(!sb)return;
  const open=!sb.classList.contains('open');
  sb.classList.toggle('open',open);
  if(bd)bd.classList.toggle('open',open);
}

export function closeMobileNav(){
  const sb=$('app-sidebar'),bd=$('sb-backdrop');
  if(sb)sb.classList.remove('open');
  if(bd)bd.classList.remove('open');
}

export function toggleTheme(){
  S.theme=(S.theme==='dark'?'light':'dark');
  document.documentElement.setAttribute('data-theme',S.theme);
  const btn=$('theme-btn');
  if(btn){
    const lbl=S.theme==='dark'?'Cambiar a modo claro':'Cambiar a modo oscuro';
    btn.title=lbl;
    btn.setAttribute('aria-label',lbl);
  }
  if(appState.currentTab==='tree')renderTree();
  if(appState.currentTab==='gsuite')renderGuitarSuite();
}

export function setTab(tabId){
  if(appState.pl)stopPlayback();
  if(appState.reqAutoInterval)reqStopAuto();
  if(typeof appState.gsPlaying!=='undefined'&&appState.gsPlaying)gsStopPlay();
  if(typeof VOC!=='undefined'&&VOC.playing)stopVocalExercisePlay();
  appState.currentTab=tabId;
  syncHashForTab(tabId);
  closeMobileNav();
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));
  const btn=$('tb-'+tabId);
  if(btn){
    btn.classList.add('active');
    const lbl=btn.querySelector('span');
    if(lbl&&$('current-section-title'))$('current-section-title').textContent=lbl.textContent;
  }
  const pane=$('pane-'+tabId);if(pane)pane.classList.remove('active');
  if(pane)pane.classList.add('active');

  // Module 1 has #local-tr; Module 2 has NO bottom bar; Module 3 has #acad-tr; Module 5 has #gs-tr
  if($('local-tr'))$('local-tr').hidden=(tabId!=='tree');
  if($('acad-tr'))$('acad-tr').hidden=(tabId!=='academy');
  if($('gs-tr'))$('gs-tr').hidden=(tabId!=='gsuite');
  fitBottomPad();

  if(tabId==='tree'){
    setTimeout(()=>{initTreeCanvas();renderTree();renderTreeInstrument();renderLoopStepsStrip();updateUndoBtnState()},20);
  }else if(tabId==='dict'){
    rKey();detail();rProj();
    onDictSearchInput($('dict-search-in')?$('dict-search-in').value:'');
  }else if(tabId==='academy'){
    populateAcademySelectors();
    renderCircleOfFifths();
    initAcademyLesson();
  }else if(tabId==='gsuite'){
    if(!GS.tracks||!GS.tracks.length)gsLoadDemoTab();
    renderGuitarSuite();
  }else if(tabId==='vocal'){
    setTimeout(()=>{initVocalStudio()},20);
  }
}
