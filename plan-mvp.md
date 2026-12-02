# Plan de trabajo: MVP de la guía AR con cámara real (presentación 2026-12-03)

> Plan temporal. Al terminar, lo útil queda en comentarios de `app.js`/`datos.js` y este archivo se borra.
> Es el paso previo a `plan-ar.md` (WebXR con flechas ancladas), que sigue igual.

## Qué se presenta

La guía AR deja de ser un pasillo dibujado: muestra la **cámara trasera real** del teléfono con la flecha,
la instrucción y los metros restantes encima. Funciona en cualquier teléfono moderno (Android o iPhone)
desde un enlace HTTPS. **Se presenta como "guía visual con cámara"**: las flechas siguen el paso de la ruta,
todavía no están fijadas al pasillo (eso es la fase WebXR de `plan-ar.md`).

## Criterio de comprobación

En un teléfono real, por HTTPS:
1. Al abrir la guía AR se pide el permiso de cámara del navegador y se ve la cámara trasera de fondo.
2. La flecha, la instrucción y los metros se leen bien sobre la imagen de la cámara.
3. La guía avanza a ritmo de caminata, cambia de indicación en cada paso y llega a "¡Llegaste!".
4. Rechazar el permiso lleva a "Cámara desactivada", y desde ahí se puede reintentar o seguir con el mapa.
5. Al salir de la guía la cámara se apaga (se apaga el indicador del navegador).
6. Abierto sin HTTPS o sin cámara, la guía sigue funcionando con el pasillo dibujado y sin errores.
7. El escritorio no cambia: sigue mostrando solo el mapa.

## Tareas (orden de ejecución)

| # | Tarea | Archivo | Tiempo |
|---|---|---|---|
| 1 | Módulo de cámara: `getUserMedia` con cámara trasera, un solo `<video>` que se reinserta en la caja AR tras cada `render()` (el render reescribe `#app` y si no, el video parpadearía), y apagado al salir de la guía | `app.js` | 1 h |
| 2 | Permiso real: "Permitir" pide la cámara de verdad. Si se rechaza, pasa a "Cámara desactivada" con Reintentar y Seguir con el mapa. Si no hay HTTPS o no hay cámara, cae al pasillo dibujado | `app.js` | 30 min |
| 3 | Escena sobre la cámara: el dibujo del pasillo pasa a ser transparente cuando hay video, con sombra oscura en las flechas para que se lean sobre cualquier fondo | `app.js`, `styles.css` | 30 min |
| 4 | Ritmo de caminata: con cámara, la guía avanza 0,3 m cada 250 ms (1,2 m/s); sin cámara se mantiene la velocidad rápida de demostración | `app.js` | 15 min |
| 5 | Interruptor de Cámara en Ajustes: apagarlo detiene la cámara y encenderlo la vuelve a pedir | `app.js` | 15 min |
| 6 | Textos honestos: permiso, tutorial, Ayuda, Ajustes y la etiqueta de la caja ("Cámara en vivo · indicaciones de demostración") dejan de decir que la cámara no se enciende | `app.js`, `datos.js` | 20 min |
| 7 | Comentarios del encabezado de `app.js` que hoy dicen "todo es simulado" | `app.js` | 10 min |
| 8 | Prueba local: sintaxis en Node y prueba en navegador con cámara falsa y vista de móvil (permiso aceptado y rechazado) | — | 30 min |
| 9 | Publicar por HTTPS (GitHub Pages del repo) y probar en tu teléfono con los 7 puntos de arriba | — | 30 min |
| 10 | Commit | — | 5 min |

**Total: unas 4 horas** incluida la prueba en el teléfono.

## Guion sugerido para la demo (2 minutos)

1. Entrar como visitante → buscar "Biblioteca Central" → elegir la entrada principal.
2. Aceptar la cámara → mostrar la flecha sobre el pasillo real y caminar unos pasos.
3. Mostrar el cambio de indicación (giro o escalera) y la llegada.
4. Pasar a la pestaña Mapa para mostrar la ruta completa.
5. Cerrar con la siguiente fase: flechas fijas en el pasillo con WebXR y rutas medidas (`plan-ar.md`).

## Riesgos y plan B

- **No hay HTTPS el día de la demo** → reenvío de puertos por USB desde la PC (`chrome://inspect`), o mostrar la
  guía con el pasillo dibujado, que sigue funcionando.
- **El navegador del teléfono bloquea la cámara** → revisar los permisos del sitio en Chrome antes de la demo.
- **Las distancias y giros son de ejemplo** (`datos.js`): no hay que prometer que la ruta coincide con el edificio real.

## Decisiones pendientes

- [x] Publicar en GitHub Pages (decidido 2026-12-02; el enlace es público).
- [x] Avance automático a ritmo de caminata (decidido 2026-12-02).
