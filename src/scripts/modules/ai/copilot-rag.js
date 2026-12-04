import { $, RHYTHM_NAMES, TUN, showToast } from '../../core/constants.js';
import { R, S, appState, cn, nn } from '../../core/state.js';
import { SECTION_FAMILIES, getNextSuggestedSectionName, normalizeSectionName, parseSectionName } from '../../core/sections.js';
import { renderAllViews, setCustomTs } from '../../core/helpers.js';
import { buildClosedLoopObject, pushTreeUndo } from '../tree/undo-random.js';
import { autoArrangeAllLoops, getActiveLoop, getLoopSelectedChain } from '../tree/engine.js';
import { gsSyncFromProgressionTree } from '../guitar-suite/lyrics.js';
import { RH, RH_BASS_TU, rhBassAt, rhBuildShell, rhChordPcs, rhCompatPositions, rhKeyLabel, rhLayout, rhNeck, rhSavePrefs, rhScalePcs, rhState, rhSyncToggles, rt } from '../rehearsal/rehearsal.js';
import { ctx, tone } from '../../audio/engine.js';
import { audition, buildPlaybackTimeline, startEngine, stopPlayback } from '../tree/playback.js';
import { gSvg, pSvg, voice } from '../dictionary/voicings.js';
import { ACADEMY_LESSONS } from '../academy/academy.js';
import { GS } from '../guitar-suite/engine.js';

const DEFAULT_MUSIC_BOOKS=[
  {
    id:'book_1',
    title:'1. Tratado de Progresiones de 8 Acordes y Círculos Armónicos',
    content:`Cuando se construye un coro o estrofa extensa de 8 acordes en 4/4, la progresión debe dividirse en dos semifrases de 4 compases: la primera plantea una semicadencia en el quinto grado (V7) o relativo mayor (bIIImaj7), y la segunda resuelve mediante el círculo de quintas (iv7 -> bVII7 -> bIIImaj7 -> bVImaj7 -> iim7b5 -> V7b9 -> im). En arpegio continuo, usar novenas añadidas (m9, maj7#11) mantiene una nota pedal común en las cuerdas agudas.`
  },
  {
    id:'book_2',
    title:'2. Manual de Armonía de Bolero, Lamento y Dominantes Secundarios',
    content:`El bolero clásico y el lamento menor utilizan el cliché de línea cromática en el bajo: Tónica menor (im), Tónica con séptima menor en el bajo (im/bVII), acorde disminuido de paso (bVIIdim7 o #ivdim7) y Dominante con sexta menor o novena bemol (V7b13, V7b9). Para abrir el coro con dramatismo, se emplea la dominante secundaria V7/iv (I7 mayor) que empuja con fuerza hacia el cuarto grado menor (ivm6).`
  },
  {
    id:'book_3',
    title:'3. Armonía Oscura, Disonancia Modal y Tensión Cinematográfica',
    content:`Para lograr un sonido oscuro, melancólico o disonante, se combinan préstamos del modo Frigio (acorde bIImaj7 a medio tono de la tónica) y el acorde de sexto grado con oncena sostenida (bVImaj7#11). Si el final de un verso suena predecible, sustituir los últimos 2 acordes por el par semidisminuido y dominante alterado (iim7b5 -> V7b9 o bII7 sustituto tritonal -> V7b13) genera una tensión profunda e hipnótica.`
  },
  {
    id:'book_4',
    title:'4. Diseño de Coros Luminosos, Épicos y Contraste Emocional',
    content:`Un coro memorable necesita contraste frente al verso. Si el verso inicia en la tónica menor (i), el coro debe despegar en el relativo mayor (bIIImaj7), en el sexto grado (bVImaj7) o en el subdominante (iv9). El préstamo modal del cuarto grado mayor (IV) al cuarto grado menor con sexta (ivm6) produce una nostalgia inmediata antes de resolver a la tónica.`
  },
  {
    id:'book_5',
    title:'5. Armonía Jazz Nocturno, Neo-Soul y Voicings Extendidos',
    content:`En progresiones de jazz nocturno y balada sofisticada se evitan las tríadas simples: cada grado se extiende a séptimas y novenas (im9 -> iv9 -> bVII9 -> bIIImaj9 -> vim7b5 -> iim7b5 -> V7b13 -> im6). Los acordes con bajo invertido (slash chords) permiten que el bajo camine por grados conjuntos mientras los arpegios superiores flotan.`
  },
  {
    id:'book_6',
    title:'6. Texturas de Arpegio Abierto y Polirritmia en 4/4 y 3/4',
    content:`En patrones de arpegio continuo (16v o arpegio bolero), intercalar acordes suspendidos (sus2, sus4, 7sus4) crea espacios donde la melodía vocal respira sin chocar con la tercera del acorde. En compás de 3/4 (vals), el bajo marca el tiempo 1 mientras las cuerdas agudas responden en los tiempos 2 y 3.`
  }
];

export const AI_BRAIN={
  useOllama:false,
  books:[]
};

export function loadBooksFromStorage(){
  try{
    const saved=JSON.parse(localStorage.getItem('wikiMusicalBooks')||'null');
    if(saved&&Array.isArray(saved)&&saved.length){
      AI_BRAIN.books=saved;
    }else{
      AI_BRAIN.books=JSON.parse(JSON.stringify(DEFAULT_MUSIC_BOOKS));
    }
  }catch(e){
    AI_BRAIN.books=JSON.parse(JSON.stringify(DEFAULT_MUSIC_BOOKS));
  }
  updateKbBadge();
}

export function saveBooksToStorage(){
  try{localStorage.setItem('wikiMusicalBooks',JSON.stringify(AI_BRAIN.books))}catch(e){}
  updateKbBadge();
}

export function updateKbBadge(){
  if($('kb-count-badge'))$('kb-count-badge').textContent=AI_BRAIN.books.length;
}

export function updateAiEngineBadge(){
  const el=$('ai-engine-status');
  if(!el)return;
  el.textContent=AI_BRAIN.useOllama?'Híbrido (Ollama + Libros)':'Teoría + Libros Integrados';
}

export function openKnowledgeLibraryModal(){
  renderKnowledgeBooksList();
  $('knowledge-library-modal').hidden=false;
}

