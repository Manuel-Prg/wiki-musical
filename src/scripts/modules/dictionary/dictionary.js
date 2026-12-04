import { $, NS, SC, TY } from '../../core/constants.js';
import { S, appState, cn, nn } from '../../core/state.js';
import { audition } from '../tree/playback.js';
import { bSvg, gSvg, pSvg, voices } from './voicings.js';

export function onDictSearchInput(query){
  const box=$('dict-search-results');
  if(!box)return;
  const q=(query||'').trim().toLowerCase();

  // Build catalog of all 12 roots + types + slash matches if '/' is typed
  const matches=[];
  const noteMap=[
    {p:0,keys:['c','do']},
    {p:1,keys:['c#','db','do#','reb']},
    {p:2,keys:['d','re']},
    {p:3,keys:['d#','eb','re#','mib']},
    {p:4,keys:['e','mi']},
    {p:5,keys:['f','fa']},
    {p:6,keys:['f#','gb','fa#','solb']},
    {p:7,keys:['g','sol']},
    {p:8,keys:['g#','ab','sol#','lab']},
    {p:9,keys:['a','la']},
    {p:10,keys:['a#','bb','la#','sib']},
    {p:11,keys:['b','si']}
  ];

  if(!q){
    // Show quick popular chords in current key when search is empty
    const defaults=[
      {r:S.root,t:S.mode==='M'?'':'m',slash:null},
      {r:S.root,t:S.mode==='M'?'maj7':'m7',slash:null},
      {r:(S.root+5)%12,t:S.mode==='M'?'maj7':'m7',slash:null},
      {r:(S.root+7)%12,t:'7',slash:null},
      {r:S.root,t:'m',slash:(S.root+10)%12},
      {r:(S.root+8)%12,t:'dim7',slash:null}
    ];
    box.innerHTML=defaults.map(c=>`<button class="b" onclick="selectDictSearchChord(${c.r},'${c.t}',${c.slash})">${cn(c)}</button>`).join('');
    return;
  }

  const parts=q.split('/');
  const mainPart=parts[0].trim();
  const slashPart=parts[1]!==undefined?parts[1].trim():null;

  let targetSlash=null;
  if(slashPart){
    const foundSlash=noteMap.find(nm=>nm.keys.some(k=>k===slashPart||k.startsWith(slashPart)));
    if(foundSlash)targetSlash=foundSlash.p;
  }

  noteMap.forEach(nm=>{
    Object.keys(TY).forEach(tKey=>{
      const labelDo=(NS.do.s[nm.p]+tKey).toLowerCase();
      const labelDoF=(NS.do.f[nm.p]+tKey).toLowerCase();
      const labelC=(NS.c.s[nm.p]+tKey).toLowerCase();
      const labelCF=(NS.c.f[nm.p]+tKey).toLowerCase();
      if(
        labelDo.includes(mainPart)||labelDoF.includes(mainPart)||
        labelC.includes(mainPart)||labelCF.includes(mainPart)
      ){
        const exact=(labelDo===mainPart||labelC===mainPart||labelDoF===mainPart||labelCF===mainPart);
        matches.push({r:nm.p,t:tKey,slash:targetSlash,score:exact?100:50-tKey.length});
      }
    });
  });

  matches.sort((a,b)=>b.score-a.score);
  const top=matches.slice(0,14);

  if(!top.length){
    box.innerHTML=`<span class="m">No se encontraron acordes similares a "${query.replace(/</g,'')}". Prueba ej. Dm, Rem/Do, Sol7, Bm/C.</span>`;
    return;
  }

  box.innerHTML=top.map(c=>`
    <button class="b ${appState.cur.r===c.r&&appState.cur.t===c.t&&appState.cur.slash===c.slash?'on':''}" onclick="selectDictSearchChord(${c.r},'${c.t}',${c.slash})">
      ${cn(c)}
    </button>
  `).join('');
}

export function selectDictSearchChord(r,t,slash){
  appState.cur={r,t,slash:slash!==undefined?slash:null,bars:1,silence:false};
  audition(appState.cur);
  detail();
}

export function rKey(){
  if(!$('roots'))return;
  const nm=NS[S.nt].f.map((x,i)=>i==6?NS[S.nt].s[6]:x);
  $('roots').innerHTML=nm.map((x,i)=>`<button class="b ${i==S.root?'on':''}" onclick="S.root=${i};renderAllViews()">${x}</button>`).join('');
  const modesList=[['M','Mayor'],['m','Menor Natural'],['mharm','Menor Armónica'],['dorian','Dórico']];
  $('modes').innerHTML=modesList.map(([k,label])=>`<button class="b ${S.mode==k?'on':''}" onclick="S.mode='${k}';renderAllViews()">${label}</button>`).join('');
  rDia();
}

export function rDia(){
  if(!$('dia'))return;
  $('d-0').classList.toggle('on',!appState.dv);$('d-1').classList.toggle('on',!!appState.dv);
  const sc=(SC[S.mode]||SC.m).map(x=>(S.root+x)%12);
  $('dia').innerHTML=sc.map((_,i)=>{
    const p=[0,2,4].concat(appState.dv?[6]:[]).map(k=>sc[(i+k)%7]);
    const rel=p.map(q=>(q-p[0]+12)%12);
    const t=Object.keys(TY).find(k=>TY[k].length==rel.length&&TY[k].every((x,j)=>x==rel[j]))||'';
    return`<button class="b" onclick="cur={r:${p[0]},t:'${t}',slash:null};audition(cur);detail()">${nn(p[0])+t}</button>`;
  }).join('');
}

export function detail(){
  if(!$('dt'))return;
  const c=appState.cur.silence?{r:2,t:'m',slash:null}:appState.cur;
  const pcs=(TY[c.t]||[0,4,7]).map(i=>(c.r+i)%12);
  const allV=voices(c);
  $('dt').innerHTML=`<h2>🔍 Diccionario de Acordes e Inversiones</h2>
  <div class="wrap" style="margin-bottom:12px">
    <button class="b on" onclick="openChordWizard('explorer',cur)">🎵 Elegir Acorde / Inversión (/Bajo)</button>
    <button class="b" onclick="audition(cur)">🔊 Escuchar</button>
  </div>
  <h2 style="color:var(--a)">${cn(c)} <small class="m">${pcs.map(nn).join(' · ')}</small></h2>
  <div class="wrap" style="gap:16px;align-items:flex-start;margin-top:8px">
    <div>
      <h3>Pisadas de Guitarra</h3>
      <div class="wrap">${allV.slice(0,3).map(v=>`<div>${gSvg(c,v)}</div>`).join('')}</div>
    </div>
    <div style="flex:1;min-width:220px"><h3>Piano</h3>${pSvg(c)}</div>
  </div>
  <h3 style="margin-top:10px">Bajo</h3>
  ${bSvg(c)}`;
}
