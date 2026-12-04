import { $ } from '../../core/constants.js';
import { GS, createBlankStep, gsGetTrackTuningMidis, gsIsBassTrack } from './engine.js';
import { S, appState, nn } from '../../core/state.js';
import { click, ctx } from '../../audio/engine.js';
import { gsAuditionStep, renderGuitarSuite } from './lyrics.js';
import { DRUM, scheduleDrumStepForGSuite } from '../../audio/drums.js';

export function renderGuitarSuiteSheet(){
  const page=$('gs-sheet-page');
  if(!page)return;
  const measures=GS.measures;
  if(!measures||!measures.length)return;

  const activeTrack=GS.tracks[GS.activeTrackIdx]||{name:'Guitarra I'};
  const isBass=gsIsBassTrack(activeTrack);
  const tu=gsGetTrackTuningMidis(activeTrack);
  const numStrings=tu.length; // 4 for Bass, 6 for Guitar
  const tuningStr=tu.map(m=>nn(m%12)).join(' ');
  const barsPerRow=GS.split34?Math.min(2,GS.barsPerRow||3):(GS.barsPerRow||3);

  // Page Header ("Inicio de la Hoja")
  let html=`
    <div class="gp-page-header">
      <div>
        <div class="gp-page-title">${(GS.title||'Sin Título').replace(/</g,'&lt;')}</div>
        <div class="gp-page-meta">Pista: <b>${activeTrack.name.replace(/</g,'&lt;')}</b> · ${isBass?'Bajo 4 Cuerdas':'Afinación'}: <b>${tuningStr}</b></div>
      </div>
      <div style="text-align:right">
        <div style="font:800 15px Georgia,serif;color:var(--gp-ink)">♩ = ${S.bpm} BPM · ${S.ts}/${S.tsDen||4}</div>
        <div class="gp-page-meta">TAB ${numStrings} Cuerdas · ${measures.length} Compases</div>
      </div>
    </div>
  `;

  // Group measures into horizontal rows (systems) from left to right
  const totalRows=Math.ceil(measures.length/barsPerRow);
  const svgW=960;
  const topY=38;
  const strGap=isBass?18:15;
  const botY=topY+(numStrings-1)*strGap;
  const stemBotY=botY+28;
  const lyricY=stemBotY+18;
  const rowH=lyricY+14;

  for(let r=0;r<totalRows;r++){
    const startM=r*barsPerRow;
    const rowMeasures=measures.slice(startM,startM+barsPerRow);
    const clefW=46;
    const availW=svgW-clefW-16;
    const measW=availW/rowMeasures.length;

    let svg=`<svg viewBox="0 0 ${svgW} ${rowH}" style="width:100%;height:auto;display:block;margin-bottom:6px;overflow:visible">`;

    // 1. Draw continuous horizontal string lines across the row (4 for Bass, 6 for Guitar)
    const rowEndX=clefW+rowMeasures.length*measW;
    for(let s=0;s<numStrings;s++){
      const y=topY+s*strGap;
      svg+=`<line x1="8" y1="${y}" x2="${rowEndX}" y2="${y}" stroke="var(--gp-line)" stroke-width="${s===GS.selStr&&!appState.gsPlaying?1.4:1}"/>`;
    }

    // 2. Left system start barline + "T A B" vertical emblem
    svg+=`<line x1="8" y1="${topY}" x2="8" y2="${botY}" stroke="var(--gp-barline)" stroke-width="3"/>`;
    svg+=`<line x1="13" y1="${topY}" x2="13" y2="${botY}" stroke="var(--gp-barline)" stroke-width="1"/>`;
    const tabSpan=(botY-topY);
    ['T','A','B'].forEach((ch,idx)=>{
      const ly=topY+(tabSpan*0.2)+(idx*(tabSpan*0.35))+4;
      svg+=`<text x="29" y="${ly}" text-anchor="middle" font-family="Georgia,serif" font-size="${isBass?14:16}" font-weight="800" fill="var(--gp-ink)">${ch}</text>`;
    });

    // 3. Render each measure from left to right
    rowMeasures.forEach((m,localIdx)=>{
      const mIdx=startM+localIdx;
      const mx0=clefW+localIdx*measW;
      const mx1=mx0+measW;
      const isSelectedMeasure=(!appState.gsPlaying&&mIdx===GS.selM);
      const isPlayingMeasure=(appState.gsPlaying&&mIdx===appState.gsPlayM);

      if(isSelectedMeasure||isPlayingMeasure){
        svg+=`<rect x="${mx0}" y="${topY-24}" width="${measW}" height="${botY-topY+56}" rx="4" fill="${isPlayingMeasure?'var(--gp-play-col)':'var(--gp-active-meas)'}" pointer-events="none"/>`;
      }

      svg+=`<text x="${mx0+5}" y="${topY-8}" font-family="Georgia,serif" font-style="italic" font-size="11.5" font-weight="700" fill="var(--gp-ink-soft)">${mIdx+1}</text>`;

      const stepsCount=Math.max(1,m.steps.length);
      const padLeft=18,padRight=12;
      const stepSpan=(measW-padLeft-padRight)/stepsCount;

      m.steps.forEach((st,sIdx)=>{
        const cx=mx0+padLeft+(sIdx+0.5)*stepSpan;
        const isSelCol=(!appState.gsPlaying&&mIdx===GS.selM&&sIdx===GS.selS);
        const isPlayCol=(appState.gsPlaying&&mIdx===appState.gsPlayM&&sIdx===appState.gsPlayS);

        if(isSelCol||isPlayCol){
          svg+=`<line x1="${cx}" y1="${topY-18}" x2="${cx}" y2="${stemBotY+4}" stroke="${isPlayCol?'#46b881':'#38bdf8'}" stroke-width="2" stroke-dasharray="${isPlayCol?'none':'3,2'}"/>`;
        }

        if(st.chord){
          svg+=`<text x="${cx}" y="${topY-14}" text-anchor="middle" font-family="Georgia,serif" font-size="13.5" font-weight="800" fill="var(--gp-ink)" style="cursor:pointer" onclick="gsSelectCell(${mIdx},${sIdx},${GS.selStr});gsPromptChordName()">${st.chord.replace(/</g,'&lt;')}</text>`;
        }

        if(st.pm){
          svg+=`<text x="${cx}" y="${topY-4}" text-anchor="middle" font-family="monospace" font-size="9.5" font-weight="700" fill="var(--a)">P.M.</text>`;
        }

        let hasAnyNote=false;

        for(let s=0;s<numStrings;s++){
          const sy=topY+s*strGap;
          const val=st.frets[s];
          const art=st.arts?st.arts[s]:null;
          const isSelCell=(isSelCol&&s===GS.selStr);

          if(isSelCell){
            svg+=`<rect x="${cx-10}" y="${sy-7}" width="20" height="14" rx="3" fill="var(--gp-active-col)" stroke="#38bdf8" stroke-width="1.5"/>`;
          }

          if(val!==null&&val!==undefined){
            hasAnyNote=true;
            const dispTxt=(art==='x')?'X':(art==='ghost'?`(${val})`:String(val));
            const boxW=dispTxt.length*7+6;
            svg+=`<rect x="${cx-boxW/2}" y="${sy-6.5}" width="${boxW}" height="13" rx="2" fill="${isPlayCol?'#46b881':isSelCell?'#d89b3c':'var(--gp-num-bg)'}"/>`;
            svg+=`<text x="${cx}" y="${sy+4}" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Consolas,monospace" font-size="12.5" font-weight="800" fill="${(isPlayCol||isSelCell)?'#120f0d':'var(--gp-ink)'}">${dispTxt}</text>`;

            if(st.slide){
              svg+=`<line x1="${cx+boxW/2+1}" y1="${sy+3}" x2="${cx+stepSpan*0.65}" y2="${sy-3}" stroke="var(--gp-ink)" stroke-width="1.4"/>`;
            }
          }

          svg+=`<rect x="${cx-stepSpan/2}" y="${sy-strGap/2}" width="${stepSpan}" height="${strGap}" fill="transparent" style="cursor:pointer" onclick="gsSelectCell(${mIdx},${sIdx},${s})"/>`;
        }

        if(hasAnyNote&&st.dur<4){
          const stemTop=botY+5;
          svg+=`<line x1="${cx}" y1="${stemTop}" x2="${cx}" y2="${stemBotY}" stroke="var(--gp-ink-soft)" stroke-width="1.3"/>`;
          if(st.dur<=0.5){
            const nextStep=m.steps[sIdx+1];
            const beamNext=(sIdx%2===0&&nextStep&&nextStep.dur<=0.5);
            const bx2=beamNext?(cx+stepSpan):(cx+7);
            svg+=`<line x1="${cx}" y1="${stemBotY}" x2="${bx2}" y2="${stemBotY}" stroke="var(--gp-ink)" stroke-width="2.6"/>`;
            if(st.dur<=0.25){
              svg+=`<line x1="${cx}" y1="${stemBotY-4.5}" x2="${bx2}" y2="${stemBotY-4.5}" stroke="var(--gp-ink)" stroke-width="2.4"/>`;
            }
          }
        }else if(!hasAnyNote&&isSelCol){
          svg+=`<text x="${cx}" y="${stemBotY}" text-anchor="middle" font-size="10" fill="var(--gp-ink-soft)">𝄽</text>`;
        }
      });

      svg+=`<line x1="${mx1}" y1="${topY}" x2="${mx1}" y2="${botY}" stroke="var(--gp-barline)" stroke-width="${mIdx===measures.length-1?3:1.4}"/>`;
      if(mIdx===measures.length-1){
        svg+=`<line x1="${mx1-4}" y1="${topY}" x2="${mx1-4}" y2="${botY}" stroke="var(--gp-barline)" stroke-width="1"/>`;
      }

      // Draw Lyric line under each measure (clickable to edit lyrics for Karaoke!)
      const measLyric=(m.lyric||GS.tracks[0]?.measures[mIdx]?.lyric||'').trim();
      svg+=`<g style="cursor:pointer" onclick="gsOpenLyricEditorModal(${mIdx})">
        <rect x="${mx0+4}" y="${lyricY-11}" width="${measW-8}" height="16" rx="4" fill="${measLyric?'rgba(216,155,60,0.10)':'transparent'}"/>
        <text x="${mx0+10}" y="${lyricY}" font-family="Georgia,serif" font-style="italic" font-size="11.5" font-weight="${measLyric?'700':'400'}" fill="${measLyric?'var(--a)':'var(--gp-ink-soft)'}">
          ${measLyric?('🎤 '+measLyric.replace(/</g,'&lt;')):'🎤 + Clic para agregar letra...'}
        </text>
      </g>`;
    });

    svg+=`</svg>`;
    html+=svg;
  }

  page.innerHTML=html;
}

