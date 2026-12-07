#!/usr/bin/env node
/*
 * Pruebas de las rutas de geo.js, sobre todo los caminos interiores (puntos intermedios). Sin dependencias:
 *     node herramientas/prueba_geo.js
 * Sale con código 1 si algo falla. Los caminos de prueba se arman aquí sobre un edificio real de campus.js (el que
 * contiene la Biblioteca), así que si se regenera campus.js con otro OSM las pruebas siguen teniendo sentido.
 */
'use strict';
global.window = global;
require('../campus.js');
var GEO = require('../geo.js');
var C = window.PN_CAMPUS;

var fallos = 0;
function ok(cond, nombre) { console.log((cond ? 'ok    ' : 'FALLA ') + nombre); if (!cond) fallos++; }
function igual(p, q) { return GEO.dist(p, q) < 0.5; }
function pasa(r, p) { return r.pts.some(function (x) { return igual(x, p); }); }
function textos(st) { return st.map(function (s) { return s.t; }); }
// Punto a `m` metros de `p` con rumbo `grados` (0 = norte).
function mover(p, grados, m) {
  var a = grados * Math.PI / 180;
  return [p[0] + Math.cos(a) * m / 110574, p[1] + Math.sin(a) * m / (Math.cos(p[0] * Math.PI / 180) * 111320)];
}

var BIBLIO = [8.2967848, -62.711615], AUDIT = [8.2961093, -62.7117178], ANFI = [8.296344, -62.7119404];

/* (a) Sin caminos, las rutas son las de antes. Valores tomados de geo.js en el commit 02cad24 (2026-12-03). */
GEO.ponerCaminos([]);
[[BIBLIO, AUDIT, 89.30, 10], [ANFI, BIBLIO, 64.14, 6], [C.limite[0], AUDIT, 251.46, 20]].forEach(function (c, k) {
  var r = GEO.ruta(c[0], c[1]);
  ok(r.total.toFixed(2) === c[2].toFixed(2) && r.pts.length === c[3], '(a) sin caminos, ruta ' + (k + 1) + ' igual que antes (' + r.total.toFixed(2) + ' m)');
});
// Escaleras de OSM: "Toma las escaleras" va justo antes de "Sigue por la escalera" (hasta el 2026-12-03 la escalera
// empezaba un tramo antes y en esta ruta el aviso no salía).
var t4 = textos(GEO.pasos(GEO.ruta(C.limite[0], AUDIT), { f: 0 }));
ok(t4[t4.indexOf('Sigue por la escalera') - 1] === 'Toma las escaleras', '(a) la escalera de OSM se anuncia justo antes');
var sinCam = GEO.ruta(ANFI, BIBLIO, { fb: 2 });
ok(GEO.pasos(sinCam, { f: 2 }).pop().d === 'Entra y sube al piso 2', '(a) sin caminos en el piso 2: "Entra y sube al piso 2"');

/* Edificio de la Biblioteca y un camino interior: puerta → pie de la escalera → arriba (piso 2) → salón. */
var ed = C.edificios.filter(function (e) { return e.n && GEO.dentro(BIBLIO, e.p); })[0];
ok(!!ed, 'hay un edificio con nombre que contiene la Biblioteca (' + (ed && ed.n) + ')');
var centro = ed.p.reduce(function (s, p) { return [s[0] + p[0] / ed.p.length, s[1] + p[1] / ed.p.length]; }, [0, 0]);
// La puerta: el vértice del edificio más cercano al origen (Anfiteatro), corrido 1 m hacia adentro.
var vert = ed.p.slice().sort(function (x, y) { return GEO.dist(x, ANFI) - GEO.dist(y, ANFI); })[0];
var PUERTA = mover(vert, GEO.rumbo(vert, centro), 1);
var ESC = centro, SALON = mover(centro, 0, 8);
var camino = { id: 1, n: 'Prueba', pts: [
  { lat: PUERTA[0], lng: PUERTA[1], f: 0, t: 'puerta' },
  { lat: ESC[0], lng: ESC[1], f: 0 },
  { lat: ESC[0], lng: ESC[1], f: 2 },
  { lat: SALON[0], lng: SALON[1], f: 2 }
] };

