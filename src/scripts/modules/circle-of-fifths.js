import { $, TY } from '../core/constants.js';
import { bSvg, gSvg, mf, pSvg, voice, voices } from './dictionary/voicings.js';
import { audition } from './tree/playback.js';
import { S, cn, nn } from '../core/state.js';

let cfInspectedChord={r:2,t:'m',slash:null};

let cfInstMode='guitar';

let cfAltVoiceIdx=0;

export function setCfInst(mode){
  cfInstMode=mode;
  ['gt','pn','bs'].forEach(k=>{if($('cf-ti-'+k))$('cf-ti-'+k).classList.remove('active')});
  if(mode==='guitar'&&$('cf-ti-gt'))$('cf-ti-gt').classList.add('active');
  else if(mode==='piano'&&$('cf-ti-pn'))$('cf-ti-pn').classList.add('active');
  else if($('cf-ti-bs'))$('cf-ti-bs').classList.add('active');
  if($('cf-guitar-alt-bar'))$('cf-guitar-alt-bar').style.display=(mode==='guitar'?'flex':'none');
  renderCfInstrument();
}

export function cycleCfGuitarVoicing(dir){
  const allV=voices(cfInspectedChord);
  if(!allV.length)return;
  cfAltVoiceIdx=(cfAltVoiceIdx+dir+allV.length)%allV.length;
  renderCfInstrument();
  audition(cfInspectedChord);
}

export function inspectAndAuditionCfChord(r,t,slash=null){
  cfInspectedChord={r,t:t||'',slash};
  cfAltVoiceIdx=0;
  audition(cfInspectedChord);
  renderCfInstrument();
}

export function renderCfInstrument(){
  const c=cfInspectedChord||{r:S.root,t:S.mode==='M'?'':'m',slash:null};
  if(!$('cf-inst-panel'))return;
  $('cf-inst-title').textContent=cn(c);
  const pcs=(TY[c.t]||[0,4,7]).map(i=>nn((c.r+i)%12));
  $('cf-inst-notes').textContent=pcs.join(' · ');

  if(cfInstMode==='guitar'){
    const allV=voices(c);
    const chosen=allV[cfAltVoiceIdx%Math.max(1,allV.length)]||voice(c);
    const minFret=chosen?mf(chosen):1;
    $('cf-inst-panel').innerHTML=gSvg(c,chosen);
    if($('cf-guitar-alt-lbl'))$('cf-guitar-alt-lbl').textContent=`Posición ${(cfAltVoiceIdx%Math.max(1,allV.length))+1}/${Math.max(1,allV.length)} · Traste ${minFret||1}`;
  }else if(cfInstMode==='piano'){
    $('cf-inst-panel').innerHTML=pSvg(c,false);
  }else{
    $('cf-inst-panel').innerHTML=bSvg(c);
  }
}

export function selectCircleOfFifthsKey(rootPitch,modeStr){
  S.root=rootPitch;
  S.mode=modeStr;
  cfInspectedChord={r:rootPitch,t:modeStr==='M'?'':'m',slash:null};
  cfAltVoiceIdx=0;
  audition(cfInspectedChord);
  renderCircleOfFifths();
}

export function renderCircleOfFifths(){
  const svg=$('circle-fifths');if(!svg)return;
  const cx=160,cy=160,rOuter=134,rInner=86;
  const roots=[0,7,2,9,4,11,6,1,8,3,10,5];
  const minors=[9,4,11,6,1,8,3,10,5,0,7,2];

  const activeIdx=S.mode==='M'?roots.indexOf(S.root):minors.indexOf(S.root);
  const leftIdx=(activeIdx-1+12)%12;
  const rightIdx=(activeIdx+1)%12;

  let h='';
  for(let i=0;i<12;i++){
    const a=((i*30-90))*Math.PI/180;
    const xM=cx+Math.cos(a)*(rOuter-22),yM=cy+Math.sin(a)*(rOuter-22);
    const selM=(roots[i]===S.root&&S.mode==='M');
    const isNeighbor=(i===leftIdx||i===rightIdx||i===activeIdx);

    h+=`<g style="cursor:pointer" onclick="selectCircleOfFifthsKey(${roots[i]},'M')">
      <circle cx="${xM}" cy="${yM}" r="${selM?20:18}" fill="${selM?'#d89b3c':isNeighbor?'#28362e':'#1c1815'}" stroke="${selM?'#fff':isNeighbor?'#46b881':'#524439'}" stroke-width="${selM?2.5:1.5}"/>
      <text x="${xM}" y="${yM+4}" text-anchor="middle" font-size="12" font-weight="700" fill="${selM?'#120f0d':'#f5ede2'}">${nn(roots[i])}</text>
    </g>`;

    const xm=cx+Math.cos(a)*(rInner-16),ym=cy+Math.sin(a)*(rInner-16);
    const selm=(minors[i]===S.root&&S.mode!=='M');
    h+=`<g style="cursor:pointer" onclick="selectCircleOfFifthsKey(${minors[i]},'m')">
      <circle cx="${xm}" cy="${ym}" r="${selm?16:14}" fill="${selm?'#d95940':isNeighbor?'#28221e':'#120f0d'}" stroke="${selm?'#fff':isNeighbor?'#d89b3c':'#362e28'}" stroke-width="${selm?2:1}"/>
      <text x="${xm}" y="${ym+3}" text-anchor="middle" font-size="10" font-weight="700" fill="${selm?'#fff':'#a69683'}">${nn(minors[i])}m</text>
    </g>`;
  }
  h+=`<circle cx="${cx}" cy="${cy}" r="36" fill="#120f0d" stroke="#d89b3c" stroke-width="2"/>
      <text x="${cx}" y="${cy+4}" text-anchor="middle" font-size="13" font-weight="800" fill="#d89b3c">${nn(S.root)}${S.mode==='M'?'':'m'}</text>`;
  svg.innerHTML=h;

  renderCircleOfFifthsAdvisor(roots,minors,activeIdx,leftIdx,rightIdx);
  renderCfInstrument();
}

