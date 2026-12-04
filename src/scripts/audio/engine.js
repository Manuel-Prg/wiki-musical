import { appState } from '../core/state.js';

let reverbBusNode=null;
let reverbGainNode=null;
let masterGainNode=null;

export const AUDIO_MIX={
  master:0.9,
  instruments:1.0,
  bass:1.0,
  metronome:0.85,
  reverb:0.22
};

export function setMixVolume(bus,val){
  const v=Math.max(0,Math.min(1.5,Number(val)));
  if(bus==='drums'){
    if(window.DRUM)window.DRUM.vol=Math.max(0,Math.min(1,v));
    const lbl=document.getElementById('mix-val-drums');
    if(lbl)lbl.textContent=Math.round(v*100)+'%';
    return;
  }
  if(bus in AUDIO_MIX){
    AUDIO_MIX[bus]=v;
    const lbl=document.getElementById('mix-val-'+bus);
    if(lbl)lbl.textContent=Math.round(v*100)+'%';
    if(bus==='master'&&masterGainNode&&appState.ac){
      masterGainNode.gain.setTargetAtTime(v,appState.ac.currentTime,0.02);
    }
    if(bus==='reverb'&&reverbGainNode&&appState.ac){
      reverbGainNode.gain.setTargetAtTime(v,appState.ac.currentTime,0.02);
    }
  }
}

export const ctx=()=>{
  if(!appState.ac){
    appState.ac=new(window.AudioContext||window.webkitAudioContext)();
    setupStudioAudioBus();
  }
  return appState.ac;
};

export function setupStudioAudioBus(){
  try{
    const comp=appState.ac.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-16,appState.ac.currentTime);
    comp.knee.setValueAtTime(24,appState.ac.currentTime);
    comp.ratio.setValueAtTime(4,appState.ac.currentTime);
    comp.attack.setValueAtTime(0.005,appState.ac.currentTime);
    comp.release.setValueAtTime(0.18,appState.ac.currentTime);
    masterGainNode=appState.ac.createGain();
    masterGainNode.gain.setValueAtTime(AUDIO_MIX.master,appState.ac.currentTime);
    comp.connect(masterGainNode);
    masterGainNode.connect(appState.ac.destination);
    appState.masterOutNode=comp;

    // Synthesize a warm stereo hall impulse response for natural acoustic space
    const sr=appState.ac.sampleRate;
    const len=Math.floor(sr*1.35);
    const ir=appState.ac.createBuffer(2,len,sr);
    for(let ch=0;ch<2;ch++){
      const data=ir.getChannelData(ch);
      for(let i=0;i<len;i++){
        data[i]=((Math.random()*2-1)*Math.pow(1-i/len,2.8))*0.35;
      }
    }
    const conv=appState.ac.createConvolver();
    conv.buffer=ir;
    const revGain=appState.ac.createGain();
    revGain.gain.value=AUDIO_MIX.reverb;
    conv.connect(revGain);
    revGain.connect(appState.masterOutNode);
    reverbBusNode=conv;
    reverbGainNode=revGain;

    // Short burst buffer for realistic guitar pick / piano hammer transient
    const pLen=Math.floor(sr*0.028);
    appState.pluckNoiseBuffer=appState.ac.createBuffer(1,pLen,sr);
    const pData=appState.pluckNoiseBuffer.getChannelData(0);
    for(let i=0;i<pLen;i++){
      pData[i]=(Math.random()*2-1)*Math.pow(1-i/pLen,1.8);
    }
  }catch(e){}
}

export const ensureRecordDest=()=>{
  const c=ctx();
  if(!window._recDest){
    window._recDest=c.createMediaStreamDestination();
    if(appState.masterOutNode)appState.masterOutNode.connect(window._recDest);
  }
  return window._recDest;
};

