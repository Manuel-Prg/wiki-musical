import { $, TUN, showToast } from '../../core/constants.js';
import { R, S, appState } from '../../core/state.js';
import { GS, createBlankMeasure, gsIsBassTrack, gsToggleArticulation } from './engine.js';
import { gsAuditionSingleNote, gsClearSelectedStep, renderGuitarSuite } from './lyrics.js';
import { gsTogglePlay } from './renderer.js';
import { mkPrint, renderAllViews, scrollChatToBottom } from '../../core/helpers.js';
import { executeGuitarSuiteIntelligence } from './ai.js';

export function gsImportMidiFile(e){
  const file=e.target.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=evt=>{
    try{
      const buffer=evt.target.result;
      const parsed=parseStandardMidiBuffer(buffer);
      if(!parsed||!parsed.notes.length){
        showToast('No se detectaron notas MIDI válidas en el archivo.');
        return;
      }
      if(parsed.bpm>=40&&parsed.bpm<=220){
        S.bpm=Math.round(parsed.bpm);
        if($('gs-bpm'))$('gs-bpm').value=S.bpm;
        if($('gs-bv'))$('gs-bv').textContent=S.bpm;
      }
      GS.title=file.name.replace(/\.(mid|midi)$/i,'');
      if($('gs-title-in'))$('gs-title-in').value=GS.title;

      // Convert extracted MIDI notes into Guitar Suite measures & frets
      const tu=TUN[S.tuning][2]; // [40,45,50,55,59,64]
      const ticksPerStep=parsed.ticksPerBeat/2; // 1/8th note resolution (8 steps per 4/4 measure)
      const maxTick=Math.max(...parsed.notes.map(n=>n.tick));
      const totalSteps=Math.min(256,Math.max(8,Math.ceil((maxTick+1)/ticksPerStep)));
      const totalMeasures=Math.ceil(totalSteps/8);

      const newMeasures=[];
      for(let m=0;m<totalMeasures;m++)newMeasures.push(createBlankMeasure(8,0.5));

      parsed.notes.forEach(note=>{
        const globalStep=Math.floor(note.tick/ticksPerStep);
        const mIdx=Math.floor(globalStep/8);
        const sIdx=globalStep%8;
        if(mIdx>=newMeasures.length)return;
        const stepObj=newMeasures[mIdx].steps[sIdx];

        // Find best available guitar string & fret (0..22) for note.midi
        let bestS=-1,bestFret=99;
        for(let s=0;s<6;s++){
          const openMidi=tu[5-s];
          const fret=note.midi-openMidi;
          if(fret>=0&&fret<=22&&stepObj.frets[s]===null){
            if(fret<bestFret){
              bestFret=fret;
              bestS=s;
            }
          }
        }
        // If octave is outside standard guitar range, fold into playable guitar register
        if(bestS===-1){
          let folded=note.midi;
          while(folded<tu[0])folded+=12;
          while(folded>tu[5]+20)folded-=12;
          for(let s=0;s<6;s++){
            const openMidi=tu[5-s];
            const fret=folded-openMidi;
            if(fret>=0&&fret<=20&&stepObj.frets[s]===null){
              bestS=s;bestFret=fret;break;
            }
          }
        }
        if(bestS>=0){
          stepObj.frets[bestS]=bestFret;
        }
      });

      GS.measures=newMeasures;
      GS.selM=0;GS.selS=0;GS.selStr=0;
      renderGuitarSuite();
      showToast(`🎹 MIDI "${file.name}" importado (${newMeasures.length} compases, ${parsed.notes.length} notas)`);
    }catch(err){
      console.error(err);
      showToast('Error al decodificar el archivo MIDI (.mid)');
    }
  };
  reader.readAsArrayBuffer(file);
}

