/*
 * Datos de Pathnode: iconos, lugares, puntos de atención, profesores, eventos y opciones de pantalla.
 * Aquí está todo lo que cambia cuando cambia el campus (ahora, la UCAB Guayana); la lógica vive en app.js.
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
 'user-circle':'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.66V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.66"/>',
 'cap':'<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
 'calendar':'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
 'building':'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
 'door':'<rect x="5" y="2" width="14" height="20" rx="1.5"/><path d="M15 12h.01M3 22h18"/>',
 'home':'<path d="m3 11 9-8 9 8"/><path d="M5 10v10a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V10"/>',
 'map':'<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
 'lock':'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 'plus':'<path d="M12 5v14M5 12h14"/>',
 'shield':'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
 'info':'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
 'target':'<circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/>',
 'help':'<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
 'camera':'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
 'wifi':'<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
 'wifi-off':'<path d="M1 1l22 22M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.58 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
 'alert':'<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
 'logout':'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
 'edit':'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
 'trash':'<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
 'swap':'<path d="m17 1 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
 'settings':'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
};

// Contorno del pin del logo y del mapa; el origen (0,0) es la punta.
var PIN='M0 0C-8 -9 -11 -14 -11 -19a11 11 0 1 1 22 0C11 -14 8 -9 0 0z';

/*
 * Campus UCAB Guayana (Universidad Católica Andrés Bello, Prolongación Av. Atlántico, Puerto Ordaz; comparte campus con el
 * Colegio Loyola Gumilla). Datos adaptados el 2026-11-18. QUÉ ES REAL Y QUÉ ES PROVISIONAL:
 *   - Reales (hay fuente publicada): la Biblioteca Central (ucab.edu.ve/guayana/investigacion/biblioteca/), el auditorio, el
 *     anfiteatro, el Aula Verde (sendero ambiental) y los jardines con lago; y la Av. Atlántico como acceso.
 *   - Provisionales: las zonas (Zona central, Zona académica, Zona administrativa, Áreas verdes), los pisos, las distancias (m),
 *     los giros y los lugares como aulas, laboratorios, cafetín y secretaría. No se encontró un plano ni una lista oficial de
 *     edificios: sustituir por los del campus cuando se tengan. La UCAB no usa "módulo" ni "pabellón" en lo publicado.
 * Lugares de ejemplo. Todos son destinos de navegación.
 *   id    número único (lo usan FRECUENTES, los eventos y los destinos recientes)
 *   g     grupo: 'lugares' (clave de GRUPOS)
 *   n     nombre que se muestra          b  zona del campus     f  piso (0 = planta baja)
 *   c     categoría del filtro de Lugares: 'salon' | 'oficina' | 'lab' | 'servicio' | 'otro' (este solo sale en "Todos")
 *   m     metros desde la entrada: base de los pasos y de la distancia total (ver buildSteps en app.js)
 *   turn  hacia dónde se gira al final de la ruta: 'derecha' | 'izquierda'
 *   k     icono (clave de ICONOS)
 */
var LUGARES=[
 {id:1,g:'lugares',n:'Sala de juntas',b:'Zona administrativa',f:2,m:60,turn:'derecha',k:'users',c:'oficina'},
 {id:2,g:'lugares',n:'Laboratorio 1',b:'Zona académica',f:1,m:70,turn:'izquierda',k:'flask',c:'lab'},
 {id:3,g:'lugares',n:'Aula 101',b:'Zona académica',f:1,m:35,turn:'derecha',k:'users',c:'salon'},
 {id:4,g:'lugares',n:'Biblioteca Central',b:'Zona central',f:2,m:45,turn:'izquierda',k:'book',c:'servicio'},
 {id:5,g:'lugares',n:'Cafetín',b:'Zona central',f:0,m:30,turn:'derecha',k:'coffee',c:'servicio'},
 {id:6,g:'lugares',n:'Auditorio',b:'Zona central',f:1,m:50,turn:'izquierda',k:'users',c:'salon'},
 {id:7,g:'lugares',n:'Anfiteatro',b:'Áreas verdes',f:0,m:25,turn:'derecha',k:'users',c:'otro'},
 {id:8,g:'lugares',n:'Secretaría',b:'Zona administrativa',f:1,m:40,turn:'derecha',k:'briefcase',c:'oficina'},
 {id:9,g:'lugares',n:'Laboratorio 2',b:'Zona académica',f:2,m:75,turn:'izquierda',k:'flask',c:'lab'},
 {id:10,g:'lugares',n:'Aula Verde',b:'Áreas verdes',f:0,m:65,turn:'izquierda',k:'pin',c:'otro'}
];

// Puntos de atención: visibles para todos (también para visitantes). `b` es el sitio dentro del campus.
var ATENCION=[
 {id:21,g:'atencion',n:'Seguridad',b:'Entrada principal',f:0,m:20,turn:'derecha',k:'shield'},
 {id:22,g:'atencion',n:'Seguridad',b:'Estacionamiento',f:0,m:55,turn:'izquierda',k:'shield'},
 {id:23,g:'atencion',n:'Información',b:'Zona central',f:0,m:30,turn:'derecha',k:'info'}
];