export function renderGuitarSuiteTracksDock(){
  const dock=$('gs-tracks-dock');
  if(!dock)return;
  dock.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 10px;background:var(--p);border-bottom:1px solid var(--brd);font-size:11.5px;font-weight:800;color:var(--m)">
      <span>PISTAS MULTICANAL (CLIC PARA CAMBIAR DE INSTRUMENTO O COMPÁS)</span>
      <button class="b ghost" style="padding:2px 8px;font-size:11px" onclick="gsAddNewTrack()">＋ Añadir Pista</button>
    </div>
  `+GS.tracks.map((tr,tIdx)=>{
    const isAct=(tIdx===GS.activeTrackIdx);
    return`<div class="gp-track-row ${isAct?'active':''}">
      <div class="gp-track-info" onclick="gsSelectTrack(${tIdx})">
        <span style="width:10px;height:10px;border-radius:50%;background:${tr.color||'#e07a5f'};display:inline-block"></span>
        <strong style="flex:1;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--t)">${tr.name.replace(/</g,'&lt;')}</strong>
        <button class="b ${tr.muted?'hot':'ghost'}" style="padding:1px 5px;font-size:10px" onclick="event.stopPropagation();GS.tracks[${tIdx}].muted=!GS.tracks[${tIdx}].muted;renderGuitarSuiteTracksDock()" title="Silenciar Pista (Mute)">M</button>
        <button class="b ${tr.solo?'on':'ghost'}" style="padding:1px 5px;font-size:10px" onclick="event.stopPropagation();GS.tracks[${tIdx}].solo=!GS.tracks[${tIdx}].solo;renderGuitarSuiteTracksDock()" title="Solo">S</button>
      </div>
      <div class="gp-track-bars">
        ${tr.measures.map((m,mIdx)=>{
          const hasNotes=m.steps.some(st=>st.frets.some(f=>f!==null));
          const isCur=(isAct&&mIdx===GS.selM);
          return`<div class="gp-bar-block ${isCur?'cur':''}" style="background:${hasNotes?(tr.color||'#e07a5f'):'var(--p3)'};color:${hasNotes?'#120f0d':'var(--m)'}" onclick="gsSelectTrack(${tIdx});gsSelectCell(${mIdx},0,${GS.selStr})">${mIdx+1}</div>`;
        }).join('')}
      </div>
    </div>`;
  }).join('');
}

export function renderGuitarSuiteFretboard(){
  const wrap=$('gs-fretboard');
  if(!wrap)return;
  const activeStep=(appState.gsPlaying&&appState.gsPlayM>=0)?GS.measures[appState.gsPlayM]?.steps[appState.gsPlayS]:GS.measures[GS.selM]?.steps[GS.selS];
  const tu=gsGetTrackTuningMidis();
  const numStrings=tu.length; // 4 for Bass, 6 for Guitar

  // Option B: Interactive Piano Roll View (switched from Guitar to Piano)
  if(GS.inputView==='piano'){
    const placedMidis=new Set();
    if(activeStep){
      for(let s=0;s<numStrings;s++){
        const f=activeStep.frets[s];
        if(f!==null&&f!==undefined)placedMidis.add(tu[numStrings-1-s]+f);
      }
    }
    const startMidi=numStrings===4?28:40;
    const endMidi=numStrings===4?67:84;
    let x=0,w='',b='';
    for(let m=startMidi;m<=endMidi;m++){
      const pc=m%12;
      const isBlack=[1,3,6,8,10].includes(pc);
      const on=placedMidis.has(m);
      if(!isBlack){
        const fill=on?(appState.gsPlaying?'#46b881':'#d89b3c'):'#f4ece1';
        w+=`<g class="fret-cell-hit" style="cursor:pointer" onclick="gsClickPianoKey(${m})">
          <rect x="${x}" y="0" width="26" height="106" rx="3" fill="${fill}" stroke="#333"/>
          ${on?`<circle cx="${x+13}" cy="86" r="9" fill="#120f0d"/><text x="${x+13}" y="89.5" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">${nn(pc)}</text>`:
          `<g class="fret-hover-dot"><circle cx="${x+13}" cy="86" r="9" fill="rgba(56,189,248,0.85)"/><text x="${x+13}" y="89.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#120f0d">${nn(pc)}</text></g>`}
        </g>`;
        x+=26;
      }else{
        const fill=on?(appState.gsPlaying?'#46b881':'#d95940'):'#181411';
        b+=`<g class="fret-cell-hit" style="cursor:pointer" onclick="gsClickPianoKey(${m})">
          <rect x="${x-9}" y="0" width="18" height="64" rx="2" fill="${fill}" stroke="#000"/>
          ${on?`<text x="${x}" y="52" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fff">${nn(pc)}</text>`:
          `<g class="fret-hover-dot"><circle cx="${x}" cy="49" r="7.5" fill="rgba(56,189,248,0.9)"/><text x="${x}" y="52" text-anchor="middle" font-size="8" font-weight="800" fill="#120f0d">${nn(pc)}</text></g>`}
        </g>`;
      }
    }
    wrap.innerHTML=`<svg viewBox="0 0 ${x} 108" style="width:100%;max-width:960px;margin:0 auto;display:block">${w}${b}</svg>`;
    return;
  }

  // Option A: Clean Fretboard (4 strings for Bass, 6 strings for Guitar)
  // Only displays pressed notes + hover preview under mouse cursor!
  const nf=20,g=numStrings===4?30:25,fw=45,x0=56,W=x0+(nf+1)*fw+16,H=numStrings*g+32;
  let h=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:840px;display:block">`;

  // Fretboard inlay markers
  const midY=16+((numStrings-1)/2)*g;
  [3,5,7,9,12,15,17,19].forEach(f=>{
    const cx=x0+f*fw+fw/2;
    if(f===12){
      h+=`<circle cx="${cx}" cy="${midY-g*0.95}" r="4.5" fill="rgba(216,155,60,0.22)"/>`;
      h+=`<circle cx="${cx}" cy="${midY+g*0.95}" r="4.5" fill="rgba(216,155,60,0.22)"/>`;
    }else{
      h+=`<circle cx="${cx}" cy="${midY}" r="4.5" fill="rgba(216,155,60,0.22)"/>`;
    }
  });

  // Vertical fret wires
  for(let f=0;f<=nf;f++){
    const x=x0+f*fw;
    h+=`<line x1="${x}" x2="${x}" y1="14" y2="${14+(numStrings-1)*g}" stroke="#a69683" stroke-width="${f===1?4:1.2}" opacity="${f===1?0.9:0.4}"/>`;
    h+=`<text x="${x+fw/2}" y="${H-5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${[0,3,5,7,9,12,15,17,19].includes(f)?'#d89b3c':'#a69683'}">${f===0?'Aire(0)':f}</text>`;
  }

  // Strings, active pressed notes & mouse hover preview dots
  for(let s=0;s<numStrings;s++){
    const y=16+s*g;
    const openMidi=tu[numStrings-1-s];
    const isSelStr=(s===GS.selStr&&!appState.gsPlaying);
    h+=`<text x="26" y="${y+4}" text-anchor="middle" font-size="11" font-weight="800" fill="${isSelStr?'#46b881':'#d89b3c'}">${s+1}ª (${nn(openMidi%12)})</text>`;
    h+=`<line x1="${x0}" x2="${x0+(nf+1)*fw}" y1="${y}" y2="${y}" stroke="${isSelStr?'#46b881':'#e5d7c4'}" stroke-width="${1.2+s*0.38}" opacity="${isSelStr?0.95:0.75}"/>`;

    for(let f=0;f<=nf;f++){
      const cx=x0+f*fw+fw/2;
      const pc=(openMidi+f)%12;
      const isPlaced=activeStep&&activeStep.frets[s]===f;
      const noteText=(f===0)?`${nn(pc)}:0`:nn(pc);

      h+=`<g class="fret-cell-hit" style="cursor:pointer" onclick="gsClickFretboard(${s},${f})">
        <rect x="${x0+f*fw+1}" y="${y-12}" width="${fw-2}" height="24" fill="transparent"/>`;
      if(isPlaced){
        h+=`<circle cx="${cx}" cy="${y}" r="11.5" fill="${appState.gsPlaying?'#46b881':'#d89b3c'}" stroke="#fff" stroke-width="2"/>
            <text x="${cx}" y="${y+3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#120f0d">${noteText}</text>`;
      }else{
        // Only visible when hovering the mouse over this fret!
        h+=`<g class="fret-hover-dot">
              <circle cx="${cx}" cy="${y}" r="10.5" fill="rgba(56,189,248,0.88)" stroke="#fff" stroke-width="1.5"/>
              <text x="${cx}" y="${y+3.5}" text-anchor="middle" font-size="9" font-weight="800" fill="#120f0d">${noteText}</text>
            </g>`;
      }
      h+=`</g>`;
    }
  }

  h+=`</svg>`;
  wrap.innerHTML=h;
}

