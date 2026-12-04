import { parseMusicalPromptIntent, searchMusicalBooksRAG } from '../ai/copilot-rag.js';
import { GS, createBlankMeasure, gsGetTrackTuningMidis, gsIsBassTrack } from './engine.js';
import { S, cn, nn } from '../../core/state.js';
import { SC, showToast } from '../../core/constants.js';
import { voice } from '../dictionary/voicings.js';
import { renderGuitarSuite } from './lyrics.js';

export async function executeGuitarSuiteIntelligence(promptText){
  const clean=promptText.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const rag=searchMusicalBooksRAG(promptText);
  const intent=parseMusicalPromptIntent(promptText);

  // Pista (canal)
  const chM=clean.match(/\b(?:canal|pista|track)\s*(\d{1,2})\b/);
  const trIdx=Math.max(0,(chM?parseInt(chM[1],10):1)-1);
  if(!GS.tracks[trIdx]){
    return{htmlReply:`⚠️ No existe la Pista ${trIdx+1}. Tienes ${GS.tracks.length} pista(s). Usa "＋ Añadir Pista" o trae el Árbol con 🌳.`};
  }
  const track=GS.tracks[trIdx];

  // Compases: "compas 4", "compases 1 y 2", "compas 2 al 4"
  let measIdx=[];
  const mM=clean.match(/\bcompas(?:es)?\s*(\d{1,3})(?:\s*(?:y|,|al|a|-)\s*(\d{1,3}))?/);
  if(mM){
    const a=parseInt(mM[1],10),b=mM[2]?parseInt(mM[2],10):a;
    if(/\b(al|a|-)\b/.test(clean.slice(clean.indexOf(mM[0]))) && mM[2]){
      for(let i=Math.min(a,b);i<=Math.max(a,b);i++)measIdx.push(i-1);
    }else{measIdx=[a-1];if(mM[2])measIdx.push(b-1)}
  }else measIdx=[GS.selM];
  measIdx=[...new Set(measIdx)].filter(i=>i>=0);
  if(!measIdx.length)measIdx=[GS.selM];
  const maxIdx=Math.max(...measIdx);
  if(maxIdx>=track.measures.length){
    GS.tracks.forEach(t=>{while(t.measures.length<=maxIdx)t.measures.push(createBlankMeasure(8,0.5))});
  }

  // Tipo de contenido
  let kind='arp';
  if(/solo|melod|lead|linea/.test(clean))kind='solo';
  if(/bajo|caminante|walking/.test(clean)||gsIsBassTrack(track))kind='bass';
  if(/arpeg/.test(clean))kind=gsIsBassTrack(track)?'bass':'arp';
  if(/acorde|rasgueo|strum/.test(clean))kind='chords';
  const erase=/elimin|borra|quita|limpia/.test(clean);

  const isBass=gsIsBassTrack(track);
  const tu=gsGetTrackTuningMidis(track);
  const n=tu.length;
  const rootPc=S.root;
  const scale=(SC[S.mode]||SC.m).map(x=>(rootPc+x)%12);
  const domPcs=[rootPc,(rootPc+7)%12,(rootPc+(S.mode==='M'?4:3))%12];
  const oscuro=/oscur|disonan|tens/.test(clean);

  // Busca (cuerda, traste) para un pitch class cerca de un traste objetivo
  const place=(pc,strTop,near)=>{
    const open=tu[n-1-strTop];
    let best=null;
    for(let f=0;f<=14;f++){
      if((open+f)%12===pc){
        if(best===null||Math.abs(f-near)<Math.abs(best-near))best=f;
      }
    }
    return best;
  };

  measIdx.forEach((mi,k)=>{
    const m=track.measures[mi];
    const keepLyric=m.lyric;
    const fresh=createBlankMeasure(8,0.5,keepLyric);
    if(!erase){
      if(kind==='solo'){
        // frase de 8 notas por la escala, enfatizando notas dominantes
        let idx=Math.floor(Math.random()*scale.length);
        for(let s=0;s<8;s++){
          const downbeat=(s%4===0);
          const pc=downbeat?domPcs[Math.floor(Math.random()*domPcs.length)]:scale[idx%scale.length];
          const strTop=isBass?1+(s%2):(s<4?1:0);
          const f=place(pc,Math.min(strTop,n-1),isBass?3:(oscuro?5:7));
          if(f!==null)fresh.steps[s].frets[Math.min(strTop,n-1)]=f;
          idx+=Math.random()<0.5?1:-1;if(idx<0)idx=scale.length-1;
        }
      }else if(kind==='bass'){
        const walk=[rootPc,(rootPc+(S.mode==='M'?4:3))%12,(rootPc+7)%12,scale[(k+5)%scale.length]];
        [0,2,4,6].forEach((s,i)=>{
          const strTop=n-1-(i%2===0?1:0);
          const f=place(walk[i%walk.length],Math.max(0,Math.min(n-1,strTop)),3);
          if(f!==null)fresh.steps[s].frets[Math.max(0,Math.min(n-1,strTop))]=f;
        });
      }else if(kind==='chords'){
        const ch={r:rootPc,t:S.mode==='M'?'':'m',slash:null};
        const v=voice(ch);
        if(v&&!isBass){
          fresh.steps[0].chord=cn(ch);
          [0,2,4,6].forEach(s=>{for(let i=0;i<6;i++)fresh.steps[s].frets[i]=(v[5-i]>=0?v[5-i]:null)});
        }
      }else{
        // arpegio con acordes del tono
        const tri=[rootPc,(rootPc+(S.mode==='M'?4:3))%12,(rootPc+7)%12,(rootPc+(oscuro?11:10))%12];
        const order=[0,1,2,3,2,1,2,1];
        for(let s=0;s<8;s++){
          const strTop=Math.min(n-1,[3,2,1,0,1,2,1,2][s]);
          const f=place(tri[order[s]%tri.length],strTop,5);
          if(f!==null)fresh.steps[s].frets[strTop]=f;
        }
      }
    }
    track.measures[mi]=fresh;
  });

  GS.activeTrackIdx=trIdx;
  GS.selM=measIdx[0];GS.selS=0;
  renderGuitarSuite();
  const kindLbl={solo:'solo de guitarra',bass:'línea de bajo',chords:'rasgueo de acordes',arp:'arpegio'}[kind];
  showToast(`🎼 Pista ${trIdx+1} · compás(es) ${measIdx.map(i=>i+1).join(', ')} actualizado(s)`);
  return{htmlReply:`🎼 <b>${erase?'Compases limpiados':'Generé '+kindLbl}</b> en la <b>Pista ${trIdx+1}</b>, compás(es) <b>${measIdx.map(i=>i+1).join(', ')}</b> (${nn(rootPc)}${S.mode==='M'?' mayor':' menor'}).
    <div style="margin-top:6px;font-size:11.5px;color:var(--m);border-left:2px solid var(--a);padding-left:8px">📖 <b>${rag.bookTitle}:</b> <i>"${rag.excerpt}"</i></div>`};
}