/*
 * Profesores de ejemplo. Solo se ven con sesión iniciada. Cada uno decide qué comparte:
 *   on    true si comparte su ubicación (false → "Ubicación no disponible")
 *   modo  nivel de detalle: 'edificio' (edificio y piso) | 'salon' (cubículo exacto) | 'estado' (solo "Disponible
 *         para consulta": no se puede navegar hasta él)
 *   b, f, m, turn, s   dónde está de verdad (s = cubículo); `m` y `turn` alimentan la ruta como en LUGARES
 *   u     (opcional) usuario de USUARIOS que es este profesor: su `on` y su `modo` salen de lo que el personal
 *         configure en Ubicación (app.js ignora los de aquí), para que lo vea quien entre como estudiante.
 */
var PROFESORES=[
 {id:31,g:'profesores',n:'Prof. Pérez',on:true,modo:'estado',b:'Zona académica',f:1,m:50,turn:'izquierda',s:'Cubículo 2'},
 {id:32,g:'profesores',n:'Prof. Gómez',on:true,modo:'edificio',b:'Zona académica',f:2,m:48,turn:'derecha',s:'Cubículo 4'},
 {id:33,g:'profesores',n:'Prof. Rivas',u:'personal',on:false,modo:'edificio',b:'Zona académica',f:3,m:65,turn:'derecha',s:'Cubículo 12'},
 {id:34,g:'profesores',n:'Prof. Martínez',on:true,modo:'edificio',b:'Zona académica',f:1,m:52,turn:'izquierda',s:'Cubículo 7'},
 {id:35,g:'profesores',n:'Prof. López',on:true,modo:'edificio',b:'Zona académica',f:3,m:62,turn:'izquierda',s:'Cubículo 9'}
];

/*
 * Eventos de ejemplo. El personal los crea y edita en "Mis eventos"; app.js guarda esa lista en
 * localStorage y solo usa esta si no hay copia guardada.
 *   id    número único (desde 101)       t  tipo: 'evento' | 'charla' | 'taller' (clave de TIPOS)
 *   n     nombre                          l  id del lugar (de LUGARES): de ahí salen zona, piso y ruta
 *   h     hora "HH:MM" (24 h)            d  descripción (opcional)
 *   dia   días desde hoy (0 = hoy): app.js lo convierte en `fecha` ("AAAA-MM-DD") en cada carga, para que los de
 *         ejemplo siempre caigan en "Hoy" y "Esta semana". Al editar uno se borra `dia` y manda la `fecha` elegida.
 *   by    usuario que lo creó; "Mis eventos" muestra los suyos. Sin `by`, solo se ve en la agenda pública.
 */
var EVENTOS=[
 {id:101,n:'Charla de ciberseguridad',t:'charla',l:6,dia:0,h:'10:00',d:'Buenas prácticas para proteger tus cuentas.',by:'personal'},
 {id:102,n:'Taller de Python',t:'taller',l:2,dia:0,h:'14:00',d:'Introducción a Python para principiantes.',by:'personal'},
 {id:103,n:'Feria de proyectos',t:'evento',l:7,dia:0,h:'16:00',by:'personal'},
 {id:104,n:'Conversatorio UCAB',t:'charla',l:1,dia:0,h:'17:00',by:'personal'},
 {id:105,n:'Taller de prototipado',t:'taller',l:3,dia:1,h:'09:00'},
 {id:106,n:'Feria de empleo',t:'evento',l:7,dia:3,h:'10:00'}
];

/*
 * Tarjetas del menú principal y grupos de búsqueda: clave → [título, subtítulo, icono, color, placeholder del
 * buscador, requiere sesión]. El orden de las claves es el de las tarjetas. Solo Profesores requiere sesión
 * (el visitante ni siquiera ve la tarjeta).
 */
var GRUPOS={
 lugares:['Lugares','Salones, oficinas, laboratorios y más','building','#14B8A6','Buscar lugar'],
 profesores:['Profesores','Consulta su ubicación','user','#3B82F6','Buscar profesor',true],
 eventos:['Eventos','Charlas, talleres y actividades','calendar','#FF7A3D','Buscar evento'],
 atencion:['Seguridad e información','Vigilancia, orientación y ayuda','info','#7C5CE0','Buscar seguridad o información']
};

// Filtros de la lista de Lugares: [clave de `c`, texto]. "todos" no filtra. Sin abreviaturas ("Lab." se leía cortado).
// Se combinan con los filtros de zona y piso (app.js). Anfiteatro y Aula Verde ('otro') solo salen en "Todos".
var CATEGORIAS=[['todos','Todos'],['salon','Salones'],['oficina','Oficinas'],['lab','Laboratorios'],['servicio','Servicios']];

// Tipos de evento al crearlo: [clave, texto].
var TIPOS=[['evento','Evento'],['charla','Charla'],['taller','Taller']];

