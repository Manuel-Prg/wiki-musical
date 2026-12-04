import { $ } from '../../core/constants.js';
import { S, nn } from '../../core/state.js';

export const ACADEMY_LESSONS={
  bolero_lamento:{
    title:'Lamento en Re Menor (con adorno en traste 1)',
    desc:'Melodía paso a paso sobre Re menor armónica, rematando con el adorno expresivo del Fa en traste 1.',
    steps:[
      {string:1,fret:10,finger:'3',p:2,desc:'Tónica Re en 1ra cuerda'},
      {string:1,fret:9,finger:'2',p:1,desc:'Sensible Do# (escala menor armónica)'},
      {string:1,fret:10,finger:'3',p:2,desc:'Regreso a Re'},
      {string:2,fret:10,finger:'3',p:9,desc:'Quinta (La) en 2da cuerda'},
      {string:2,fret:8,finger:'1',p:7,desc:'Cuarta (Sol)'},
      {string:1,fret:5,finger:'1',p:9,desc:'Descenso a La en traste 5'},
      {string:1,fret:1,finger:'1',p:5,desc:'Adorno Fa en traste 1 sobre dominante'},
      {string:1,fret:0,finger:'Al aire',p:4,desc:'Resolución en Mi al aire'}
    ]
  },
  arp_continuo:{
    title:'Arpegio Circular en Re Menor (Cuerdas Abiertas)',
    desc:'Arpegio continuo combinando notas pisadas con la primera cuerda al aire para crear un espacio hipnótico.',
    steps:[
      {string:3,fret:7,finger:'3',p:2,desc:'Raíz Re en 3ra cuerda'},
      {string:2,fret:6,finger:'2',p:5,desc:'Tercera menor Fa'},
      {string:1,fret:5,finger:'1',p:9,desc:'Quinta La'},
      {string:1,fret:0,finger:'Al aire',p:4,desc:'Novena Mi al aire'},
      {string:2,fret:6,finger:'2',p:5,desc:'Retorno a Fa'},
      {string:3,fret:7,finger:'3',p:2,desc:'Cierre del bucle en Re'}
    ]
  },
  vals_cromatico:{
    title:'Vals Cromático Descendente',
    desc:'Movimiento de bajo descendente contestado por notas agudas en 1ra y 2da cuerda.',
    steps:[
      {string:4,fret:0,finger:'Al aire',p:2,desc:'Bajo Re al aire'},
      {string:1,fret:1,finger:'1',p:5,desc:'Agudo en Fa'},
      {string:5,fret:3,finger:'3',p:0,desc:'Bajo baja a Do'},
      {string:1,fret:0,finger:'Al aire',p:4,desc:'Mi al aire'},
      {string:5,fret:1,finger:'1',p:10,desc:'Bajo en Sib'},
      {string:2,fret:2,finger:'2',p:1,desc:'Do# sensible'},
      {string:5,fret:0,finger:'Al aire',p:9,desc:'Dominante La'}
    ]
  },
  requinto_clasico:{
    title:'Introducción de Requinto Tradicional',
    desc:'Frase melódica clásica para abrir un bolero en Re menor.',
    steps:[
      {string:3,fret:2,finger:'2',p:9,desc:'Arranque en La'},
      {string:2,fret:3,finger:'3',p:2,desc:'Salto a Re'},
      {string:1,fret:1,finger:'1',p:5,desc:'Fa en 1ra cuerda'},
      {string:1,fret:5,finger:'4',p:9,desc:'Extensión aguda a La'},
      {string:1,fret:3,finger:'2',p:7,desc:'Paso por Sol'},
      {string:1,fret:1,finger:'1',p:5,desc:'Caída a Fa'},
      {string:2,fret:2,finger:'2',p:1,desc:'Tensión en Do#'},
      {string:2,fret:3,finger:'3',p:2,desc:'Resolución en Re'}
    ]
  }
};

export function populateAcademySelectors(){
  const selRoot=$('acad-sc-root');
  if(!selRoot)return;
  selRoot.innerHTML=[...Array(12).keys()].map(i=>`<option value="${i}" ${i===S.root?'selected':''}>${nn(i)}</option>`).join('');
}