export function parseStandardMidiBuffer(arrayBuffer){
  const data=new Uint8Array(arrayBuffer);
  let p=0;
  const readStr=len=>{let s='';for(let i=0;i<len;i++)s+=String.fromCharCode(data[p++]);return s};
  const readU16=()=>((data[p++]<<8)|data[p++]);
  const readU32=()=>(((data[p++]<<24)>>>0)+((data[p++]<<16)|((data[p++]<<8)|data[p++])));
  const readVarLen=()=>{
    let val=0,b=0;
    do{b=data[p++];val=(val<<7)|(b&0x7F)}while((b&0x80)&&p<data.length);
    return val;
  };

  if(readStr(4)!=='MThd')throw new Error('No MThd');
  const hdrLen=readU32();
  const fmt=readU16();
  const ntrks=readU16();
  const division=readU16();
  p=8+hdrLen;

  const ticksPerBeat=(division&0x8000)?480:division;
  let bpm=120;
  const notes=[];

  for(let t=0;t<ntrks&&p<data.length;t++){
    const chunkId=readStr(4);
    const trkLen=readU32();
    const trkEnd=p+trkLen;
    if(chunkId!=='MTrk'){p=trkEnd;continue}

    let absTick=0;
    let runningStatus=0;
    while(p<trkEnd){
      absTick+=readVarLen();
      let status=data[p];
      if(status<0x80){
        status=runningStatus;
      }else{
        p++;
        if(status<0xF0)runningStatus=status;
      }
      const type=status&0xF0;
      const ch=status&0x0F;

      if(type===0x90){
        const note=data[p++],vel=data[p++];
        if(vel>0&&ch!==9){ // Ignore channel 10 percussion
          notes.push({tick:absTick,midi:note,vel,ch});
        }
      }else if(type===0x80||type===0xA0||type===0xB0||type===0xE0){
        p+=2;
      }else if(type===0xC0||type===0xD0){
        p+=1;
      }else if(status===0xFF){
        const metaType=data[p++];
        const len=readVarLen();
        if(metaType===0x51&&len===3){
          const mpqn=(data[p]<<16)|(data[p+1]<<8)|data[p+2];
          if(mpqn>0)bpm=60000000/mpqn;
        }
        p+=len;
      }else if(status===0xF0||status===0xF7){
        const len=readVarLen();
        p+=len;
      }else{
        break;
      }
    }
    p=trkEnd;
  }
  return{ticksPerBeat,bpm,notes};
}