// Nivel de detalle al compartir la ubicación: [clave de `modo`, título, explicación, icono].
var NIVELES=[
 // La clave 'edificio' es interna (S.loc.nivel, modo de PROFESORES): se conserva aunque el texto diga "zona".
 ['edificio','Zona y piso','Muestra la zona del campus y el piso en el que estás','building'],
 ['salon','Salón o cubículo exacto','Muestra el salón o cubículo específico','door'],
 ['estado','Solo un estado','Muestra solo "Disponible para consulta"','user']
];

// Duración de la ubicación compartida: [minutos, texto]. Al terminar se apaga sola.
var DURACIONES=[[30,'30 minutos'],[60,'1 hora'],[120,'2 horas'],[240,'4 horas']];

// Roles: clave → [nombre que ve la persona, subtítulo, icono, color]. El rol se toma de la cuenta (USUARIOS), ya no se
// elige al entrar. "Personal autorizado" era un término interno: se cambió a "Profesor o personal" (Tabla I, H2).
var ROLES={
 visitante:['Visitante','Sin iniciar sesión','user','#64748B'],
 estudiante:['Estudiante','Con sesión','cap','#3B82F6'],
 personal:['Profesor o personal','Con sesión','briefcase','#14B8A6']
};

// Cuentas de prueba (inicio de sesión simulado, sin servidor): u = usuario, p = contraseña, rol = clave de ROLES.
// La de personal es la del profesor con `u:'personal'` (Prof. Rivas): lo que comparta lo ven los demás.
var USUARIOS=[
 {u:'estudiante',p:'1234',n:'Ana Pérez',rol:'estudiante'},
 {u:'personal',p:'1234',n:'Prof. Rivas',rol:'personal'}
];

// Destinos frecuentes (se muestran en la pestaña Recientes, no en Inicio): [id del lugar, icono, color de fondo de la miniatura].
var FRECUENTES=[[4,'book','#E4D9C6'],[5,'coffee','#F0E2CE'],[6,'users','#BFD3E6']];

// Puntos de encuentro para elegir la partida: [clave, icono, nombre, detalle].
// La clave afecta a la distancia en buildSteps (app.js).
// Las claves 'norte' y 'sur' son internas (la 'sur' suma 15 m): el texto es el del campus UCAB Guayana (provisional: ver LUGARES).
var PUNTOS=[['norte','pin','Entrada principal','Prolongación Av. Atlántico · Planta baja'],['sur','pin','Estacionamiento','Punto de encuentro · Planta baja']];

/*
 * Tutorial de la guía AR (RF-26): se muestra la primera vez que se usa la guía (la AR es la vista principal; no se puede
 * saltar, porque incluye el aviso de seguridad) y se puede volver a ver desde Ayuda. Cada paso: [icono, título, texto]. El último es el aviso de seguridad al caminar.
 */
var TUTORIAL=[
 ['camera','Guía AR con tu cámara','Las flechas aparecen sobre lo que ve la cámara trasera. Te pediremos permiso; no se graba nada y se apaga al salir de la guía.'],
 ['arrow-up','Sigue las flechas','Camina hacia donde apuntan. Si cambias de piso o debes girar, la guía te lo indica con tiempo.'],
 ['map','Si pierdes la señal, usa el mapa','Cuando la guía no sepa dónde estás te lo dirá. Puedes reintentar o pasar a la vista de mapa en cualquier momento.'],
 ['alert','Mira por dónde caminas','La guía es una ayuda, no un reemplazo de tus ojos. Detente para mirar la pantalla y cuida las escaleras y las puertas.']
];

// Preguntas frecuentes de la pantalla Ayuda: [pregunta, respuesta].
var AYUDA=[
 ['¿Cómo llego a un lugar?','Busca un lugar y selecciónalo. Esta demostración simula la ubicación y el avance de la ruta; también puedes elegir una entrada o un lugar de partida.'],
 ['¿Qué es la guía AR?','Es la vista principal de la guía: muestra las indicaciones sobre la imagen de tu cámara trasera. En esta demostración las flechas siguen la ruta a ritmo de caminata; todavía no detectan el pasillo. Está disponible en teléfonos y tabletas, y siempre puedes pasar al mapa.'],
 ['¿Por qué me piden la ubicación?','El permiso y el punto de partida son simulados: no se obtiene tu ubicación real. Puedes elegir una entrada o un lugar.'],
 ['¿Quién ve mi ubicación?','Nadie recibe tu ubicación real. El estado de compartir es una simulación local que termina al cumplirse el tiempo elegido.'],
 ['Cámara, ubicación y conexión','La cámara es real y la pide tu navegador; en Ajustes puedes apagarla. La ubicación y la conexión son simuladas: puedes probar el estado sin conexión y su recuperación.']
];

window.PN_DATOS={ICONOS:ICONOS,PIN:PIN,LUGARES:LUGARES,ATENCION:ATENCION,PROFESORES:PROFESORES,EVENTOS:EVENTOS,
  GRUPOS:GRUPOS,CATEGORIAS:CATEGORIAS,TIPOS:TIPOS,NIVELES:NIVELES,DURACIONES:DURACIONES,
  FRECUENTES:FRECUENTES,PUNTOS:PUNTOS,ROLES:ROLES,USUARIOS:USUARIOS,TUTORIAL:TUTORIAL,AYUDA:AYUDA};
})();
