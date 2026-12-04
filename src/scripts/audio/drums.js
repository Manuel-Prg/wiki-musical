import { ctx } from './engine.js';
import { $, showToast } from '../core/constants.js';
import { S, appState } from '../core/state.js';

export const DRUM_PRESETS={
  bolero:{
    name:'1. Bolero Clásico',
    desc:'Pulso cálido de bajo/bombo con aro y percusión latina',
    k:[1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0],
    s:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    h:[1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    p:[1,0,0,1, 0,0,1,0, 1,0,1,0, 0,0,1,0]
  },
  balada:{
    name:'2. Balada Lenta',
    desc:'Bombo profundo y tarola espaciada en 2 y 4',
    k:[1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0],
    s:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    h:[1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    p:[0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0]
  },
  poprock:{
    name:'3. Pop / Rock 4/4',
    desc:'Ritmo estándar directo para versos y coros',
    k:[1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0],
    s:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    h:[1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    p:[0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0]
  },
  indie16:{
    name:'4. Indie Hipnótico 16v',
    desc:'Hi-hat continuo en semicorcheas con pulso motorik',
    k:[1,0,0,1, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    s:[0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0],
    h:[1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
    p:[0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0]
  },
  vals:{
    name:'5. Vals Trágico (3/4)',
    desc:'Acento en tiempo 1 y respuesta en 2 y 3',
    k:[1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    s:[0,0,0,0, 1,0,0,0, 1,0,0,0, 0,0,0,0],
    h:[1,0,1,0, 1,0,1,0, 1,0,1,0, 0,0,0,0],
    p:[1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0]
  },
  bossa:{
    name:'6. Bossa / Bolero Jazz',
    desc:'Clave sincopada suave con bombo a contratiempo',
    k:[1,0,0,1, 1,0,0,1, 1,0,0,1, 1,0,0,1],
    s:[0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    h:[1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    p:[1,0,0,1, 0,0,1,0, 0,0,1,0, 0,1,0,0]
  },
  cabaret:{
    name:'7. Cabaret / Marcha',
    desc:'Tarola dramática con redoble final',
    k:[1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    s:[0,0,1,0, 1,0,0,0, 0,0,1,0, 1,1,1,1],
    h:[1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    p:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0]
  },
  reggae:{
    name:'8. Reggae / One Drop',
    desc:'Golpe cálido en el tercer tiempo con hi-hat marcado',
    k:[0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    s:[0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    h:[0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    p:[0,0,1,0, 0,0,0,0, 0,0,1,0, 0,1,0,0]
  },
  shuffle:{
    name:'9. Shuffle / Blues Lento',
    desc:'Balanceo ternario para pasajes densos',
    k:[1,0,0,1, 0,0,1,0, 0,0,0,0, 1,0,0,1],
    s:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    h:[1,0,0,1, 1,0,0,1, 1,0,0,1, 1,0,0,1],
    p:[0,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0]
  },
  electro:{
    name:'10. Pulso Nocturno',
    desc:'Bombo constante a negras con contratiempo abierto',
    k:[1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    s:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    h:[0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1],
    p:[1,0,0,1, 0,0,1,0, 0,1,0,0, 1,0,1,0]
  }
};

export const DRUM={
  enabled:false,
  preset:'bolero',
  vol:0.75,
  previewTimer:null,
  previewStep:0
};

export function playDrumHit(type,time){
  try{
    const c=ctx();
    const out=appState.masterOutNode||c.destination;
    const v=DRUM.vol||0.75;

    if(type==='k'){
      // Warm analog Kick drum
      const o=c.createOscillator(),g=c.createGain();
      o.type='sine';
      o.frequency.setValueAtTime(135,time);
      o.frequency.exponentialRampToValueAtTime(36,time+0.11);
      g.gain.setValueAtTime(0.48*v,time);
      g.gain.exponentialRampToValueAtTime(0.001,time+0.22);
      o.connect(g);g.connect(out);
      o.start(time);o.stop(time+0.24);
    }else if(type==='s'){
      // Snare / Rimshot
      const o=c.createOscillator(),g=c.createGain();
      o.type='triangle';
      o.frequency.setValueAtTime(210,time);
      o.frequency.exponentialRampToValueAtTime(110,time+0.07);
      g.gain.setValueAtTime(0.24*v,time);
      g.gain.exponentialRampToValueAtTime(0.001,time+0.11);
      o.connect(g);g.connect(out);
      o.start(time);o.stop(time+0.12);

      if(appState.pluckNoiseBuffer){
        const ns=c.createBufferSource(),flt=c.createBiquadFilter(),ng=c.createGain();
        ns.buffer=appState.pluckNoiseBuffer;
        flt.type='highpass';flt.frequency.setValueAtTime(900,time);
        ng.gain.setValueAtTime(0.28*v,time);
        ng.gain.exponentialRampToValueAtTime(0.001,time+0.08);
        ns.connect(flt);flt.connect(ng);ng.connect(out);
        ns.start(time);
      }
    }else if(type==='h'){
      // Crisp Hi-Hat
      if(appState.pluckNoiseBuffer){
        const ns=c.createBufferSource(),flt=c.createBiquadFilter(),ng=c.createGain();
        ns.buffer=appState.pluckNoiseBuffer;
        flt.type='highpass';flt.frequency.setValueAtTime(5500,time);
        ng.gain.setValueAtTime(0.16*v,time);
        ng.gain.exponentialRampToValueAtTime(0.001,time+0.035);
        ns.connect(flt);flt.connect(ng);ng.connect(out);
        ns.start(time);
      }
    }else if(type==='p'){
      // Wood Clave / Conga Rim
      const o=c.createOscillator(),g=c.createGain();
      o.type='sine';
      o.frequency.setValueAtTime(820,time);
      o.frequency.exponentialRampToValueAtTime(560,time+0.04);
      g.gain.setValueAtTime(0.18*v,time);
      g.gain.exponentialRampToValueAtTime(0.001,time+0.055);
      o.connect(g);g.connect(out);
      o.start(time);o.stop(time+0.06);
    }
  }catch(e){}
}

export function scheduleDrumBeat(beatIdx,beatStartTime,beatDurSec){
  if(!DRUM.enabled)return;
  const p=DRUM_PRESETS[DRUM.preset]||DRUM_PRESETS.bolero;
  const subDur=beatDurSec/4;
  const baseIdx=(beatIdx%4)*4;
  for(let s=0;s<4;s++){
    const idx=(baseIdx+s)%16;
    const t=beatStartTime+s*subDur;
    if(p.k[idx])playDrumHit('k',t);
    if(p.s[idx])playDrumHit('s',t);
    if(p.h[idx])playDrumHit('h',t);
    if(p.p[idx])playDrumHit('p',t);
  }
}

export function scheduleDrumStepForGSuite(stepIdxInMeasure,stepsCountInMeasure,time,stepDurSec){
  if(!DRUM.enabled)return;
  const p=DRUM_PRESETS[DRUM.preset]||DRUM_PRESETS.bolero;
  const subCount=Math.max(1,Math.round(16/Math.max(1,stepsCountInMeasure)));
  const startIdx=(stepIdxInMeasure*subCount)%16;
  const subDur=stepDurSec/subCount;
  for(let s=0;s<subCount;s++){
    const idx=(startIdx+s)%16;
    const t=time+s*subDur;
    if(p.k[idx])playDrumHit('k',t);
    if(p.s[idx])playDrumHit('s',t);
    if(p.h[idx])playDrumHit('h',t);
    if(p.p[idx])playDrumHit('p',t);
  }
}

export function updateDrumButtonsUI(){
  const pr=DRUM_PRESETS[DRUM.preset]||DRUM_PRESETS.bolero;
  const shortName=pr.name.replace(/^\d+\.\s*/,'');
  const txt=DRUM.enabled?`🥁 ${shortName} (ON)`:'🥁 Caja de Ritmos: OFF';
  ['tr-drum-btn','gs-drum-btn','rh-drum-btn','dm-toggle-btn'].forEach(id=>{
    const el=$(id);
    if(!el)return;
    el.textContent=(id==='rh-drum-btn')?(DRUM.enabled?`🥁 ${shortName}`:'🥁 Ritmo: OFF'):txt;
    el.classList.toggle('green',DRUM.enabled);
    el.classList.toggle('on',DRUM.enabled);
  });
}

export function openDrumModal(){
  renderDrumModalContent();
  updateDrumButtonsUI();
  $('drum-machine-modal').hidden=false;
}

export function closeDrumModal(){
  stopDrumStandalonePreview();
  $('drum-machine-modal').hidden=true;
}

export function toggleDrumEnabled(){
  DRUM.enabled=!DRUM.enabled;
  updateDrumButtonsUI();
  showToast(DRUM.enabled?`🥁 Caja de Ritmos activada (${DRUM_PRESETS[DRUM.preset].name})`:'🥁 Caja de Ritmos desactivada');
}

export function selectDrumPreset(key){
  if(!DRUM_PRESETS[key])return;
  DRUM.preset=key;
  DRUM.enabled=true;
  renderDrumModalContent();
  updateDrumButtonsUI();
  // Audition a quick hit
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  playDrumHit('k',appState.ac.currentTime);
  playDrumHit('h',appState.ac.currentTime+0.08);
}

export function toggleDrumStepCell(rowKey,stepIdx){
  const p=DRUM_PRESETS[DRUM.preset];
  if(!p||!p[rowKey])return;
  p[rowKey][stepIdx]=p[rowKey][stepIdx]?0:1;
  if(p[rowKey][stepIdx]){
    ctx();if(appState.ac.state==='suspended')appState.ac.resume();
    playDrumHit(rowKey,appState.ac.currentTime);
  }
  renderDrumModalContent();
}

export function renderDrumModalContent(){
  const grid=$('dm-presets-grid');
  if(grid){
    grid.innerHTML=Object.keys(DRUM_PRESETS).map(k=>{
      const pr=DRUM_PRESETS[k];
      const on=(k===DRUM.preset);
      return`<button class="b ${on?'on':''}" style="text-align:left;padding:8px 10px;display:flex;flex-direction:column;gap:2px" onclick="selectDrumPreset('${k}')">
        <strong style="font-size:12.5px">${pr.name}</strong>
        <small style="font-size:10.5px;opacity:.8;font-weight:400">${pr.desc}</small>
      </button>`;
    }).join('');
  }

  const p=DRUM_PRESETS[DRUM.preset]||DRUM_PRESETS.bolero;
  if($('dm-cur-preset-lbl'))$('dm-cur-preset-lbl').textContent=`Patrón: ${p.name} (clic para activar/desactivar golpes)`;

  const stepGrid=$('dm-step-grid');
  if(stepGrid){
    const rows=[
      {k:'k',lbl:'Bombo (Kick)',col:'#d95940'},
      {k:'s',lbl:'Tarola / Aro',col:'#d89b3c'},
      {k:'h',lbl:'Hi-Hat',col:'#46b881'},
      {k:'p',lbl:'Clave / Perc.',col:'#38bdf8'}
    ];
    stepGrid.innerHTML=rows.map(r=>`
      <div style="display:grid;grid-template-columns:95px repeat(16,1fr);gap:3px;align-items:center">
        <span style="font-size:11px;font-weight:700;color:var(--m)">${r.lbl}</span>
        ${p[r.k].map((val,idx)=>`
          <div onclick="toggleDrumStepCell('${r.k}',${idx})" style="height:22px;border-radius:4px;cursor:pointer;border:1px solid ${idx%4===0?'var(--a)':'var(--brd)'};background:${val?r.col:'var(--p2)'};opacity:${val?1:0.45}" title="Paso ${idx+1}"></div>
        `).join('')}
      </div>
    `).join('');
  }
}

export function toggleDrumStandalonePreview(){
  if(DRUM.previewTimer){
    stopDrumStandalonePreview();
    return;
  }
  DRUM.enabled=true;
  updateDrumButtonsUI();
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  DRUM.previewStep=0;
  const btn=$('dm-preview-btn');
  if(btn){btn.textContent='■ Detener Prueba';btn.classList.add('hot')}

  const stepLoop=()=>{
    if(!DRUM.previewTimer)return;
    const p=DRUM_PRESETS[DRUM.preset]||DRUM_PRESETS.bolero;
    const idx=DRUM.previewStep%16;
    const now=appState.ac.currentTime;
    if(p.k[idx])playDrumHit('k',now);
    if(p.s[idx])playDrumHit('s',now);
    if(p.h[idx])playDrumHit('h',now);
    if(p.p[idx])playDrumHit('p',now);
    DRUM.previewStep=(DRUM.previewStep+1)%16;
    const stepMs=((60/Math.max(40,S.bpm))/4)*1000;
    DRUM.previewTimer=setTimeout(stepLoop,stepMs);
  };
  DRUM.previewTimer=setTimeout(stepLoop,10);
}

export function stopDrumStandalonePreview(){
  if(DRUM.previewTimer){
    clearTimeout(DRUM.previewTimer);
    DRUM.previewTimer=null;
  }
  const btn=$('dm-preview-btn');
  if(btn){btn.textContent='▶ Probar Ritmo Solo';btn.classList.remove('hot')}
}
