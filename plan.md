# Plan de implementación: diseño móvil Android para Pathnode

## Alcance y criterios

Pathnode es una aplicación web, no una aplicación nativa Android. Se aplicarán las recomendaciones pertinentes de Android y Material Design a su interfaz web, sin presentar permisos, cámara, ubicación o navegación simulados como funciones reales. Se conservarán los cambios locales existentes y las funciones por rol. Referencia: https://developer.android.com/design/ui/mobile y https://m3.material.io/.

Cada punto se considera terminado cuando se ha implementado, revisado en las pantallas correspondientes y comprobado mediante interacción; la inspección automática por sí sola no acredita accesibilidad. Registrar aquí lo que quede pendiente.

## 1. Inventario y fundamentos

- [x] Inventariar entrada, sesión, inicio, listas, búsqueda, fichas, selección de partida, mapa, guía, llegada, perfil, ayuda, ajustes, ubicación y eventos del personal.
- [x] Identificar acciones principales y secundarias, estados vacíos, errores y diferencias por rol.
- [x] Aplicar la paleta y los componentes visuales existentes; verificar los pares de contraste principales claros, oscuros y de foco. La revisión exhaustiva de gráficos compuestos sigue pendiente, según el apartado 6.
- [x] Revisar estilos directos: corregidos iconos claros sobre naranja/turquesa y ruta, escalera, posición y destino del SVG del mapa.

## 2. Componentes e interacción

- [x] Revisar barra superior, encabezados, navegación inferior y regreso del navegador en los flujos web recorridos.
- [x] Revisar botones, tarjetas, listas, búsqueda, filtros, campos, interruptores, pisos y segmentados: controles nativos o con roles, estados y nombres; objetivo táctil de 48 CSS px, sin equipararlos con dp Android.
- [x] Revisar las tres hojas: terminar, descartar y eliminar. Fondo `inert`, foco inicial en continuar/cancelar, Tab y Shift+Tab confinados, Escape y cierre con devolución del foco. Atrás cierra la hoja y conserva la pantalla.
- [x] Revisar mensajes, errores y vacíos con acciones de recuperación. La búsqueda anuncia el número de resultados; el error de sesión se asocia a ambos campos.
- [x] Revisar etiquetas y autocompletado de sesión; conservación del borrador al cambiar opciones y recargar; confirmación al salir sin guardar. La contraseña errónea se limpia y el usuario se conserva. No se acredita recuperación de una pestaña cerrada.

## 3. Adaptación y accesibilidad

- [x] Comprobar 320 × 568, 390 × 844, 844 × 390, 768 × 1024 y 1440 × 900 en Chromium de Orca. Revisados inicio, listas, mapa, formularios y hojas en tamaños representativos; no se probó cada combinación posible de pantalla y tamaño.
- [x] Comprobar ampliación de texto al 200 % mediante raíz de 32 px, con tipografía `rem`, en inicio, lista, mapa, tutorial, formulario y hoja. Corregidos solapamientos de filas y corte de controles superiores; la marca se abrevia visualmente conservando su nombre accesible.
- [x] Comprobar desplazamiento con poca altura y foco del piso inferior por encima de la barra de navegación. El pie del formulario queda en el flujo para no tapar campos. Las hojas tienen altura máxima y desplazamiento.
- [ ] Comprobar físicamente áreas seguras, teclado Android y zoom del navegador en Android; `env(safe-area-inset-*)` y `dvh` están implementados, pero la emulación no prueba su comportamiento en un dispositivo real.
- [x] Comprobar teclado en hojas y selectores; segmentados/radios con flechas, Inicio/Fin y un solo punto de Tab por grupo. Confirmado movimiento reducido: `animation-name: none`, transición `0s`; aplicación clara con entorno oscuro y guía oscura.
- [x] Ejecutar axe-core 4.10.3 con reglas WCAG 2 A/AA, 2.1 AA y 2.2 AA; los recorridos estables finales no devolvieron infracciones. Los resultados `incomplete`, especialmente contraste, requieren revisión humana y no cuentan como aprobados.
- [ ] Completar TalkBack y auditoría manual integral; no hay dispositivo Android conectado acreditado en esta tarea. No se afirma conformidad WCAG ni certificación Material/Android.

## 4. Funciones de Pathnode