export function gsAddStepToMeasure(mIdx){
  const m=GS.measures[mIdx];
  if(!m||m.steps.length>=16)return;
  m.steps.push(createBlankStep(GS.defaultDur));
  renderGuitarSuiteSheet();
}

export function gsRemoveStepFromMeasure(mIdx){
  const m=GS.measures[mIdx];
  if(!m||m.steps.length<=2)return;
  m.steps.pop();
  if(GS.selM===mIdx&&GS.selS>=m.steps.length)GS.selS=m.steps.length-1;
  renderGuitarSuiteSheet();
}

export function gsTogglePlay(){
  if(appState.gsPlaying)gsStopPlay();
  else gsStartPlay();
}

export function gsStartPlay(){
  if(!GS.measures.length)return;
  ctx();if(appState.ac.state==='suspended')appState.ac.resume();
  appState.gsPlaying=true;
  appState.gsPlayM=GS.selM||0;
  appState.gsPlayS=GS.selS||0;
  const btn=$('gs-play-btn');
  if(btn){btn.textContent='■ Stop Tablatura';btn.classList.replace('on','hot')}
  gsScheduleNextStep();
}

export function gsStopPlay(){
  appState.gsPlaying=false;
  clearTimeout(appState.gsPlayTimer);
  appState.gsPlayM=-1;appState.gsPlayS=-1;
  const btn=$('gs-play-btn');
  if(btn){btn.textContent='▶ Play Tablatura';btn.classList.replace('hot','on')}
  renderGuitarSuite();
}

