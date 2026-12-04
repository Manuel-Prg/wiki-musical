import { $, SC, TUN } from '../../core/constants.js';
import { S, appState, nn } from '../../core/state.js';
import { ACADEMY_LESSONS } from './academy.js';
import { click, ctx, tone } from '../../audio/engine.js';

export function buildRockExercisesCatalog(){
  const tu=TUN[S.tuning][2];
  const noteAt=(stringNum,fret)=>(tu[6-stringNum]+fret)%12;

  // 1. Spider Clásico 1-2-3-4 de 6ª a 1ª cuerda y subiendo al traste 2-3-4-5
  const spider1234=[];
  for(let str=6;str>=1;str--){
    for(let f=1;f<=4;f++){
      spider1234.push({string:str,fret:f,finger:String(f),p:noteAt(str,f),desc:`Araña 1-2-3-4 · Cuerda ${str}ª, Traste ${f} (Dedo ${f})`});
    }
  }
  for(let str=1;str<=6;str++){
    for(let f=2;f<=5;f++){
      spider1234.push({string:str,fret:f,finger:String(f-1),p:noteAt(str,f),desc:`Ascenso Traste 2-5 · Cuerda ${str}ª, Traste ${f} (Dedo ${f-1})`});
    }
  }

  // 2. Independencia Rock 1-3-2-4
  const spider1324=[];
  const pat1324=[1,3,2,4];
  for(let str=6;str>=1;str--){
    pat1324.forEach(f=>{
      spider1324.push({string:str,fret:f,finger:String(f),p:noteAt(str,f),desc:`Patrón alternado 1-3-2-4 · Cuerda ${str}ª, Traste ${f} (Dedo ${f})`});
    });
  }

  // 3. Descenso Cuádruple 4-3-2-1 de 1ª a 6ª cuerda (fuerza en meñique)
  const spider4321=[];
  for(let str=1;str<=6;str++){
    for(let f=4;f>=1;f--){
      spider4321.push({string:str,fret:f,finger:String(f),p:noteAt(str,f),desc:`Fuerza en Meñique 4-3-2-1 · Cuerda ${str}ª, Traste ${f} (Dedo ${f})`});
    }
  }

  // 4. El Cangrejo Diagonal (avanza 1 traste cada vez que baja de cuerda: 6ª:1-4, 5ª:2-5, 4ª:3-6, 3ª:4-7, 2ª:5-8, 1ª:6-9)
  const crabDiag=[];
  for(let i=0;i<6;i++){
    const str=6-i;
    const baseFret=1+i;
    for(let d=0;d<4;d++){
      const f=baseFret+d;
      crabDiag.push({string:str,fret:f,finger:String(d+1),p:noteAt(str,f),desc:`Diagonal Rock · Cuerda ${str}ª, Traste ${f} (Dedo ${d+1})`});
    }
  }

  // 5. Salto de Cuerdas Rock (String Skipping: 6ª -> 4ª -> 5ª -> 3ª -> 4ª -> 2ª -> 3ª -> 1ª)
  const skipOrder=[6,4,5,3,4,2,3,1];
  const stringSkip=[];
  skipOrder.forEach(str=>{
    [1,2,3,4].forEach(f=>{
      stringSkip.push({string:str,fret:f,finger:String(f),p:noteAt(str,f),desc:`Salto de Cuerda (String Skipping) · Cuerda ${str}ª, Traste ${f} (Dedo ${f})`});
    });
  });

  // 6. Pedal Neoclásico Rock (Estiramiento 1-2-4 en 1ª y 2ª cuerda estilo Shred/Rock)
  const neoPedal=[];
  [[1,5,7,8],[1,7,8,10],[2,5,6,8],[1,5,7,8]].forEach(([str,f1,f2,f4])=>{
    neoPedal.push(
      {string:str,fret:f4,finger:'4',p:noteAt(str,f4),desc:`Pedal Rock · Ataque con meñique en Traste ${f4}`},
      {string:str,fret:f1,finger:'1',p:noteAt(str,f1),desc:`Pedal Índice en Traste ${f1}`},
      {string:str,fret:f2,finger:'2',p:noteAt(str,f2),desc:`Nota media en Traste ${f2}`},
      {string:str,fret:f1,finger:'1',p:noteAt(str,f1),desc:`Retorno a Pedal Índice en Traste ${f1}`}
    );
  });

  return{
    spider_1234:{title:'🕷️ Araña Clásica 1-2-3-4 (Todas las cuerdas y ascenso)',steps:spider1234},
    spider_1324:{title:'⚡ Independencia Rock 1-3-2-4 (Destrabar dedos 3 y 4)',steps:spider1324},
    spider_4321:{title:'🔥 Descenso Cuádruple 4-3-2-1 (Ataque de meñique)',steps:spider4321},
    crab_diagonal:{title:'🦀 El Cangrejo Diagonal (Recorrido de traste 1 al 9)',steps:crabDiag},
    string_skip:{title:'🎸 Salto de Cuerdas Rock (Precisión de púa alternada)',steps:stringSkip},
    neoclassical_pedal:{title:'🚀 Pedal Neoclásico Rock (Estiramiento 1-2-4)',steps:neoPedal}
  };
}

