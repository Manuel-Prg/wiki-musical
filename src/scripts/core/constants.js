export const $=id=>document.getElementById(id);

export function showToast(msg){
  const t=$('toast');
  t.textContent=msg;
  t.classList.add('show');
  clearTimeout(window._toastTm);
  window._toastTm=setTimeout(()=>t.classList.remove('show'),2700);
}

export const I18N={
  es:{
    m_home:'Inicio',
    m_tree:'Árbol de Progresión',
    m_dict:'Diccionario de Acordes',
    m_acad:'Academia de Requinto',
    m_gsuite:'Guitar Suite',
    m_vocal:'Modo Canto',
    m_rh:'Modo Ensayo',
    m_tuner:'Afinador',
    hero_ti:'Bienvenido a tu Estudio de Composición y Aprendizaje Musical',
    hero_sub:'Una plataforma modular e independiente diseñada para construir progresiones armónicas en loops visuales, explorar inversiones y bajos caminantes, entrenar escalas y requintos nota por nota, y ensayar en tiempo real con tu banda.',
    desc_tree:'Lienzo interactivo de nodos donde construyes loops armónicos cerrados para tu Intro, Verso, Coro y Puente. Arrastra acordes libremente, enlaza progresiones con el conector (+), configura cada loop desde su engrane central (⚙️) y superpón múltiples instrumentos en paralelo.',
    desc_dict:'Explorador completo de acordes, tríadas, séptimas, novenas y bajos invertidos (/Slash Chords). Visualiza las pisadas exactas en guitarra, piano y bajo junto con los grados diatónicos de cualquier tonalidad.',
    desc_acad:'Entrenador visual paso a paso sobre el diapasón. Aprende introducciones de requinto, ejercicios Spider para soltar los dedos y escalas completas mostrando una sola nota a la vez.',
    desc_rh:'Vista a pantalla completa de alto contraste pensada para tocar en vivo o en el cuarto de ensayo. Muestra el acorde actual en tamaño gigante, Karaoke sincronizado, mapas de mástil completo y control directo de tempo.',
    desc_gsuite:'Estudio de composición en tablatura y diapasón interactivo estilo Guitar Pro. Coloca notas traste por traste sobre cada cuerda, escribe la letra para Karaoke, reproduce con metrónomo y activa tu asistente IA.',
    desc_vocal:'Entrenador de entonación vocal estilo Smule en tiempo real. Practica ejercicios de vocalización (Ma Me Mi Mo Mu, Do Re Mi, Arpegios) viendo tu afinación por colores.'
  },
  en:{
    m_home:'Home',
    m_tree:'Progression Tree',
    m_dict:'Chord Dictionary',
    m_acad:'Requinto Academy',
    m_gsuite:'Guitar Suite',
    m_vocal:'Vocal Studio',
    m_rh:'Rehearsal Mode',
    m_tuner:'Tuner',
    hero_ti:'Welcome to Your Music Composition & Learning Studio',
    hero_sub:'An independent modular platform designed to build harmonic progressions in visual loops, explore inversions and slash chords, practice scales step-by-step on the fretboard, and rehearse live.',
    desc_tree:'Interactive node canvas where you build closed harmonic loops for your Intro, Verse, Chorus, and Bridge. Drag chords freely, link progressions with (+), configure each loop via its center gear (⚙️), and layer parallel instruments.',
    desc_dict:'Complete chord explorer for triads, sevenths, ninths, and slash chords (/Bass). View exact fingerings on guitar, piano, and bass along with diatonic scale degrees.',
    desc_acad:'Step-by-step fretboard trainer. Learn requinto intros, rock spider finger exercises, and full scales note by note with string, fret, and finger guides.',
    desc_rh:'High-contrast fullscreen view built for live playing or band rehearsal. Displays giant current chord, live Karaoke lyrics, full neck maps, and direct tempo control.',
    desc_gsuite:'Guitar Pro style tablature and interactive fretboard studio. Place notes fret-by-fret on each string, add Karaoke lyrics, play with metronome, and toggle the modular AI.',
    desc_vocal:'Smule-style real-time vocal pitch trainer. Practice vocal warmups (Ma Me Mi Mo Mu, Do Re Mi, Arpeggios) with color-coded pitch accuracy.'
  }
};