export function gsExportMidiFile(){
  const tu=TUN[S.tuning][2];
  const ticksPerBeat=480;
  const events=[];
  let curTick=0;

  GS.measures.forEach(m=>{
    m.steps.forEach(st=>{
      const stepTicks=Math.round(st.dur*ticksPerBeat);
      const activeMidis=[];
      for(let s=0;s<6;s++){
        const f=st.frets[s];
        if(f!==null&&f!==undefined)activeMidis.push(tu[5-s]+f);
      }
      activeMidis.forEach(midi=>{
        events.push({tick:curTick,bytes:[0x90,midi,96]});
        events.push({tick:curTick+Math.max(60,stepTicks-20),bytes:[0x80,midi,0]});
      });
      curTick+=stepTicks;
    });
  });

  events.sort((a,b)=>a.tick-b.tick);

  const writeVarLen=val=>{
    const bytes=[val&0x7F];
    while((val>>=7)>0)bytes.unshift((val&0x7F)|0x80);
    return bytes;
  };

  const trkBytes=[];
  // Tempo Meta Event
  const mpqn=Math.round(60000000/Math.max(40,S.bpm));
  trkBytes.push(0x00,0xFF,0x51,0x03,(mpqn>>16)&0xFF,(mpqn>>8)&0xFF,mpqn&0xFF);
  // Acoustic Guitar Program Change (24 = Nylon Guitar)
  trkBytes.push(0x00,0xC0,24);

  let lastTick=0;
  events.forEach(ev=>{
    const delta=Math.max(0,ev.tick-lastTick);
    lastTick=ev.tick;
    trkBytes.push(...writeVarLen(delta),...ev.bytes);
  });
  // End of Track
  trkBytes.push(0x00,0xFF,0x2F,0x00);

  const len=trkBytes.length;
  const out=new Uint8Array([
    0x4D,0x54,0x68,0x64, 0,0,0,6, 0,0, 0,1, (ticksPerBeat>>8)&0xFF,ticksPerBeat&0xFF,
    0x4D,0x54,0x72,0x6B, (len>>24)&0xFF,(len>>16)&0xFF,(len>>8)&0xFF,len&0xFF,
    ...trkBytes
  ]);

  const blob=new Blob([out],{type:'audio/midi'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=(GS.title||'tablatura').replace(/\s+/g,'_')+'.mid';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast('📤 Archivo MIDI (.mid) exportado');
}

document.addEventListener('keydown',e=>{
  if(appState.currentTab!=='gsuite'||R.on)return;
  const tag=(e.target&&e.target.tagName)||'';
  if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')return;

  if(e.code==='Space'){
    e.preventDefault();
    gsTogglePlay();
    return;
  }

  const m=GS.measures[GS.selM];
  if(!m)return;

  if(e.key==='ArrowRight'){
    e.preventDefault();
    if(GS.selS+1<m.steps.length)GS.selS++;
    else if(GS.selM+1<GS.measures.length){GS.selM++;GS.selS=0}
    renderGuitarSuite();
  }else if(e.key==='ArrowLeft'){
    e.preventDefault();
    if(GS.selS>0)GS.selS--;
    else if(GS.selM>0){GS.selM--;GS.selS=GS.measures[GS.selM].steps.length-1}
    renderGuitarSuite();
  }else if(e.key==='ArrowDown'){
    e.preventDefault();
    const maxStr=gsIsBassTrack()?3:5;
    GS.selStr=Math.min(maxStr,GS.selStr+1);
    renderGuitarSuite();
  }else if(e.key==='ArrowUp'){
    e.preventDefault();
    GS.selStr=Math.max(0,GS.selStr-1);
    renderGuitarSuite();
  }else if(e.key==='Delete'||e.key==='Backspace'){
    e.preventDefault();
    gsClearSelectedStep();
  }else if(e.key==='x'||e.key==='X'){
    e.preventDefault();
    gsToggleArticulation('x');
  }else if(/^[0-9]$/.test(e.key)){
    e.preventDefault();
    clearTimeout(appState.gsDigitTimeout);
    const candidate=appState.gsDigitBuffer+e.key;
    const num=parseInt(candidate,10);
    const finalFret=(num<=24)?num:parseInt(e.key,10);
    appState.gsDigitBuffer=String(finalFret);
    appState.gsDigitTimeout=setTimeout(()=>{appState.gsDigitBuffer=''},420);

    const step=m.steps[GS.selS];
    if(step){
      step.frets[GS.selStr]=finalFret;
      gsAuditionSingleNote(GS.selStr,finalFret);
      renderGuitarSuite();
    }
  }
});

export function gsSaveToBrowser(){
  try{
    localStorage.setItem('wikiGuitarSuiteTab',JSON.stringify({
      title:GS.title,inst:GS.inst,bpm:S.bpm,tuning:S.tuning,tracks:GS.tracks
    }));
    showToast('💾 Tablatura multipista guardada en el navegador');
  }catch(e){
    showToast('No se pudo guardar en el navegador');
  }
}

export function gsExportTabFile(){
  const payload={
    app:'WikiMusical_GuitarSuite',
    title:GS.title,
    inst:GS.inst,
    bpm:S.bpm,
    tuning:S.tuning,
    tracks:GS.tracks,
    measures:GS.measures
  };
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=(GS.title||'tablatura').replace(/\s+/g,'_')+'.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast('📥 Tablatura descargada (.json)');
}

export function gsImportTabFile(e){
  const file=e.target.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=evt=>{
    try{
      const data=JSON.parse(evt.target.result);
      if(data.tracks&&Array.isArray(data.tracks)){
        GS.title=data.title||'Tablatura Cargada';
        GS.tracks=data.tracks;
        GS.activeTrackIdx=0;
        GS.inst=GS.tracks[0]?.inst||'clean';
        if(data.bpm)S.bpm=data.bpm;
        if(data.tuning&&TUN[data.tuning])S.tuning=data.tuning;
        GS.selM=0;GS.selS=0;GS.selStr=0;
        if($('gs-title-in'))$('gs-title-in').value=GS.title;
        renderAllViews();
        showToast(`📂 Tablatura "${GS.title}" cargada con éxito`);
      }else if(data.measures&&Array.isArray(data.measures)){
        GS.title=data.title||'Tablatura Cargada';
        GS.measures=data.measures;
        GS.selM=0;GS.selS=0;GS.selStr=0;
        renderAllViews();
        showToast(`📂 Tablatura "${GS.title}" cargada con éxito`);
      }else{
        showToast('El archivo no contiene una tablatura válida');
      }
    }catch(err){
      showToast('Error al leer el archivo de tablatura');
    }
  };
  reader.readAsText(file);
}

export function gsExportPDF(){
  mkPrint();
  window.print();
}

export function gsSendModularPrompt(){
  const inp=$('gs-llm-input');
  const txt=(inp?inp.value:'').trim();
  if(!txt)return;
  const box=$('gs-llm-messages');
  box.innerHTML+=`<div class="chat-msg user">${txt.replace(/</g,'&lt;')}</div>`;
  inp.value='';
  const typingId='gs_typing_'+Date.now();
  box.innerHTML+=`<div class="chat-msg ai" id="${typingId}">Analizando canal y compases en Guitar Suite...</div>`;
  scrollChatToBottom(box);

  setTimeout(async()=>{
    const result=await executeGuitarSuiteIntelligence(txt);
    const el=$(typingId);
    if(el)el.innerHTML=result.htmlReply;
    scrollChatToBottom(box);
  },260);
}