export function closeKnowledgeLibraryModal(){
  $('knowledge-library-modal').hidden=true;
}

export function toggleAddManualBookBox(){
  const b=$('kb-manual-box');
  if(b)b.hidden=!b.hidden;
}

export function saveManualBookToLibrary(){
  const title=($('kb-book-title').value||'').trim()||`Apunte Musical ${AI_BRAIN.books.length+1}`;
  const content=($('kb-book-content').value||'').trim();
  if(!content){
    showToast('Escribe o pega algún contenido para el libro');
    return;
  }
  AI_BRAIN.books.unshift({id:'bk_'+Date.now(),title,content});
  $('kb-book-title').value='';
  $('kb-book-content').value='';
  $('kb-manual-box').hidden=true;
  saveBooksToStorage();
  renderKnowledgeBooksList();
  showToast(`📚 "${title}" agregado a la biblioteca del Maestro IA`);
}

export function importBooksFromFiles(e){
  const files=Array.from(e.target.files||[]);
  if(!files.length)return;
  let loadedCount=0;
  files.forEach(file=>{
    const reader=new FileReader();
    reader.onload=evt=>{
      const txt=(evt.target.result||'').trim();
      if(txt){
        AI_BRAIN.books.unshift({
          id:'bk_'+Date.now()+'_'+Math.random().toString(36).slice(2,6),
          title:file.name.replace(/\.(txt|md|json)$/i,''),
          content:txt.slice(0,65000) // Store up to 65KB per book in localStorage
        });
        loadedCount++;
        saveBooksToStorage();
        renderKnowledgeBooksList();
        showToast(`📚 ${loadedCount} libro(s) integrados al Maestro Musical`);
      }
    };
    reader.readAsText(file);
  });
}

export function deleteBookFromLibrary(id){
  AI_BRAIN.books=AI_BRAIN.books.filter(b=>b.id!==id);
  saveBooksToStorage();
  renderKnowledgeBooksList();
}

