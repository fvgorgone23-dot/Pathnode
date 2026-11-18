# Auditoría de diseño Android de Pathnode — 2026-11-18

**La comparación identificó diferencias concretas que impiden afirmar conformidad integral.** Las prioridades web son: corregir el aviso que cubre el FAB, el selector recortado al 200 %, el tema oscuro, la selección/contornos y las afirmaciones de cámara/ubicación en Ayuda. Se entrega una matriz de **545 filas**, no una certificación Android ni WCAG.

Entregables: [matriz legible](matriz.md), [matriz estructurada](matriz.json), [fuentes y cobertura](fuentes.md), [inventario del producto](producto.json), [registro de pruebas](pruebas.json) y [medidas de contraste](contrastes.json).

## Versión, entorno y método

- Commit: `79dae3b0a869256dda228b876fc9daa735218364`. Se conservaron los archivos existentes; **no se modificó comportamiento de app ni se hizo commit o push** en esta tarea.
- Plataforma evaluada: web local en Orca, no web instalada ni app Android. Navegador: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.7871.250 Safari/537.36`.
- Tamaños actuales comprobados: 390×844, 1440×900, 320×568 con texto 200 %, 844×390 y 768×1024. La ampliación se hizo con raíz de 32 px: **no equivale a zoom real ni al ajuste de fuente Android**.
- Código: inspección de funciones y reglas concretas referidas en cada fila, con huellas SHA-256 en producto.json. Los números de línea corresponden a esta versión.
- Render: interacción por controles/DOM, árbol accesible, capturas revisadas, mediciones geométricas, contraste sRGB y axe-core 4.10.3. Las acciones de T19 usaron Tab real para demostrar foco cubierto; el resto del recorrido actual no se presenta como exclusivamente de teclado.
- Pruebas previas: plan.md documenta teclado completo, restauración y contraste de 2026-11-17. Se contrastó su código y se repitieron casos pertinentes; las afirmaciones no repetidas quedan como evidencia previa, sin aprobar automáticamente esta auditoría.

## Cobertura real y lectura de los estados

| Estado | Filas |
| --- | ---: |
| cumple parcialmente | 154 |
| no verificable en este entorno | 111 |
| cumple | 122 |
| no implementado | 11 |
| no aplica | 120 |
| no cumple | 27 |

Estos números **no son porcentajes de conformidad** ni representan la cantidad literal de frases de las fuentes. Hay criterios deduplicados, condiciones excluidas, variantes de prueba y bloques de tokens parciales. Se conservaron las **124 entradas de calidad, con 123 IDs oficiales distintos** de las tablas consultadas; Keyboard_Navigation aparece en dos tablas y no se cuenta como dos IDs distintos. No se sustituyeron por una puntuación agregada.

El catálogo primario contiene 39 entradas (móvil, raíz y dos referencias de calidad), con un enlace Android malformado. Se inventariaron 178 referencias Android directas adicionales y 62 enlaces Material. Se recuperaron 44 documentos Material de la publicación `2026-11-17_08-50-14`. **No se suman estos contadores**, pues mezclan documentos, alias, índices y referencias. Los detalles, fechas, títulos, estados de acceso y enlaces directos están en fuentes.md y sus JSON.

Una limitación importante del catálogo es que **los tokens, números contenidos solo en diagramas y prototipos de todas las variantes no están aprobados uno a uno**: la matriz los registra como bloques parciales de Specs. Las referencias de API y los ejemplos de integración se inventarían, pero no se ejecutan ni se audita toda su implementación Android. Las páginas de otros factores de forma sin caso de producto se excluyen con motivo. Por ello, no debe describirse esta entrega como revisión completa de toda la documentación Android transitivamente enlazada.

## Inventario del producto y capacidades

Los datos proceden de datos.js. La app usa una función render que reemplaza la vista, un despachador data-a y formularios HTML. Los eventos se guardan en localStorage y el estado de navegación en sessionStorage. Las cuentas son ejemplos locales, no autenticación de producción. No hay backend, permisos Android, cámara, GPS ni compartición real entre equipos.

| Pantalla | Rol/contexto | Controles | Estados y límites |
| --- | --- | --- | --- |
| [entrada](../app.js) · app.js:525 | Visitante y sesión | Dos tarjetas de entrada; sin sensores | Normal; sesión recordada evita entrada |
| [login](../app.js) · app.js:531 | Sin sesión | Usuario, contraseña, Entrar | Obligatorios, error de credenciales, autocompletado |
| [home](../app.js) · app.js:539 | Visitante, estudiante, personal | Búsqueda, grupos, frecuentes, navegación | Profesores solo con sesión; herramientas solo personal; aviso sin red |
| [perfil](../app.js) · app.js:554 | Todos | Cuenta, ayuda, ajustes, sesión | Visitante / cuenta; ubicación compartida simulada |
| [mapa](../app.js) · app.js:561 | Todos | Plano SVG, pisos, buscar | Sin destino; vista por piso; no mapa interior real |
| [recientes](../app.js) · app.js:566 | Todos | Destinos recientes y navegación | Vacío y lista tras llegada; estado de la pestaña |
| [lista](../app.js) · app.js:572 | Todos según grupo | Campo de búsqueda, chips o segmentado, filas | Filtros, sin resultados; profesores sin ubicación deshabilitados |
| [ficha](../app.js) · app.js:585 | Evento o profesor navegable | Detalle y Cómo llegar | Lugares y puntos de atención omiten esta vista |
| [permiso](../app.js) · app.js:600 | Destino elegido | Explicación, permitir y rechazar | Permiso de ubicación simulado, no diálogo Android |
| [permisonegado](../app.js) · app.js:605 | Destino elegido | Abrir ajustes y elegir otra partida | Recuperación de rechazo |
| [partida](../app.js) · app.js:610 | Destino elegido | Mapa pequeño, radios, confirmar | Entrada, ubicación simulada o elegir lugar |
| [elegirlugar](../app.js) · app.js:620 | Destino elegido | Buscar y seleccionar lugar inicial | Filtrado y vacío |
| [nav](../app.js) · app.js:626 | Ruta calculada de ejemplo | Mapa/AR, pisos, instrucción, terminar | Avance automático, seguimiento simulado, hoja de pausa/terminar |
| [done](../app.js) · app.js:635 | Llegada simulada | Destino y volver al inicio | Agrega destino a recientes |
| [tutorial](../app.js) · app.js:644 | Todos en contexto AR o ayuda | Consejos y Entendido | Una página, desplazable y con salida por logo |
| [permisocam](../app.js) · app.js:649 | Guía AR | Explicación, permitir y rechazar | Cámara simulada: no getUserMedia |
| [camaranegada](../app.js) · app.js:654 | Guía AR | Ajustes y seguir con mapa | Recuperación sin acceso a cámara |
| [offline](../app.js) · app.js:661 | Acción bloqueada por estado sin red | Reintentar y ajustes | Red simulada y listener real del navegador; no red física probada |
| [sinpermiso](../app.js) · app.js:666 | Rol insuficiente | Mensaje y regreso | Barrera de interfaz, no autorización de servidor |
| [ayuda](../app.js) · app.js:673 | Todos | FAQ details y tutorial | Texto de algunas respuestas no aclara simulación |
| [ajustes](../app.js) · app.js:679 | Todos | Switches de geo, cámara y red, Listo | Simulados, sin cambiar permisos del sistema |
| [ubicacion](../app.js) · app.js:689 | Personal | Nivel, duración, compartir/detener | Estado local y vencimiento por temporizador, no geolocalización compartida |
| [miseventos](../app.js) · app.js:700 | Personal | Periodos, lista, Crear evento | Vacío, crear, editar y aviso con Deshacer |
| [crear](../app.js) · app.js:706 | Personal | Tipo, nombre, lugar, fecha, hora, descripción | Validación, publicación local, borrador, descartar y eliminar |

## Hallazgos y plan de corrección

### H01 · P1 · El aviso cubre Crear evento y su centro de foco

Frecuencia alta tras eliminar; esfuerzo web bajo. **Evidencia:** T18 mide intersección de 160,687×50 CSS px, toda el área del FAB. T19 alcanza el FAB con Tab, pero elementFromPoint en su centro devuelve Deshacer del aviso. [PN-0250](matriz.md#PN-0250)

**Corrección propuesta:** Coordinar posición y espacio reservado del snackbar y del FAB. No resolverlo ocultando Deshacer ni reduciendo objetivos.

**Aceptación:** Tras publicar, actualizar, eliminar y deshacer, en 320/390 px y horizontal: cero intersección con el objetivo y el indicador de foco; ambos siguen operables.

[Ver evidencia](evidencia/T19-foco-FAB-cubierto.png).

### H02 · P1 · El selector de evento desborda al ampliar texto

Frecuencia ligada a accesibilidad; esfuerzo web bajo/medio. **Evidencia:** T27: form scrollWidth=335 con ventana de 320; Taller llega a x=335,4. T25 detecta además desbordamiento del título inicial. [PN-0001](matriz.md#PN-0001)

**Corrección propuesta:** Revisar márgenes anidados del segmentado, tamaño mínimo de segmentos y adaptación cuando las etiquetas no caben. Permitir partir palabras del título cuando sea necesario, sin impedir la ampliación.

**Aceptación:** A 200 % de texto y 320×568: todos los segmentos dentro del viewport y nombres completos; sin reducir la preferencia de fuente para ocultar el problema.

[Ver evidencia](evidencia/T27-formulario-200.png).

### H03 · P1 · El sistema oscuro no cambia el tema de la app

Todas las vistas claras con preferencia oscura; esfuerzo medio. **Evidencia:** T23: prefers-color-scheme:dark=true, pero .app mantiene rgb(245,250,248) y color-scheme=light. [PN-0024](matriz.md#PN-0024)

**Corrección propuesta:** Añadir esquema oscuro completo por roles, incluyendo gráficos y campos, con opción de respetar el sistema. Conservar respaldo estático.

**Aceptación:** Inicio, lista, formulario, ayuda, ajustes y guía medidos en claro/oscuro/alto contraste sin forzar claro salvo elección explícita del usuario.

[Ver evidencia](pruebas.json).

### H04 · P1 · Selección y contornos necesitan señales y contraste

Filtros y segmentados de uso frecuente; esfuerzo bajo. **Evidencia:** contrastes.json: #AABCB5/#F5FAF8=1,884:1. Segmento seleccionado blanco sobre #E3E9ED=1,225:1, sin contorno funcional de 3:1; no hay checkmark. [PN-0171](matriz.md#PN-0171)

**Corrección propuesta:** Añadir checkmark u otra forma de selección y bordes que contrasten; conservar estados aria-pressed/aria-checked.

**Aceptación:** Selección visible sin color y bordes funcionales ≥3:1 en cada tema y escala. No basta con el contraste del texto.

[Ver evidencia](contrastes.json).

### H05 · P1 · La ayuda promete cámara y compartición reales

Afecta confianza y entendimiento de la demo; esfuerzo bajo. **Evidencia:** T24 conserva las respuestas que dicen que se muestran flechas sobre la imagen de cámara y que otros ven la ubicación; el código usa solo SVG y estado local. [PN-0388](matriz.md#PN-0388)

**Corrección propuesta:** Alinear Ayuda, perfil y mensajes de ubicación con los avisos de simulación. Separar claramente lo que haría una futura versión integrada.

**Aceptación:** Cada explicación de cámara, permisos y ubicación indica simulación cuando corresponde y no promete transmisión, sensores ni protección reales.

[Ver evidencia](evidencia/T24-ayuda-1440.png).

### H06 · P2 · La navegación no cambia en tamaños amplios

Tableta/escritorio; esfuerzo medio. **Evidencia:** T21 mantiene .tabs en el pie a 1440×900 y usa los mismos iconos outline en todos los estados. [PN-0156](matriz.md#PN-0156)

**Corrección propuesta:** Introducir rail u otra presentación amplia justificada; ajustar tamaño medio y estado activo con relleno o mayor peso.

**Aceptación:** Capturas y recorridos a compacto, medio y ampliado; mismo historial y destinos, iconos activos distinguibles y acciones alcanzables.

[Ver evidencia](evidencia/T21-inicio-1440.png).

### H07 · P2 · Faltan hover y tooltips de varias acciones web

Ratón y descubrimiento de iconos; esfuerzo bajo/medio. **Evidencia:** La hoja CSS define hover para .ib, no para .tab/.card/.li/.btn. Los iconos tienen aria-label, pero no tooltip. [PN-0135](matriz.md#PN-0135)

**Corrección propuesta:** Añadir estados de hover diferenciables y tooltips para acciones solo de icono, disponibles también con foco.

**Aceptación:** Hover y foco legibles en claro, oscuro y forced-colors; tooltip conciso, descartable y consistente con el nombre accesible.

[Ver evidencia](matriz.md).

### H08 · P2 · La ayuda y los ajustes se estiran demasiado

Lectura en ventana grande; esfuerzo bajo. **Evidencia:** T24 mide hasta 185 caracteres en una línea y 1240 CSS px de ancho. T22 registra filas de ajustes sin límite propio. [PN-0399](matriz.md#PN-0399)

**Corrección propuesta:** Acotar la anchura de lectura y agrupar ajustes sin filas excesivamente largas, por ejemplo con un límite en ch y un contenedor adaptativo.

**Aceptación:** Medir texto continuo en español según criterio Line_Length o justificar una excepción de producto; no aplicar 45–75 a rótulos breves.

[Ver evidencia](evidencia/T24-ayuda-1440.png).

### H09 · P2 · Filtros ocultos por scroll y acceso largo a Deshacer

Uso cotidiano y teclado; esfuerzo medio. **Evidencia:** T20 registra una tira .chips con scroll horizontal. No existe atajo documentado para el aviso con acción. [PN-0258](matriz.md#PN-0258)

**Corrección propuesta:** Ofrecer reflujo o despliegue de todas las categorías y una forma breve, documentada y segura de llegar a Deshacer.

**Aceptación:** En 320/390 px se pueden mostrar todas las opciones; el atajo no interfiere con escritura o navegación y devuelve al contexto.

[Ver evidencia](pruebas.json).

### H10 · P3 · Hay diferencias de detalle con fichas Material

Acabado y consistencia; esfuerzo variable. **Evidencia:** Matriz: marcas visuales de campos obligatorios, límites de hojas, anatomía y tokens por variante permanecen distintos o parcialmente cotejados.

**Corrección propuesta:** Elegir qué componentes adoptan Material y qué componentes propios se justifican. No añadir todos los componentes o M3 Expressive por obligación.

**Aceptación:** Mapa explícito de variantes y excepciones con medidas; no atribuir a componentes CSS una implementación nativa.

[Ver evidencia](matriz.md).

## Orden sugerido de ejecución

1. **Correcciones web P1:** H01, H02, H04 y H05; después H03, que requiere revisar todos los pares de color. Dependencia: acuerdo sobre alcance de demo y esquema semántico. Repetir flujos de eventos, campos y guía tras cada cambio.
2. **Adaptación y puntero P2:** H06–H09, conservando el historial y los roles. Dependencia: decidir variantes compacta/media/ampliada y patrón de búsqueda/lista web.
3. **Sistema de diseño P3:** H10, con inventario de variantes y excepciones antes de retocar medidas solo para parecer Material. No se requiere añadir funciones opcionales.
4. **Validación externa antes de una afirmación Android:** disponer de build y dispositivos, probar TalkBack, Switch Access/Voice Access, IME, insets, gestos, restauración de proceso, densidad y rendimiento. No llamar integración nativa a un cambio CSS.

## Pruebas actuales y resultados

Se guardaron **30 auditorías axe** con **0 infracciones detectadas**, pero **6 ejecuciones con resultados incomplete**. La medición geométrica detectó problemas que axe no marcó: T18/T19, T25 y T27. Cero infracciones automáticas no acredita conformidad.

| Prueba | Dimensiones | axe | Revisión adicional |
| --- | --- | --- | --- |
| T01 inicio visitante 390 | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T02 lista 390 | 390×844 | 0 | Sin desbordamiento detectado por este método; incomplete: color-contrast |
| T03 vacio | 390×844 | 0 | Sin desbordamiento detectado por este método; incomplete: color-contrast |
| T04 permiso ubicacion simulado | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T05 partida | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T06 rechazo recuperable | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T07 guia mapa | 390×844 | 0 | Sin desbordamiento detectado por este método; incomplete: color-contrast |
| T08 hoja terminar | 390×844 | 0 | Sin desbordamiento detectado por este método; incomplete: color-contrast |
| T09 perfil visitante | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T10 ayuda | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T11 offline simulado | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T12 error login | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T13 inicio personal | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T14 ubicacion simulada | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T15 formulario | 390×844 | 0 | Sin desbordamiento detectado por este método; incomplete: color-contrast |
| T16 descartar | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T17 eliminar | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T21 inicio escritorio | 1440×900 | 0 | Sin desbordamiento detectado por este método |
| T22 ajustes escritorio | 1440×900 | 0 | Sin desbordamiento detectado por este método |
| T23 tema oscuro sistema | 1440×900 | 0 | Sin desbordamiento detectado por este método |
| T25 inicio texto 200 | 320×568 | 0 | Desbordamiento: body |
| T26 lista texto 200 | 320×568 | 0 | Sin desbordamiento detectado por este método |
| T27 formulario texto 200 | 320×568 | 0 | Desbordamiento: form |
| T28 inicio horizontal | 844×390 | 0 | Sin desbordamiento detectado por este método |
| T29 mapa horizontal | 844×390 | 0 | Sin desbordamiento detectado por este método |
| T30 inicio tableta | 768×1024 | 0 | Sin desbordamiento detectado por este método |
| T31 permiso camara simulado | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T32 camara denegada | 390×844 | 0 | Sin desbordamiento detectado por este método |
| T33 guia AR simulada | 390×844 | 0 | Sin desbordamiento detectado por este método; incomplete: color-contrast |
| T34 forced-colors Windows | 390×844 | 0 | Sin desbordamiento detectado por este método |

Además, T18 registra rectángulos de FAB y aviso; T19 verifica por Tab y elementFromPoint el objetivo cubierto; T20 registra filtros desplazables; T21 observa navegación y peso/fill de iconos; T22 mide anchura de ajustes; T23 comprueba preferencia oscura y movimiento reducido; T24 mide caracteres por línea mediante Range; T27 conserva rectángulos de segmentos. Son observaciones, no una simulación de TalkBack.

T34 activó temporalmente alto contraste real de Windows: forced-colors=true, Canvas rgb(32,32,32), texto rgb(255,255,255). Se revisó su captura. El estado anterior se restauró y comprobó: flags 126 antes/después; forced-colors=false al finalizar. Es una paleta Windows, no todas las paletas ni Android. Ver restauracion-contraste.json.

T35 intentó un muestreo exploratorio de requestAnimationFrame durante la guía: obtuvo solo tres intervalos útiles en aproximadamente 2,56 s, con visibilityState visible. No existe baseline controlada ni traza de CPU/GPU; **no se deduce de ese dato ni 60 fps ni un fallo de rendimiento de la app**, y no se extrapola a Android. La validación de rendimiento permanece no verificable con este método y entorno. No se ejecutó Lighthouse; las treinta auditorías automáticas usan axe con etiquetas WCAG 2 A/AA, 2.1 AA y 2.2 AA.

### Contraste recalculado

| Par o caso | Ratio | Alcance |
| --- | ---: | --- |
| principal | 6.418:1 | Colores del código; no sustituye todas las capas renderizadas |
| texto secundario | 7.522:1 | Colores del código; no sustituye todas las capas renderizadas |
| foco oscuro | 9.619:1 | Colores del código; no sustituye todas las capas renderizadas |
| outline chip | 1.884:1 | Colores del código; no sustituye todas las capas renderizadas |
| seleccion segmento | 1.225:1 | Colores del código; no sustituye todas las capas renderizadas |
| texto peligro | 5.38:1 | Colores del código; no sustituye todas las capas renderizadas |
| borde campo | 3.472:1 | Colores del código; no sustituye todas las capas renderizadas |
| icono tarjeta turquesa | 6.669:1 | Colores del código; no sustituye todas las capas renderizadas |
| Flecha AR · opacidad 0.6 | 2.844:1 | Caso hipotético previo; la fuente actual usa .7 |
| Flecha AR · opacidad 0.7 | 3.321:1 | Colores del código; no sustituye todas las capas renderizadas |
| Flecha AR · opacidad 0.8 | 3.851:1 | Colores del código; no sustituye todas las capas renderizadas |
| Flecha AR · opacidad 1 | 5.078:1 | Colores del código; no sustituye todas las capas renderizadas |

## Diferencias respecto al plan anterior

- La comprobación previa de áreas táctiles y axe no había identificado el FAB completamente tapado por el aviso. La nueva medición y la navegación por Tab lo muestran de manera reproducible.
- El plan anterior registraba texto ampliado sin desbordamiento en sus casos. La versión actual reproduce desbordamiento en Inicio y Crear evento a 320×568/200 %. No se reutiliza esa aprobación general.
- El tema claro con entorno oscuro había sido comprobado como comportamiento; frente a la pauta actual de temas, eso **no es soporte de tema oscuro**.
- Material no es globalmente inaccesible. Buttons renderiza con JavaScript, y se recuperó la publicación oficial con Specs, Guidelines y Accessibility. Persisten tres enlaces antiguos sin artículo y un enlace malformado Android; están registrados, no rellenados con supuestos.
- El contraste de algunos pares del plan anterior sigue siendo reproducible; eso no cubre contornos de filtros ni selección de segmentos. Las nuevas medidas son 1,884:1 y 1,225:1 respectivamente.
- La declaración general de ayuda y permisos de simulación no cubría el texto secundario que describe cámara y compartición como si fueran reales.

## Límites y cierre

No se probó Android físico, TalkBack, IME Android, fuente del sistema Android, gestos predictivos, recortes físicos, densidad dp/sp ni ciclo de vida de Activity. No hay APK que permita probar esas capacidades. Tampoco se verificaron todas las paletas de alto contraste, todos los estados de cada variante Material, cada diagrama numérico, uso prolongado/batería, tiempo de arranque en dispositivo, caída real de red, almacenamiento lleno, cierre definitivo de pestaña o seguridad de un backend inexistente.

Las funciones de video, audio, conversaciones, widgets, archivos, impresión, lápiz y distribución Play que el producto no ofrece no se convierten en fallos automáticos. Si cambia el producto, cambian sus condiciones de aplicabilidad y debe reabrirse esa parte de la matriz.

El cierre de esta entrega es **documental y de comparación del catálogo identificado, con evaluaciones parciales y límites explícitos**, no un cierre de todas las correcciones ni una afirmación de conformidad. Las capturas son evidencia de casos concretos y el registro JSON conserva el entorno. No se modificó la app para ocultar los hallazgos. La sesión de prueba terminó como visitante, sin eventos temporales, y el ajuste de contraste del sistema quedó restaurado.
