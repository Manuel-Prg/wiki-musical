import { $ } from './constants.js';
import { R, appState } from './state.js';
import { closeMobileNav, closeTunerModal, openTunerModal, setTab } from '../audio/tuner.js';
import { closeRh } from './helpers.js';
import { closeChordWizard } from '../modules/tree/chord-wizard.js';
import { closeGearModal } from '../modules/tree/gear-modal.js';
import { closeRandomMelodyModal } from '../modules/tree/undo-random.js';
import { closeDrumModal } from '../audio/drums.js';
import { closeKnowledgeLibraryModal } from '../modules/ai/copilot-rag.js';
import { gsCloseLyricEditorModal } from '../modules/guitar-suite/lyrics.js';
import { playSong } from '../modules/tree/playback.js';
import { reqToggleAuto } from '../modules/academy/exercises.js';

const VALID_TABS = new Set(['home', 'tree', 'dict', 'academy', 'gsuite', 'vocal']);
const TAB_ORDER = ['home', 'tree', 'dict', 'academy', 'gsuite', 'vocal'];

export function getInitialTabFromHash() {
  const hash = (window.location.hash || '').replace(/^#/, '').trim();
  return VALID_TABS.has(hash) ? hash : 'home';
}

export function syncHashForTab(tabId) {
  if (!VALID_TABS.has(tabId)) return;
  const target = '#' + tabId;
  if (window.location.hash !== target) {
    try {
      history.replaceState(null, '', target);
    } catch {
      window.location.hash = target;
    }
  }
}

export function initHashRouting() {
  window.addEventListener('hashchange', () => {
    const next = getInitialTabFromHash();
    if (next !== appState.currentTab) setTab(next);
  });
}

export function closeAnyOpenModal() {
  const mixerPop = $('mixer-popover');
  if (mixerPop && !mixerPop.hidden) {
    mixerPop.hidden = true;
    return true;
  }
  if ($('chord-wizard') && !$('chord-wizard').hidden) { closeChordWizard(); return true; }
  if ($('loop-gear-modal') && !$('loop-gear-modal').hidden) { closeGearModal(); return true; }
  if ($('random-melody-modal') && !$('random-melody-modal').hidden) { closeRandomMelodyModal(); return true; }
  if ($('drum-machine-modal') && !$('drum-machine-modal').hidden) { closeDrumModal(); return true; }
  if ($('tuner-modal') && !$('tuner-modal').hidden) { closeTunerModal(); return true; }
  if ($('knowledge-library-modal') && !$('knowledge-library-modal').hidden) { closeKnowledgeLibraryModal(); return true; }
  if ($('gs-lyric-modal') && !$('gs-lyric-modal').hidden) { gsCloseLyricEditorModal(); return true; }
  if (R.on) { closeRh(); return true; }
  const sb = $('app-sidebar');
  if (sb && sb.classList.contains('open')) { closeMobileNav(); return true; }
  return false;
}

export function toggleMixerPopover() {
  const pop = $('mixer-popover');
  if (!pop) return;
  pop.hidden = !pop.hidden;
}

export function initGlobalShortcuts() {
  // Close modal when clicking directly on backdrop
  document.addEventListener('click', (e) => {
    const target = e.target;
    if (target && target.classList && target.classList.contains('wizard-backdrop')) {
      closeAnyOpenModal();
    }
    const mixerWrap = $('mixer-wrap');
    const mixerPop = $('mixer-popover');
    if (mixerPop && !mixerPop.hidden && mixerWrap && !mixerWrap.contains(target)) {
      mixerPop.hidden = true;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (closeAnyOpenModal()) e.preventDefault();
      return;
    }

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
    if (isTyping) return;

    // Alt + 1..6 switches modules
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key >= '1' && e.key <= '6') {
      e.preventDefault();
      const tab = TAB_ORDER[Number(e.key) - 1];
      if (tab) setTab(tab);
      return;
    }

    // Alt + T opens/closes Tuner
    if (e.altKey && (e.key === 't' || e.key === 'T')) {
      e.preventDefault();
      const tm = $('tuner-modal');
      if (tm && !tm.hidden) closeTunerModal();
      else openTunerModal();
      return;
    }

    // Alt + M toggles Mixer
    if (e.altKey && (e.key === 'm' || e.key === 'M')) {
      e.preventDefault();
      toggleMixerPopover();
      return;
    }

    // Spacebar toggles play/pause in Tree or Academy when no modal is open
    if (e.code === 'Space' && !e.altKey && !e.ctrlKey && !e.metaKey && tag !== 'BUTTON') {
      const anyModal = document.querySelector('.wizard-backdrop:not([hidden])');
      if (anyModal) return;
      if (appState.currentTab === 'tree') {
        e.preventDefault();
        playSong();
      } else if (appState.currentTab === 'academy') {
        e.preventDefault();
        reqToggleAuto();
      }
    }
  });
}
