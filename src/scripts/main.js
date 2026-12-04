import { registerWindowBridge } from './core/window-bridge.js';
import './modules/guitar-suite/midi.js';
import './modules/tree/canvas-events.js';
import './core/helpers.js';
import { loadBooksFromStorage } from './modules/ai/copilot-rag.js';
import { createInitialDefaultLoop } from './modules/tree/engine.js';
import { S } from './core/state.js';
import { $ } from './core/constants.js';
import { rProj, renderAllViews, setLang, setNt } from './core/helpers.js';
import { setTab } from './audio/tuner.js';
import { getInitialTabFromHash, initGlobalShortcuts, initHashRouting } from './core/navigation-shortcuts.js';
import { initAutoSave, restoreAutoSession } from './core/persistence.js';

registerWindowBridge();

(function boot(){
  try{
    loadBooksFromStorage();
    const restoredLoops=restoreAutoSession();
    if(!restoredLoops)createInitialDefaultLoop();
    document.documentElement.setAttribute('data-theme',S.theme);
    if($('theme-btn')){
      const lbl=S.theme==='dark'?'Cambiar a modo claro':'Cambiar a modo oscuro';
      $('theme-btn').title=lbl;
      $('theme-btn').setAttribute('aria-label',lbl);
    }
    if(S.lang!=='es')setLang(S.lang);
    if(S.nt!=='do')setNt(S.nt);
    renderAllViews();
    rProj();
    initHashRouting();
    initGlobalShortcuts();
    initAutoSave();
    setTab(getInitialTabFromHash());
    if('serviceWorker' in navigator && location.protocol.startsWith('http')){
      navigator.serviceWorker.register('./sw.js').catch(()=>{});
    }
  }catch(err){
    console.error('Error de arranque:',err);
  }
})();
