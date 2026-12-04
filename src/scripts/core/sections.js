import { S } from './state.js';

export const SECTION_FAMILIES=['Intro','Verso','Coro','Puente','Espacio Instrumental','Outro'];

export function normalizeSectionName(rawName){
  if(!rawName)return'Verso 1';
  const trimmed=rawName.trim();
  for(const fam of SECTION_FAMILIES){
    if(trimmed.toLowerCase()===fam.toLowerCase())return fam+' 1';
    const re=new RegExp('^'+fam+'\\s+(\\d+)$','i');
    const m=trimmed.match(re);
    if(m)return fam+' '+parseInt(m[1],10);
  }
  return trimmed;
}

export function parseSectionName(name){
  const norm=normalizeSectionName(name);
  for(let i=0;i<SECTION_FAMILIES.length;i++){
    const fam=SECTION_FAMILIES[i];
    const re=new RegExp('^'+fam+'\\s+(\\d+)$','i');
    const m=norm.match(re);
    if(m)return{family:fam,familyIdx:i,num:parseInt(m[1],10),norm};
  }
  return{family:norm,familyIdx:99,num:1,norm};
}

export function getSectionSortScore(name){
  const p=parseSectionName(name);
  if(p.family==='Intro')return p.num;
  if(p.family==='Outro')return 10000+p.num;
  return 100+(p.num*10)+p.familyIdx;
}

export function compareSectionNames(a,b){
  return getSectionSortScore(a)-getSectionSortScore(b);
}

export function getUnlockedSectionOptions(currentLoopName=''){
  const maxUsedByFamily={};
  SECTION_FAMILIES.forEach(f=>maxUsedByFamily[f]=0);

  S.loops.forEach(l=>{
    l.name=normalizeSectionName(l.name);
    const p=parseSectionName(l.name);
    if(maxUsedByFamily[p.family]!==undefined){
      if(p.num>maxUsedByFamily[p.family])maxUsedByFamily[p.family]=p.num;
    }
  });

  if(currentLoopName){
    const p=parseSectionName(currentLoopName);
    if(maxUsedByFamily[p.family]!==undefined&&p.num>maxUsedByFamily[p.family]){
      maxUsedByFamily[p.family]=p.num;
    }
  }

  const options=[];
  SECTION_FAMILIES.forEach(fam=>{
    const maxUnlocked=maxUsedByFamily[fam]+1;
    for(let n=1;n<=maxUnlocked;n++){
      options.push(`${fam} ${n}`);
    }
  });
  return options;
}

export function getNextSuggestedSectionName(){
  const used=new Set(S.loops.map(l=>normalizeSectionName(l.name)));
  if(!used.has('Verso 1'))return'Verso 1';
  if(!used.has('Coro 1'))return'Coro 1';
  let vMax=1;
  while(used.has('Verso '+vMax)){
    if(!used.has('Coro '+vMax))return'Coro '+vMax;
    vMax++;
  }
  return'Verso '+vMax;
}

export const TRACK_PALETTE=[
  {ch:1,name:'Pista 1',color:'#46b881',darkBg:'#192b22'},
  {ch:2,name:'Pista 2',color:'#a855f7',darkBg:'#261936'},
  {ch:3,name:'Pista 3',color:'#f97316',darkBg:'#331f14'},
  {ch:4,name:'Pista 4',color:'#ec4899',darkBg:'#331626'},
  {ch:5,name:'Pista 5',color:'#eab308',darkBg:'#302812'},
  {ch:6,name:'Pista 6',color:'#14b8a6',darkBg:'#132d2b'},
  {ch:7,name:'Pista 7',color:'#ef4444',darkBg:'#331616'},
  {ch:8,name:'Pista 8',color:'#6366f1',darkBg:'#1a1b36'}
];

export function getTrackMeta(channelNum=1){
  const idx=Math.max(0,(channelNum||1)-1)%TRACK_PALETTE.length;
  return TRACK_PALETTE[idx];
}

export function getUnlockedTrackOptions(currentChannel=1){
  let maxCh=0;
  S.loops.forEach(l=>{
    const ch=l.channel||1;
    if(ch>maxCh)maxCh=ch;
  });
  if(currentChannel>maxCh)maxCh=currentChannel;
  const unlockedLimit=Math.min(8,Math.max(1,maxCh)+1); // Creating Pista 1 unlocks Pista 2, etc.
  const opts=[];
  for(let c=1;c<=unlockedLimit;c++){
    opts.push(getTrackMeta(c));
  }
  return opts;
}