export function tone(freq,t,dur,inst='nylon',gain=0.13){
  try{
    const c=ctx();
    const out=appState.masterOutNode||c.destination;

    // Special crisp woodblock/rimshot click for metronome
    if(inst==='click_hi'||inst==='click_lo'){
      const clickGain=gain*AUDIO_MIX.metronome;
      if(clickGain<=0.0001)return;
      const o=c.createOscillator(),g=c.createGain();
      o.type='triangle';
      o.frequency.setValueAtTime(freq,t);
      o.frequency.exponentialRampToValueAtTime(freq*0.42,t+0.032);
      g.gain.setValueAtTime(0.0001,t);
      g.gain.linearRampToValueAtTime(clickGain,t+0.002);
      g.gain.exponentialRampToValueAtTime(0.0001,t+0.038);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t+0.045);
      return;
    }

    // Instrument Acoustic Recipes
    const recipes={
      nylon:{w1:'triangle',w2:'sine',ratio2:2,mix2:0.32,detune:2,cutStart:freq*5.5,cutEnd:freq*1.7,Q:1.4,att:0.006,rel:Math.max(0.25,dur*1.15),pluck:0.22,rev:0.32},
      steel:{w1:'sawtooth',w2:'triangle',ratio2:2,mix2:0.45,detune:4,cutStart:freq*8,cutEnd:freq*2.3,Q:2.0,att:0.004,rel:Math.max(0.28,dur*1.2),pluck:0.36,rev:0.28},
      clean:{w1:'triangle',w2:'sine',ratio2:1,mix2:0.55,detune:5,cutStart:freq*6.2,cutEnd:freq*2.4,Q:2.2,att:0.005,rel:Math.max(0.28,dur*1.15),pluck:0.18,rev:0.38},
      chorus:{w1:'sawtooth',w2:'triangle',ratio2:2,mix2:0.55,detune:14,cutStart:freq*6.8,cutEnd:freq*2.6,Q:1.8,att:0.008,rel:Math.max(0.32,dur*1.25),pluck:0.2,rev:0.48},
      tremolo:{w1:'triangle',w2:'sawtooth',ratio2:1,mix2:0.38,detune:6,cutStart:freq*5.5,cutEnd:freq*2.0,Q:1.8,att:0.008,rel:Math.max(0.3,dur*1.2),pluck:0.15,rev:0.45,tremHz:5.8},
      drive:{w1:'sawtooth',w2:'square',ratio2:1,mix2:0.38,detune:8,cutStart:Math.min(3400,freq*5.2),cutEnd:Math.min(1900,freq*2.4),Q:3.4,att:0.005,rel:Math.max(0.22,dur*1.05),pluck:0.25,rev:0.22,gainMul:0.55},
      grand:{w1:'triangle',w2:'sawtooth',ratio2:2,mix2:0.28,detune:3.5,cutStart:freq*7.2,cutEnd:freq*1.8,Q:1.2,att:0.004,rel:Math.max(0.32,dur*1.25),pluck:0.28,rev:0.36},
      epiano:{w1:'sine',w2:'sine',ratio2:4,mix2:0.22,detune:4,cutStart:freq*6.0,cutEnd:freq*1.5,Q:1.0,att:0.006,rel:Math.max(0.32,dur*1.2),pluck:0.12,rev:0.42,tremHz:4.2},
      organ:{w1:'sine',w2:'triangle',ratio2:2,mix2:0.65,detune:6,cutStart:freq*4.5,cutEnd:freq*4.2,Q:1.0,att:0.025,rel:Math.max(0.18,dur*0.95),pluck:0,rev:0.35},
      strings:{w1:'sawtooth',w2:'sawtooth',ratio2:1,mix2:0.75,detune:12,cutStart:freq*2.8,cutEnd:freq*3.8,Q:0.9,att:0.085,rel:Math.max(0.38,dur*1.3),pluck:0,rev:0.55,gainMul:0.65},
      ocarina:{w1:'sine',w2:'triangle',ratio2:2,mix2:0.12,detune:3,cutStart:freq*2.6,cutEnd:freq*2.1,Q:1.2,att:0.045,rel:Math.max(0.25,dur*1.1),pluck:0.05,rev:0.5,tremHz:5.0},
      bass:{w1:'triangle',w2:'sawtooth',ratio2:1,mix2:0.42,detune:2,cutStart:freq*5.0,cutEnd:freq*1.4,Q:2.4,att:0.006,rel:Math.max(0.22,dur*1.05),pluck:0.18,rev:0.08,gainMul:1.25}
    };

    const r=recipes[inst]||recipes.nylon;
    const busMul=(inst==='bass')?AUDIO_MIX.bass:AUDIO_MIX.instruments;
    const finalGain=gain*(r.gainMul||1)*busMul;
    if(finalGain<=0.0001)return;

    // Lowpass filter with dynamic pluck envelope
    const flt=c.createBiquadFilter();
    flt.type='lowpass';
    flt.Q.setValueAtTime(r.Q,t);
    flt.frequency.setValueAtTime(Math.min(12000,Math.max(120,r.cutStart)),t);
    flt.frequency.exponentialRampToValueAtTime(Math.min(10000,Math.max(90,r.cutEnd)),t+Math.min(0.32,r.rel*0.65));

    // Amplitude envelope
    const env=c.createGain();
    env.gain.setValueAtTime(0.0001,t);
    env.gain.linearRampToValueAtTime(finalGain,t+r.att);
    env.gain.exponentialRampToValueAtTime(finalGain*0.42,t+r.att+Math.min(0.18,r.rel*0.35));
    env.gain.exponentialRampToValueAtTime(0.0001,t+r.rel);

    // Primary oscillator
    const o1=c.createOscillator();
    o1.type=r.w1;
    o1.frequency.setValueAtTime(freq,t);
    o1.connect(flt);

    // Secondary harmonic / chorus oscillator
    const o2=c.createOscillator();
    const g2=c.createGain();
    o2.type=r.w2;
    o2.frequency.setValueAtTime(freq*r.ratio2,t);
    o2.detune.setValueAtTime(r.detune,t);
    g2.gain.setValueAtTime(r.mix2,t);
    o2.connect(g2);
    g2.connect(flt);

    // Optional subtle tremolo / vibrato modulation
    let lfo=null;
    if(r.tremHz){
      lfo=c.createOscillator();
      const lfoGain=c.createGain();
      lfo.frequency.setValueAtTime(r.tremHz,t);
      lfoGain.gain.setValueAtTime(finalGain*0.22,t);
      lfo.connect(lfoGain);
      lfoGain.connect(env.gain);
      lfo.start(t);
      lfo.stop(t+r.rel+0.05);
    }

    // Acoustic pick / hammer transient burst
    if(r.pluck>0&&appState.pluckNoiseBuffer){
      const noise=c.createBufferSource();
      noise.buffer=appState.pluckNoiseBuffer;
      const ng=c.createGain();
      ng.gain.setValueAtTime(finalGain*r.pluck,t);
      ng.gain.exponentialRampToValueAtTime(0.0001,t+0.025);
      noise.connect(ng);
      ng.connect(flt);
      noise.start(t);
    }

    flt.connect(env);
    env.connect(out);

    if(reverbBusNode&&r.rev>0){
      const send=c.createGain();
      send.gain.value=r.rev;
      env.connect(send);
      send.connect(reverbBusNode);
    }

    o1.start(t);
    o2.start(t);
    o1.stop(t+r.rel+0.04);
    o2.stop(t+r.rel+0.04);
  }catch(e){}
}

export function click(t,acc){
  tone(acc?1480:980,t,0.035,acc?'click_hi':'click_lo',acc?0.26:0.15);
}