/* (b) Exterior → salón del piso 2: pasa por la puerta y la escalera, y la guía lo dice. */
GEO.ponerCaminos([camino]);
var r = GEO.ruta(ANFI, SALON, { fa: 0, fb: 2 });
var st = GEO.pasos(r, { f: 2 });
ok(!r.recta, '(b) la ruta usa la red (no es línea recta)');
ok(pasa(r, PUERTA) && pasa(r, ESC), '(b) pasa por la puerta y por la escalera');
ok(r.pisoFin === 2 && r.pisos[r.pisos.length - 1] === 2, '(b) llega al piso 2');
ok(textos(st).some(function (t) { return /entra al edificio/i.test(t); }), '(b) dice "Entra al edificio"');
var subir = st.filter(function (s) { return s.t === 'Toma las escaleras y sube al piso 2'; })[0];
ok(!!subir && subir.pf === 2 && subir.up === true, '(b) dice "Toma las escaleras y sube al piso 2" (pf=2, up)');
ok(textos(st).indexOf('Sube hasta el piso 2') >= 0, '(b) el tramo de escalera es "Sube hasta el piso 2"');
ok(st[st.length - 1].d === 'Ya casi llegas', '(b) al final no repite "sube al piso 2"');
var iEsc = r.pisos.indexOf(2);
ok(Math.abs(r.acum[iEsc] - r.acum[iEsc - 1] - 2 * GEO.ALTO_PISO) < 0.5, '(b) la escalera suma 2 pisos × ' + GEO.ALTO_PISO + ' m');
console.log('      ' + textos(st).join(' | '));

/* (b2) Al revés: del salón del piso 2 hacia afuera, baja y sale. */
var vuelta = GEO.pasos(GEO.ruta(SALON, ANFI, { fa: 2, fb: 0 }), { f: 0 });
ok(textos(vuelta).some(function (t) { return /baja a la planta baja/.test(t); }), '(b2) de vuelta: "Toma las escaleras y baja a la planta baja"');
ok(textos(vuelta).some(function (t) { return /sal del edificio/i.test(t); }), '(b2) de vuelta: "Sal del edificio"');

/* (b3) Proyectar con el barómetro: en el piso 2 no se engancha al tramo de planta baja que está debajo. */
var arriba = mover(ESC, 0, 3);
var p2 = GEO.proyectar(r, arriba, 0, 2), p0 = GEO.proyectar(r, arriba, 0, 0);
ok(p2.m > r.acum[iEsc] - 0.5 && p0.m <= r.acum[iEsc - 1] + 0.5, '(b3) proyectar respeta el piso (piso 2: ' + p2.m.toFixed(1) + ' m, planta baja: ' + p0.m.toFixed(1) + ' m)');

/* (c) Un camino suelto (solo piso 2, sin escalera ni puerta) no se une a nada y se ignora. */
GEO.ponerCaminos([{ id: 2, pts: [{ lat: SALON[0], lng: SALON[1], f: 2 }, { lat: ESC[0], lng: ESC[1], f: 2 }] }]);
var rc = GEO.ruta(ANFI, SALON, { fb: 2 });
ok(rc.pisoFin === 0 && GEO.pasos(rc, { f: 2 }).pop().d === 'Entra y sube al piso 2', '(c) camino suelto ignorado: vuelve a "Entra y sube al piso 2"');

/* (e) Un camino detrás del origen no desvía la ruta (el caso que descartó "ir al punto más cercano"). */
GEO.ponerCaminos([]);
var base = GEO.ruta(ANFI, BIBLIO);
var atras = GEO.rumbo(BIBLIO, ANFI), A1 = mover(ANFI, atras, 5), A2 = mover(ANFI, atras, 15);
GEO.ponerCaminos([{ id: 3, pts: [{ lat: A1[0], lng: A1[1], f: 0, t: 'puerta' }, { lat: A2[0], lng: A2[1], f: 0 }] }]);
var re = GEO.ruta(ANFI, BIBLIO);
ok(!pasa(re, A1) && !pasa(re, A2) && Math.abs(re.total - base.total) < 0.01, '(e) un punto 5 m detrás no cambia la ruta (' + re.total.toFixed(2) + ' m)');

/* (f) Sin puerta marcada, el grupo se une por su primer punto. */
GEO.ponerCaminos([{ id: 4, pts: camino.pts.map(function (q) { return { lat: q.lat, lng: q.lng, f: q.f }; }) }]);
var rf = GEO.ruta(ANFI, SALON, { fb: 2 });
ok(rf.pisoFin === 2 && pasa(rf, PUERTA), '(f) sin puerta marcada, se entra por el primer punto del camino');

/* (g) Un trayecto corto del mismo piso sigue los puntos del pasillo, aunque la recta sea menor de 30 m. */
GEO.ponerCaminos([camino]);
var corto = GEO.ruta(ESC, SALON, { fa: 2, fb: 2 });
ok(!corto.recta && corto.interior.some(Boolean), '(g) un trayecto interior corto usa el camino marcado');

GEO.ponerCaminos([]);
console.log(fallos ? fallos + ' prueba(s) fallaron' : 'Todo bien');
process.exit(fallos ? 1 : 0);
