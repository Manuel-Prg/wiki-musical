import { S, appState, nn } from '../../core/state.js';
import { SC, TUN, TY } from '../../core/constants.js';
import { pnotes } from '../tree/playback.js';

export const mf=a=>{const f=a.filter(x=>x>0);return f.length?Math.min(...f):0};

export function voice(c){
  if(!c||c.silence)return null;
  const k=c.r+'|'+c.t+'|'+(c.slash!==null&&c.slash!==undefined?c.slash:'')+'|'+S.tuning;
  if(k in appState.vc)return appState.vc[k];
  const tu=TUN[S.tuning][2],iv=TY[c.t]||[0,4,7];
  const all=new Set(iv.map(i=>(c.r+i)%12));
  if(c.slash!==null&&c.slash!==undefined)all.add(c.slash);
  const req=new Set(all);
  if(iv.includes(7)&&iv.length>=4)req.delete((c.r+7)%12);

  let best=null,bs=-1e9;const lst=[];
  const expectedBass=(c.slash!==null&&c.slash!==undefined)?c.slash:c.r;

  for(let base=0;base<=12;base++){
    let bb=-1e9,ba=null;
    const lo=Math.max(1,base),op=base>=3?[-1]:[-1,0];
    for(let f=lo;f<lo+4;f++)op.push(f);
    const arr=[];
    const rec=i=>{
      if(i==6){
        const snd=arr.map((f,s)=>f<0?null:(tu[s]+f)%12);
        const used=snd.filter(x=>x!==null);
        if(used.length<4)return;
        const first=arr.findIndex(f=>f>=0);
        if(snd[first]!=expectedBass)return;
        const ps=new Set(used);
        for(const q of req)if(!ps.has(q))return;
        for(const q of ps)if(!all.has(q))return;
        const fr=arr.filter(f=>f>0),mn=fr.length?Math.min(...fr):0,bar=fr.filter(f=>f==mn).length;
        const fing=bar>=2&&base>0?fr.length-bar+1:fr.length;
        if(fing>4)return;
        const sc=used.length*8+arr.filter(f=>f==0).length*2-fing*1.5-mn*5-(fr.length?(Math.max(...fr)-mn)*3:0)-(bar>=2?2:0);
        if(sc>bb){bb=sc;ba=arr.slice()}
        if(sc>bs){bs=sc;best=arr.slice()}
        return;
      }
      for(const f of op){
        if(f<0&&arr.some(x=>x>=0))continue;
        arr[i]=f;rec(i+1);
      }
      arr.length=i;
    };
    rec(0);
    if(ba)lst.push({sc:bb,a:ba});
  }
  if(!best&&c.slash!==null&&c.slash!==undefined){
    return voice({r:c.r,t:c.t,slash:null});
  }
  appState.vc[k+'L']=lst;return appState.vc[k]=best;
}

export function voices(c){
  if(!c||c.silence)return[];
  voice(c);
  const k=c.r+'|'+c.t+'|'+(c.slash!==null&&c.slash!==undefined?c.slash:'')+'|'+S.tuning+'L';
  const raw=(appState.vc[k]||appState.vc[c.r+'|'+c.t+'||'+S.tuning+'L']||[]).slice().sort((a,b)=>mf(a.a)-mf(b.a));
  const out=[];
  for(const x of raw){
    const m=out.length?mf(out[out.length-1].a):-9;
    if(!out.length||mf(x.a)-m>=2)out.push(x);
    else if(x.sc>out[out.length-1].sc)out[out.length-1]=x;
  }
  return out.slice(0,6).map(x=>x.a);
}

export function gSvg(c,v0){
  if(!c||c.silence)return'<p class="m">𝄽 Silencio</p>';
  const v=v0||voice(c);
  if(!v)return'<p class="m">—</p>';
  const tu=TUN[S.tuning][2];
  const fr=v.filter(x=>x>0),mn=fr.length?Math.min(...fr):1,mx=fr.length?Math.max(...fr):1,st=mx<=4?1:mn;
  let h='<svg viewBox="0 0 150 150" class="dg">';
  for(let j=0;j<=5;j++)h+=`<line x1="25" x2="125" y1="${30+j*22}" y2="${30+j*22}" stroke="currentColor" stroke-width="${j==0&&st==1?5:1}" opacity=".65"/>`;
  for(let i=0;i<6;i++){
    const x=25+i*20;
    h+=`<line x1="${x}" x2="${x}" y1="30" y2="140" stroke="currentColor" opacity=".65"/>`;
    const f=v[i];
    if(f<0)h+=`<text x="${x}" y="22" text-anchor="middle" font-size="13" fill="currentColor">×</text>`;
    else if(f==0)h+=`<circle cx="${x}" cy="17" r="4.5" fill="none" stroke="currentColor"/>`;
    else{
      const y=30+(f-st+0.5)*22;
      const note=(tu[i]+f)%12;
      const isSlash=(c.slash!==null&&c.slash!==undefined)&&note===c.slash;
      const isRoot=note===c.r;
      const col=isSlash?'#d95940':isRoot?'#d89b3c':'#46b881';
      h+=`<circle cx="${x}" cy="${y}" r="9" fill="${col}"/><text x="${x}" y="${y+3}" text-anchor="middle" font-size="8" font-weight="700" fill="#120f0d">${nn(note)}</text>`;
    }
  }
  if(st>1)h+=`<text x="130" y="45" font-size="12" font-weight="700" fill="currentColor">Tr.${st}</text>`;
  return h+'</svg>';
}