export function renderCircleOfFifthsAdvisor(roots,minors,activeIdx,leftIdx,rightIdx){
  const panel=$('cf-advisor-panel');
  if(!panel)return;
  const isMaj=(S.mode==='M');
  const tonic={r:S.root,t:isMaj?'':'m'};
  const subdom={r:isMaj?roots[leftIdx]:minors[leftIdx],t:isMaj?'maj7':'m7'};
  const dom={r:roots[rightIdx],t:'7'};
  const relative={r:isMaj?minors[activeIdx]:roots[activeIdx],t:isMaj?'m7':'maj7'};
  const borrowed={r:isMaj?minors[leftIdx]:roots[leftIdx],t:isMaj?'m6':'maj7'};

  panel.innerHTML=`
    <div style="background:var(--p2);border-left:4px solid var(--a);padding:10px 14px;border-radius:8px">
      <div style="font-size:15px;font-weight:800;color:var(--a)">
        🎯 Centro Seleccionado: ${cn(tonic)} (${isMaj?'Tonalidad Mayor':'Tonalidad Menor'})
      </div>
      <p class="m" style="margin:4px 0 0">
        <b>¿Cómo funciona el Círculo?</b> Las casillas pegadas a la izquierda y derecha de <b>${cn(tonic)}</b> (con borde verde) son tu familia armónica directa. Haz clic en cualquier acorde de abajo para escucharlo y ver su pisada a la derecha:
      </p>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px">
      <div class="cf-degree-card" onclick="inspectAndAuditionCfChord(${tonic.r},'${tonic.t}')">
        <small class="m">🏠 I · Tónica (Casa)</small>
        <div style="font-size:17px;font-weight:800;color:var(--a)">${cn(tonic)}</div>
        <small class="m">Reposo · Ver pisada</small>
      </div>
      <div class="cf-degree-card" onclick="inspectAndAuditionCfChord(${subdom.r},'${subdom.t}')">
        <small class="m">⬅️ Vecino Izq. (IV)</small>
        <div style="font-size:17px;font-weight:800;color:var(--g)">${cn(subdom)}</div>
        <small class="m">Subdominante · Ver pisada</small>
      </div>
      <div class="cf-degree-card" onclick="inspectAndAuditionCfChord(${dom.r},'${dom.t}')">
        <small class="m">➡️ Vecino Der. (V7)</small>
        <div style="font-size:17px;font-weight:800;color:var(--r)">${cn(dom)}</div>
        <small class="m">Dominante · Ver pisada</small>
      </div>
      <div class="cf-degree-card" onclick="inspectAndAuditionCfChord(${relative.r},'${relative.t}')">
        <small class="m">🔄 Relativo</small>
        <div style="font-size:17px;font-weight:800;color:var(--t)">${cn(relative)}</div>
        <small class="m">Espejo · Ver pisada</small>
      </div>
    </div>

    <div style="background:var(--p2);padding:10px 14px;border-radius:10px;border:1px solid var(--brd)">
      <div style="font-size:12px;font-weight:800;color:var(--t);margin-bottom:6px;text-transform:uppercase">
        ✨ Recomendaciones en ${cn(tonic)} (clic para escuchar y ver pisada):
      </div>
      <div class="wrap" style="gap:6px">
        <span class="m" style="min-width:125px">1. Cadencia Clásica:</span>
        <button class="b" onclick="inspectAndAuditionCfChord(${tonic.r},'${tonic.t}')">${cn(tonic)}</button> ➔
        <button class="b" onclick="inspectAndAuditionCfChord(${subdom.r},'${subdom.t}')">${cn(subdom)}</button> ➔
        <button class="b" onclick="inspectAndAuditionCfChord(${dom.r},'${dom.t}')">${cn(dom)}</button> ➔
        <button class="b on" onclick="inspectAndAuditionCfChord(${tonic.r},'${tonic.t}')">${cn(tonic)}</button>
      </div>
      <div class="wrap" style="gap:6px;margin-top:6px">
        <span class="m" style="min-width:125px">2. Giro Melancólico:</span>
        <button class="b" onclick="inspectAndAuditionCfChord(${tonic.r},'${tonic.t}')">${cn(tonic)}</button> ➔
        <button class="b" onclick="inspectAndAuditionCfChord(${relative.r},'${relative.t}')">${cn(relative)}</button> ➔
        <button class="b" onclick="inspectAndAuditionCfChord(${borrowed.r},'${borrowed.t}')">${cn(borrowed)}</button> ➔
        <button class="b" onclick="inspectAndAuditionCfChord(${dom.r},'${dom.t}')">${cn(dom)}</button>
      </div>
    </div>
  `;
}