- [x] Probar visitante, credenciales inválidas, estudiante y personal; búsqueda, filtros, destino, partida por entrada/lugar, mapa, guía y llegada automática. El estudiante ve Profesores sin herramientas de personal; una entrada de historial a Ubicación deriva a Sin permiso. Esto comprueba control de interfaz, no seguridad de servidor.
- [x] Probar perfil, ayuda, ajustes, sin conexión simulada, reintento fallido y recuperación; ubicación inicialmente sin respuesta, rechazo y recuperación desde ajustes; cámara rechazada y recuperación; pérdida/reubicación de seguimiento en `?demo`.
- [x] Probar compartir/detener ubicación simulada, nivel de detalle y eventos: crear, editar, conservar/descartar, eliminar, cancelar y deshacer. El evento temporal se retiró; no quedan eventos con los nombres de prueba.
- [x] Delimitar las capacidades nativas: no hay implementación Android ni uso de cámara, GPS, notificaciones o permisos reales. Se añadieron avisos explícitos en guía y ubicación compartida; el modo AR sigue siendo una escena SVG. Atrás del navegador no acredita gesto predictivo Android.

## 5. Verificación y entrega

- [x] `node --check app.js`, `node --check datos.js`, `node --check .playwright-cli/android-audit.js` y `git diff --check` sin errores.
- [x] Probar los flujos modificados y registrar evidencia y límites en este plan.
- [x] Conservar cambios locales previos de `app.js`, `styles.css` y artefactos existentes de `.playwright-cli`; no se hicieron commits, publicaciones ni reestructuración del proyecto.

## 6. Evidencia y pendientes reales — 2026-11-17

La implementación web y los recorridos indicados están revisados. Las casillas abiertas son validaciones externas reales; no se cierran por inspección de CSS.