export function pSvg(c,al){
  if(!c||c.silence)return'<p class="m">𝄽 Silencio</p>';
  const ns=pnotes(c),pcs=(TY[c.t]||[0,4,7]).map(i=>(c.r+i)%12);
  if(c.slash!==null&&c.slash!==undefined&&!pcs.includes(c.slash))pcs.push(c.slash);
  const sp=al?(SC[S.mode]||SC.m).map(x=>(S.root+x)%12):[];
  let x=0,w='',b='';
  for(let m=48;m<=(al?84:72);m++){
    const pc=m%12,on=al?pcs.includes(pc):ns.map(n=>n%12).includes(pc);
    const root=pc===c.r&&on;
    const isSlash=(c.slash!==null&&c.slash!==undefined)&&pc===c.slash&&on;
    const sc2=al&&!on&&sp.includes(pc);
    const fill=isSlash?'#d95940':root?'#d89b3c':on?'#e5b364':sc2?'#46b881':null;
    if([1,3,6,8,10].includes(pc)){
      b+=`<rect x="${x-8}" y="0" width="16" height="58" rx="2" fill="${fill||'#14110f'}" stroke="#000"/>`+(on||sc2?`<text x="${x}" y="50" text-anchor="middle" font-size="9" font-weight="700" fill="#14110f">${nn(pc)}</text>`:'');
    }else{
      w+=`<rect x="${x}" y="0" width="24" height="95" fill="${fill||'#f4ece1'}" stroke="#555"/>`+(on||sc2?`<text x="${x+12}" y="88" text-anchor="middle" font-size="10" font-weight="700" fill="#14110f">${nn(pc)}</text>`:'');
      x+=24;
    }
  }
  return`<svg viewBox="0 0 ${x} 96" class="pn">${w}${b}</svg>`;
}

export function bSvg(c){
  if(!c||c.silence)return'<p class="m">𝄽 Silencio</p>';
  const pcs=(TY[c.t]||[0,4,7]).map(i=>(c.r+i)%12);
  if(c.slash!==null&&c.slash!==undefined&&!pcs.includes(c.slash))pcs.push(c.slash);
  const st=[43,38,33,28]; // 4-String Bass: 1ª(G), 2ª(D), 3ª(A), 4ª(E)
  const strLabels=['1ª G','2ª D','3ª A','4ª E'];
  let h='<svg viewBox="0 0 650 130" class="bs">';
  for(let f=0;f<=12;f++){
    h+=`<line x1="${42+f*47}" x2="${42+f*47}" y1="16" y2="88" stroke="currentColor" stroke-width="${f==0?4:1}" opacity=".45"/>`+([3,5,7,9,12].includes(f)?`<text x="${42+f*47-23}" y="112" text-anchor="middle" font-size="11" fill="#a69683">Tr.${f}</text>`:'');
  }
  st.forEach((m,s)=>{
    const y=20+s*22;
    h+=`<text x="18" y="${y+4}" text-anchor="middle" font-size="10" font-weight="700" fill="#a69683">${strLabels[s]}</text>`;
    h+=`<line x1="42" x2="606" y1="${y}" y2="${y}" stroke="currentColor" stroke-width="${1.2+s*0.35}" opacity=".75"/>`;
    for(let f=0;f<=12;f++){
      const pc=(m+f)%12;
      if(!pcs.includes(pc))continue;
      const x=f?42+f*47-23:28;
      const isSlash=(c.slash!==null&&c.slash!==undefined)&&pc===c.slash;
      const isRoot=pc===c.r;
      const fill=isSlash?'#d95940':isRoot?'#d89b3c':'#46b881';
      h+=`<circle cx="${x}" cy="${y}" r="9" fill="${fill}"/><text x="${x}" y="${y+3}" text-anchor="middle" font-size="8" font-weight="700" fill="#14110f">${nn(pc)}</text>`;
    }
  });
  return h+'</svg>';
}