export function exportKnowledgeLibrary(){
  const blob=new Blob([JSON.stringify(AI_BRAIN.books,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='biblioteca_musical_ia.json';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
}

export function renderKnowledgeBooksList(){
  const list=$('kb-books-list');
  if(!list)return;
  list.innerHTML=AI_BRAIN.books.map(b=>`
    <div style="background:var(--p2);border:1px solid var(--brd);border-radius:8px;padding:10px 12px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
      <div style="flex:1">
        <div style="font-weight:800;color:var(--a);font-size:13px">📖 ${b.title.replace(/</g,'&lt;')}</div>
        <div class="m" style="font-size:11.5px;margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${b.content.replace(/</g,'&lt;')}</div>
      </div>
      <button class="b ghost" style="color:var(--r);padding:2px 7px" onclick="deleteBookFromLibrary('${b.id}')" title="Quitar libro">✕</button>
    </div>
  `).join('');
}

export function searchMusicalBooksRAG(promptText){
  const clean=promptText.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  const words=clean.split(/[^a-z0-9#]+/).filter(w=>w.length>=3);
  let bestBook=AI_BRAIN.books[0]||DEFAULT_MUSIC_BOOKS[0];
  let bestExcerpt=bestBook.content;
  let bestScore=-1;

  AI_BRAIN.books.forEach(book=>{
    const paragraphs=book.content.split(/\n+|\.\s+/);
    paragraphs.forEach(par=>{
      if(par.trim().length<25)return;
      const normPar=par.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
      let score=0;
      words.forEach(w=>{if(normPar.includes(w))score+=2});
      if(clean.includes('8')&&normPar.includes('8'))score+=5;
      if(clean.includes('coro')&&normPar.includes('coro'))score+=4;
      if(clean.includes('arpeg')&&normPar.includes('arpeg'))score+=4;
      if(clean.includes('dominant')&&normPar.includes('dominant'))score+=5;
      if((clean.includes('oscur')||clean.includes('disonan'))&&(normPar.includes('oscur')||normPar.includes('frigio')||normPar.includes('disonan')))score+=5;
      if((clean.includes('ultim')||clean.includes('final')||clean.includes('cambi'))&&(normPar.includes('ultim')||normPar.includes('sustit')))score+=5;
      if(score>bestScore){
        bestScore=score;
        bestBook=book;
        bestExcerpt=par.trim();
      }
    });
  });

  return{bookTitle:bestBook.title,excerpt:bestExcerpt};
}

export function getNextAvailableFamilySection(familyName,channelNum=1){
  let maxN=0;
  S.loops.forEach(l=>{
    const p=parseSectionName(l.name);
    const lCh=l.channel||1;
    if(p.family.toLowerCase()===familyName.toLowerCase()&&(lCh===channelNum||channelNum===1)){
      if(p.num>maxN)maxN=p.num;
    }
  });
  return `${familyName} ${maxN+1}`;
}

export function parseMusicalPromptIntent(promptText){
  const raw=promptText.toLowerCase();
  const clean=raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"");

  // 0. Detect Target Channel / Track ("canal 2", "pista 2", "track 2", "segundo instrumento")
  let channelNum=1,channelSpecified=false;
  const chMatch=clean.match(/\b(canal|pista|track|instrumento)\s*(\d{1,2})\b/);
  if(chMatch){
    channelNum=Math.max(1,Math.min(8,parseInt(chMatch[2],10)));
    channelSpecified=true;
  }else if(/\b(segundo\s+canal|segunda\s+pista|segundo\s+instrumento)\b/.test(clean)){
    channelNum=2;channelSpecified=true;
  }else if(/\b(tercer\s+canal|tercera\s+pista|tercer\s+instrumento)\b/.test(clean)){
    channelNum=3;channelSpecified=true;
  }

  // 1. Detect Time Signature (4/4, 3/4, 5/4, 6/8)
  let tsNum=S.ts||4,tsDen=S.tsDen||4,tsChanged=false;
  const tsMatch=clean.match(/\b(\d{1,2})\s*[\/\-]\s*(4|8)\b/);
  if(tsMatch){
    tsNum=Math.max(1,Math.min(12,parseInt(tsMatch[1],10)));
    tsDen=parseInt(tsMatch[2],10);
    tsChanged=true;
  }else if(/\bvals\b/.test(clean)){
    tsNum=3;tsDen=4;tsChanged=true;
  }

  // 2. Detect Number of Chords requested (e.g. "8 acordes", "6 acordes", "4 acordes")
  let chordCount=4;
  const countMatch=clean.match(/\b(\d{1,2})\s*(acordes|pasos)\b/);
  const wordNums={dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,diez:10,doce:12};
  if(countMatch){
    chordCount=Math.max(2,Math.min(12,parseInt(countMatch[1],10)));
  }else{
    for(const [w,val] of Object.entries(wordNums)){
      if(new RegExp(`\\b${w}\\s+(acordes|pasos)\\b`).test(clean)){chordCount=val;break}
    }
  }

  // 3. Detect Section Family & Explicit vs Automatic Numbering
  // If user says "genera un coro" -> auto-picks next available Coro (Coro 1, Coro 2...)
  // If user says "genera un verso" -> auto-picks next available Verso (Verso 1, Verso 2, Verso 3...)
  // If user says "genera un verso 1 para el canal 2" -> keeps "Verso 1" explicitly!
  let sectionFamily=null,explicitSecNum=null,sectionName=null;
  for(const fam of SECTION_FAMILIES){
    const famClean=fam.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    const m=clean.match(new RegExp(`\\b${famClean}(?:\\s+(\\d+))?\\b`));
    if(m){
      sectionFamily=fam;
      if(m[1]){
        explicitSecNum=parseInt(m[1],10);
        sectionName=`${fam} ${explicitSecNum}`;
      }else{
        sectionName=getNextAvailableFamilySection(fam,channelNum);
      }
      break;
    }
  }

  // 4. Detect Rhythm Style (arpegio, bolero, rasgueo, up & down, balada, bajo)
  let rhythm='arp16',rhythmSpecified=false;
  if(/bolero/.test(clean)){rhythm='bolero';rhythmSpecified=true}
  else if(/arpeg/.test(clean)){rhythm='arp16';rhythmSpecified=true}
  else if(/up|down|ritmic/.test(clean)){rhythm='updown';rhythmSpecified=true}
  else if(/rasgueo|strum/.test(clean)){rhythm='strum';rhythmSpecified=true}
  else if(/balada|piano/.test(clean)){rhythm='ballad';rhythmSpecified=true}
  else if(/bajo|caminante|walking/.test(clean)){rhythm='bassline';rhythmSpecified=true}

  // 5. Detect Instrument
  let inst=channelNum===2?'clean':(channelNum>=3?'strings':'nylon');
  if(/nylon|requinto|acustic/.test(clean))inst='nylon';
  else if(/acero|steel/.test(clean))inst='steel';
  else if(/limpi|clean|electric/.test(clean))inst='clean';
  else if(/chorus|12/.test(clean))inst='chorus';
  else if(/drive|distor|rock|pesad/.test(clean))inst='drive';
  else if(/piano|rhodes|teclad/.test(clean))inst='epiano';
  else if(/cuerda|string|orquest/.test(clean))inst='strings';
  else if(/ocarina|flauta/.test(clean))inst='ocarina';
  else if(/\bbajo\b/.test(clean))inst='bass';

  // 6. Detect Key / Root Note & Mode if specified (e.g., "en Mi menor", "en Do mayor", "en Sim")
  let rootPitch=S.root,mode=S.mode,keySpecified=false;
  const noteTokens=[
    {re:/\b(do\s*#|do\s*sostenido|reb|c#|db)\s*(menor|mayor|m)?\b/,p:1},
    {re:/\b(re\s*#|re\s*sostenido|mib|d#|eb)\s*(menor|mayor|m)?\b/,p:3},
    {re:/\b(fa\s*#|fa\s*sostenido|solb|f#|gb)\s*(menor|mayor|m)?\b/,p:6},
    {re:/\b(sol\s*#|sol\s*sostenido|lab|g#|ab)\s*(menor|mayor|m)?\b/,p:8},
    {re:/\b(la\s*#|la\s*sostenido|sib|a#|bb)\s*(menor|mayor|m)?\b/,p:10},
    {re:/\b(do|c)\s*(menor|mayor)\b|\b(cm)\b/,p:0},
    {re:/\b(re|d)\s*(menor|mayor)\b|\b(dm|rem)\b/,p:2},
    {re:/\b(mi|e)\s*(menor|mayor)\b|\b(em|mim)\b/,p:4},
    {re:/\b(fa|f)\s*(menor|mayor)\b|\b(fm|fam)\b/,p:5},
    {re:/\b(sol|g)\s*(menor|mayor)\b|\b(gm|solm)\b/,p:7},
    {re:/\b(la|a)\s*(menor|mayor)\b|\b(am|lam)\b/,p:9},
    {re:/\b(si|b)\s*(menor|mayor)\b|\b(bm|sim)\b/,p:11}
  ];
  for(const nt of noteTokens){
    const m=clean.match(nt.re);
    if(m){
      rootPitch=nt.p;
      keySpecified=true;
      if(m[0].includes('mayor'))mode='M';
      else if(m[0].includes('menor')||m[0].endsWith('m'))mode='m';
      break;
    }
  }
  if(!keySpecified){
    if(/\bmayor\b/.test(clean))mode='M';
    else if(/\bmenor\b/.test(clean))mode='m';
  }

  // 7. Detect Mood / Harmonic Flavor
  let mood='melancolico';
  if(/oscur|disonan|tens|frigi|misteri|teatral/.test(clean))mood='oscuro';
  else if(/bolero|trist|desgarr|lament|llor/.test(clean))mood='bolero';
  else if(/jazz|nocturn|novena|septima|sofistic/.test(clean))mood='jazz';
  else if(/alegre|luminos|abiert|esperanz|pop|epico/.test(clean))mood='luminoso';

  // 8. Detect if user wants to EDIT specific chords of an existing section (e.g. "en el verso 2 no me gusta como suenan los ultimos 2 acordes")
  const isEditEnd=/(cambi|modific|no me gusta|otra combinacion|reemplaz|sustituy).*(ultim|final|acord)|ultim\w*\s+(\d+|dos|tres)?\s*acordes/.test(clean);
  let editCount=2;
  const edMatch=clean.match(/ultim\w*\s+(\d+)\s*acordes/);
  if(edMatch)editCount=Math.max(1,Math.min(4,parseInt(edMatch[1],10)));
  else if(/ultimo acorde/.test(clean))editCount=1;
  else if(/ultimos tres|ultimos 3/.test(clean))editCount=3;

  return{
    channelNum,channelSpecified,
    tsNum,tsDen,tsChanged,
    chordCount,
    sectionFamily,explicitSecNum,sectionName,
    rhythm,rhythmSpecified,inst,
    rootPitch,mode,keySpecified,
    mood,
    isEditEnd,editCount
  };
}

export function generateTheoryProgressionSpecs(intent){
  const {chordCount,sectionName,mode,mood}=intent;
  const isChorus=sectionName&&sectionName.toLowerCase().startsWith('coro');

  // Master 8-chord harmonic palettes (can be sliced or extended to any N)
  const PALETTES={
    melancolico_coro:[
      {deg:3,t:'maj7',slash:null,label:'bIIImaj7 (Apertura Relativo)'},
      {deg:10,t:'7',slash:null,label:'bVII7 (Dominante del Relativo)'},
      {deg:5,t:'m9',slash:null,label:'iv9 (Subdominante Profundo)'},
      {deg:8,t:'maj7',slash:null,label:'bVImaj7 (Sexto Grado Lírico)'},
      {deg:0,t:'m9',slash:null,label:'im9 (Retorno Interior)'},
      {deg:0,t:'m',slash:10,label:'im/bVII (Bajo Descendente)'},
      {deg:2,t:'m7b5',slash:null,label:'iim7b5 (Semidisminuido)'},
      {deg:7,t:'7b9',slash:null,label:'V7(b9) (Dominante Tenso)'}
    ],
    melancolico_verso:[
      {deg:0,t:'m9',slash:null,label:'im9 (Tónica con 9na)'},
      {deg:8,t:'maj7',slash:null,label:'bVImaj7 (Contrapunto)'},
      {deg:5,t:'m7',slash:null,label:'iv7 (Subdominante)'},
      {deg:7,t:'7sus4',slash:null,label:'V7sus4 (Suspensión)'},
      {deg:0,t:'m',slash:3,label:'im/bIII (Primera Inversión)'},
      {deg:5,t:'m6',slash:null,label:'ivm6 (Subdominante Dórico)'},
      {deg:2,t:'m7b5',slash:null,label:'iim7b5 (Preparación II)'},
      {deg:7,t:'7b13',slash:null,label:'V7(b13) (Resolución)'}
    ],
    oscuro:[
      {deg:0,t:'m',slash:null,label:'im (Tónica Oscura)'},
      {deg:1,t:'maj7',slash:null,label:'bIImaj7 (Intercambio Frigio)'},
      {deg:8,t:'maj7',slash:null,label:'bVImaj7 (Tensión Abierta)'},
      {deg:7,t:'7b9',slash:null,label:'V7(b9) (Dominante Alterado)'},
      {deg:0,t:'madd9',slash:null,label:'im(add9) (Pedal Disonante)'},
      {deg:6,t:'dim7',slash:null,label:'#iv°7 (Disminuido Cromático)'},
      {deg:5,t:'m6',slash:null,label:'ivm6 (Clímax Trágico)'},
      {deg:7,t:'7b13',slash:null,label:'V7(b13) (Cierre al Abismo)'}
    ],
    bolero:[
      {deg:0,t:'m',slash:null,label:'im (Tónica Bolero)'},
      {deg:0,t:'m',slash:10,label:'im/bVII (Lamento Paso 2)'},
      {deg:8,t:'dim7',slash:null,label:'bVI°7 (Disminuido de Paso)'},
      {deg:7,t:'7b13',slash:null,label:'V7(b13) (Semicadencia)'},
      {deg:0,t:'7',slash:4,label:'I7/3ra (Dominante hacia el iv)'},
      {deg:5,t:'m6',slash:null,label:'ivm6 (Desgarro Romántico)'},
      {deg:2,t:'m7b5',slash:null,label:'iim7b5 (Segundo Grado)'},
      {deg:7,t:'7b9',slash:null,label:'V7(b9) (Dominante Clásico)'}
    ],
    jazz:[
      {deg:0,t:'m9',slash:null,label:'im9 (Tónica Jazz)'},
      {deg:5,t:'m9',slash:null,label:'iv9 (Cuarto Grado)'},
      {deg:10,t:'9',slash:null,label:'bVII9 (Backdoor Dom)'},
      {deg:3,t:'maj9',slash:null,label:'bIIImaj9 (Relativo Mayor)'},
      {deg:8,t:'maj7',slash:null,label:'bVImaj7 (Sexto Grado)'},
      {deg:9,t:'m7b5',slash:null,label:'vim7b5 (Descenso Modal)'},
      {deg:2,t:'m7b5',slash:null,label:'iim7b5 (II Menor)'},
      {deg:7,t:'7b13',slash:null,label:'V7(b13) (Dominante Alterado)'}
    ],
    luminoso:[
      {deg:0,t:'maj7',slash:null,label:'Imaj7 (Tónica Luminosa)'},
      {deg:7,t:'',slash:11,label:'V/3ra (Bajo en Sensible)'},
      {deg:9,t:'m7',slash:null,label:'vi7 (Relativo Menor)'},
      {deg:4,t:'m7',slash:null,label:'iii7 (Mediante Suave)'},
      {deg:5,t:'maj7',slash:null,label:'IVmaj7 (Subdominante)'},
      {deg:5,t:'m6',slash:null,label:'ivm6 (Préstamo Nostálgico)'},
      {deg:2,t:'m7',slash:null,label:'ii7 (Pre-Dominante)'},
      {deg:7,t:'7sus4',slash:null,label:'V7sus4 (Dominante Abierto)'}
    ]
  };

  let baseKey=mood;
  if(mood==='melancolico')baseKey=isChorus?'melancolico_coro':'melancolico_verso';
  if(mode==='M'&&mood==='melancolico')baseKey='luminoso';

  const template=PALETTES[baseKey]||PALETTES.melancolico_coro;
  const out=[];
  for(let i=0;i<chordCount;i++){
    out.push({...template[i%template.length],bars:1});
  }
  // Ensure the final chord of any progression is a strong cadential dominant back to root
  if(chordCount>=4){
    out[chordCount-1]={
      deg:7,
      t:(mode==='M'?'7sus4':(mood==='oscuro'||mood==='bolero'?'7b9':'7')),
      slash:null,
      bars:1,
      label:'V7 (Dominante de Cierre)'
    };
  }
  return out;
}

export async function executeMusicalIntelligence(promptText,contextModule='tree'){
  const rag=searchMusicalBooksRAG(promptText);
  const intent=parseMusicalPromptIntent(promptText);

  // Apply Time Signature & Key if requested
  if(intent.tsChanged)setCustomTs(intent.tsNum,intent.tsDen);
  if(intent.keySpecified){
    S.root=intent.rootPitch;
    S.mode=intent.mode;
  }

  // Optional live Ollama fetch if user enabled "Usar Ollama" checkbox
  if(AI_BRAIN.useOllama){
    try{
      const endpoint=($('gs-llm-endpoint')&&$('gs-llm-endpoint').value)||'http://localhost:11434/api/chat';
      const model=($('gs-llm-model')&&$('gs-llm-model').value)||'qwen2.5:7b';
      const sys=`Eres un maestro compositor. Basado en este extracto de libro: "${rag.excerpt}", responde en español breve (2 líneas) dando consejos de teoría musical para: "${promptText}".`;
      const res=await fetch(endpoint,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({model,stream:false,messages:[{role:'system',content:sys},{role:'user',content:promptText}]})
      });
      if(res.ok){
        const data=await res.json();
        intent.ollamaAdvice=data.message?.content||'';
      }
    }catch(e){}
  }

  // CASE A: User asked to EDIT the last N chords of an existing section (e.g. "no me gusta como suenan los ultimos 2 acordes del verso 2")
  if(intent.isEditEnd&&S.loops.length){
    pushTreeUndo();
    let targetLoop=getActiveLoop();
    if(intent.sectionName){
      const found=S.loops.find(l=>normalizeSectionName(l.name).toLowerCase()===intent.sectionName.toLowerCase());
      if(found)targetLoop=found;
    }
    const chain=getLoopSelectedChain(targetLoop);
    const editN=Math.min(intent.editCount,chain.length);

    // Pick fresh alternative cadential chords so every request gives a new musical combination
    const altCadences=[
      [{deg:6,t:'dim7',slash:null,label:'#iv°7 (Tensión Cromática)'},{deg:7,t:'7b9',slash:null,label:'V7(b9) (Dominante Oscuro)'}],
      [{deg:1,t:'maj7',slash:null,label:'bIImaj7 (Sustituto Frigio)'},{deg:7,t:'7b13',slash:null,label:'V7(b13) (Dominante Alterado)'}],
      [{deg:5,t:'m6',slash:null,label:'ivm6 (Subdominante Menor 6)'},{deg:2,t:'m7b5',slash:null,label:'iim7b5 (Semidisminuido)'},{deg:7,t:'7',slash:null,label:'V7'}],
      [{deg:8,t:'maj7',slash:null,label:'bVImaj7'},{deg:10,t:'9',slash:null,label:'bVII9 (Backdoor)'}]
    ];
    const chosenAlt=altCadences[Math.floor(Math.random()*altCadences.length)];
    const changedLabels=[];

    for(let i=0;i<editN;i++){
      const nodeIdx=chain.length-editN+i;
      const node=chain[nodeIdx];
      const spec=chosenAlt[i%chosenAlt.length];
      if(node){
        node.chord={
          r:(S.root+spec.deg+12)%12,
          t:spec.t,
          slash:spec.slash!==null?(S.root+spec.slash+12)%12:null,
          bars:node.chord.bars||1,
          silence:false
        };
        node.label=spec.label;
        changedLabels.push(`${cn(node.chord)} (${spec.label})`);
      }
    }

    appState.activeLoopId=targetLoop.id;
    if(contextModule==='gsuite')gsSyncFromProgressionTree();
    renderAllViews();
    showToast(`✨ Últimos ${editN} acordes de "${targetLoop.name}" actualizados`);

    return{
      htmlReply:`
        🔧 <b>Edición Aplicada en ${targetLoop.name}:</b><br>
        Reemplacé los últimos <b>${editN} acordes</b> por: <code>${changedLabels.join(' ➔ ')}</code>
        <div style="margin-top:6px;font-size:11.5px;color:var(--m);border-left:2px solid var(--a);padding-left:8px">
          📖 <b>Fuente (${rag.bookTitle}):</b> <i>"${rag.excerpt}"</i>
        </div>
      `
    };
  }

  // CASE B: Create a new progression with the exact requested chord count, time signature, rhythm & section
  pushTreeUndo();
  const secName=intent.sectionName||getNextSuggestedSectionName();
  const specs=generateTheoryProgressionSpecs(intent);

  const tsNow=Date.now();
  const newLoop=buildClosedLoopObject(
    'ai_'+tsNow,
    secName,
    S.root,
    specs,
    intent.rhythm,
    intent.inst,
    2,
    0
  );

  S.loops.push(newLoop);
  appState.activeLoopId=newLoop.id;
  appState.treeSelectedNodeId=newLoop.nodes[0].id;
  appState.treeInspectedChord={...newLoop.nodes[0].chord};

  autoArrangeAllLoops();
  if(contextModule==='gsuite'){
    gsSyncFromProgressionTree();
  }
  renderAllViews();

  const chordNamesList=getLoopSelectedChain(newLoop).map(n=>cn(n.chord));
  showToast(`🎼 ${secName} (${specs.length} acordes en ${S.ts}/${S.tsDen}) creado en el lienzo`);

  return{
    htmlReply:`
      🎼 <b>${secName} creado (${specs.length} acordes · ${S.ts}/${S.tsDen} · ${RHYTHM_NAMES[intent.rhythm]}):</b>
      <code>${chordNamesList.join(' ➔ ')}</code>
      ${intent.ollamaAdvice?`<div style="margin-top:5px">${intent.ollamaAdvice}</div>`:''}
      <div style="margin-top:6px;font-size:11.5px;color:var(--m);border-left:2px solid var(--a);padding-left:8px">
        📖 <b>Sustento Teórico (${rag.bookTitle}):</b><br>
        <i>"${rag.excerpt}"</i>
      </div>
    `
  };
}

export function sendAIPrompt(){
  const inputEl=$('ai-chat-input');
  const text=(inputEl?inputEl.value:'').trim();
  if(!text)return;

  appendChatMessage(text.replace(/</g,'&lt;'),'user');
  inputEl.value='';

  const typingId='typing_'+Date.now();
  appendChatMessage('Consultando libros de composición y armando progresión...','ai',typingId);

  setTimeout(async()=>{
    const res=await executeMusicalIntelligence(text,'tree');
    const msgEl=$(typingId);
    if(msgEl)msgEl.innerHTML=res.htmlReply;
    const container=$('ai-chat-history');
    if(container)container.scrollTop=container.scrollHeight;
  },320);
}

export function appendChatMessage(text,sender,id=null){
  const container=$('ai-chat-history');
  const msgDiv=document.createElement('div');
  msgDiv.className=`chat-msg ${sender}`;
  if(id)msgDiv.id=id;
  msgDiv.innerHTML=text;
  container.appendChild(msgDiv);
  container.scrollTop=container.scrollHeight;
}

export function rhToggleSound(){RH.phrSound=!RH.phrSound;rhSavePrefs();const b=$('rh4-snd');if(b){b.classList.toggle('on',RH.phrSound);b.classList.toggle('ghost',!RH.phrSound)}}

export function rhSetScaleType(v){RH.scaleType=v;rhSavePrefs();rh()}

export function rhSetTonic(v){RH.tonicOv=v;rh()}

export function rhSetSrc(v){RH.src=v;RH.phrCtr=0;RH.phrIdx=0;rhSavePrefs();rh()}

export function rhPos(d){RH.pos=Math.max(0,Math.min(12,RH.pos+d));RH.posAuto=false;rhSavePrefs();rh()}

export function rhSetPos(p){RH.pos=p;RH.posAuto=false;rhSavePrefs();rh()}

export function rhToggleAuto(){RH.posAuto=!RH.posAuto;rhSavePrefs();rh()}

export function rhPhrStepBtn(d){
  const P=RH.phr;if(!P||!P.steps.length)return;
  RH.phrIdx=(RH.phrIdx+d+P.steps.length)%P.steps.length;RH.phrCtr=RH.phrIdx+1;
  rhRenderP4();
  const s=P.steps[RH.phrIdx];
  try{ctx();if(appState.ac.state==='suspended')appState.ac.resume();tone(440*2**((TUN[S.tuning][2][s.si]+s.fret-69)/12),appState.ac.currentTime,0.5,'clean',0.12)}catch(e){}
}

export function rhPickNode(i){
  const st=rhState();
  if(!appState.pl){RH.manualIdx=i;rh()}
  const n=st.chain[i];if(n)audition(n.chord);
}

export function rhPickSection(name){
  RH.sel=name;RH.manualIdx=0;RH.phrCtr=0;
  if(RH.loopSec)RH.loopSec=name;
  if(appState.pl){
    const tl=buildPlaybackTimeline(),i=tl.findIndex(x=>x.secName===name);
    if(i>=0){appState.stp=i*S.ts;appState.nt0=appState.ac.currentTime+0.05;window._lastTransitionKey=null}
  }
  rh();
}

export function rhToggleLoopSection(){
  const cur=RH.sel;
  RH.loopSec=RH.loopSec?null:cur;
  if(appState.pl){
    const tl=buildPlaybackTimeline(),i=Math.max(0,tl.findIndex(x=>x.secName===cur));
    appState.stp=i*S.ts;appState.nt0=appState.ac.currentTime+0.05;window._lastTransitionKey=null;
  }
  rh();
}

export function rhTogglePlay(){
  if(appState.pl){stopPlayback();return}
  appState.playingLoopId=null;
  let startBar=0;
  if(RH.sel){
    const tl=buildPlaybackTimeline(),i=tl.findIndex(x=>x.secName===RH.sel);
    if(i>0)startBar=i;
  }
  RH.phrCtr=0;
  startEngine(startBar);
}

export function rh(){
  if(!R.on)return;
  const st=rhState();
  rhSyncToggles();
  $('rbv').textContent=S.bpm;
  $('rh-bpm-range').value=S.bpm;

  if(st.chord){
    $('rhn').innerHTML=`<span>${cn(st.chord)}</span><small>${nn(st.key.t)} ${st.key.mode==='M'?rt('major'):rt('minor')} · ${S.ts}/${S.tsDen||4}${st.loop?' · '+(RHYTHM_NAMES[st.loop.rhythm]||''):''}</small>`;
  }else $('rhn').innerHTML='<span>—</span>';
  $('rhx').textContent=st.nextTxt?`⏭ ${rt('next')}: ${st.nextTxt}`:'';

  $('rhs').innerHTML=st.secs.map(n=>{
    const isCur=n===st.name,playing=isCur&&appState.pl;
    const rep=(isCur&&st.rep)?` · ${rt('lap')} ${st.rep.cur}/${st.rep.total}`:'';
    return `<button class="rh-sec ${isCur?'cur':''} ${playing?'play':''}" onclick="rhPickSection('${n.replace(/'/g,"\\'")}')">${n}${rep}</button>`;
  }).join('')||'';

  // Update Karaoke Teleprompter Bar from Guitar Suite TAB lyrics
  rhUpdateKaraokeDisplay(st);

  if(!st.chain.length){
    $('rhg').classList.add('empty');
    $('rhg').innerHTML=`<div class="rh-empty">${rt('none')}</div>`;
    RH.builtEmpty=true;return;
  }
  if(RH.builtEmpty||!$('rhp-1')){RH.builtEmpty=false;$('rhg').classList.remove('empty');rhBuildShell();rhLayout()}

  if(!RH.hidden[1])rhRenderGrid(1,st,'g');
  if(!RH.hidden[2])rhRenderGrid(2,st,'p');
  rhBuildPhrase(st);
  if(!RH.hidden[3])rhRenderP3(st);
  if(!RH.hidden[4])rhRenderP4();
  if(!appState.pl&&st.chord&&!st.chord.silence){RH.bassPc=(st.chord.slash!==null&&st.chord.slash!==undefined)?st.chord.slash:st.chord.r}
  if(!RH.hidden[5])rhRenderP5(st.chord);
  if(!RH.hidden[6])rhRenderP6(st);
  RH.lastSt=st;
}

export function rhRenderGrid(i,st,kind){
  const el=$('rh'+i+'-grid');if(!el)return;
  const n=Math.max(1,st.chain.length);
  // Fixed single-row format (all chords in the same horizontal row, never alternating to 2x2)
  el.style.gridTemplateColumns=`repeat(${n},minmax(0,1fr))`;
  el.innerHTML=st.chain.map((nd,k)=>`<div class="rh-cell ${k===st.idx?'on':''} ${(k!==st.idx&&nd.id===st.nextId)?'nx':''}" onclick="rhPickNode(${k})">
    <div class="t">${k+1} · ${cn(nd.chord)}</div>
    <div class="sv">${kind==='g'?gSvg(nd.chord):pSvg(nd.chord,0)}</div></div>`).join('');
}

export function rhLegend(items){
  return items.map(x=>`<span><i style="background:${x[0]};${x[2]||''}"></i>${x[1]}</span>`).join('');
}

export function rhRenderP3(st){
  if(!$('rh3-neck'))return;
  const key=st.key,tu=TUN[S.tuning][2];
  const scPcs=rhScalePcs(key);
  const c=(st.chord&&!st.chord.silence)?st.chord:null;
  const cPcs=rhChordPcs(c);
  const compat=rhCompatPositions(c);
  if(RH.posAuto&&compat.length)RH.pos=compat[0];
  const lo=RH.pos,hi=RH.pos+4;
  const chips=[...new Set([...compat,0,3,5,7,9,12])].sort((a,b)=>a-b);
  $('rh3-pos').innerHTML=`<span class="m">${rt('pos')}:</span><button class="b ghost" onclick="rhPos(-1)">◀</button><b class="rh-posv">${RH.pos}</b><button class="b ghost" onclick="rhPos(1)">▶</button>`+
    chips.map(p=>`<button class="b ${p===RH.pos?'on':''}" onclick="rhSetPos(${p})" title="${compat.includes(p)?rt('fit'):''}">${compat.includes(p)?'★ ':''}${p}</button>`).join('')+
    `<button class="b ${RH.posAuto?'green':'ghost'}" onclick="rhToggleAuto()" title="${rt('fit')}">${rt('autoStar')}</button>`+
    `<span class="m" style="margin-left:auto;font-weight:700;color:var(--a)">${rhKeyLabel(key)}</span>`;
  $('rh3-neck').innerHTML=rhNeck({tu,nf:15,g:44,fw:44,win:[lo,hi],dot:(pc,si,f)=>{
    const inS=scPcs.includes(pc),isC=cPcs.includes(pc),inW=f>=lo&&f<=hi;
    if(!inS&&!isC)return null;
    if(!inS)return{fill:'none',stroke:'#46b881',sw:2,dash:1,r:inW?10:5,op:inW?.95:.25,label:inW?nn(pc):'',tc:'currentColor',fs:9};
    const isT=pc===key.t;
    return{fill:isT?'#d89b3c':isC?'#46b881':'#5b8db8',r:inW?(isT?13:11.5):6.5,op:inW?1:.22,label:inW?nn(pc):''};
  }});
  $('rh3-leg').innerHTML=rhLegend([['#d89b3c',rt('legTonic')],['#46b881',rt('legChord')],['#5b8db8',rt('legScale')],['transparent',rt('legOut'),'border:2px dashed #46b881;box-sizing:border-box']]);
}

export function rhBuildPhrase(st){
  const tu=TUN[S.tuning][2];
  const c=(st.chord&&!st.chord.silence)?st.chord:null;
  let steps=[],per=2,reset=true,desc='';
  if(RH.src==='arp'){
    const v=c?voice(c):null;
    const L=v?v.map((f,si)=>f>=0?{si,fret:f,p:(tu[si]+f)%12,midi:tu[si]+f}:null).filter(Boolean):[];
    steps=L.length>1?L.concat(L.slice(1,-1).reverse()):L;
  }else if(RH.src==='scale'){
    const scPcs=rhScalePcs(st.key),lo=RH.pos,hi=RH.pos+4,pts=[];
    tu.forEach((m,si)=>{for(let f=lo;f<=hi;f++){const midi=m+f;if(scPcs.includes(midi%12))pts.push({si,fret:f,midi,p:midi%12})}});
    pts.sort((a,b)=>a.midi-b.midi||a.si-b.si);
    const u=[];pts.forEach(x=>{if(!u.length||u[u.length-1].midi!==x.midi)u.push(x)});
    steps=u.length>1?u.concat(u.slice(1,-1).reverse()):u;
  }else if(ACADEMY_LESSONS[RH.src]){
    per=1;reset=false;desc=rt('phrIn');
    steps=ACADEMY_LESSONS[RH.src].steps.map(s=>{const si=6-s.string;return{si,fret:s.fret,p:(tu[si]+s.fret)%12,midi:tu[si]+s.fret,finger:s.finger,desc:s.desc}});
  }
  RH.phr={steps,per,reset,desc};
  if(!steps.length)RH.phrIdx=0;else RH.phrIdx=RH.phrIdx%steps.length;
}

export function rhRenderP4(){
  const P=RH.phr;if(!P||!$('rh4-neck'))return;
  const tu=TUN[S.tuning][2],L=P.steps.length;
  if(!L){$('rh4-info').innerHTML='';$('rh4-neck').innerHTML='<p class="m" style="margin:auto">—</p>';return}
  const i=RH.phrIdx%L,cu=P.steps[i],nx=P.steps[(i+1)%L];
  const ghost=new Set(P.steps.map(s=>s.si+'|'+s.fret));
  $('rh4-info').innerHTML=`<div class="rh-note">${nn(cu.p)}</div>
    <div class="rh-ninfo"><b>${rt('string')} ${6-cu.si} · ${rt('fret')} ${cu.fret===0?rt('open'):cu.fret}</b>${cu.finger?` · ${rt('finger')} ${cu.finger}`:''}<br><span class="m">${cu.desc||P.desc||''}</span></div>
    <div class="rh-stepbtns"><button class="b ghost" onclick="rhPhrStepBtn(-1)">◀</button>${i+1}/${L}<button class="b ghost" onclick="rhPhrStepBtn(1)">▶</button></div>`;
  $('rh4-neck').innerHTML=rhNeck({tu,nf:15,g:44,fw:44,dot:(pc,si,f)=>{
    const k=si+'|'+f;
    if(si===cu.si&&f===cu.fret)return{fill:'#46b881',stroke:'#fff',sw:3,r:15,label:nn(pc),fs:11};
    if(si===nx.si&&f===nx.fret)return{fill:'rgba(56,189,248,.35)',stroke:'#38bdf8',sw:2.5,dash:1,r:13,label:nn(pc),tc:'#fef08a',fs:10};
    if(ghost.has(k))return{fill:'rgba(216,155,60,.22)',stroke:'rgba(216,155,60,.5)',sw:1,r:8};
    return null;
  }});
  $('rh4-leg').innerHTML=rhLegend([['#46b881','Ahora'],['rgba(56,189,248,.5)','Sigue'],['rgba(216,155,60,.4)','Frase']]);
}

export function rhPhraseBeat(b){
  const P=RH.phr;if(!P||!P.steps.length)return;
  if(b===0&&P.reset)RH.phrCtr=0;
  const bt=(60/S.bpm)*(4/(S.tsDen||4));
  for(let s=0;s<P.per;s++){
    setTimeout(()=>{
      if(!appState.pl||!R.on||!RH.phr||!RH.phr.steps.length)return;
      const Q=RH.phr;
      RH.phrIdx=RH.phrCtr%Q.steps.length;RH.phrCtr++;
      rhRenderP4();
      if(RH.phrSound){
        const st=Q.steps[RH.phrIdx];
        try{tone(440*2**((st.midi-69)/12),appState.ac.currentTime,Math.max(0.12,bt/Q.per*0.9),'clean',0.1)}catch(e){}
      }
    },s*bt*1000/P.per);
  }
}

export function rhRenderP5(c){
  const pc=RH.bassPc;
  if(!$('rh5-note'))return;
  if(pc===null||pc===undefined){$('rh5-note').textContent='—';$('rh5-role').textContent='';$('rh5-neck').innerHTML='';return}
  const el=$('rh5-note');
  el.textContent=nn(pc);
  el.style.animation='none';void el.offsetWidth;el.style.animation='';
  let role='';
  if(c&&!c.silence){
    const base=(c.slash!==null&&c.slash!==undefined)?c.slash:c.r;
    if(pc===base)role=(c.slash!==null&&c.slash!==undefined)?rt('bass'):rt('root');
    else if(pc===(base+7)%12)role=rt('fifth');
  }
  $('rh5-role').textContent=role;
  $('rh5-neck').innerHTML=rhNeck({tu:RH_BASS_TU,nf:12,g:50,fw:56,dot:(p)=>p===pc?{fill:'#d89b3c',r:15,label:nn(p),fs:12,stroke:'#fff',sw:2}:null});
}

export function rhRenderP6(st){
  if(!$('rh6-neck'))return;
  const key=st.key,scPcs=rhScalePcs(key);
  const c=(st.chord&&!st.chord.silence)?st.chord:null,cPcs=rhChordPcs(c);
  $('rh6-cap').textContent=`${rt('scaleOf')} ${rhKeyLabel(key)}`;
  $('rh6-neck').innerHTML=rhNeck({tu:RH_BASS_TU,nf:15,g:50,fw:44,dot:(pc)=>{
    const inS=scPcs.includes(pc),isC=cPcs.includes(pc);
    if(!inS&&!isC)return null;
    if(!inS)return{fill:'none',stroke:'#46b881',sw:2,dash:1,r:10,label:nn(pc),tc:'currentColor',fs:9};
    const isT=pc===key.t;
    return{fill:isT?'#d89b3c':isC?'#46b881':'#5b8db8',r:isT?13:11.5,label:nn(pc)};
  }});
  $('rh6-leg').innerHTML=rhLegend([['#d89b3c',rt('legTonic')],['#46b881',rt('legChord')],['#5b8db8',rt('legScale')]]);
}

export function rhBeat(b,barObj){
  const a0=barObj.activeChords[0];if(!a0)return;
  const pc=rhBassAt(a0.chord,b,a0.rhythm);
  if(pc!==null&&pc!==undefined){
    RH.bassPc=pc;
    if(!RH.hidden[5])rhRenderP5(a0.chord);
  }
  if(!RH.hidden[4])rhPhraseBeat(b);
  if(!RH.hidden.karaoke&&RH.lastSt)rhUpdateKaraokeDisplay(RH.lastSt,b);
}

export function rhUpdateKaraokeDisplay(st,beatInBar=0){
  const kBar=$('rh-karaoke-bar');
  if(!kBar||RH.hidden.karaoke)return;
  const refMeasures=(GS.tracks&&GS.tracks[0]?.measures)||[];
  const lyricsList=refMeasures.map(m=>(m.lyric||'').trim()).filter(Boolean);

  if(!lyricsList.length){
    $('rh-karaoke-now').innerHTML='🎤 <span class="m">Escribe la letra debajo de los compases en <b>Guitar Suite</b> para ver el Karaoke aquí</span>';
    $('rh-karaoke-next').textContent='';
    return;
  }

  const mIdx=(st.idx||0)%refMeasures.length;
  const curLyric=(refMeasures[mIdx]?.lyric||lyricsList[mIdx%lyricsList.length]||'♪ ...');
  const nextLyric=(refMeasures[(mIdx+1)%refMeasures.length]?.lyric||lyricsList[(mIdx+1)%lyricsList.length]||'—');

  // Highlight words progressively across beats (0..S.ts-1)
  const words=curLyric.split(/\s+/);
  const activeWordIdx=appState.pl?Math.min(words.length-1,Math.floor((beatInBar/Math.max(1,S.ts))*words.length)):0;
  $('rh-karaoke-now').innerHTML=words.map((w,wi)=>
    `<span class="${wi<=activeWordIdx?'rh-k-Word-on':''}">${w.replace(/</g,'&lt;')}</span>`
  ).join(' ');
  $('rh-karaoke-next').textContent=`⏭️ Sigue: "${nextLyric}"`;
}