| Comprobación | Evidencia y alcance |
| --- | --- |
| Flujos móviles | Navegador Orca, archivo local `index.html`; `?demo` solo para provocar pérdida de seguimiento. Interacciones por DOM y controles de teclado de Orca; snapshots del árbol accesible y capturas revisadas visualmente. |
| Tamaños | Teléfono pequeño: entrada, login/error, estudiante, acceso restringido, listas/vacíos, mapa, recientes, perfil, ayuda y ajustes. Teléfono grande: permisos, partida, fichas, AR y hojas. Horizontal: formulario, hoja, inicio y mapa. Tableta/escritorio: inicio, lista, mapa y formulario. |
| Teclado | Shift+Tab desde continuar pasa a la última acción; Tab vuelve a la primera; Escape restaura el botón invocador. Probadas hojas de terminar, descartar y eliminar. Flecha derecha selecciona Charla y conserva el foco. Atrás cierra una hoja de guía manteniendo `screen=nav`. |
| Recorridos exclusivamente con teclado | Desde Inicio, Tab → búsqueda global → escritura de Biblioteca → Tab al resultado → Enter → guía simulada → llegada automática → Tab/Enter para volver a Inicio. Probado como visitante y repetido como personal con permisos simulados previamente permitidos. También Perfil → login personal (usuario y contraseña escritos con teclas) → Mis eventos → Crear → seleccionar Charla con flecha → nombre/lugar/descripción → publicar → editar nombre → guardar → cancelar eliminación con Escape → eliminar → Deshacer → eliminar el evento de prueba y volver al inicio. En este recorrido no se usaron `click()`, `.focus()` ni escritura de valores por DOM; la lectura del foco por DOM solo orientó los Tab. |
| Correcciones de foco | La guía móvil no tenía encabezado y dejaba el foco en BODY; ahora enfoca su región principal con nombre «Guía paso a paso simulada». Un aviso tras guardar repintaba Mis eventos y borraba el foco del título; ahora conserva el título enfocado. La repetición de la ruta devolvió `tag=SECTION` al entrar en la guía, y la comprobación adicional de publicación devolvió `tag=H2`, texto «Mis eventos». Esta última comprobación de regresión utilizó interacción por DOM y no se cuenta como parte del recorrido solo con teclado. |
| Alto contraste real de Windows | Activado temporalmente mediante `SystemParametersInfoW`, con `matchMedia('(forced-colors:active)').matches=true` confirmado en Chromium. Revisadas capturas de mapa y hoja, selección, bordes y foco; axe sin infracciones ni resultados incompletos en inicio, mapa, filtro y hoja después de corregir. Restauración comprobada: flags originales y finales 126, `forced-colors=false`. Se probó la paleta oscura disponible de Windows, no todas las paletas ni Android. |
| Texto ampliado | Raíz de 16 a 32 px en 320 × 568; sin solapamiento de filas después de corregir `grid-auto-rows` y columnas. Medidos ancho interno 288 px y filas de 160 px con texto ampliado. No equivale a probar ajustes de fuente del sistema Android. |
| Contraste | Cálculo sRGB: blanco/verde principal 6,42:1; texto secundario/superficie clara 7,52:1; foco claro/guía oscura 9,62:1; ruta/pasillo 6,19:1; borde de destino/superficie de destino 4,46:1 (gráfico, umbral 3:1); iconos oscuros/turquesa 6,67:1 y naranja 6,41:1. No acredita todos los píxeles de SVG y transparencias. |
| Contraste adicional | Texto de peligro/botón suave 5,38:1; texto verde/botón suave 7,77:1; filtro inactivo/superficie 6,42:1; borde de campo/superficie del campo 3,47:1; verde/selección 4,96:1; texto secundario/campo 6,80:1; texto claro/guía 9,28:1; blanco/estado rojo 6,57:1. Composición alfa calculada para insignia, seguimiento y aviso de seguridad sobre la superficie más clara de la escena (`#56677A`): 8,44:1, 15,05:1 y 11,24:1 respectivamente. Flecha AR sobre suelo `#3B4955`: 5,08:1 opaca, 3,85:1 al 80 %; al 60 % daba 2,84:1 y se corrigió a 70 %, 3,32:1. |
| Selección en alto contraste | El resaltado de sistema observado tenía alfa 0,6 y, combinado con HighlightText, solo 2,86:1. Se sustituyó por Canvas/CanvasText con borde y subrayado, sin depender del color de relleno. Medidos `rgb(255,255,255)` sobre `rgb(32,32,32)` en el piso seleccionado y borde de 1,6 CSS px por redondeo del motor para el borde declarado de 2 px. Los contornos de tarjetas y botones ya no dependen de sombras, que el modo forzado elimina. |
| Borrador y eventos | Nombre y descripción recuperados tras recarga de Crear evento. Probados publicación local, edición, borrado y Deshacer; Deshacer permanece hasta cambiar de pantalla. Sesión final devuelta a visitante y sin eventos temporales. |
| Automatización | `.playwright-cli/android-audit.js` prepara `pnAudit.check(nombre)`, `click` y `fill`; registra infracciones, resultados incompletos, objetivos menores de 48 px y desbordamiento interno. Espera animaciones finitas para no medir colores durante una transición. Carga axe desde CDN solo al ejecutar la auditoría, sin dependencia de producción. |
| Ayuda de teclado | `.playwright-cli/keyboard-audit.ps1` contiene búsqueda de un control mediante Tab, envío de teclas y escritura. Los selectores se transportan en base64 para conservar comillas al pasar por PowerShell; no cambia el foco con JavaScript. La revisión adicional encontró enlaces Deshacer/Detener de 44 px por especificidad CSS y se elevó su mínimo a 48 px; medidas finales de 93,5 × 48 y 61,325 × 48 CSS px respectivamente. Análisis de sintaxis PowerShell sin errores, sintaxis JavaScript y diff sin errores; sin datos temporales al finalizar y sesión devuelta a visitante. |

Pendientes antes de afirmar accesibilidad integral: TalkBack, teclado virtual y áreas seguras reales, zoom de navegador en Android, contraste manual exhaustivo de todos los gráficos/transparencias y lectura de anuncios dinámicos con lector de pantalla. Los recorridos de teclado descritos están comprobados, pero no cada combinación de rol, permisos, orientación y pantalla; otras pruebas funcionales usaron clics automatizados. Alto contraste quedó comprobado en una paleta real de Windows, no en todas las personalizaciones posibles. No se probaron caída real de red, cuotas de almacenamiento agotadas ni reapertura tras cerrar una pestaña. Las integraciones nativas están fuera del alcance de este prototipo web.

Fuentes oficiales consultadas: [Android móvil](https://developer.android.com/design/ui/mobile), [accesibilidad Android](https://developer.android.com/design/ui/mobile/guides/foundations/accessibility), [diálogos WAI-ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) y [ampliación de texto](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html). Material 3 está enlazado como referencia visual; su sitio requiere JavaScript y no se acredita haber auditado todo su catálogo de pautas.

Para la comprobación de alto contraste se consultaron [forced-colors en MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/forced-colors), [HIGHCONTRASTW](https://learn.microsoft.com/en-us/windows/win32/api/winuser/ns-winuser-highcontrastw) y [SystemParametersInfoW](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-systemparametersinfow). Las medidas se hicieron sobre colores sRGB y composición alfa, no sobre una cámara ni un dispositivo Android.