export function loadExercise(exKey){
  const cat=buildRockExercisesCatalog();
  const ex=cat[exKey]||cat.spider_1234;
  appState.activeStepsList=ex.steps;
  appState.currentLessonStep=0;
  if($('req-title'))$('req-title').textContent=ex.title;
  renderLessonStep();
}

export function updateAcademyMode(){
  const m=$('acad-mode').value;
  if($('acad-phrase-wrap'))$('acad-phrase-wrap').style.display=(m==='phrase'?'flex':'none');
  if($('acad-exercise-wrap'))$('acad-exercise-wrap').style.display=(m==='exercise'?'flex':'none');
  if($('acad-scale-root-box'))$('acad-scale-root-box').style.display=(m==='scale'?'flex':'none');
  if($('acad-scale-type-box'))$('acad-scale-type-box').style.display=(m==='scale'?'flex':'none');
  if(m==='phrase')loadLesson($('req-lesson').value);
  else if(m==='exercise')loadExercise($('req-exercise')?$('req-exercise').value:'spider_1234');
  else buildScaleSteps();
}

export function buildScaleSteps(){
  const r=+($('acad-sc-root').value||S.root);
  const scKey=$('acad-sc-type').value||'mharm';
  const intervals=SC[scKey]||SC.mharm;
  const tu=TUN[S.tuning][2];
  const scalePitches=intervals.map(iv=>(r+iv)%12);
  const steps=[];
  for(let sIdx=0;sIdx<6;sIdx++){
    const stringNum=6-sIdx;
    const openMidi=tu[sIdx];
    for(let f=0;f<=8;f++){
      const pc=(openMidi+f)%12;
      if(scalePitches.includes(pc)){
        steps.push({string:stringNum,fret:f,finger:f===0?'Al aire':String(Math.min(4,f)),p:pc,desc:pc===r?'Tónica':'Nota de la escala'});
      }
    }
  }
  appState.activeStepsList=steps.slice(0,16);
  appState.currentLessonStep=0;
  $('req-title').textContent=`Escala de ${nn(r)} Nota por Nota`;
  renderLessonStep();
}

export function initAcademyLesson(){loadLesson($('req-lesson')?$('req-lesson').value:'bolero_lamento')}

export function loadLesson(key){
  const l=ACADEMY_LESSONS[key]||ACADEMY_LESSONS.bolero_lamento;
  appState.activeStepsList=l.steps;
  appState.currentLessonStep=0;
  if($('req-title'))$('req-title').textContent=l.title;
  renderLessonStep();
}

export function renderLessonStep(osuProgress=0){
  if(!appState.activeStepsList.length||!$('req-curr-note'))return;
  const step=appState.activeStepsList[appState.currentLessonStep];
  const nextStep=appState.activeStepsList[(appState.currentLessonStep+1)%appState.activeStepsList.length];
  $('req-curr-note').textContent=nn(step.p);
  $('req-curr-fret').textContent=`Cuerda ${step.string} · Traste ${step.fret}`;
  $('req-curr-finger').textContent=`Dedo: ${step.finger}`;
  $('req-desc').textContent=step.desc;
  if($('mic-target-lbl'))$('mic-target-lbl').textContent=`${nn(step.p)} (Cuerda ${step.string}, Traste ${step.fret})`;

  $('req-steps-list').innerHTML=appState.activeStepsList.map((st,idx)=>{
    const isCur=(idx===appState.currentLessonStep);
    const isNxt=(appState.reqAutoInterval&&idx===((appState.currentLessonStep+1)%appState.activeStepsList.length));
    return`<button class="b ${isCur?'on':''}" style="${isNxt?'border-color:#38bdf8;color:#7dd3fc':''};padding:4px 8px;font-size:12px" onclick="currentLessonStep=${idx};renderLessonStep();reqPlayCurrent()">
      ${idx+1}. ${nn(st.p)} <small style="opacity:.7">(${st.string}ª:${st.fret})</small>
    </button>`;
  }).join('');
  renderAcademyFretboard(TUN[S.tuning][2],step,nextStep,osuProgress);
}

export function reqNext(){
  appState.currentLessonStep=(appState.currentLessonStep+1)%appState.activeStepsList.length;
  appState.reqStepStartTime=performance.now();
  renderLessonStep(0);
  reqPlayCurrent();
}

export function reqPrev(){
  appState.currentLessonStep=(appState.currentLessonStep-1+appState.activeStepsList.length)%appState.activeStepsList.length;
  appState.reqStepStartTime=performance.now();
  renderLessonStep(0);
  reqPlayCurrent();
}

