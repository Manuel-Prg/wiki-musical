import { registerWindowBridge } from './core/window-bridge.js';
import './modules/guitar-suite/midi.js';
import './modules/tree/canvas-events.js';
import './core/helpers.js';
import { loadBooksFromStorage } from './modules/ai/copilot-rag.js';
import { createInitialDefaultLoop } from './modules/tree/engine.js';
import { S } from './core/state.js';
import { $ } from './core/constants.js';
import { rProj, renderAllViews } from './core/helpers.js';
import { setTab } from './audio/tuner.js';

registerWindowBridge();

(function boot(){
  try{
    loadBooksFromStorage();
    createInitialDefaultLoop();
    document.documentElement.setAttribute('data-theme',S.theme);
    $('theme-btn').textContent=S.theme==='dark'?'Claro':'Oscuro';
    renderAllViews();
    rProj();
    setTab('home');
  }catch(err){
    console.error('Error de arranque:',err);
  }
})();