export function gsScheduleNextStep(){
  if(!appState.gsPlaying)return;
  const activeMeas=GS.measures[appState.gsPlayM];
  if(!activeMeas){gsStopPlay();return}
  const activeStep=activeMeas.steps[appState.gsPlayS];
  if(!activeStep){gsStopPlay();return}

  if(GS.metronome){
    click(appState.ac.currentTime,appState.gsPlayS===0);
  }

  const beatSec=60/Math.max(40,S.bpm);
  const stepDurSec=activeStep.dur*beatSec;
  if(DRUM.enabled){
    scheduleDrumStepForGSuite(appState.gsPlayS,activeMeas.steps.length,appState.ac.currentTime,stepDurSec);
  }

  // Play all unmuted tracks simultaneously (or solo tracks if any track has Solo on)
  const anySolo=GS.tracks.some(t=>t.solo);
  GS.tracks.forEach(tr=>{
    if(tr.muted)return;
    if(anySolo&&!tr.solo)return;
    const tStep=tr.measures[appState.gsPlayM]?.steps[appState.gsPlayS];
    if(tStep)gsAuditionStep(tStep,tr.inst,tr);
  });

  renderGuitarSuite();

  const stepMs=Math.max(85,stepDurSec*1000);

  appState.gsPlayTimer=setTimeout(()=>{
    if(!appState.gsPlaying)return;
    appState.gsPlayS++;
    if(appState.gsPlayS>=GS.measures[appState.gsPlayM].steps.length){
      appState.gsPlayS=0;
      appState.gsPlayM=(appState.gsPlayM+1)%GS.measures.length;
    }
    GS.selM=appState.gsPlayM;
    GS.selS=appState.gsPlayS;
    gsScheduleNextStep();
  },stepMs);
}

export function gsToggleMetronome(){
  GS.metronome=!GS.metronome;
  const btn=$('gs-metro-btn');
  if(btn){
    btn.textContent=`🔔 Metrónomo: ${GS.metronome?'ON':'OFF'}`;
    btn.classList.toggle('on',GS.metronome);
  }
}