export function reqPlayCurrent(){
  if(!appState.activeStepsList.length)return;
  const step=appState.activeStepsList[appState.currentLessonStep];
  const openMidi=TUN[S.tuning][2][6-step.string];
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  const playClick=$('acad-ck')?$('acad-ck').checked:true;
  const playAudio=$('acad-cs')?$('acad-cs').checked:true;
  if(playClick&&appState.reqAutoInterval)click(appState.ac.currentTime,appState.currentLessonStep===0);
  if(playAudio)tone(440*2**(((openMidi+step.fret)-69)/12),appState.ac.currentTime,0.75,'nylon',0.24);
}

export function runAcademyOsuLoop(){
  if(!appState.reqAutoInterval){appState.reqOsuAnimId=null;return}
  const now=performance.now();
  appState.reqStepDurationMs=(60/Math.max(40,S.bpm))*1000;
  const elapsed=now-appState.reqStepStartTime;
  if(elapsed>=appState.reqStepDurationMs){
    reqNext();
  }else{
    const prog=Math.max(0,Math.min(1,elapsed/appState.reqStepDurationMs));
    renderLessonStep(prog);
  }
  appState.reqOsuAnimId=requestAnimationFrame(runAcademyOsuLoop);
}

export function reqStopAuto(){
  appState.reqAutoInterval=null;
  if(appState.reqOsuAnimId){cancelAnimationFrame(appState.reqOsuAnimId);appState.reqOsuAnimId=null}
  const btn=$('req-auto');
  if(btn){btn.textContent='▶ Play Requinto';btn.classList.remove('rec')}
  renderLessonStep(0);
}

export function reqToggleAuto(){
  const btn=$('req-auto');
  if(!appState.reqAutoInterval){
    appState.reqAutoInterval=true;
    appState.reqStepDurationMs=(60/Math.max(40,S.bpm))*1000;
    appState.reqStepStartTime=performance.now();
    btn.textContent='⏹️ Pausa Requinto';
    btn.classList.add('rec');
    reqPlayCurrent();
    appState.reqOsuAnimId=requestAnimationFrame(runAcademyOsuLoop);
  }else{
    reqStopAuto();
  }
}

export function renderAcademyFretboard(tu,highlightStep,nextStep,osuProgress=0){
  const n=6,g=26,fw=48,x0=42,nf=15,W=x0+nf*fw+20,H=n*g+36;
  let h=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:640px">`;
  for(let f=0;f<=nf;f++){
    h+=`<line x1="${x0+f*fw}" x2="${x0+f*fw}" y1="16" y2="${16+(n-1)*g}" stroke="currentColor" stroke-width="${f?1:5}" opacity=".4"/>`+
    (f&&[1,3,5,7,9,12,15].includes(f)?`<text x="${x0+f*fw-fw/2}" y="${H-6}" text-anchor="middle" font-size="11.5" fill="#a69683">Traste ${f}</text>`:'');
  }
  tu.forEach((m,i)=>{
    const stringNum=6-i;
    const y=16+(n-1-i)*g;
    h+=`<text x="16" y="${y+4}" text-anchor="middle" font-size="11" fill="#a69683">${stringNum}ª</text>`;
    h+=`<line x1="${x0}" x2="${x0+nf*fw}" y1="${y}" y2="${y}" stroke="currentColor" stroke-width="${1+i*0.3}" opacity=".75"/>`;
    appState.activeStepsList.forEach((st,idx)=>{
      if(st.string===stringNum&&idx!==appState.currentLessonStep){
        const gx=st.fret?x0+st.fret*fw-fw/2:x0-14;
        h+=`<circle cx="${gx}" cy="${y}" r="6.5" fill="rgba(216,155,60,0.18)" stroke="rgba(216,155,60,0.4)"/>`;
      }
    });

    // Draw OSU-style Growing Blue Indicator on NEXT NOTE
    if(nextStep&&stringNum===nextStep.string&&(nextStep.fret!==highlightStep.fret||nextStep.string!==highlightStep.string)){
      const nx=nextStep.fret?x0+nextStep.fret*fw-fw/2:x0-14;
      const growR=appState.reqAutoInterval?(2.5+osuProgress*11.5):8;
      const alpha=appState.reqAutoInterval?(0.25+osuProgress*0.65):0.45;
      h+=`<circle cx="${nx}" cy="${y}" r="14" fill="rgba(12,24,38,0.85)" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="3,2"/>
          <circle cx="${nx}" cy="${y}" r="${growR.toFixed(1)}" fill="rgba(56,189,248,${alpha.toFixed(2)})"/>
          <text x="${nx}" y="${y+3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fef08a">${nn(nextStep.p)}</text>`;
    }

    // Draw Current Active Note
    if(stringNum===highlightStep.string){
      const x=highlightStep.fret?x0+highlightStep.fret*fw-fw/2:x0-14;
      h+=`<circle cx="${x}" cy="${y}" r="13.5" fill="#46b881" stroke="#fff" stroke-width="2.5"/>
          <text x="${x}" y="${y+4}" text-anchor="middle" font-size="10" font-weight="800" fill="#120f0d">${nn(highlightStep.p)}</text>`;
    }
  });
  $('req-fretboard').innerHTML=h+'</svg>';
}
