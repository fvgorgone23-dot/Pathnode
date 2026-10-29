/*
 * Datos de Pathnode: iconos, lugares, grupos de búsqueda y orígenes.
 * Aquí está todo lo que cambia cuando cambia el edificio; la lógica vive en app.js.
 *
 * Se publica como `window.PN_DATOS` (scripts clásicos, sin módulos) para que index.html
 * siga abriéndose con doble clic desde el disco: los módulos ES exigen servirlo por http.
 * Debe cargarse ANTES que app.js.
 */
(function(){
'use strict';

// Iconos: solo el contenido interno del <svg> (viewBox 24x24, trazo). app.js los envuelve en ic().
var ICONOS={
 'search':'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
 'chev-l':'<path d="m15 18-6-6 6-6"/>','chev-r':'<path d="m9 18 6-6-6-6"/>',
 'arrow-r':'<path d="M5 12h14M12 5l7 7-7 7"/>','arrow-up':'<path d="M12 19V5M5 12l7-7 7 7"/>',
 'turn-r':'<path d="m15 14 5-5-5-5"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/>','turn-l':'<path d="m9 14-5-5 5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
 'stairs':'<path d="M3 20h5v-5h5v-5h5V5h3"/>','pin':'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
 'nav':'<path d="M3 11 22 2l-9 19-2-8z"/>','check':'<path d="M20 6 9 17l-5-5"/>','x':'<path d="M18 6 6 18M6 6l12 12"/>',
 'clock':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>','route':'<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
 'users':'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
 'book':'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
 'coffee':'<path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M6 2v3M10 2v3M14 2v3"/>',
 'flask':'<path d="M10 2v7.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V2"/><path d="M8.5 2h7M7 16h10"/>',
 'briefcase':'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
 'user':'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
 'calendar':'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
 'building':'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
 'home':'<path d="m3 11 9-8 9 8"/><path d="M5 10v10a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V10"/>',
 'map':'<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>'
};

// Contorno del pin del logo y del mapa; el origen (0,0) es la punta.
var PIN='M0 0C-8 -9 -11 -14 -11 -19a11 11 0 1 1 22 0C11 -14 8 -9 0 0z';

/*
 * Lugares, profesores y eventos (todos en la misma lista; `g` dice a qué grupo pertenecen).
 *   id    número único (lo usan FRECUENTES y los destinos recientes)
 *   g     grupo: 'lugares' | 'profesores' | 'eventos' (clave de GRUPOS)
 *   n     nombre que se muestra
 *   x     (opcional) detalle extra: cargo, materia u hora del evento
 *   b     edificio
 *   f     piso (0 = planta baja)
 *   m     metros desde la entrada: base de los pasos y de la distancia total (ver buildSteps)
 *   turn  hacia dónde se gira al final de la ruta: 'derecha' | 'izquierda'
 *   k     icono (clave de ICONOS)
 */
var LUGARES=[
 {id:1,g:'lugares',n:'Sala de juntas',b:'Torre Norte',f:2,m:60,turn:'derecha',k:'users'},
 {id:2,g:'lugares',n:'Biblioteca',b:'Edificio Principal',f:0,m:45,turn:'izquierda',k:'book'},
 {id:3,g:'lugares',n:'Cafetería',b:'Edificio Administrativo',f:0,m:30,turn:'derecha',k:'coffee'},
 {id:4,g:'lugares',n:'Laboratorio de Electrónica',b:'Torre Este',f:1,m:70,turn:'izquierda',k:'flask'},
 {id:5,g:'lugares',n:'Aula 204',b:'Torre Norte',f:2,m:55,turn:'izquierda',k:'users'},
 {id:6,g:'lugares',n:'Oficina de Admisiones',b:'Edificio Administrativo',f:1,m:40,turn:'derecha',k:'briefcase'},
 {id:7,g:'lugares',n:'Torre Norte',x:'Recepción',b:'Torre Norte',f:0,m:35,turn:'derecha',k:'building'},
 {id:8,g:'profesores',n:'Prof. Carolina Méndez',x:'Ingeniería de Software',b:'Torre Sur',f:1,m:50,turn:'izquierda',k:'user'},
 {id:9,g:'profesores',n:'Prof. Andrés Villalobos',x:'Bases de Datos',b:'Torre Norte',f:3,m:65,turn:'derecha',k:'user'},
 {id:10,g:'profesores',n:'Prof. Lucía Fernández',x:'Redes',b:'Torre Este',f:2,m:60,turn:'izquierda',k:'user'},
 {id:11,g:'eventos',n:'Charla: Realidad aumentada',x:'Hoy · 3:00 pm',b:'Edificio Principal',f:0,m:45,turn:'derecha',k:'calendar'},
 {id:12,g:'eventos',n:'Taller de prototipado',x:'Hoy · 5:30 pm',b:'Torre Norte',f:2,m:55,turn:'izquierda',k:'calendar'},
 {id:13,g:'eventos',n:'Feria de empleo',x:'Mañana · 9:00 am',b:'Edificio Principal',f:0,m:40,turn:'derecha',k:'calendar'}
];

// Tarjetas del menú principal: clave → [título, subtítulo, icono, color, placeholder del buscador].
var GRUPOS={
 lugares:['Lugares','Salones, oficinas, laboratorios y más','users','#14B8A6','Buscar lugar'],
 profesores:['Profesores','Consulta su ubicación','user','#3B82F6','Buscar profesor'],
 eventos:['Eventos','Charlas, talleres y actividades','calendar','#FF7A3D','Buscar evento']
};

// Destinos frecuentes del menú: [id del lugar, icono, color de fondo de la miniatura].
var FRECUENTES=[[2,'book','#E4D9C6'],[3,'coffee','#F0E2CE'],[7,'building','#BFD3E6']];

// Puntos de inicio: [clave, icono, texto]. La clave afecta a la distancia en buildSteps (app.js).
var ORIGENES=[['norte','pin','Entrada norte'],['sur','pin','Entrada sur'],['aqui','nav','Estoy en este punto']];

window.PN_DATOS={ICONOS:ICONOS,PIN:PIN,LUGARES:LUGARES,GRUPOS:GRUPOS,FRECUENTES:FRECUENTES,ORIGENES:ORIGENES};
})();
