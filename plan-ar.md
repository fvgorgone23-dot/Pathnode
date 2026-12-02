# Plan de implementación: realidad aumentada real en Pathnode (RF-07 y RF-08)

> Plan de trabajo temporal (2026-12-01). Al terminar, lo útil pasa a comentarios en `app.js`/`datos.js`
> y este archivo se borra. Base: `pathnode-rf-07-y-rf-08-20261125-140004-68b4a5db/report.md`.

## Decisión: web primero (WebXR) y empaquetar para Android después

**Se queda en web por ahora.** Razones:

1. El informe da a **WebXR viabilidad media** para un piloto de un tramo, un giro y un origen conocido, y
   esa evidencia es la única que tenemos. Una app nativa (Kotlin + ARCore) no da más precisión en
   interiores: comparte el mismo motor (ARCore) y los mismos límites de luz, paredes lisas y pérdida de
   seguimiento.
2. Todo el prototipo (1245 líneas de `app.js`, mapa SVG, banner, guía, pantallas de estado, accesibilidad
   auditada) es JavaScript sin framework. Migrar a nativo es reescribirlo y repetir la auditoría Android.
3. Lo que hoy falta no es la plataforma, sino **datos reales**: `datos.js` declara provisionales las
   distancias, los giros y los pisos. Sin un tramo medido, ninguna AR (web o nativa) puede guiar bien.
4. Salida a Android sin reescribir: empaquetar la web como **Trusted Web Activity** (Bubblewrap). Una TWA
   corre en Chrome, así que WebXR debería funcionar igual; hay que confirmarlo en la fase 0.
   **No usar Capacitor/Cordova/WebView**: el WebView de Android no soporta WebXR.

**Cuándo sí pasar a nativo (ARCore + Kotlin, p. ej. con SceneView):** si en la fase 0 WebXR falla en el
teléfono de prueba y ARCore nativo (app de muestra de Google) sí funciona en el mismo pasillo; o si se
necesitan Augmented Images / Cloud Anchors para relocalizar, que WebXR no ofrece de forma estable.
iPhone queda fuera: Safari no soporta WebXR `immersive-ar`.

## Criterio de comprobación

- **Fase 0 (puerta):** en un Android físico de la lista de ARCore, una flecha colocada sobre el giro real
  permanece en su punto físico al mover el teléfono y ayuda a tomar el giro correcto. Sin esto no se sigue
  con WebXR.
- **RF-07:** las rutas medidas coinciden con el plano en cada giro, acceso y piso; la suma de metros se
  desvía ≤ 10 % de la medición de campo; el tiempo estimado se compara con un recorrido cronometrado.
- **RF-08:** 5 recorridos con luz habitual y 5 con poca luz (si se puede): giros correctos, error de
  distancia restante en puntos conocidos, pérdidas de seguimiento, modelo de teléfono. Forzar una pérdida
  y comprobar que se ofrece recalibrar o volver al mapa.

## Fase 0 · Prueba de dispositivo (días 1–3) — decide todo lo demás

