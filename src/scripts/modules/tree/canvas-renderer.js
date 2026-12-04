import { S, appState, cn } from '../../core/state.js';
import { getActiveLoop, getLoopCentroid, getLoopSelectedChain } from './engine.js';
import { $, RHYTHM_NAMES } from '../../core/constants.js';
import { getTrackMeta, normalizeSectionName } from '../../core/sections.js';
import { canCloseToLoopRoot } from './canvas-events.js';

export function renderTree(){
  if(!appState.treeCanvas||!appState.treeCtx)return;
  const rect=appState.treeCanvas.getBoundingClientRect();
  const isLight=S.theme==='light';
  appState.treeCtx.save();
  appState.treeCtx.clearRect(0,0,rect.width,rect.height);
  appState.treeCtx.translate(appState.treeTransform.x,appState.treeTransform.y);
  appState.treeCtx.scale(appState.treeTransform.scale,appState.treeTransform.scale);

  // Update manual close button visibility based on active loop state
  const actLoop=getActiveLoop();
  if($('btn-manual-close')){
    $('btn-manual-close').style.display=(actLoop&&!actLoop.closed)?'inline-block':'none';
  }

  S.loops.forEach(loop=>{
    const isLoopActive=(loop.id===appState.activeLoopId);
    const rootNode=loop.nodes.find(n=>n.isRoot)||loop.nodes[0];
    const trackMeta=getTrackMeta(loop.channel||1);
    const trackCol=trackMeta.color; // Green for Pista 1, Purple for Pista 2, Orange for Pista 3...

    // 1. If open, draw track-colored dashed return curves for chords that harmonize back to root
    if(!loop.closed&&rootNode){
      loop.nodes.forEach(n=>{
        if(n.isRoot)return;
        if(canCloseToLoopRoot(loop,n.chord,n.level)){
          appState.treeCtx.save();
          appState.treeCtx.beginPath();
          appState.treeCtx.moveTo(n.x,n.y);
          const midX=(n.x+rootNode.x)/2;
          const midY=Math.min(n.y,rootNode.y)-65;
          appState.treeCtx.quadraticCurveTo(midX,midY,rootNode.x,rootNode.y);
          appState.treeCtx.strokeStyle=n.status==='selected'?trackCol:'rgba(70,184,129,0.45)';
          appState.treeCtx.lineWidth=n.status==='selected'?2.6:1.5;
          appState.treeCtx.setLineDash([6,5]);
          appState.treeCtx.stroke();
          appState.treeCtx.restore();
        }
      });
    }

    // 2. Draw Links
    loop.links.forEach(l=>{
      const p1=loop.nodes.find(n=>n.id===l.from);
      const p2=loop.nodes.find(n=>n.id===l.to);
      if(!p1||!p2)return;
      const isSelectedPath=(p1.status==='selected'&&p2.status==='selected');
      const closes=canCloseToLoopRoot(loop,p2.chord,p2.level);

      appState.treeCtx.save();
      appState.treeCtx.beginPath();
      appState.treeCtx.moveTo(p1.x,p1.y);
      appState.treeCtx.lineTo(p2.x,p2.y);

      if(loop.closed||l.isLoopEdge){
        appState.treeCtx.strokeStyle=trackCol;
        appState.treeCtx.lineWidth=isLoopActive?3.6:2.6;
      }else if(isSelectedPath){
        appState.treeCtx.strokeStyle='#d89b3c';
        appState.treeCtx.lineWidth=3;
      }else if(closes){
        appState.treeCtx.strokeStyle=trackCol;
        appState.treeCtx.lineWidth=1.8;
      }else{
        appState.treeCtx.strokeStyle=isLight?'rgba(60,45,30,0.25)':'rgba(166,150,131,0.28)';
        appState.treeCtx.lineWidth=1.4;
      }
      appState.treeCtx.stroke();
      appState.treeCtx.restore();
    });

    // 3. Draw Section Title Banner above loop & Center Gear (⚙️) if closed
    const centroid=getLoopCentroid(loop);
    const selNodes=getLoopSelectedChain(loop);
    const minY=selNodes.length?Math.min(...selNodes.map(n=>n.y)):centroid.y;

    // Header pill above the loop
    appState.treeCtx.save();
    appState.treeCtx.font='bold 12px system-ui';
    const isPlayingThisLoop=(window._playingLoopIds||[]).includes(loop.id);
    const chLbl=` [Pista ${loop.channel||1}]`;
    const liveRepInfo=(appState.pl&&isPlayingThisLoop&&window._playingRepeatInfo)?` · 🔁 Vuelta ${window._playingRepeatInfo.cur}/${window._playingRepeatInfo.total}`:` (${loop.repeats||1}x)`;
    const headerText=`${normalizeSectionName(loop.name).toUpperCase()}${chLbl} · ${RHYTHM_NAMES[loop.rhythm]||loop.rhythm}${liveRepInfo}`;
    const tw=appState.treeCtx.measureText(headerText).width+24;
    const hx=centroid.x-tw/2,hy=minY-66;
    appState.treeCtx.fillStyle=isPlayingThisLoop?trackCol:isLoopActive?'#d89b3c':(isLight?'#dfd4c2':trackMeta.darkBg);
    appState.treeCtx.strokeStyle=isPlayingThisLoop?'#ffffff':trackCol;
    appState.treeCtx.lineWidth=1.8;
    appState.treeCtx.beginPath();
    appState.treeCtx.roundRect(hx,hy,tw,24,12);
    appState.treeCtx.fill();
    appState.treeCtx.stroke();
    appState.treeCtx.fillStyle=(isPlayingThisLoop||isLoopActive)?'#120f0d':(isLight?'#231c16':'#f5ede2');
    appState.treeCtx.textAlign='center';
    appState.treeCtx.textBaseline='middle';
    appState.treeCtx.fillText(headerText,centroid.x,hy+12);
    appState.treeCtx.restore();

    // Center Gear (⚙️) inside Closed Loop
    if(loop.closed){
      appState.treeCtx.save();
      // Dashed spokes from gear to nodes
      selNodes.forEach(n=>{
        appState.treeCtx.beginPath();
        appState.treeCtx.moveTo(centroid.x,centroid.y);
        appState.treeCtx.lineTo(n.x,n.y);
        appState.treeCtx.strokeStyle=trackCol;
        appState.treeCtx.globalAlpha=0.22;
        appState.treeCtx.lineWidth=1;
        appState.treeCtx.setLineDash([3,4]);
        appState.treeCtx.stroke();
      });
      appState.treeCtx.globalAlpha=1;
      appState.treeCtx.setLineDash([]);

      appState.treeCtx.beginPath();
      appState.treeCtx.arc(centroid.x,centroid.y,22,0,Math.PI*2);
      appState.treeCtx.fillStyle=isLoopActive?'#28221e':trackMeta.darkBg;
      appState.treeCtx.fill();
      appState.treeCtx.lineWidth=2.5;
      appState.treeCtx.strokeStyle=isLoopActive?'#d89b3c':trackCol;
      appState.treeCtx.stroke();

      appState.treeCtx.font='18px system-ui';
      appState.treeCtx.textAlign='center';
      appState.treeCtx.textBaseline='middle';
      appState.treeCtx.fillText('⚙️',centroid.x,centroid.y+1);
      appState.treeCtx.restore();
    }

    // 4. Draw Chord Nodes & (+) Connector Handles
    loop.nodes.forEach((n,idx)=>{
      const isInspected=(n.id===appState.treeSelectedNodeId);
      const isPlaying=(window._playingNodeIds||[]).includes(n.id)||(window._playingNodeId===n.id);
      const isNextUp=appState.pl&&!isPlaying&&((window._nextNodeIds||[]).includes(n.id)||(window._nextNodeId===n.id));
      const closes=!loop.closed&&canCloseToLoopRoot(loop,n.chord,n.level);

      // Calculate OSU-style tempo-synced growth progress (0.0 -> 1.0)
      let osuProgress=0;
      if(isNextUp&&appState.ac&&window._nextChordStartTime>window._currentChordStartTime){
        osuProgress=Math.max(0,Math.min(1,(appState.ac.currentTime-window._currentChordStartTime)/(window._nextChordStartTime-window._currentChordStartTime)));
      }

      appState.treeCtx.save();

      // Base Node Circle
      appState.treeCtx.beginPath();
      appState.treeCtx.arc(n.x,n.y,26,0,Math.PI*2);

      if(isPlaying){
        appState.treeCtx.fillStyle=trackCol;
        appState.treeCtx.shadowColor=trackCol;
        appState.treeCtx.shadowBlur=18;
      }else if(n.chord.silence){
        appState.treeCtx.fillStyle=isLight?'#dfd4c2':'#28221e';
      }else if(loop.closed){
        appState.treeCtx.fillStyle=n.isRoot&&!isNextUp?'#d95940':(isLight?'#ffffff':trackMeta.darkBg);
      }else if(n.isRoot&&!isNextUp){
        appState.treeCtx.fillStyle='#d95940';
      }else if(n.status==='selected'&&!isNextUp){
        appState.treeCtx.fillStyle=closes?trackCol:'#d89b3c';
      }else{
        appState.treeCtx.fillStyle=isLight?'#ffffff':'#1c1815';
      }
      appState.treeCtx.fill();
      appState.treeCtx.shadowBlur=0;

      // OSU-Style Growing Inner Circle for Next Chord (ALWAYS BLUE #38bdf8 for all tracks!)
      if(isNextUp){
        const growRadius=2.5+(osuProgress*23.5);
        const alphaFill=0.18+(osuProgress*0.58);
        const alphaRing=0.45+(osuProgress*0.55);

        appState.treeCtx.save();
        appState.treeCtx.beginPath();
        appState.treeCtx.arc(n.x,n.y,growRadius,0,Math.PI*2);
        const osuGrad=appState.treeCtx.createRadialGradient(n.x,n.y,1,n.x,n.y,growRadius);
        osuGrad.addColorStop(0,`rgba(56,189,248,${alphaFill*0.7})`);
        osuGrad.addColorStop(0.75,`rgba(14,165,233,${alphaFill})`);
        osuGrad.addColorStop(1,`rgba(2,132,199,${Math.min(0.9,alphaFill+0.15)})`);
        appState.treeCtx.fillStyle=osuGrad;
        appState.treeCtx.fill();

        // Expanding bright cusp ring
        appState.treeCtx.lineWidth=1.5+(osuProgress*1.5);
        appState.treeCtx.strokeStyle=`rgba(125,211,252,${alphaRing})`;
        appState.treeCtx.stroke();
        appState.treeCtx.restore();
      }

      // Outer Node Border (uses trackCol for closed loop nodes!)
      appState.treeCtx.beginPath();
      appState.treeCtx.arc(n.x,n.y,26,0,Math.PI*2);
      appState.treeCtx.lineWidth=(isPlaying||isNextUp||isInspected)?3:2.2;
      appState.treeCtx.strokeStyle=isPlaying?'#ffffff':isNextUp?`rgba(56,189,248,${0.45+osuProgress*0.55})`:loop.closed?trackCol:closes?trackCol:isInspected?'#d89b3c':n.status==='selected'?'#f5ede2':'#6e5f4f';
      if(n.chord.silence)appState.treeCtx.setLineDash([4,3]);
      appState.treeCtx.stroke();
      appState.treeCtx.setLineDash([]);

      // Internal Chord Text with High-Contrast color for Next-Up
      const darkText=isPlaying||(!isNextUp&&((n.isRoot&&!n.chord.silence)||(n.status==='selected'&&!loop.closed&&!n.chord.silence)));
      appState.treeCtx.font='bold 12px system-ui';
      appState.treeCtx.textAlign='center';
      appState.treeCtx.textBaseline='middle';
      if(isNextUp){
        appState.treeCtx.lineWidth=3;
        appState.treeCtx.strokeStyle='#09131c';
        appState.treeCtx.strokeText(n.chord.silence?'𝄽 Silencio':cn(n.chord),n.x,n.y-2);
        appState.treeCtx.fillStyle='#fef08a';
      }else{
        appState.treeCtx.fillStyle=darkText?'#120f0d':(isLight?'#231c16':'#f5ede2');
      }
      appState.treeCtx.fillText(n.chord.silence?'𝄽 Silencio':cn(n.chord),n.x,n.y-2);

      // Bars count inside node
      const bars=n.chord.bars||1;
      appState.treeCtx.font='bold 9.5px system-ui';
      if(isNextUp){
        appState.treeCtx.lineWidth=2.5;
        appState.treeCtx.strokeStyle='#09131c';
        appState.treeCtx.strokeText(`${bars}c`,n.x,n.y+12);
        appState.treeCtx.fillStyle='#e0f2fe';
      }else{
        appState.treeCtx.fillStyle=darkText?'rgba(18,15,13,0.78)':'#a69683';
      }
      appState.treeCtx.fillText(`${bars}c`,n.x,n.y+12);

      // Step / Candidate / Next-Up label below node
      appState.treeCtx.font=isNextUp?'bold 10.5px system-ui':'10.5px system-ui';
      appState.treeCtx.fillStyle=isNextUp?'#38bdf8':loop.closed?trackCol:closes?trackCol:(isLight?'#6e5f4f':'#a69683');
      const bottomLbl=isNextUp?`⏭️ Sigue (${window._nextTransitionHint||'Próx.'})`:loop.closed?`Paso ${idx+1}`:(closes?'🟢 '+n.label:n.label||'');
      appState.treeCtx.fillText(bottomLbl,n.x,n.y+39);

      // Draw draggable (+) Connector Badge on open loop nodes
      if(!loop.closed&&(!n.isRoot||selNodes.length===1)){
        const px=n.x+23,py=n.y-21;
        appState.treeCtx.beginPath();
        appState.treeCtx.arc(px,py,9,0,Math.PI*2);
        appState.treeCtx.fillStyle=trackCol;
        appState.treeCtx.fill();
        appState.treeCtx.strokeStyle='#120f0d';
        appState.treeCtx.lineWidth=1.5;
        appState.treeCtx.stroke();
        appState.treeCtx.fillStyle='#120f0d';
        appState.treeCtx.font='bold 12px system-ui';
        appState.treeCtx.fillText('+',px,py+0.5);
      }

      appState.treeCtx.restore();
    });
  });

  // 5. If user is actively dragging from a (+) connector handle, draw live rubber-band line
  if(appState.draggingPlusFromNode){
    const src=appState.draggingPlusFromNode.node;
    appState.treeCtx.save();
    appState.treeCtx.beginPath();
    appState.treeCtx.moveTo(src.x+23,src.y-21);
    appState.treeCtx.lineTo(appState.plusDragMouseWorld.x,appState.plusDragMouseWorld.y);
    appState.treeCtx.strokeStyle='#46b881';
    appState.treeCtx.lineWidth=3;
    appState.treeCtx.setLineDash([5,4]);
    appState.treeCtx.stroke();
    appState.treeCtx.restore();
  }

  appState.treeCtx.restore();
}

export function treeZoom(f){
  appState.treeTransform.scale=Math.max(0.45,Math.min(2.1,appState.treeTransform.scale*f));
  renderTree();
}
