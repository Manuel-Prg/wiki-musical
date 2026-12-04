# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** Guitarristas y requintistas autodidactas (principiantes a intermedios) practicando y componiendo en casa.
- **Secondary:** Estudiantes de música y canto que practican afinación, teoría musical y digitación usando el micrófono en tiempo real.

## Product Purpose

Wiki Musical permite componer progresiones de acordes, escribir tablaturas multipista, consultar voicings, practicar requinto y canto con retroalimentación de micrófono en vivo y ensayar canciones completas desde el navegador. El éxito significa que un músico o estudiante pueda abrir la app y pasar de aprender teoría o afinar su instrumento a practicar, componer y ensayar sin instalar software externo ni configurar cuentas.

## Positioning

Suite musical todo-en-uno gratuita y 100% en el navegador —sin instalar Guitar Pro ni DAWs— que une en un solo flujo composición armónica (árbol de progresiones y tablatura multipista), práctica interactiva con detección de tono por micrófono (requinto, afinador y canto) y ensayo en vivo con teleprompter.

## Operating Context

- Uso doméstico e individual con instrumento físico (guitarra, requinto o bajo) y/o voz frente a la pantalla, con audio por altavoces/audífonos y micrófono del dispositivo.
- Trabajo bilingüe (español principal, inglés secundario) con alternancia de nomenclatura musical (`Do-Re-Mi` y `C-D-E`).
- Sesiones continuas entre módulos conectados: progresiones creadas en el Árbol alimentan el Modo Ensayo y las pistas/letras se editan en Guitar Suite con exportación/importación MIDI y persistencia local.

## Capabilities and Constraints

- **Arquitectura 100% client-side:** debe operar íntegramente en el navegador usando Web Audio API, detección de pitch por micrófono, Canvas/SVG y `localStorage`, sin backend obligatorio.
- **Idioma y nomenclatura:** bilingüe ES/EN con español como idioma principal y soporte dual de cifrado latino (`Do-Re-Mi`) y americano (`C-D-E`).
- **Módulos activos:** Inicio (Launchpad), Árbol de Progresión (con Maestro IA, generador aleatorio y biblioteca local tipo RAG), Diccionario de Acordes, Academia de Requinto (diapasón interactivo, círculo de quintas, ejercicios de digitación y modo maestro con micrófono), Guitar Suite (tablatura continua multipista, editor de letras, MIDI `.mid` y Maestro IA), Modo Canto (entrenador vocal de afinación), Modo Ensayo (pantalla completa con karaoke), Afinador interactivo de barra y Caja de Ritmos.
- **Decisiones abiertas:**
  - Nombre comercial definitivo y conservación o retiro de la marca actual ("Wiki Musical · Power By SkofGzz") y el enlace de apoyo externo: sin confirmar como compromiso permanente.
  - Requisitos formales de accesibilidad o cumplimiento normativo específico: no establecidos aún.

## Evidence on Hand

- Aplicación web funcional modularizada en Astro (`src/pages/index.astro`, `src/components/`, `src/scripts/`, `src/styles/`) y referencia original en `wiki_musical_suite.html`.
- Motor de audio sintético Web Audio, 10 presets de caja de ritmos, lecciones de requinto/digitación, biblioteca base de teoría musical en memoria/localStorage y soporte de ejercicios vocales implementados en el repositorio.
- **Ausencias que no deben fabricarse:** testimonios de usuarios, métricas de adopción, casos de estudio, prensa, precios o planes de pago.

## Product Principles

1. **Cero fricción en el navegador:** todo instrumento, práctica y herramienta de composición debe funcionar al instante en el cliente sin descargas, cuentas ni servidores obligatorios.
2. **Aprender haciendo con oído y micrófono:** la teoría (acordes, escalas, círculo de quintas) se conecta siempre con sonido inmediato y verificación práctica en vivo.
3. **Flujo unificado entre módulos:** una idea armónica o tablatura debe fluir entre composición, práctica individual y ensayo sin obligar al usuario a cambiar de herramienta.
4. **Claridad bilingüe y notación flexible:** respetar siempre el idioma español principal, el soporte inglés y el cambio instantáneo entre cifrado latino y americano.