- [ ] Conseguir un Android de la [lista de ARCore](https://developers.google.com/ar/devices) con Chrome y
      "Servicios de Google Play para RA" actualizados. Anotar modelo y versión.
- [ ] Servir el proyecto por HTTPS: `chrome://inspect` → reenvío de puertos a `localhost` desde la PC, o un
      túnel HTTPS. WebXR exige contexto seguro; abrir `index.html` con doble clic no sirve para esto.
- [ ] Página aislada `prueba-xr.html` (no toca `app.js`): `navigator.xr.isSessionSupported('immersive-ar')`,
      sesión con `requiredFeatures: ['local-floor']` y `optionalFeatures: ['hit-test','dom-overlay']`,
      una flecha 3D (Three.js desde cdnjs, versión fija) a N metros al frente del punto de calibración.
- [ ] Probar en el pasillo elegido: ¿aparece la flecha?, ¿se queda fija?, ¿coincide con el giro? Registrar
      también si `dom-overlay` funciona (lo necesitamos para el banner y los botones sobre la cámara).
- [ ] Repetir la misma prueba empaquetada como TWA (Bubblewrap) para confirmar que WebXR funciona dentro.
- [ ] **Decisión go/no-go**, registrada en el commit:
      - pasa → fases 2 y 3 con WebXR;
      - falla WebXR pero la muestra nativa de ARCore funciona → replantear a nativo para RF-08 (RF-07 sigue en web);
      - falla todo → RF-08 se entrega como "cámara + guía por pasos" (cámara real de fondo con
        `getUserMedia`, sin flechas ancladas) y se registra como alcance parcial.

## Fase 1 · Datos reales de un sector (días 1–8, en paralelo con la fase 0)

- [ ] Elegir el sector: la entrada principal, 2–3 destinos (p. ej. Biblioteca Central, que es real) y un
      cambio de piso solo si hay acceso.
- [ ] Conseguir plano o levantar croquis; medir con cinta o distanciómetro la línea de paso de pasillos y
      escaleras. Marcar nodos en puertas, cruces y accesos, con un punto de calibración reconocible
      (p. ej. el marco de la puerta de entrada) y su rumbo.
- [ ] En `datos.js`: pasar las rutas a un **grafo** (nodos con `x,y,piso`; aristas con metros medidos y tipo
      pasillo/escalera). Marcar en comentarios qué es medido (fecha) y qué sigue provisional.
- [ ] En `app.js`: calcular la ruta con Dijkstra sobre el grafo; generar los pasos (recto, giro, escalera)
      a partir de los ángulos entre aristas. Mantener la salida con la forma que ya consumen el mapa SVG,
      el banner y la guía, para no tocar las pantallas.
- [ ] Tiempo: reemplazar los 30 m/min fijos por la velocidad medida en caminatas cronometradas, con
      penalización aparte para escaleras.
- [ ] Prueba en Node (como hizo el informe) de las rutas del sector: metros y pasos esperados.

## Fase 2 · Guía AR real con WebXR (días 4–12, solo si pasó la fase 0)

- [ ] Módulo nuevo `ar.js` (script clásico, como `datos.js`) que encapsula WebXR y Three.js; `app.js` solo
      llama `AR.iniciar(ruta, alPaso, alPerder)` y `AR.terminar()`. Si `navigator.xr` no existe o no
      soporta `immersive-ar`, la guía usa la simulación actual o el mapa, sin errores.
- [ ] **Calibración:** pantalla "Ponte en <punto de calibración> mirando hacia <dirección>" y botón
      "Estoy aquí". Ese instante fija el origen: transforma los nodos del grafo (metros en el plano) a
      coordenadas de la sesión `local-floor` con la posición y el rumbo del teléfono.
- [ ] **Flechas ancladas:** colocar flechas sobre el suelo en cada nodo de giro y marcas cada pocos metros
      en tramos rectos; mostrar solo las próximas para no saturar.
- [ ] **Avance:** proyectar la posición del visor sobre el segmento actual de la ruta → metros recorridos;
      distancia restante = total − recorridos. Cambiar de paso al pasar cerca del nodo de giro. Esto
      sustituye a `simTick` (1 m cada 250 ms) cuando hay AR real; la simulación queda para escritorio y demo.
- [ ] **Interfaz sobre la cámara** con `dom-overlay`: reutilizar el banner de metros/minutos y la instrucción
      actual. La X de "Terminar guía" sigue funcionando.
- [ ] **Pérdida de seguimiento:** cuando el pose del visor sea `emulatedPosition` o deje de llegar, pasar
      `S.track='perdida'`, ocultar flechas, pausar la distancia y ofrecer "Recalibrar" o "Ver mapa"
      (los estados `ubicando/activo/perdida` ya existen en `app.js`).
- [ ] **Permisos reales:** el permiso de cámara deja de ser simulado; actualizar Ayuda, tutorial, perfil y
      ajustes (hoy dicen explícitamente que nada enciende la cámara, corrección H05 de la auditoría).
- [ ] Cambio de piso: en este piloto, al llegar a la escalera, terminar el tramo AR y pedir recalibrar en
      el punto de calibración del piso siguiente. No intentar seguimiento continuo entre pisos.

## Fase 3 · Verificación en campo y demostración (días 13–15)

- [ ] Recorrer las rutas del sector según el criterio de comprobación y anotar resultados en el commit o
      en comentarios fechados junto al código que justifican (umbral de cambio de paso, velocidad, etc.).
- [ ] Registrar qué modelos y condiciones quedaron cubiertos. Con un solo teléfono, la evidencia vale solo
      para ese modelo. Si falla con poca luz: RF-08 como piloto limitado y RNF-02 pendiente.

## Fase 4 · Android instalable (después del piloto, opcional)

- [ ] Hacer la web instalable: `manifest.webmanifest`, iconos a partir de `logo.svg`, service worker para
      que el mapa funcione sin conexión (la pantalla `offline` ya existe).
- [ ] Empaquetar con Bubblewrap como TWA, con Digital Asset Links en el dominio HTTPS. Esto da APK/AAB para
      Play Store y reabre en la auditoría Android los criterios de "app nativa" que hoy son "no aplica".
- [ ] Solo si la fase 0 eligió nativo: proyecto Kotlin + ARCore para la guía, abriéndose desde la web o
      la TWA, con el mismo grafo exportado de `datos.js` como JSON.

## Fuera de alcance de este plan

Ubicación interior automática en todo el campus, seguimiento continuo entre pisos, iPhone, balizas BLE y
Geospatial/VPS (sin cobertura comprobada en el campus). Se reconsideran con los resultados de la fase 3.

## Pendiente de confirmar

Teléfono compatible disponible, acceso al edificio y horas del equipo, plano o permiso para medir, y
dominio HTTPS para la TWA.