export const NS={
  do:{
    s:['Do','Do#','Re','Re#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si'],
    f:['Do','Reb','Re','Mib','Mi','Fa','Solb','Sol','Lab','La','Sib','Si'],
    dual:['Do','Do# / Reb','Re','Re# / Mib','Mi','Fa','Fa# / Solb','Sol','Sol# / Lab','La','La# / Sib','Si']
  },
  c:{
    s:['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],
    f:['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'],
    dual:['C','C# / Db','D','D# / Eb','E','F','F# / Gb','G','G# / Ab','A','A# / Bb','B']
  }
};

export const TY={
  '':[0,4,7],m:[0,3,7],dim:[0,3,6],aug:[0,4,8],sus2:[0,2,7],sus4:[0,5,7],
  6:[0,4,7,9],m6:[0,3,7,9],7:[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],
  m7b5:[0,3,6,10],dim7:[0,3,6,9],'7sus4':[0,5,7,10],9:[0,4,7,10,2],
  maj9:[0,4,7,11,2],m9:[0,3,7,10,2],add9:[0,4,7,2],madd9:[0,3,7,2],'7b9':[0,4,7,10,1],'7b13':[0,4,7,10,8]
};

export const RHYTHM_NAMES={
  bolero:'Arpegio Bolero',
  arp16:'ARP Continuo',
  strum:'Rasgueo',
  updown:'Up & Down',
  ballad:'Balada Piano',
  bassline:'Bajo Caminante'
};

export const INST_NAMES={
  nylon:'Gtr. Nylon',
  steel:'Gtr. Acústica Acero',
  clean:'Gtr. Limpia',
  chorus:'Gtr. 12 Cuerdas',
  tremolo:'Gtr. Trémolo',
  drive:'Gtr. Overdrive',
  grand:'Piano de Cola',
  epiano:'Piano Rhodes',
  organ:'Órgano Hammond',
  strings:'Strings / Cuerdas',
  ocarina:'Ocarina / Flauta',
  bass:'Bajo Eléctrico'
};

export const TUN={
  std:[['Estándar (E A D G B E)','Standard'],'E A D G B E',[40,45,50,55,59,64]],
  req:[['Requinto (A D G C E A)','Requinto'],'A D G C E A',[45,50,55,60,64,69]],
  drop:[['Drop D (D A D G B E)','Drop D'],'D A D G B E',[38,45,50,55,59,64]],
  half:[['Medio tono abajo (Eb Ab Db Gb Bb Eb)','Half step down'],'Eb Ab Db Gb Bb Eb',[39,44,49,54,58,63]],
  dstd:[['Tono abajo (D G C F A D)','Whole step down'],'D G C F A D',[38,43,48,53,57,62]],
  openD:[['Re Abierto (D A D F# A D)','Open D'],'D A D F# A D',[38,45,50,54,57,62]]
};

export const BASS_TUN={
  std4:[['Bajo 4 Cuerdas Estándar (E A D G)','4-String Standard'],'E A D G',[28,33,38,43]],
  dropD:[['Bajo Drop D (D A D G)','Bass Drop D'],'D A D G',[26,33,38,43]],
  half4:[['Bajo Medio Tono Abajo (Eb Ab Db Gb)','Bass Half Step Down'],'Eb Ab Db Gb',[27,32,37,42]],
  std5:[['Bajo 5 Cuerdas (B E A D G)','5-String Standard'],'B E A D G',[23,28,33,38,43]]
};

export const SC={
  M:[0,2,4,5,7,9,11],
  m:[0,2,3,5,7,8,10],
  mharm:[0,2,3,5,7,8,11],
  dorian:[0,2,3,5,7,9,10],
  phrygian:[0,1,3,5,7,8,10],
  pentm:[0,3,5,7,10]
};
