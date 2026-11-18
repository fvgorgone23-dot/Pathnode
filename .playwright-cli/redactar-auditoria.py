"""Genera los entregables pedidos desde criterios editoriales y evidencia concreta.

Las decisiones de estado son explícitas, no se infieren de HTTP 200 ni de axe.
Las reglas nativas conservan IDs oficiales; las equivalencias web no acreditan dp,
TalkBack, ciclo de vida Android ni una compilación inexistente.
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess

OUT=Path('auditoria-android')
DATE='2026-11-18'
ANDROID='https://developer.android.com/design/ui/mobile/guides/'
MATERIAL='https://m3.material.io/'
rows=[]

def location(file,pattern):
    for number,line in enumerate(Path(file).read_text(encoding='utf-8').splitlines(),1):
        if pattern in line:return f'{file}:{number}'
    raise ValueError((file,pattern))

E={
 'ENV':'Inventario del repositorio y commit 79dae3b0a869256dda228b876fc9daa735218364; solo HTML/CSS/JS, sin APK, manifest Android ni Gradle',
 'SYS':location('index.html','viewport')+'; '+location('styles.css','.hd{')+'; env(safe-area-inset-*), no WindowInsets nativo',
 'THEME':location('styles.css','.app{--ink:')+'; '+location('styles.css','color-scheme:light')+'; T23: preferencia dark=true, aplicación rgb(245,250,248), color-scheme=light',
 'COLOR':location('styles.css','.app{--ink:')+'; '+location('app.js','function card(')+'; varios hex directos en HTML/SVG',
 'TYPE':location('styles.css',"--font:")+'; reglas font-size en rem; T25–T27 raíz 32 px',
 'ICON':location('app.js','function ic(')+'; '+location('datos.js','var ICONOS')+'; iconos SVG de trazo uniforme 2, decorativos aria-hidden',
 'LAYOUT':location('styles.css','@media (min-width:600px)')+'; '+location('styles.css','@media (min-width:1024px)')+'; T21, T22, T25–T30',
 'NAV':location('app.js','function tabsBar(')+'; T21: Inicio/Mapa/Recientes, iconos fill=none y stroke-width=2 en todos los estados',
 'BACK':location('app.js','function to(')+'; '+location('app.js',"window.addEventListener('popstate'")+'; historial web, no APIs predictivas Android',
 'STATE':location('app.js','function guardarEstado(')+'; '+location('app.js','function restaurar(')+'; sessionStorage para borrador/ruta, no posición de scroll de cada destino',
 'BAR':location('app.js','function barraSup(')+'; '+location('app.js','function header(')+'; T01/T21 y capturas T08/T21',
 'BUTTON':location('styles.css','.btn{height:auto')+'; '+location('app.js','function btn(')+'; controles button con etiquetas visibles, foco y :active',
 'FAB':location('app.js','miseventos:function')+'; '+location('styles.css','.fab{position:absolute')+'; un FAB con etiqueta Crear evento, alineado abajo a la derecha',
 'LIST':location('app.js','function item(')+'; '+location('app.js','function porEdificio(')+'; T02/T03/T26, filas button sin navegación por flechas propia',
 'CARD':location('app.js','function card(')+'; '+location('styles.css','.cards{')+'; T01/T13/T21',
 'SEARCH':location('app.js','lista:function')+'; '+location('app.js',"if(e.target.id==='q')")+'; T02/T03/T20; resultados en vivo y región status',
 'CHIP':location('app.js','function chips(')+'; '+location('styles.css','.chips{')+'; T20: fila desplazable horizontal, aria-pressed y cambio de relleno',
 'SEG':location('app.js','function seg(')+'; '+location('styles.css','.seg{')+'; role=radio, flechas y selección por fondo, sin checkmark',
 'RADIO':location('app.js','function opcion(')+'; '+location('app.js',"var radio=e.target.closest")+'; T05 y T14: selección única y estado aria-checked',
 'SWITCH':location('app.js','function interruptor(')+'; '+location('app.js','aj:function')+'; T11/T14: efecto inmediato, etiqueta y estado, role=switch',
 'FIELD':location('app.js','function campo(')+'; '+location('app.js','crear:function')+'; T12/T15/T27: label, required, autocomplete y textarea',
 'MODAL':location('app.js','function modalHTML(')+'; '+location('app.js','function restaurarFocoModal(')+'; '+location('app.js','n.inert=true')+'; T08/T16/T17: foco inicial, scrim e inert',
 'TOAST':location('app.js','function aviso(')+'; '+location('app.js','function toastHTML(')+'; T18/T19: aviso cubre todo el FAB 160,687 × 50 CSS px; foco nuevo detrás de Deshacer',
 'HELP':location('app.js','ayuda:function')+'; '+location('datos.js','var AYUDA')+'; T10/T24: FAQ y tutorial; hasta 185 caracteres por línea a 1440 px',
 'SETTINGS':location('app.js','ajustes:function')+'; T22: interruptor sin máximo de ancho propio; T11 red y permisos simulados',
 'AUTH':location('app.js','login:function')+'; '+location('app.js','FORMULARIOS=')+'; '+location('datos.js','var USUARIOS')+'; cuentas de ejemplo, sin servidor; T12/T13',
 'ONBOARD':location('app.js','tutorial:function')+'; '+location('app.js','permiso:function')+'; T04 y flujo de cámara en T31–T33',
 'SIM':location('app.js','function arSVG(')+'; '+location('app.js','function mapSVG(')+'; mapa y pasillo SVG, permisos/ubicación/cámara simulados',
 'MOTION':location('styles.css','@keyframes in{')+'; '+location('styles.css','animation:none!important')+'; T23: animation-name=none con movimiento reducido',
 'FOCUS':location('app.js','function render(')+'; '+location('app.js',"document.addEventListener('keydown'")+'; T08/T19 y prueba previa de teclado documentada en plan.md',
 'CONTRAST':'Pares sRGB y composición alfa recalculados en informe; valores de fuente y superficies en styles.css y SVG en app.js; axe incomplete no se considera aprobación',
 'HC':location('styles.css','@media (forced-colors:active)')+'; prueba Windows previa documentada 2026-11-17, reglas presentes; repetición actual en T34',
 'T200':'T25–T27 a 320×568, raíz 32 px: formulario scrollWidth=335; segmento Taller llega a x=335,4; título inicial scrollWidth=302 dentro de 280',
 'NATIVE':'ENV: sin compilación Android. No se ejecutan pruebas de Activity/SDK/WindowInsets/servicios/Play en una web de escritorio',
}
E['CONTRAST']+='; contrastes.json: outline chip 1,884:1, selección de segmento 1,225:1; no confundir contraste de borde con contraste de texto'
CONTEXT={
 'ENV':'Producto completo y capacidades declaradas','SYS':'Todas las pantallas, bordes del navegador y futura integración Android',
 'THEME':'Inicio, listas, formularios, ajustes, ayuda y guía','COLOR':'Paleta y estados de componentes','TYPE':'Títulos, cuerpo y etiquetas',
 'ICON':'Iconos de cabecera, navegación, tarjetas y acciones','LAYOUT':'Inicio, listas, fichas, mapa, guía, ajustes y formularios',
 'NAV':'Inicio / Mapa / Recientes en teléfono, tableta y escritorio','BACK':'Cabeceras, historial, guía y borradores',
 'STATE':'Borradores, guía, sesión y navegación','BAR':'Barra global y cabecera de pantalla','BUTTON':'Acciones principales y secundarias',
 'FAB':'Mis eventos: Crear evento','LIST':'Lugares, Eventos, Profesores, Recientes y Mis eventos','CARD':'Tarjetas de Inicio y Ayuda',
 'SEARCH':'Búsqueda global, listas y elección de partida','CHIP':'Filtros de categorías de lugares','SEG':'Modo de guía, tipo de evento y periodo',
 'RADIO':'Punto de partida y detalle de ubicación','SWITCH':'Ajustes simulados','FIELD':'Inicio de sesión y formulario de evento',
 'MODAL':'Terminar guía, descartar borrador y eliminar evento','TOAST':'Confirmaciones de eventos y aviso Deshacer',
 'HELP':'Ayuda y respuestas FAQ','SETTINGS':'Perfil → Ajustes y permisos','AUTH':'Entrada, sesión y cuentas de ejemplo',
 'ONBOARD':'Tutorial AR y solicitudes simuladas','SIM':'Mapa, guía AR, sensores y capacidades simuladas',
 'MOTION':'Transiciones y animaciones de guía','FOCUS':'Orden de foco, hojas y controles interactivos',
 'CONTRAST':'Texto, contornos, selección, iconos y superposiciones','HC':'Todas las vistas con forced-colors',
 'T200':'Inicio y Crear evento a 320×568 con texto al 200 %','NATIVE':'Futura compilación Android, no presente',
}

def add(source,section,criterion,state,evidence,fix='Conservar y ampliar pruebas de regresión',acceptance='Repetir el método indicado en las pantallas y condiciones afectadas',condition='Aplicable a la interfaz web equivalente',norm='recomendación de diseño',priority='P3',impact='Coherencia y usabilidad',area=None):
    url=source if source.startswith('http') else ANDROID+source
    method='Inspección de código y Chromium 150 Windows en Orca; pruebas T identificadas en pruebas.json'
    if state==NV:method='Inspección de aplicabilidad y del repositorio; no se ejecutó la prueba Android requerida'
    elif state==NA:method='Inspección del alcance del producto y de la condición de aplicación; no se probó una función inexistente'
    elif state==PR:method='Lectura de la fuente; falta la medición o inspección indicada'
    row={'id':f'PN-{len(rows)+1:04d}','fuente':url,'seccion':section,'consulta':DATE,'pauta':criterion,'nivel':norm,
         'condicion':condition,'pantalla_componente':CONTEXT.get(evidence,evidence),'metodo_entorno':method,
         'evidencia':E.get(evidence,evidence),'estado':state,'impacto':impact,'prioridad':priority,'solucion':fix,'aceptacion':acceptance,
         'area':area or ('Material' if url.startswith(MATERIAL) else 'Android móvil')}
    row['clave_evidencia']=evidence
    if impact=='Coherencia y usabilidad':
        row['impacto']={
          'TOAST':'Acción principal y foco pueden quedar ocultos','TYPE':'Lectura y acceso con texto ampliado',
          'COLOR':'Significado visual, personalización y legibilidad','THEME':'Preferencias visuales y uso con baja iluminación',
          'CONTRAST':'Distinción de texto, contornos y estados','FIELD':'Comprensión del dato solicitado y recuperación de errores',
          'FOCUS':'Acceso por teclado y tecnología de apoyo','NAV':'Orientación y acceso a destinos',
          'HELP':'Comprensión de capacidades y recuperación de problemas','NATIVE':'Garantía de plataforma no probada',
          'ENV':'Aplicabilidad y alcance del producto','LAYOUT':'Contenido y acciones accesibles al cambiar ventana',
          'SIM':'Comprensión de simulaciones frente a capacidades reales',
        }.get(evidence,impact)
    rows.append(row)

def group(source,section,evidence,entries,condition='Aplicable a la interfaz web equivalente',area=None):
    for entry in entries:
        values=entry.split('|')
        criterion,state=values[:2]
        fix=values[2] if len(values)>2 else 'Conservar la solución actual y repetir pruebas'
        acceptance=values[3] if len(values)>3 else 'Comprobar la pauta en el componente y los estados descritos'
        priority=values[4] if len(values)>4 else ('P2' if state in ('no cumple','cumple parcialmente','pendiente de revisar') else 'P3')
        add(source,section,criterion,state,evidence,fix,acceptance,condition,priority=priority,area=area)

C='cumple';P='cumple parcialmente';F='no cumple';NA='no aplica';NV='no verificable en este entorno';NI='no implementado';PR='pendiente de revisar'

group('foundations/accessibility','Design for vision','TYPE',[
 'Permitir ampliar el texto respetando preferencias|cumple parcialmente|Corregir el desbordamiento T27 y comprobar fuente Android|A 200 % ningún segmento ni título sale de la ventana; verificar ajustes reales de fuente|P1',
 'No usar cuerpo menor de 12 sp en Android|no verificable en este entorno|Especificar escala nativa si existe una versión Android|Medir sp en compilación y dispositivos; rem y CSS px no equivalen a sp',
])
group('foundations/accessibility','Design for vision','CONTRAST',[
 'Texto con contraste mínimo de 4,5:1|cumple parcialmente|Completar los pares y superposiciones no medidos|Todos los textos y estados pertinentes medidos; no usar axe incomplete como pase',
 'Gráficos e iconos con contraste mínimo de 3:1|cumple parcialmente|Medir todo gráfico informativo y superficies reales|Ningún icono informativo, ruta o indicador baja de 3:1',
 'No comunicar acciones solo mediante color|cumple parcialmente|Añadir señal no cromática a chips y segmentados seleccionados|En escala de grises se distingue selección, error y acción|P1',
])
group('foundations/accessibility','Design for sound / audio / motor skill','FOCUS',[
 'Exponer nombre, función y estado a tecnología de apoyo|cumple parcialmente|Probar el árbol accesible con TalkBack|Cada control anuncia nombre, rol y estado sin duplicación',
 'Ocultar iconos puramente decorativos|cumple',
 'Agrupar bloques para navegar por granularidad|cumple parcialmente|Revisar regiones y jerarquía de encabezados con lector|Se puede saltar entre regiones y distinguir la guía del contenido',
 'Permitir acciones sin depender de gestos|cumple|Conservar botones y teclado además de gestos opcionales|Todas las acciones del catálogo pueden activarse sin arrastrar',
 'Comprobar Voice Access y Switch Access|no verificable en este entorno|Probar ambos servicios en Android|Recorrer navegación, selección y formularios con servicios identificados',
 'Ofrecer feedback háptico cuando aporte información|no implementado|Decidir su utilidad solo para integración nativa|Si se adopta, respetar ajustes del sistema; no exigirlo a la web',
 'Objetivos táctiles Android de al menos 48 dp|no verificable en este entorno|Verificar dp en Android; conservar el mínimo web de 48 CSS px|Informe con medidas por dispositivo y unidad correcta',
])
group('foundations/system-bars','Takeaways / status / navigation / caption','SYS',[
 'Incluir barras, recortes e insets en el diseño|cumple parcialmente|Validar teclado, recortes y barras reales|Acciones y texto importantes permanecen accesibles en cada configuración',
 'Dibujar contenido detrás de barras transparentes o translúcidas|no verificable en este entorno|Integrar edge-to-edge nativo solo si existe una app Android|Comprobar captura y WindowInsets en Android 15+ y versiones compatibles',
 'Mantener contraste de iconos del sistema|no verificable en este entorno|Comprobar iconos sobre cada superficie nativa|Iconos legibles con tema, scroll y fondos cambiantes',
 'Evitar objetivos dentro de insets de gestos|no verificable en este entorno|Comprobar ambos bordes y gestos reales|Ningún botón compite con Atrás o Inicio del sistema',
 'Conservar Atrás, Inicio y vista de recientes del sistema|no verificable en este entorno|Probar navegación Android por gestos y tres botones|Navegación y ciclo de vida correctos en dispositivo',
 'Tener en cuenta barra de título en ventanas de escritorio|no verificable en este entorno|Validar la app nativa en ventanas libres|No se solapan controles con caption bar ni botones de ventana',
])
group('foundations/translate-designs','Traducción de diseños iOS','ENV',[
 'Retirar UI iOS y traducir controles al migrar un diseño iOS|no aplica|No migrar convenciones de una plataforma no usada|Reevaluar solo si se aporta un diseño iOS de origen',
],condition='Solo al migrar una aplicación o prototipo iOS; Pathnode no parte de un diseño iOS identificado')
group('foundations/translate-designs','Navigation / content / style','NAV',[
 'Mantener hasta cinco destinos principales con icono y etiqueta|cumple',
 'Separar navegación principal de perfil y ajustes|cumple',
 'Distinguir subir en jerarquía de regresar en historial|cumple parcialmente|Precisar contrato de Volver y probar enlaces de entrada|El botón superior y Atrás del navegador tienen destinos previsibles',
 'Usar iconos y tipografía coherentes con la marca|cumple parcialmente|Documentar el sistema propio y los estados de selección|Trazar escala tipográfica, iconos y estados sin suponer biblioteca Material',
])
group('styles/themes','Takeaways / System themes','THEME',[
 'Reflejar preferencia de tema claro y oscuro del sistema|no cumple|Añadir un tema oscuro completo, respetando elección del usuario|Con prefers-color-scheme:dark, las pantallas principales cambian a esquema oscuro legible|P1',
 'Proveer un tema estático de respaldo|cumple',
 'Mantener jerarquía de una fuente principal de tema|cumple parcialmente|Centralizar roles y reducir estilos directos|Los componentes toman colores por función y funcionan en ambos temas',
 'Aceptar tema de contraste y preferencias de accesibilidad|cumple parcialmente|Ampliar la comprobación de forced-colors a otras paletas|Conservar las pruebas Windows y verificar preferencias Android',
 'Adoptar color dinámico Android si se implementa esa integración|no implementado|Evaluar la personalización nativa con respaldo estático|No afirmar extracción del fondo de pantalla desde CSS',
 'No mezclar demasiados temas simultáneamente|cumple',
])
group('styles/color','Takeaways / Apply color / Implement color','COLOR',[
 'Asignar colores mediante roles semánticos y tokens|cumple parcialmente|Centralizar hex directos de HTML, SVG y variantes|No quedan colores funcionales sin rol o excepción justificada',
 'Usar una paleta contenida y consistente|cumple parcialmente|Formalizar roles de error, superficie, acción y selección|Un mismo significado utiliza el mismo rol en toda la app',
 'Conservar significado del color de error|cumple',
 'Evitar que rojo y verde sean la única distinción|cumple parcialmente|Añadir indicadores de selección no basados solo en relleno|Comprobar todas las selecciones en escala de grises|P1',
 'Crear esquemas claros y oscuros separados|no cumple|Implementar esquema oscuro de superficies y texto|Capturas y medidas de cada esquema|P1',
 'Verificar pares texto/contenedor y outline/superficie|cumple parcialmente|Completar inventario de pares por estado|Contraste medido para hover, foco, error, selección y superposiciones',
 'Jerarquizar llamadas a la acción con roles de color|cumple parcialmente|Revisar visibilidad y superposición del FAB|La acción principal se reconoce y nunca queda cubierta|P1',
 'Usar superficies para agrupar y dar descanso visual|cumple',
 'No mezclar varias fuentes de color dinámico por vista|no aplica|Mantener respaldo y reevaluar si se añade color dinámico|No hay fuentes dinámicas de color en el prototipo',
 'Considerar variación entre pantallas y percepción del color|no verificable en este entorno|Validar dispositivos y deficiencias visuales pertinentes|Medidas y observación en pantallas físicas identificadas',
])
group('layout-and-content/app-anatomy','System bars / Navigation region / Body region','LAYOUT',[
 'Distinguir cuerpo, navegación y zonas del sistema|cumple parcialmente|Verificar contexto de navegador y barras reales|No confundir topbar web con barra de estado Android',
 'Organizar el contenido a partir de las tareas de usuario|cumple|Conservar destinos, partida y guía como flujo principal|Completar búsqueda a llegada sin ambigüedad',
])
group('layout-and-content/layout-basics','Takeaways','LAYOUT',[
 'Adaptar orientación, aspecto y tamaño de ventana|cumple parcialmente|Resolver T27 y ampliar combinaciones de orientación|Sin pérdida de controles entre 320 px y escritorio y con texto ampliado|P1',
 'Proteger áreas seguras y facilitar teclado en pantalla|no verificable en este entorno|Probar IME e insets reales|Campos y botones permanecen accesibles con teclado Android',
 'Mantener interacciones esenciales al alcance|cumple parcialmente|Separar FAB y aviso y adaptar navegación amplia|Nunca ocultar la acción principal ni su foco|P1',
 'Agrupar contenido relacionado y alinear elementos semejantes|cumple',
 'Evitar exceso de acciones simultáneas|cumple parcialmente|Revisar prioridad y densidad de las dos cabeceras|La acción de tarea predomina frente a controles globales',
])
group('layout-and-content/grids-and-units','Takeaways / grids / density / aspect ratios','LAYOUT',[
 'Usar una retícula coherente de 4 y 8 como referencia|cumple parcialmente|Unificar espaciado: hoy existen 6,10,12,14,16 y 20 px|Excepciones justificadas y escala de espaciado consistente',
 'Especificar dp y sp para implementación Android|no aplica|Mantener CSS px/rem en la web y especificar unidades nativas si se porta|No equiparar una medida CSS con dp/sp',
 'Suministrar bitmaps por densidad cuando existan|no aplica|Reevaluar al incorporar imágenes raster nativas|La app actual dibuja los recursos con SVG y no tiene buckets Android',
 'Refluir cuadrículas al cambiar la anchura|cumple parcialmente|Corregir casos T25/T27 y revisar clases compacta/media/ampliada|Cambian columnas sin desbordamiento ni recortes',
 'Mantener aspecto previsto de los gráficos|cumple parcialmente|Verificar mapa y guía a diferentes proporciones|No cortar información de ruta al cambiar orientación',
])
group('layout-and-content/content-structure','Base structure / containment / positioning / scale','LAYOUT',[
 'Mantener márgenes adaptativos y alinear contenido y acciones|cumple parcialmente|Unificar márgenes por contenedor y revisar texto al 200 %|Ningún control sale del margen ni de la ventana',
 'Elegir retícula según jerarquía y equivalencia del contenido|cumple',
 'Agrupar mediante espacio, tarjetas, títulos y separación|cumple',
 'Escalar columnas y cantidad de contenido en pantallas grandes|cumple parcialmente|Adaptar navegación y límites de ancho de ajustes|La ventana amplia no es un teléfono estirado',
 'Definir comportamiento de escala y recorte por gráfico|cumple parcialmente|Revisar preserveAspectRatio y puntos de ruta en AR|La indicación completa sigue visible en proporciones extremas',
 'Fijar acciones solo cuando no ocultan contenido ni foco|no cumple|Reservar espacio coordinado para avisos y FAB|T19: el centro y anillo de foco del FAB no quedan detrás del aviso|P1',
])
group('layout-and-content/common-layouts','List-detail / feed / support panes / WebViews','LAYOUT',[
 'Mostrar lista o detalle de forma clara en compacto|cumple',
 'Considerar lista-detalle simultánea en ventanas amplias|cumple parcialmente|Evaluar dos paneles para fichas y búsqueda sin imponerlos a todos los flujos|En tareas pertinentes, más espacio reduce navegación innecesaria',
 'Usar múltiples columnas para colecciones equivalentes|cumple',
 'Usar hojas de apoyo para decisiones breves|cumple',
 'Preferir navegador estándar cuando no se necesita WebView|cumple|Conservar el alcance web actual|No atribuir al navegador el ciclo de vida de una Activity',
])
group('layout-and-content/layout-and-nav-patterns','Navigation pairings / actions / adaptive navigation','NAV',[
 'Usar de tres a cinco destinos del mismo nivel|cumple',
 'Conservar navegación principal en vistas padre|cumple',
 'Reservar FAB para una acción principal por pantalla|cumple parcialmente|Resolver solapamiento y duplicación del estado vacío|Solo una acción flotante principal visible y accesible|P1',
 'Ubicar acciones secundarias en cabecera o junto al contenido|cumple',
 'Cambiar navegación inferior por rail en ventanas ampliadas|no cumple|Añadir variante de navegación amplia sin alterar el historial|A 1440 px se muestra rail o alternativa amplia justificada|P2',
 'Elegir orientación de navegación según espacio disponible|no cumple|Evaluar elementos horizontales en tamaño medio|Pruebas a 768 px y ventana de poca altura',
])
group('layout-and-content/adapt-layout','Methods and quality / containment / beyond size classes','LAYOUT',[
 'Determinar cambios por anchura y después por altura|cumple parcialmente|Revisar los breakpoints y la ampliación de texto|No hay restricciones de orientación ni componentes fuera de ventana',
 'Refluir, revelar o cambiar presentación según el espacio|cumple parcialmente|Aplicar cambio de presentación a navegación y ajustes|Demostrar decisiones diferentes, además de estirar contenedores',
 'No estirar campos y botones en pantallas amplias|cumple parcialmente|Limitar ajustes y pies de página además de form max-width=560px|Ancho de lectura y controles adecuado en 1440 px|P2',
 'Usar paneles donde aporten al caso de uso|cumple parcialmente|Evaluar lista-detalle y conservar panel mapa/indicaciones|Justificar qué paneles se añaden o no por tarea',
 'Considerar pantallas pequeñas y relaciones de aspecto extremas|cumple parcialmente|Resolver T27 y probar cubiertas plegables|Controles accesibles sin horizontalidad accidental|P1',
 'Considerar entrada, postura y distancia además del ancho|no verificable en este entorno|Probar periféricos, plegables y monitores reales|Registro por dispositivo y mecanismo de entrada',
])
group('layout-and-content/edge-to-edge','Takeaways / bars / cutouts / other guidance','SYS',[
 'Extender fondos pero separar acciones de insets|cumple parcialmente|Validar insets reales además de env CSS|No se tapan texto ni objetivos con recortes o barras Android',
 'Mantener contraste al desplazar contenido bajo barras|no verificable en este entorno|Probar protecciones de barras del sistema|Iconos legibles sin duplicar scrims entre paneles',
 'No apilar protecciones de barra del sistema|no aplica|Reevaluar en una integración Android|No hay protectores WindowInsets ni TopAppBar nativo',
 'Mantener navegación principal accesible al desplazar|cumple parcialmente|Verificar navegación y foco con poca altura y avisos|No se obstruyen destinos ni controles enfocados',
 'Dar protección independiente a paneles con fondos distintos|no verificable en este entorno|Diseñar WindowInsets por panel en Android|Comprobar barras sobre cada panel de diferente tono',
])
group('layout-and-content/postures-and-orientation','Orientation changes / postures / hinge / cover','LAYOUT',[
 'No bloquear orientación vertical|cumple',
 'Refluir contenido y densidad al girar|cumple parcialmente|Resolver desbordamientos y revisar desplazamiento añadido en horizontal|Mismas acciones accesibles y estado retenido en ambas orientaciones',
 'Evaluar el contenido cerca de bisagra|no verificable en este entorno|Probar un plegable y justificar la política de panel único|Controles y texto no caen en una bisagra no utilizable',
 'Aprovechar posturas especiales solo si aportan al producto|no aplica|No añadir modo tabletop sin necesidad de navegación interior|Reevaluar al definir un caso de uso de postura especial',
 'Mantener foco y tareas breves en cubiertas pequeñas|no verificable en este entorno|Probar cubierta con recorte y teclado real|Acciones y campo activo accesibles en una cubierta identificada',
])
group('layout-and-content/images-graphics','Takeaways / sizing / placement / effects','SIM',[
 'Preferir vectores para iconos y gráficos simples|cumple',
 'Evitar texto inmutable incrustado en imágenes|cumple parcialmente|Revisar el texto de piso dentro del SVG AR|El texto de orientación también existe en la interfaz accesible',
 'Declarar escala y recorte de gráficos por contenedor|cumple parcialmente|Validar todos los pasos de AR en horizontal y texto grande|Ni destino ni flechas quedan fuera del área visible',
 'Proteger textos sobre imágenes con scrim suficiente|cumple parcialmente|Medir todas las capas y estados|Contraste mínimo en el peor fondo cubierto, no solo el fondo CSS',
 'Evitar efectos costosos sin medición|no verificable en este entorno|Obtener traza validada de renderizado en dispositivo; T35 solo es una muestra exploratoria sin baseline|Medir costes y latencias en dispositivos identificados antes de concluir rendimiento',
 'Exportar recursos Android con nombres y densidades apropiados|no aplica|Aplicar al crear recursos nativos|No se atribuyen buckets o VectorDrawable a SVG web',
])
group('layout-and-content/immersive-content','Takeaways','SYS',[
 'Usar inmersión solo cuando compense ocultar navegación|no aplica|Conservar la navegación del navegador|La guía no solicita modo inmersivo ni pantalla completa',
 'Permitir revelar y salir de las barras ocultas|no aplica|Reevaluar solo si se implementa inmersión real|No se ocultan barras del sistema por este prototipo',
 'Proteger texto y controles superpuestos|cumple parcialmente|Completar las medidas AR|Texto y controles legibles sobre cada escena',
])
group('patterns/help-content','Help & Feedback / hierarchy','HELP',[
 'Situar Ayuda como destino secundario con nombre consistente|cumple',
 'Priorizar preguntas frecuentes y enlazar funciones relevantes|cumple parcialmente|Añadir enlaces contextuales desde respuestas|Desde un problema se llega a la función o ajuste apropiado',
 'Permitir reportar problemas cuando proceda|no implementado|Decidir canal de soporte antes de producción|Canal explícito y verificable sin promesas de envío inexistente',
])
group('patterns/settings','Placement / navigation / patterns / writing','SETTINGS',[
 'Mantener Ajustes accesibles sin sesión|cumple',
 'No reemplazar ni sobreescribir ajustes del sistema|no implementado|Separar demostración de controles reales de sistema|La producción enlaza a permisos reales y no simula su concesión',
 'Mostrar etiqueta y estado actual de cada ajuste|cumple',
 'Aplicar switches inmediatamente y radios para elección única|cumple',
 'Situar preferencias contextuales cerca de su función|cumple parcialmente|Revisar la colocación de permisos y nivel/duración|La persona entiende el alcance y la duración de cada cambio',
 'Agrupar y usar subpantallas si hay 15 o más ajustes|no aplica|Conservar una lista simple mientras solo haya tres ajustes|Reevaluar al crecer las preferencias',
 'Explicar dependencias y estados indisponibles|cumple parcialmente|Conectar los ajustes reales y explicar sus dependencias|El rechazo conserva rutas alternativas y un camino de recuperación',
 'No estirar ajustes a toda la anchura de ventanas grandes|no cumple|Añadir max-width o paneles en Ajustes|Controles y texto legibles sin filas de 1240 px|P2',
 'Usar etiquetas breves, neutras y sin jerga innecesaria|cumple',
 'Distinguir filtros contextuales de preferencias duraderas|cumple',
])
group('patterns/onboarding','Takeaways / journeys / recovery / expanded layouts','ONBOARD',[
 'Permitir explorar antes de exigir cuenta cuando sea posible|cumple',
 'Pedir solo información crítica|cumple',
 'Explicar utilidad y permisos en el momento de necesidad|cumple parcialmente|Conectar permisos reales solo en versión funcional|Permisos no se solicitan en bloque al inicio',
 'No forzar un tutorial innecesario para todas las tareas|cumple parcialmente|Justificar tutorial AR y salida clara conservando la tarea|Se puede abandonar o retomar sin perder destino',
 'Ofrecer recuperación de cuenta y credenciales|no implementado|Definir autenticación real antes de producción|Recuperación verificable; no confundir cuentas demo con seguridad',
 'Enmascarar contraseñas y permitir autocompletado|cumple',
 'Mostrar progreso en incorporaciones largas|no aplica|No añadir pasos artificiales|La introducción AR actual tiene una pantalla',
 'Limitar anchura de formularios en ventanas amplias|cumple',
 'Dar feedback breve y recuperable sin culpar al usuario|cumple parcialmente|Resolver aviso/FAB y aclarar capacidades simuladas en Ayuda|Ningún mensaje breve obstruye una acción y el texto es veraz|P1',
])
group('patterns/passkeys','User authentication with passkeys','AUTH',[
 'Ofrecer Credential Manager, creación y recuperación de passkeys|no implementado|Decidir autenticación del producto real; no añadir a una demostración sin backend|Pruebas de creación, uso, proveedor alternativo, rechazo y recuperación si se implementa',
],condition='Solo al introducir autenticación real; las cuentas actuales son datos de ejemplo sin verificación remota')
group('patterns/predictive-back','Predictive back design','BACK',[
 'Ofrecer regreso previsible dentro de la web|cumple parcialmente|Ampliar pruebas de entradas de historial y borradores|Volver y Atrás no duplican confirmaciones ni pierden datos',
 'Soportar y previsualizar Atrás predictivo Android|no implementado|Evaluar integración y APIs de Android en una compilación nativa|Probar back-to-home, entre actividades y casos de confirmación en dispositivo',
 'Conservar gestos laterales y animaciones propias del sistema|no verificable en este entorno|Probar con navegación gestual Android|La app no intercepta indebidamente gestos del sistema',
])

group(MATERIAL+'components/buttons/guidelines','Usage / anatomy / color styles','BUTTON',[
 'Jerarquizar la acción principal con botón de mayor énfasis|cumple',
 'No saturar una vista con acciones del mismo peso|cumple parcialmente|Revisar doble acceso a Crear evento en vacío|Una acción principal reconocible por contexto',
 'Dar anchura suficiente para la etiqueta completa|cumple parcialmente|Corregir el segmento y texto ampliado, sin recortar acciones|Etiquetas visibles en tamaños y escala de texto probados|P1',
 'Usar etiquetas breves, claras y en estilo oración|cumple parcialmente|Revisar Permitir mientras uso la app para el contexto de simulación|La etiqueta explica la acción y no sugiere un permiso real',
 'Mantener icono opcional antes del texto en español|cumple',
 'No usar dos iconos en un mismo botón de acción|cumple',
 'Reservar botones elevados para separación necesaria|cumple',
 'Diferenciar visualmente confirmación y alternativa secundaria|cumple',
 'Evitar botones de ancho completo en ventanas amplias|cumple parcialmente|Limitar pies de ayuda, ajustes y pantallas de estado|Anchos legibles y alcanzables, sin estiramiento a 1280 px',
 'Proveer feedback de puntero además del foco de teclado|cumple parcialmente|Añadir hover a botones, tarjetas y destinos|Hover diferenciable y foco siempre visible',
 'Usar ripple del sistema Material cuando se adopte ese patrón|no implementado|Decidir feedback propio o ripple sin anular movimiento reducido|Feedback perceptible en toque, ratón y teclado; no llamarlo ripple nativo',
])
group(MATERIAL+'components/icon-buttons/accessibility','Labeling / layout / hover','ICON',[
 'Nombrar cada icono interactivo por su acción|cumple',
 'Mantener mínimo web de 48 por 48 CSS px|cumple parcialmente|Completar medidas de todos los estados|Los iconos interactivos y objetivos anidados mantienen 48×48 CSS px',
 'No reducir densidad por defecto|cumple',
 'Conservar contraste del icono de al menos 3:1|cumple parcialmente|Medir cada par funcional en ambos temas|Todos los iconos de acción superan 3:1',
 'Mostrar tooltip descriptivo al pasar el puntero en web|no cumple|Añadir tooltip accesible a iconos sin texto visible|Ratón y foco revelan la misma acción que aria-label|P2',
 'Indicar selección de toggle por icono o peso, no solo color|cumple parcialmente|Cambiar iconos activos de navegación|Icono activo relleno o más pesado y estado programático',
])
group(MATERIAL+'components/app-bars/guidelines','Usage / anatomy / adaptive / behavior','BAR',[
 'Relacionar cabecera, título y acciones con la página|cumple parcialmente|Revisar las dos filas de cabecera y su prioridad|Se distingue título de tarea de marca y utilidades globales',
 'Limitar a una o dos acciones esenciales en cabecera|cumple',
 'Usar botón principal de navegación con nombre claro|cumple',
 'Expandir contenedor de cabecera al ancho de ventana|cumple',
 'Mantener títulos breves y legibles sin truncamiento indebido|cumple parcialmente|Corregir títulos al 200 % y diferenciar abreviación de marca|Los nombres de pantalla se leen completos',
 'Mantener acceso a acciones de cabecera al desplazar|cumple',
 'Dar separación visual de contenido desplazado|cumple parcialmente|Evaluar contraste o contenedor al hacer scroll|No se confunden controles de cabecera con contenido',
 'Mantener búsqueda próxima al contenido buscable|cumple',
 'Respetar RTL al invertir bordes inicial y final|no verificable en este entorno|Definir idiomas soportados y comprobar RTL si se añade|Layout y orden de acciones adecuados para cada idioma admitido',
 'Enfocar inicialmente la primera acción del componente|cumple parcialmente|Documentar elección web de enfocar el título al cambiar de pantalla|Conservar lectura del contexto y orden previsible, sin confundirlo con patrón Android',
])
group(MATERIAL+'components/navigation-bar/guidelines','Usage / anatomy / placement / adaptive / behavior','NAV',[
 'Contener entre tres y cinco destinos principales distintos|cumple',
 'Dar icono y etiqueta visible a cada destino|cumple',
 'Mantener posiciones y anchuras coherentes entre destinos|cumple',
 'Mantener exactamente un indicador activo|cumple',
 'Usar icono relleno o más pesado para destino activo|no cumple|Variar fill o peso del icono seleccionado|El icono activo se diferencia además del fondo y aria-current|P2',
 'Mantener contraste de iconos activos e inactivos de 3:1|cumple parcialmente|Completar pares y estados de cada tema|Medidas documentadas para ambos estados',
 'Usar etiquetas de uno o dos términos con significado|cumple',
 'No cortar etiquetas y permitir envolver texto ampliado hasta 2x|cumple parcialmente|Comprobar todos los destinos al 200 % sin reducir tipografía|Etiqueta completa y altura adaptable; el wrap a 2x es excepción permitida',
 'Colocar el FAB por encima sin cubrir la barra|cumple parcialmente|Coordinar FAB, barra y snackbar|La barra y el FAB permanecen accesibles con avisos|P1',
 'Usar navegación inferior solo en compacto y medio|no cumple|Cambiar a rail o variante amplia en escritorio|No se mantiene la misma barra inferior a 1440 px|P2',
 'Usar elementos horizontales al aprovechar anchura media|no cumple|Adaptar elementos o justificar rail en tamaño medio|Prueba a 768×1024 con destino y etiqueta',
 'Preservar o reiniciar el estado de destino de forma coherente|cumple parcialmente|Documentar política de scroll y filtros al volver|El comportamiento no varía accidentalmente por repintado',
 'Volver al principio al reelegir el destino activo|cumple parcialmente|Probar todos los contenedores con scroll y navegación actual|La reelección reinicia desplazamiento sin perder datos relevantes',
 'No cambiar destinos mediante swipe lateral|cumple',
 'No ocultar barra al desplazar si hay lector de pantalla activo|no verificable en este entorno|Probar visibilidad y contexto con TalkBack|La navegación principal sigue disponible con el lector',
])
group(MATERIAL+'components/navigation-bar/accessibility','Keyboard / labels / visual indicators','NAV',[
 'Activar destinos por Espacio o Enter|cumple',
 'Exponer nombre de destino y estado seleccionado|cumple parcialmente|Verificar anuncio de aria-current con lectores|Nombre y destino activo se anuncian sin redundancia',
 'Proveer hover para ratón|no cumple|Añadir estado de hover a .tab|La interactividad se reconoce sin hacer clic|P2',
 'Mostrar feedback al tocar un destino|cumple parcialmente|Revisar feedback frente al patrón Material|Hay feedback táctil visual sin depender solo de color',
])
group(MATERIAL+'components/segmented-buttons/guidelines','Usage / labels / placement','SEG',[
 'Usar entre dos y cinco segmentos de alcance semejante|cumple',
 'Mantener elección única o múltiple según el propósito|cumple',
 'Usar etiquetas cortas y tipos de etiqueta coherentes|cumple',
 'No partir el grupo en varias filas|cumple parcialmente|Resolver la anchura al 200 % mediante una adaptación accesible|Taller no sale de la ventana en T27|P1',
 'Mantener margen del contenedor y no estirar en ventanas grandes|cumple parcialmente|Acotar segmentos de eventos y guía|El grupo no ocupa arbitrariamente un panel de más de 1000 px',
])
group(MATERIAL+'components/segmented-buttons/accessibility','Color contrast / keyboard / labeling','SEG',[
 'Distinguir selección con checkmark y color|no cumple|Añadir marca visible no cromática|Se distingue selección sin color ni ayuda del lector|P1',
 'Trazar contorno con contraste de al menos 3:1|no cumple|Añadir contorno funcional y señal no cromática; selección actual 1,225:1 contra el grupo|Cada segmento se distingue del fondo de su grupo con al menos 3:1|P1',
 'Navegar entre segmentos con flechas y activar con teclado|cumple',
 'Usar rol radiogroup para selección única|cumple',
 'Alinear el nombre accesible con la etiqueta|cumple',
])
group(MATERIAL+'components/cards/guidelines','Usage / content / adaptive','CARD',[
 'Agrupar un solo asunto y su acción relacionada|cumple',
 'Mostrar jerarquía de título, detalle e imagen|cumple',
 'No forzar tarjetas cuando bastaría un agrupamiento sencillo|cumple parcialmente|Revisar si las tarjetas de menú son el patrón más simple|La agrupación aporta significado, no solo decoración',
 'Separar filtros del conjunto de tarjetas|cumple',
 'Reorganizar colecciones en varias columnas en ventanas amplias|cumple',
 'Proteger texto superpuesto sobre imágenes|no aplica|Reevaluar si se añaden fotografías con texto encima|Las tarjetas actuales no contienen texto sobre fotografías',
])
group(MATERIAL+'components/cards/accessibility','Focus / dragging / hover / labels','CARD',[
 'Hacer enfocable cada tarjeta accionable|cumple',
 'Activar tarjeta con Espacio o Enter|cumple',
 'No añadir Tab al contenedor puramente informativo|cumple',
 'Ocultar ilustración decorativa y leer contenido informativo|cumple parcialmente|Comprobar lectura con TalkBack|Se anuncia asunto y acción sin duplicar iconos',
 'Proveer hover solo para tarjetas interactivas|no cumple|Añadir .card:hover accesible|La tarjeta accionable cambia al pasar el cursor|P2',
 'Ofrecer alternativa a arrastrar o deslizar|no aplica|Conservar botones si se introduce reordenamiento|No existe arrastre ni swipe de tarjetas en el producto',
])
group(MATERIAL+'components/lists/guidelines','Usage / anatomy / adaptive','LIST',[
 'Alinear consistentemente elementos de cada fila|cumple',
 'Relacionar icono inicial y texto principal|cumple',
 'Reservar datos secundarios para detalles relevantes|cumple',
 'Usar radio, switch o checkbox según tipo de selección|cumple',
 'Adaptar cantidad de columnas y anchura de lectura|cumple parcialmente|Limitar líneas de texto extensas y revisar panel detalle|La lista amplia mejora lectura y acceso, no solo tamaño',
 'Mostrar detalle al activar una fila cuando haga falta|cumple parcialmente|Documentar salto de ficha de lugares para reducir pasos|Los eventos y profesores muestran detalle; lugares conservan contexto al ir a partida',
])
group(MATERIAL+'components/lists/accessibility','Keyboard / selection / labeling','LIST',[
 'Permitir Tab, Espacio y Enter sobre las acciones|cumple',
 'Navegar internamente con flechas si se adopta lista compuesta Material|no implementado|Elegir entre lista de botones web o patrón compuesto con flechas|Documentar patrón y probar todos sus comandos; no afirmar que Tab por sí solo viola WCAG',
 'Distinguir una selección con dos señales visuales|cumple parcialmente|Añadir marcas no cromáticas donde se usen filas seleccionables|Selección reconocible en monocromo',
 'Nombrar cada fila con su contenido visible|cumple',
 'Proveer alternativas para acciones ocultas por swipe|no aplica|No introducir acciones exclusivamente gestuales|Actualmente todas las acciones están en controles visibles',
])
group(MATERIAL+'components/chips/guidelines','Usage / anatomy / placement','CHIP',[
 'Usar chips para opciones contextuales, no para finalizar tareas|cumple',
 'Mostrar chips como conjunto y no uno aislado|cumple',
 'Mantener etiquetas concisas, normalmente hasta veinte caracteres|cumple',
 'No mezclar comportamientos mono y multiselección en el conjunto|cumple',
 'Mantener separación y objetivo táctil adecuado|cumple parcialmente|Completar medidas en cada escala|Separación de referencia 8 y mínimo web de 48×48 CSS px',
 'Ofrecer todas las opciones sin desplazamiento horizontal obligatorio|no cumple|Refluir filtros o añadir control para desplegarlos todos|En 320/390 px todas las categorías pueden mostrarse sin recorrer una tira horizontal|P2',
 'Usar contorno reconocible contra la superficie|no cumple|Corregir #AABCB5 sobre #F5FAF8: 1,884:1|Outline funcional con contraste de al menos 3:1|P1',
 'Proteger objetivo de eliminar en chips de entrada|no aplica|Reevaluar si se agregan chips removibles|No hay chips de entrada ni acción de eliminar anidada',
])
group(MATERIAL+'components/chips/accessibility','Keyboard / labels / color','CHIP',[
 'Exponer etiqueta, rol y estado seleccionable|cumple parcialmente|Nombrar el grupo de filtros y verificar anuncio|Grupo y opciones se entienden con lector sin ver el color',
 'Permitir activar opciones con Espacio o Enter|cumple',
 'Mantener contraste de etiqueta y contorno|cumple parcialmente|Verificar outline en todos los temas|Texto y borde cumplen los umbrales de su función',
 'No aplicar densidad reducida de forma predeterminada|cumple',
])
group(MATERIAL+'components/radio-button/guidelines','Usage / behavior','RADIO',[
 'Asociar etiqueta clara e interactiva a cada radio|cumple',
 'Permitir solo una opción elegida|cumple',
 'Evitar radios anidados y múltiples selecciones|cumple',
 'Usar lista vertical con opción inicial|cumple',
 'Aplicar cambios inmediatamente salvo formulario que se guarda|cumple',
 'Preferir otro selector si hay más de cinco opciones|cumple|Conservar select de lugar y duración|No se añaden largas listas de radios sin revisión',
])
group(MATERIAL+'components/radio-button/accessibility','Keyboard / touch / labeling','RADIO',[
 'Llegar con Tab a la selección actual y usar flechas|cumple',
 'Activar tanto texto como círculo de selección|cumple',
 'Mantener objetivo web mínimo de 48×48 CSS px|cumple parcialmente|Medir todas las filas y escalas|Ninguna fila radio reduce el objetivo al círculo dibujado',
])
group(MATERIAL+'components/switch/guidelines','Usage / label / behavior','SWITCH',[
 'Aplicar el switch sin exigir Guardar|cumple',
 'Describir lo que se habilita con una etiqueta externa|cumple',
 'Indicar encendido mediante posición y estado|cumple',
 'No insertar texto pequeño dentro del interruptor|cumple',
 'No usar switch para selección múltiple pendiente de guardar|cumple',
])
group(MATERIAL+'components/switch/accessibility','Keyboard / touch','SWITCH',[
 'Cambiar con Espacio o Enter y exponer estado|cumple',
 'Conservar mínimo de 48×48 CSS px en la fila completa|cumple parcialmente|Medir fila y no solo el thumb|Acción y etiqueta comparten un objetivo grande y legible',
])
group(MATERIAL+'components/text-fields/guidelines','Labels / input / supporting text / adaptive','FIELD',[
 'Dar etiqueta persistente a todo campo|cumple',
 'Usar variantes coherentes dentro de una región|cumple',
 'Reservar textarea para respuestas extensas en web|cumple',
 'Mantener campos dentro de un ancho legible en ventanas grandes|cumple',
 'Asociar mensajes de error al campo y explicar recuperación|cumple parcialmente|Revisar errores de evento y validación del navegador|Cada campo erróneo anuncia causa y corrección sin perder valores',
 'No ocultar texto o controles con teclado ni escala|cumple parcialmente|Corregir T27 y probar IME Android|Todos los campos y acciones accesibles al 200 % y con teclado|P1',
])
group(MATERIAL+'components/text-fields/accessibility','Labels / errors / contrast','FIELD',[
 'Exponer label, apoyo y error de forma accesible|cumple parcialmente|Verificar asociaciones en formularios de evento además de login|Orden de lectura etiqueta, apoyo y error con lector',
 'Anunciar errores de campo como alerta|cumple parcialmente|Comprobar errores HTML nativos con TalkBack|El usuario recibe y localiza todos los errores de envío',
 'Señalar visualmente campos obligatorios según el patrón Material|no cumple|Añadir marca o instrucción equivalente y documentar excepción de diseño|Se distingue obligatorio de opcional sin enviar el formulario|P2',
 'Mantener contorno con contraste mínimo de 3:1|cumple parcialmente|Medir el borde inferior y todos los estados|Borde del campo y foco legibles en ambos temas',
 'Mantener tamaño web mínimo de 48×48 CSS px|cumple parcialmente|Medir campos nativos, textarea y controles anexos|No se reduce la altura táctil por densidad',
])
group(MATERIAL+'components/bottom-sheets/guidelines','Usage / anatomy / placement / behavior','MODAL',[
 'Usar hoja modal para concentrar una decisión contextual|cumple',
 'Permitir cerrar desde scrim o control explícito|cumple',
 'Hacer scroll si el contenido supera la altura disponible|cumple',
 'Limitar ancho de la hoja en ventanas grandes|cumple parcialmente|Definir máximo semántico para hojas de confirmación|No se extiende una confirmación breve a 1280 px',
 'Ofrecer alternativa al arrastre si la altura es redimensionable|no aplica|Mantener cierre por botón y teclado|La hoja actual no tiene alturas ajustables por arrastre',
 'Conservar foco dentro y devolverlo al cerrar|cumple parcialmente|Repetir con lectores, zoom e IME reales|Foco confinado, cierre y restauración sin salida al fondo',
])
group(MATERIAL+'components/dialogs/guidelines','Basic dialogs / full-screen dialogs','MODAL',[
 'Usar diálogos solo para decisiones importantes|cumple',
 'Dar título específico y acciones sin ambigüedad|cumple',
 'No superar dos acciones en un diálogo básico|no aplica|Clasificar la hoja de terminar como hoja de acciones, no diálogo básico|No aplicar el límite de diálogo básico a una bottom sheet de cuatro acciones',
 'Confirmar descarte de cambios no guardados|cumple',
 'Mostrar errores de campos junto a su origen|cumple parcialmente|Completar asociaciones de error en eventos|Cada error de evento se puede localizar y corregir',
 'Mantener título y acciones visibles al desplazar un diálogo largo|cumple parcialmente|Evaluar la hoja larga a escala y decidir si necesita pie/cabecera fijos|No se pierde contexto ni acceso a cancelar',
])
group(MATERIAL+'components/snackbar/guidelines','Placement / behavior','TOAST',[
 'No cubrir objetivos frecuentes, FAB ni foco|no cumple|Colocar snackbar por encima del FAB o reservar desplazamiento coordinado|T18/T19: intersección con FAB y anillo de foco igual a cero|P1',
 'Mantener fondo opaco y texto legible|cumple',
 'Usar un botón de texto, no elevado, para Deshacer|cumple',
 'Mostrar un solo aviso a la vez|cumple',
 'Conservar en pantalla avisos con acción hasta interacción o salida|cumple',
 'Ofrecer evidencia accesible alternativa para avisos que desaparecen|cumple parcialmente|Verificar feedback persistente junto a la acción|La confirmación no depende exclusivamente de un texto que dura seis segundos',
 'Adaptar longitud y anchura de avisos por breakpoint|cumple parcialmente|Acotar texto y ancho en escritorio|Mensaje legible sin cubrir acciones en tamaños pequeños ni estirarse en grandes',
])
group(MATERIAL+'components/snackbar/accessibility','Focus / announcements / shortcut','TOAST',[
 'Anunciar el aviso sin mover ni atrapar el foco|cumple parcialmente|Probar región status con lector|Una sola locución y tarea interrumpida solo si hace falta',
 'Documentar un atajo web para llegar al aviso con acción|no cumple|Añadir atajo accesible o equivalente explícito documentado|Se alcanza Deshacer sin recorrer toda la lista y se regresa al contexto|P2',
 'Mantener duración legible de avisos automáticos|cumple parcialmente|Probar necesidades de tiempo y apoyo persistente|No se pierde información esencial tras seis segundos',
])
group(MATERIAL+'components/extended-fab/guidelines','Usage / placement / anatomy','FAB',[
 'Dar acceso constante a la principal acción positiva|cumple parcialmente|Corregir el aviso que tapa Crear evento|Crear evento es visible y operable incluso tras borrar|P1',
 'Usar como máximo un FAB extendido por vista|cumple',
 'Usar icono y etiqueta que describen una sola acción|cumple',
 'Mantener texto breve sin recorte|cumple parcialmente|Probar todos los tamaños y escalas de texto|Crear evento permanece legible y dentro de la ventana',
 'Adaptar ubicación y presentación en ventanas ampliadas|cumple parcialmente|Evaluar alineación inicial y acceso en layout amplio|No se traslada mecánicamente el botón de teléfono a toda pantalla',
])
group(MATERIAL+'components/extended-fab/accessibility','Focus / labeling','FAB',[
 'Tratar icono y texto como un solo elemento enfocable|cumple',
 'Priorizar acceso a la acción principal en el orden del foco|cumple parcialmente|Evaluar salto o acceso breve a Crear evento en listas largas|No recorrer toda una colección para la acción principal',
 'Incluir el texto visible en el nombre accesible|cumple',
])
group(MATERIAL+'components/search/guidelines','Usage / anatomy / adaptive / query','SEARCH',[
 'Hacer descubrible la búsqueda y situarla junto al contenido|cumple',
 'Mostrar consulta y resultados mientras se escribe|cumple',
 'Mantener consulta visible tras obtener resultados|cumple',
 'Ofrecer filtros contextuales pertinentes|cumple parcialmente|Refluir y nombrar el grupo de filtros|Todas las opciones visibles o expandibles sin scroll forzado',
 'Adaptar resultados de pantalla completa a presentación acotada|cumple parcialmente|Evaluar búsqueda docked o panel en ventanas amplias|No se mantiene una búsqueda de teléfono estirada en escritorio',
 'Proveer limpiar consulta y salida sin pérdida de contexto|cumple parcialmente|Añadir limpiar fuera del estado vacío y Escape cuando corresponda|Con resultados o sin ellos se puede limpiar y volver al contexto',
])
group(MATERIAL+'components/search/accessibility','Announcements / keyboard / labels','SEARCH',[
 'Asociar el nombre accesible al propósito de búsqueda|cumple',
 'Anunciar cambios de resultados sin robar foco|cumple parcialmente|Verificar región de resultados con lectores|Cambio anunciado sin ruido excesivo ni pérdida del campo',
 'Permitir recorrer resultados por teclado según patrón elegido|cumple parcialmente|Definir si se adopta lista compuesta o botones web|Tab/Enter operables y flechas si corresponde al patrón',
])

group(MATERIAL+'styles/typography/applying-type','Applying type / type scale','TYPE',[
 'Definir escala y roles tipográficos coherentes|cumple parcialmente|Mapear títulos, cuerpo y etiquetas a roles propios|Escala explícita con excepciones justificadas',
 'Conservar jerarquía al ampliar texto|cumple parcialmente|Corregir T25 y T27|Nada se recorta a 200 % en pantallas y roles relevantes|P1',
 'Mantener longitud cómoda de texto continuo|no cumple|Acotar el texto de ayuda y ajustes, por ejemplo con max-width en ch|T24: párrafos de ayuda dentro de un rango justificado de lectura|P2',
])
group(MATERIAL+'styles/icons/applying-icons','Applying icons','ICON',[
 'Mantener un estilo de icono consistente|cumple',
 'Distinguir estados activos con relleno o peso|no cumple|Añadir variantes de iconos activos|El destino activo cambia forma/peso además del contenedor|P2',
 'Usar símbolos familiares y explicar acciones sin texto|cumple parcialmente|Añadir tooltip a iconos web y validar comprensión|Se reconoce la acción sin interpretar un símbolo ambiguo',
])
group(MATERIAL+'styles/motion/transitions/transition-patterns','Transition patterns','MOTION',[
 'Elegir transición según relación entre pantallas|cumple parcialmente|Mapear jerarquía, mismo nivel y contenedor sin animaciones arbitrarias|Navegación principal no sugiere una jerarquía inexistente',
 'Respetar preferencia de movimiento reducido|cumple',
 'No confundir simulación de movimiento con sensores reales|cumple parcialmente|Corregir el texto de ayuda que promete cámara real|Toda explicación distingue escena SVG de cámara y navegación reales|P1',
])
group(MATERIAL+'styles/motion/easing-and-duration/tokens-specs','Applying easing and duration / specs','MOTION',[
 'Usar tiempos y curvas consistentes por propósito|cumple parcialmente|Documentar curva y duración propia frente a tokens Material|No afirmar uso de tokens nativos ni dinámica de spring sin implementación',
 'Evitar movimiento innecesario que dificulte tareas|cumple parcialmente|Comprobar guía que avanza sola y anuncios frecuentes|El usuario puede pausar/salir sin perder contexto y entiende la simulación',
])
group(MATERIAL+'foundations/designing/structure','Structure / flow / elements','FOCUS',[
 'Mantener un único landmark principal por vista|cumple',
 'Identificar landmarks y regiones por función|cumple parcialmente|Nombrar grupos de filtros y regiones útiles|El árbol accesible permite distinguir áreas sin repetir su rol en el nombre',
 'Usar jerarquía de encabezados sin saltos y título principal|cumple parcialmente|Revisar h1 de cada vista, sin modificar por ello su tamaño visual|Un título principal por pantalla y subtítulos jerárquicos',
 'Respetar orden DOM salvo necesidad justificada|cumple',
 'Completar tareas primarias y secundarias sin ratón|cumple parcialmente|Resolver foco cubierto y completar combinaciones no recorridas|El foco permanece visible y las acciones son alcanzables|P1',
 'No repetir tipo de control en la etiqueta accesible|cumple',
 'Usar atajos con modificador o alcance de foco seguro|cumple parcialmente|Añadir acceso a Deshacer y documentar sus teclas|Sin atajos de una letra que interfieran con voz o escritura',
])
group(MATERIAL+'foundations/designing/color-contrast','Color contrast','CONTRAST',[
 'Comprobar texto y elementos agrupados contra su fondo|cumple parcialmente|Completar bordes de chips/segmentos y capas dinámicas|Registrar pares, contexto y contraste mínimo requerido',
 'No exigir contraste de contenedor de FAB aislado como si fuera texto|cumple|Distinguir contraste del icono y contraste del contenedor aislado|Aplicar la excepción de prominencia solo al caso descrito por Material',
])
group(MATERIAL+'foundations/layout/breakpoints','Compact / Medium / Expanded / Large & extra-large','LAYOUT',[
 'Adaptar presentación a las clases pertinentes, no solo escalar|cumple parcialmente|Añadir decisiones explícitas para tamaños medio y ampliado|Navegación y contenido cambian con el contexto',
 'Usar un panel en compacto y evaluar dos en tamaños mayores|cumple parcialmente|Justificar paneles por tarea y densidad|Fichas y guía aprovechan el espacio cuando corresponda',
 'Mantener márgenes y separación coherentes por breakpoint|cumple parcialmente|Formalizar escala y excepciones CSS|Comparación por clase y unidad, sin equiparar dp y CSS px',
 'Usar rail en ampliado, grande y extra grande|no cumple|Añadir navegación amplia|Ver T21 con alternativa amplia implementada|P2',
 'No diseñar más de tres paneles en el patrón de referencia|cumple',
])
group(MATERIAL+'foundations/layout/understanding-layout/overview','Parts of layout / adaptive design','LAYOUT',[
 'Organizar contenido en paneles y alineaciones reconocibles|cumple parcialmente|Formalizar contenedores y límites de lectura|La composición se mantiene al cambiar tamaño e idioma',
 'Responder al contenido, entrada y contexto de ventana|cumple parcialmente|Probar cambio entre teclado, puntero y toque|Las capacidades no dependen accidentalmente del tipo de puntero',
 'Separar experiencia XR del diseño móvil web|no aplica|No añadir componentes espaciales sin caso de uso|No se afirma que un SVG AR sea una experiencia Android XR',
])
group(MATERIAL+'foundations/customization','Customization / themes / tokens','COLOR',[
 'Personalizar la marca sin perder roles semánticos|cumple parcialmente|Centralizar tokens y revisar variantes|Color, forma y tipo propios con estados legibles',
 'Mantener un esquema estático cuando no hay color dinámico|cumple',
 'No exigir tipografía de sistema cuando la marca usa una legible|cumple|Validar legibilidad de Plus Jakarta Sans y fallback|No clasificar una fuente personalizada como fallo por no ser Roboto',
])
group(MATERIAL+'styles/color/system/overview','Color system','COLOR',[
 'Usar roles de acento, superficie, error y contorno con sus pares|cumple parcialmente|Definir on-container y superficies por función|Cada uso tiene token semántico y par contrastado',
 'Construir variantes claras y oscuras coherentes|no cumple|Añadir esquema oscuro y sus roles|El tema oscuro no se limita al fondo exterior del documento|P1',
])
group(MATERIAL+'styles/color/roles/accessibility','Accessibility / custom colors','CONTRAST',[
 'Conservar accesibilidad al personalizar colores|cumple parcialmente|Medir roles propios, transparencias y contornos|No se da por accesible una paleta solo por parecer Material',
 'Armonizar colores personalizados si se adopta dinámica|no aplica|Reevaluar al añadir color dinámico|No existe generación de paleta desde imagen o fondo del sistema',
])
group(MATERIAL+'styles/color/dynamic-color/overview','Choosing a source','COLOR',[
 'Elegir una fuente de color acorde al producto|no implementado|Decidir integración nativa o contenido dinámico según necesidad|La web no anuncia extracción del fondo de pantalla ni color dinámico sin API real',
])
group(MATERIAL+'foundations/content-design/style-guide/ux-writing-best-practices','Word choice / grammar and punctuation','HELP',[
 'Priorizar resultado de la acción con tono directo y neutro|cumple parcialmente|Corregir promesas de cámara/compartición real|Texto claro y veraz incluso en la ayuda secundaria|P1',
 'Usar títulos específicos y estilo oración|cumple',
 'Evitar abreviaturas difíciles cuando se puede escribir completo|cumple parcialmente|Revisar AR, unidades y términos del público|Los términos técnicos necesarios se explican en contexto',
 'Mantener tratamiento al usuario coherente|cumple parcialmente|Revisar mezcla de Mi ubicación y Tu destino|Una convención de voz consistente por pantalla',
 'Adaptar puntuación, números y fechas al idioma de producto|cumple parcialmente|Revisar redacción española y formatos locales|No aplicar reglas de contracciones o coma inglesa literalmente al español',
])

# Las condiciones son parte de la pauta: no se convierte la falta de una función
# opcional (widgets, reproducción o mensajería) en un defecto del prototipo.
native_optional={
 'home-screen/notifications':('notificaciones del sistema',[
  'Enviar información oportuna y relevante, no publicidad ajena','Explicar valor antes del permiso de notificaciones',
  'Elegir canales, categoría e importancia adecuadas','Permitir acción y acceso al contenido desde la notificación',
  'Agrupar notificaciones relacionadas sin ruido repetitivo','Elegir título, texto e icono breve y reconocible',
  'Respetar privacidad de contenido en pantalla bloqueada','Actualizar o retirar notificaciones que ya no son pertinentes',
  'Reservar notificaciones persistentes para actividad realmente en curso','Usar plantillas apropiadas para mensajería, llamadas o medios cuando existan']),
 'home-screen/live-updates':('actualizaciones en vivo del sistema',[
  'Usar actualizaciones en vivo para procesos importantes en curso','Alertar solo cambios críticos, no variaciones menores',
  'Dar evidencia visual inmediata del cambio alertado','Mantener semántica de progreso y marcas de tiempo coherentes',
  'Respetar descarte o degradación elegidos por el usuario','Usar campos previsibles para cada clase de servicio']),
 'home-screen/picture-in-picture':('reproducción de video PiP',[
  'Mantener reproducción y ocultar UI ajena al video','Usar controles mínimos del sistema',
  'Evitar entradas PiP disruptivas al terminar contenido','Reutilizar reproducción existente al elegir otro video',
  'Definir origen y proporciones para transición correcta','Desactivar redimensión continua si no es video']),
 'home-screen/widgets':('widgets Android',[
  'Elegir un uso principal para el widget','Diseñar dentro de límites de tamaño y varias pantallas','Adaptar a factores de forma previstos','Comprobar calidad específica de widgets']),
 'widgets':('widgets Android',[
  'Mantener un caso de uso principal y contenido de consulta rápida','Usar tamaños, estilos y configuración apropiados']),
 'widgets/adapt':('widgets de coche',[
  'Usar layouts responsivos y probar cuadrículas de coche','Ofrecer temas claro, oscuro y dinámico',
  'Llenar los límites de celda asignados','No depender de scroll manual durante conducción',
  'Priorizar contenido útil en la primera página o superficie']),
 'widgets/configuration':('configuración de widgets',[
  'Pedir configuración inicial solo si hace falta para mostrar contenido','Permitir configurar después cuando haya un valor útil por defecto',
  'Guiar con feedback y flujo breve de una o dos pantallas','Conservar un estado recuperable si la configuración se interrumpe',
  'Ofrecer valor por defecto y revelación progresiva','Limitar previsualizaciones a seis u ocho variantes útiles']),
 'widgets/discovery-promotion':('promoción de widgets',[
  'Elegir tamaño inicial que muestre utilidad sin saturación','No multiplicar versiones solo por color o forma',
  'Mostrar una previsualización fiel al widget real','Sugerir fijación en un momento pertinente',
  'No bloquear acciones principales al promocionar el widget']),
 'widgets/layouts':('implementación de widgets con Glance',[
  'Elegir layout de texto, lista, cuadrícula o toolbar según contenido','Adaptar controles y texto al tamaño disponible',
  'Mantener objetivos táctiles de referencia de 48 dp','Ofrecer estados vacíos y sin datos',
  'Actualizar estado mediante callbacks del widget','Usar dimensiones y recursos compatibles con la versión Glance elegida',
  'Cumplir requisitos de SDK y versión al adoptar snap scrolling']),
 'widgets/sizing':('tamaños de widgets',[
  'Adaptarse a cuadrículas y no fijar un único tamaño','Usar breakpoints y orientación del anfitrión','Llenar la celda y evitar espacio mal alineado']),
 'widgets/style':('estilo de widgets',[
  'Usar roles de color, contraste y temas del sistema','Usar radio de esquina previsto por el sistema',
  'Mantener jerarquía tipográfica legible','Probar personalización de fabricante y color dinámico']),
}
for source,(feature,criteria) in native_optional.items():
    for criterion in criteria:
        add(source,'Condiciones y secciones del componente nativo',criterion,NA,'ENV',
            'No incorporar esta función por obligación de la auditoría; reevaluar si entra en el producto',
            'Si se incorpora, crear implementación real y ejecutar la guía específica con dispositivos identificados',
            condition=f'Solo si se ofrecen {feature}; Pathnode web no los ofrece ni declara un caso de uso actual',priority='P3',area='Sistema y capacidades opcionales')

# Componentes enlazados pero ausentes: registrar la exclusión sin declarar
# satisfechas su anatomía, estados o pruebas de accesibilidad.
absent_components={
 'carousel':'No hay carrusel de contenido; la tira de filtros no se clasifica como carrusel',
 'checkbox':'No existen selecciones múltiples con checkbox',
 'divider':'No se usa un componente divisor interactivo; las líneas son separación decorativa',
 'navigation-drawer':'No hay cajón de navegación ni más de cinco destinos principales',
 'side-sheets':'No hay hoja lateral; las confirmaciones se presentan como hojas inferiores',
 'sliders':'No se seleccionan rangos continuos; duración es una selección discreta',
 'toolbars':'No hay una barra flotante de edición; no se exige sustituir una cabecera por ella',
}
for component,reason in absent_components.items():
    add(MATERIAL+'components/'+component+'/guidelines','Usage / specs / accessibility',
        'Aplicar anatomía, estados e interacción si el componente se introduce',NA,'ENV',
        'Reevaluar el componente si se añade, sin añadirlo solo para marcar una casilla',
        'Especificación y pruebas del componente real incorporado',condition=reason,area='Material: componentes no usados')

group(MATERIAL+'components/progress-indicators/guidelines','Usage / progress / accessibility','SIM',[
 'Representar progreso determinado e indeterminado sin prometer datos reales|cumple parcialmente|Distinguir avance simulado de carga y ubicación real|El estado Ubicándote no se confunde con un sensor real',
 'Exponer progreso y cambios sin locuciones excesivas|no verificable en este entorno|Probar la frecuencia de anuncios de la guía con lector|Los cambios de distancia no saturan la lectura de instrucciones',
])
group(MATERIAL+'components/badges/guidelines','Usage / labels','SIM',[
 'Usar badges para información breve sin reemplazar contenido|cumple parcialmente|Distinguir insignias de simulación de indicadores de mensajes pendientes|La etiqueta explica el estado; no se inventan conteos ni alertas del sistema',
])
group(MATERIAL+'styles/shape/shape-morph','Overview / shape morph','BUTTON',[
 'Mantener forma y jerarquía coherentes|cumple parcialmente|Mapear formas de controles al sistema de diseño propio|Forma consistente y estados diferenciables',
 'Adoptar transformaciones expresivas solo si aportan significado|no aplica|No añadir morphing por moda o por una actualización del catálogo|Reevaluar si se adopta expresamente M3 Expressive',
])
group(MATERIAL+'foundations/content-design/style-guide/ux-writing-best-practices','UX writing','HELP',[
 'Usar lenguaje claro, específico y verdadero|no cumple|Corregir Ayuda: cámara y ubicación compartida son simuladas|Ninguna respuesta promete imagen real de cámara ni transmisión de ubicación|P1',
 'Explicar errores y siguiente paso sin culpar al usuario|cumple',
 'Nombrar acciones y destinos con vocabulario consistente|cumple parcialmente|Revisar correspondencia de títulos, etiquetas y términos de simulación|Los mismos conceptos usan el mismo término en todos los flujos',
])

quality=json.loads((OUT/'calidad.json').read_text(encoding='utf-8'))
quality_labels={
 'Consistent_UX':'Coherencia de experiencia en todos los casos de uso', 'App_Switcher':'Regresar desde aplicaciones recientes',
 'Sleep_Resume':'Pausar y reanudar tras suspensión', 'Lock_Resume':'Pausar y reanudar tras bloqueo',
 'Display_State_Parity':'Conservar funciones entre orientaciones y estados plegados','Fullscreen_Display':'Llenar ventana sin letterboxing indebido',
 'Orientation_Transitions':'Gestionar cambios rápidos sin perder estado','Graphic_Quality':'Evitar distorsión, borrosidad y pixelación',
 'Line_Length':'Mantener líneas de texto continuo entre 45 y 75 caracteres','Theme_Support':'Soportar temas claro y oscuro en contenido propio y web',
 'Back_Button_Nav':'Soportar Atrás estándar','Back_Gesture_Nav':'Soportar gestos de Atrás e Inicio',
 'State_Preservation':'Restaurar estado al volver al primer plano','Notification_Quality':'Notificaciones relevantes, canales y prioridades correctos',
 'Conversation_Quality':'Notificaciones y acceso directo apropiados para conversaciones','Touch_Target_Size':'Objetivos de al menos 48 dp',
 'Visual_Contrast':'Contraste de texto y gráficos según su tamaño','Content_Description':'Describir controles y gráficos informativos',
 'Audio_Playback_Start':'Iniciar audio o mostrar preparación en un segundo','Audio_Focus_Request':'Solicitar y abandonar foco de audio',
 'Audio_Focus_Change':'Responder a cambios de foco de audio','Audio_Playback_Background':'Reproducción en segundo plano con servicio y controles',
 'Audio_Notification_Style':'Usar MediaStyle para reproducción de audio','Audio_Playback_Resume':'Reanudar o exponer el estado de pausa',
 'Video_PiP':'Permitir video en imagen dentro de imagen','Video_Encoding':'Usar codificación de video prevista por la guía',
 'Video_Playback_Background':'Gestionar video en segundo plano','System_Sharesheet':'Compartir contenido mediante Sharesheet del sistema',
 'Background_Service_Optimization':'Evitar servicios en segundo plano innecesarios','App_Startup_Time':'Cargar pronto o dar feedback tras dos segundos',
 'Rendering_Performance':'Mantener tiempos de cuadro de referencia de 16 ms','StrictMode_Compliance':'No presentar avisos de StrictMode',
 'Stability_ANR':'Evitar bloqueos y ANR','Android_Platform_Compatibility':'Funcionar en la versión pública Android vigente',
 'Target_SDK_Version':'Configurar targetSdk exigido por la distribución','Compile_SDK_Version':'Compilar con SDK pertinente vigente',
 'SDK_Maintenance':'Mantener SDK y dependencias al día','Non_SDK_Interfaces':'No depender de interfaces ocultas no SDK',
 'Production_Build_Quality':'Excluir bibliotecas de depuración de producción','Power_Management':'Respetar Doze y App Standby',
 'Minimize_Permissions':'Solicitar permisos mínimos y granularidad necesaria','Sensitive_Permissions':'Justificar acceso sensible por el caso de uso',
 'Runtime_Permissions':'Pedir permisos al usar la función','Permission_Rationale':'Explicar por qué se pide cada permiso',
 'Graceful_Degradation':'Conservar un funcionamiento útil tras rechazo','Sensitive_Data_Storage':'Proteger almacenamiento de datos sensibles',
 'Sensitive_Data_Logging':'No registrar información personal o sensible','Hardware_IDs':'No usar identificadores de hardware no reiniciables',
 'App_Data_Backup':'Preservar datos mediante backup y transferencia','App_Logins_Restoration':'Restaurar cuentas al cambiar de dispositivo',
 'Autofill_Hints':'Proporcionar pistas para autocompletar credenciales','Credential_Manager':'Integrar gestión unificada de credenciales',
 'Biometric_Authentication':'Proteger operaciones sensibles con autenticación apropiada','Component_Export':'Exportar solo componentes necesarios',
 'Component_Permissions':'Usar intents y PendingIntent de forma segura','Component_Protection':'Proteger comunicación entre componentes',
 'Network_Security_Traffic':'Enviar tráfico por transporte seguro','Network_Security_Configuration':'Definir configuración nativa de seguridad de red',
 'Security_Provider_Initialization':'Inicializar proveedor de seguridad cuando se usa Play services','WebView_Asset_Loader':'Cargar activos locales sin permisos universales inseguros',
 'WebView_JavaScript':'No exponer interfaces JavaScript a contenido no confiable','App_Bundles':'Distribuir código en el paquete y mecanismos admitidos',
 'Cryptographic_Algorithms':'Usar criptografía estándar de plataforma','Play_Content_Policies':'Cumplir políticas de contenido de la tienda',
 'Play_Content_Rating':'Clasificar contenido correctamente','Play_Feature_Graphic':'Mostrar gráfico de ficha fiel y de calidad',
 'Play_Device_References':'No representar dispositivos ajenos a Android en ficha','Play_Misleading_Content':'No presentar capturas o funciones engañosas',
 'Play_User_Reviews':'Atender errores reproducibles reportados por usuarios',
 'Config_Changes':'Adaptarse a configuración conservando ventana y estado','Config_Combinations':'Gestionar combinaciones de rotación, pliegue y tamaño',
 'Multi-Window_Functionality':'Funcionar en modo multiventana','Multi-Resume':'Mantener actividad y gestionar recursos en multireanudación',
 'Camera_Preview':'Proporcionar vista de cámara proporcionada en cada configuración','Media_Projection':'Proyectar medios con proporciones y orientación correctas',
 'Keyboard_Input':'Alternar teclado externo y virtual sin reiniciar','Mouse_Trackpad_Basic':'Admitir clic, selección y scroll con ratón y trackpad',
 'Stylus_Basic':'Permitir entrada básica con lápiz','Stylus_Text_Input':'Admitir escritura y edición con lápiz',
 'Responsive_adaptive_layouts':'Adaptar retícula, navegación y paneles','UI_Secondary_Elements':'Acotar modales, menús, botones y campos en ventanas amplias',
 'Touch_Targets':'Conservar objetivos táctiles de 48 dp','Drawable_Focus':'Dar foco visible a gráficos personalizados interactivos',
 'Keyboard_Navigation':'Permitir completar tareas por teclado','Keyboard_Shortcuts':'Admitir atajos comunes de edición',
 'Keyboard_Media_Playback':'Controlar medios con teclado','Keyboard_Send':'Usar Enter para enviar en comunicaciones',
 'Keyboard_Exit':'Salir o cancelar contextos pertinentes con Escape','Context_Menus':'Mostrar menús de contexto con botón secundario',
 'Content_Zoom':'Permitir zoom por rueda con Control y gesto de trackpad','Hover_States':'Mostrar hover en elementos accionables',
 'Scrollbar_Display':'Mostrar barras de desplazamiento apropiadas','Hover_Parity':'Dar alternativa al contenido expuesto por hover',
 'Desktop_Menus':'Ofrecer menús apropiados para escritorio','UI_Config':'Permitir configuración adecuada de la interfaz de escritorio',
 'Request_Fullscreen_Mode':'Gestionar solicitud y salida de pantalla completa','Keyboard_Parity':'Ofrecer paridad funcional entre teclado y toque',
 'Input_Combinations':'Gestionar combinaciones de mecanismos de entrada','Triple_Click':'Admitir selección de párrafo mediante triple clic',
 'Multitasking_Scenarios':'Soportar escenarios de multitarea pertinentes','Multitasking_PiP':'Mantener PiP en multitarea',
 'Multi-Instance':'Gestionar varias instancias si procede','Drag_Drop_Support':'Permitir arrastrar contenido entre superficies',
 'Printing_Support':'Ofrecer impresión para contenido imprimible','File_Management_Basics':'Gestionar archivos del usuario correctamente',
 'File_Picker':'Usar selector de archivos apropiado','File_Handlers':'Registrar manejo pertinente de archivos',
 'Custom_Cursors':'Elegir cursor según acción','Cursor_Target_Size':'Dimensionar objetivos para el puntero',
 'Cross_Device_Handoff':'Permitir continuidad entre dispositivos','Offline_Support':'Mantener uso pertinente sin red',
 'Web_Transition':'Gestionar transición entre experiencia web y app',
 'Foldables_Postures':'Aprovechar posturas plegables pertinentes','Foldables_Camera':'Gestionar cámaras en dispositivos plegables',
 'Foldables_Multitasking_Scenarios':'Mantener multitarea al plegar','Foldables_PiP':'Gestionar PiP al plegar',
 'Foldables_Multi-Instance':'Gestionar varias instancias en plegables','Camera_Switcher':'Cambiar cámara correctamente',
 'Audio_Switcher':'Cambiar salida de audio correctamente','Audio_Background_Playback':'Continuar reproducción de audio pertinente',
 'Stylus_Draw_Write':'Admitir dibujo y escritura con lápiz','Stylus_Drag_Drop':'Admitir arrastre mediante lápiz','Stylus_Enhanced':'Ofrecer capacidades avanzadas de lápiz pertinentes',
}
no_feature=lambda identifier: identifier.startswith(('Audio_','Video_','Conversation_','Notification_','Play_','Foldables_Camera','Foldables_PiP')) or identifier in {'Stylus_Draw_Write','Stylus_Drag_Drop','Stylus_Enhanced','System_Sharesheet','Media_Projection','Keyboard_Media_Playback','Keyboard_Send','Multitasking_PiP','Printing_Support','File_Management_Basics','File_Picker','File_Handlers','Camera_Switcher','Audio_Switcher','Biometric_Authentication'}
def absent_reason(identifier):
    if identifier.startswith('Notification_'):return 'No hay notificaciones Android; el snackbar de eventos es contenido dentro de la web'
    if identifier.startswith('Conversation_') or identifier=='Keyboard_Send':return 'No hay mensajería o conversaciones en el producto'
    if 'Audio' in identifier:return 'No existe reproducción de audio ni salida de audio propia'
    if 'Video' in identifier or 'PiP' in identifier or identifier=='Media_Projection':return 'No hay reproducción/proyección de video; la guía AR es un SVG, no un video'
    if identifier.startswith('Play_'):return 'No existe ficha ni distribución Google Play en este proyecto'
    if identifier.startswith('Stylus_'):return 'No se ofrecen dibujo, escritura libre o arrastre avanzado con lápiz; la entrada básica sigue sin verificarse'
    if identifier=='System_Sharesheet':return 'No hay compartición de contenido entre aplicaciones; compartir ubicación está simulado dentro de la demo'
    if identifier in {'Printing_Support','File_Management_Basics','File_Picker','File_Handlers'}:return 'El producto no crea, edita, imprime ni administra documentos o archivos del usuario'
    if identifier in {'Camera_Switcher','Foldables_Camera'}:return 'No existe acceso real a cámara ni selector de cámaras'
    if identifier=='Biometric_Authentication':return 'Solo hay cuentas demo; no hay operaciones financieras o datos reales sensibles que exijan biometría'
    return 'La función opcional descrita por el ID no existe en el alcance actual; debe reevaluarse si se incorpora'
web_overrides={
 'Line_Length':(F,'HELP','Acotar párrafos de ayuda: T24 tiene una línea de 185 caracteres','Repetir medida Range por línea; texto continuo dentro del rango o excepción justificada','P2'),
 'Theme_Support':(F,'THEME','Implementar tema oscuro real de toda la interfaz','T23 cambia superficies y texto al activar dark','P1'),
 'Graphic_Quality':(P,'SIM','Revisar SVG, recorte y legibilidad en pantallas físicas','Sin distorsión o pérdida de indicaciones en las configuraciones previstas','P2'),
 'Consistent_UX':(P,'LAYOUT','Resolver hallazgos P1 y ampliar combinaciones','Recorrer todas las tareas y estados de la matriz sin obstrucciones','P1'),
 'State_Preservation':(P,'STATE','Probar scroll, historial, cierre y proceso Android por separado','Distinguir recarga web de restauración de Activity','P2'),
 'UI_Secondary_Elements':(P,'LAYOUT','Acotar elementos y coordinar aviso/FAB','Ningún modal o control importante se estira o tapa indebidamente','P1'),
 'Responsive_adaptive_layouts':(P,'LAYOUT','Adaptar navegación amplia y resolver T27','Mismas tareas accesibles en los tamaños documentados','P1'),
 'Keyboard_Navigation':(P,'FOCUS','Corregir foco cubierto T19 y completar otras combinaciones','Acciones visibles y operables sin ratón','P1'),
 'Hover_States':(F,'BUTTON','Añadir hover a tarjetas, listas, pestañas y botones','Todos los controles pertinentes responden al puntero','P2'),
 'Keyboard_Exit':(P,'SEARCH','Ampliar Escape a búsqueda según contexto y documentar política','Escape cierra hoja y permite salir de la búsqueda sin perder datos','P2'),
 'Offline_Support':(NI,'SIM','Decidir soporte real sin red según el producto','No presentar un ajuste simulado como resiliencia de red real','P3'),
}
for page in quality:
    for official in page['criterios_oficiales']:
        identifier=official['id']
        criterion=quality_labels.get(identifier)
        if criterion is None:raise ValueError('Falta paráfrasis: '+identifier)
        source=page['url']+'#'+identifier
        state,evidence,fix,acceptance,priority=(NV,'NATIVE','Implementar o disponer de compilación Android antes de ejecutar la prueba',
            'Ejecutar '+', '.join(official['pruebas'])+' de la fuente en dispositivos y versiones identificados','P3')
        condition='Criterio nativo de calidad; requiere una app Android compilada, no existe en este repositorio'
        if no_feature(identifier):
            state=NA
            condition=absent_reason(identifier)
            fix='Reevaluar si esa función o distribución se incorpora, sin añadirla para satisfacer la auditoría'
        if identifier in web_overrides:
            state,evidence,fix,acceptance,priority=web_overrides[identifier]
            condition='Comparación con el comportamiento web equivalente; este resultado no acredita el criterio Android nativo completo'
        add(source,official['seccion']+' / '+', '.join(official['pruebas']),criterion,state,evidence,fix,acceptance,condition,
            norm='criterio oficial de calidad Android, condicionado por función y plataforma',priority=priority,area='Calidad Android')
        rows[-1]['id_oficial']=identifier
        rows[-1]['pruebas_oficiales']=official['pruebas']

# Variantes que no comparten comprobación física: no agrupar una prueba web de
# recarga con una prueba de bloqueo, cambio de proceso o transferencia de equipo.
for variant,target in [('cambio de app y regreso desde recientes','core-app-quality#State_Preservation'),('suspensión y despertar','core-app-quality#State_Preservation'),('bloqueo y desbloqueo','core-app-quality#State_Preservation'),('relanzamiento poco después desde Inicio','core-app-quality#State_Preservation'),('relanzamiento después de un intervalo largo','core-app-quality#State_Preservation'),('rotación seguida de plegado','adaptive-app-quality/tier-3#Config_Combinations'),('redimensión seguida de giro','adaptive-app-quality/tier-3#Config_Combinations'),('cambio de teclado físico a IME','adaptive-app-quality/tier-3#Keyboard_Input'),('reclamación de cámara por otra app','adaptive-app-quality/tier-3#Multi-Resume'),('respaldo y transferencia a otro dispositivo','core-app-quality#App_Data_Backup')]:
    add('https://developer.android.com/docs/quality-guidelines/'+target,'Tests / casos de ciclo de vida',
        'Conservar estado durante '+variant,NV,'NATIVE','Ejecutar el escenario en Android sin sustituirlo por recargar el navegador',
        'Borrador, tarea y estado visible preservados en el escenario concreto',condition='App Android real y dispositivo con la capacidad indicada',
        norm='variante de prueba; síntesis de core y adaptive, no cita literal',area='Calidad Android: variantes')

material=json.loads((OUT/'material.json').read_text(encoding='utf-8'))
used={'App bars':'BAR','Buttons':'BUTTON','Icon buttons':'ICON','Navigation bar':'NAV','Segmented buttons':'SEG',
      'Bottom sheets':'MODAL','Cards':'CARD','Chips':'CHIP','Dialogs':'MODAL','Extended FABs':'FAB','FABs':'FAB',
      'Lists':'LIST','Radio button':'RADIO','Search':'SEARCH','Snackbar':'TOAST','Switch':'SWITCH','Text fields':'FIELD'}
for page in material['paginas']:
    if page['titulo'] in used and any(s['nombre']=='Specs' for s in page['secciones']):
        add(page['url']+'/specs','Specs: anatomía, dimensiones y tokens por variante',
            'Respetar anatomía y métricas de la variante elegida: '+page['titulo'],P,used[page['titulo']],
            'Documentar correspondencia del componente CSS con una variante y sus estados; no inferir igualdad de dp y CSS px',
            'Inventario de contenedor, icono, texto, padding, forma y estados cotejado; prueba nativa separada cuando la unidad sea dp/sp',
            condition='Si se declara adopción de una variante Material; Pathnode usa componentes propios y no una biblioteca Material',
            norm='especificación de variante; agrupación de tokens, no aprobación token por token',priority='P3',area='Material: límites de especificaciones')

# Incidencias de fuentes no se convierten en reglas imaginadas ni en fallos de la app.
bad_mobile=next(p for p in json.loads((OUT/'fuentes.json').read_text(encoding='utf-8')) if p.get('http')==404)
add(bad_mobile['url'],'Enlace malformado en la documentación','No se pudo recuperar la pauta del enlace malformado',NV,'ENV',
    'Solicitar corrección del enlace oficial y revisar el contenido cuando exista',
    'URL resoluble y contenido identificado; conservar la incidencia en el catálogo',condition='Limitación de fuente, no del producto',
    norm='incidencia de acceso; no se inventa una pauta',area='Límites de fuentes')
for item in material['resoluciones_navegador']:
    if 'cannot be found' in item.get('observada',{}).get('main',''):
        add(item['solicitada'],'Enlace antiguo de Material','No se pudo recuperar el artículo de este enlace antiguo',NV,'ENV',
            'Consultar sustitución oficial; las fichas actuales relacionadas no prueban equivalencia íntegra',
            'Registrar URL y contenido oficial que reemplace la referencia',condition='Limitación de fuente, no se atribuye incumplimiento a Pathnode',
            norm='incidencia de acceso; HTTP 200 de la SPA no significa artículo disponible',area='Límites de fuentes')

allowed={C,P,F,NA,NV,NI,PR}
assert all(row['estado'] in allowed for row in rows)
assert len({row['id'] for row in rows})==len(rows)

def base(url):
    return url.split('#')[0].rstrip('/')
def escape(text):
    return str(text).replace('|','\\|').replace('\n',' ')
def write(name,text):
    (OUT/name).write_text(text,encoding='utf-8')
def link(label,url):
    return '['+escape(label)+']('+url+')'

sources=json.loads((OUT/'fuentes.json').read_text(encoding='utf-8'))
references=json.loads((OUT/'referencias.json').read_text(encoding='utf-8'))
tests=json.loads((OUT/'pruebas.json').read_text(encoding='utf-8-sig'))
contrasts=json.loads((OUT/'contrastes.json').read_text(encoding='utf-8'))
counts=Counter(row['estado'] for row in rows)
official_entries=sum(len(page['criterios_oficiales']) for page in quality)
official_count=len({criterion['id'] for page in quality for criterion in page['criterios_oficiales']})

source_titles={base(page['url']):page['titulo'] for page in sources+references+quality+material['paginas']}
def reference_disposition(record):
    url=record['url']
    if any(url==p['url'] for p in quality):return 'Evaluada por IDs oficiales en matriz'
    if '/archive/' in url:return 'Archivo histórico; no sustituye versión vigente'
    if '/reference/' in url:return 'Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa'
    if any(p in url for p in ['/ui/tv','/ui/wear','/ui/ai-glasses','/wearables/','/games/','/car-app','/tv-app','/android-xr']):return 'Otro factor de forma fuera del producto; no se audita su normativa específica'
    if '/studio/' in url or '/tools/' in url:return 'Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada'
    return 'Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas'

source_doc=f'''# Fuentes oficiales y cobertura — {DATE}

Catálogo congelado de URLs, estado de acceso y metadatos. La referencia principal es [Android móvil](https://developer.android.com/design/ui/mobile). Se separan **inventario**, **lectura/cotejo** y **prueba**: descargar una página o recibir HTTP 200 no acredita haber validado sus pautas.

## Límites del catálogo

- Recorrido recursivo de enlaces del dominio `developer.android.com` dentro de `/design/ui/mobile/`, incluidos los del menú de sus subsecciones.
- Enlaces directos de contenido a Material y a otras páginas de Android: registrados sin recorrer recursivamente todo el sitio, que no tiene un límite natural. Los índices de calidad adaptativa se ampliaron a Tier 2, Tier 3 y las cuatro experiencias Tier 1 pertinentes a móvil/escritorio.
- APIs, snippets, archivos históricos, Figma, videos, herramientas, referencias de otros factores de forma y material promocional se distinguen de las reglas de diseño. No se ejecutan snippets, instaladores ni herramientas sugeridas por una página.
- Las condiciones de componentes inexistentes se agrupan como **no aplica**; no se presume que sea necesario añadir video, widgets, mensajería o lápiz. Las tablas nativas de calidad conservan cada ID; las métricas de Specs se agrupan por variante y quedan **parciales**, no aprobadas token por token.
- Fecha de consulta por página y huella SHA-256 en los JSON. Se conserva la fecha editorial solo cuando la página la publica. Una fecha editorial no garantiza que todo su contenido sea reciente ni coherente con páginas enlazadas.

## Totales y unidad de cobertura

| Unidad | Cantidad | Qué significa |
| --- | ---: | --- |
| URLs del catálogo móvil, incluida la raíz | {len(sources)-2} | No equivale al número de artículos únicos: hay índices y alias |
| Entradas primarias con HTTP 200 | {sum(p.get('http')==200 for p in sources)} | Incluye calidad básica y el índice adaptativo |
| Entradas primarias con HTTP 404 | {sum(p.get('http')==404 for p in sources)} | Enlace malformado, no una pauta inventada |
| Referencias Android directas adicionales | {len(references)} | Inventario y disposición explícita; no revisión exhaustiva de toda la implementación |
| Enlaces Material directos | {len(material['enlaces_directos'])} | Algunos son alias o enlaces antiguos |
| Documentos Material recuperados desde su publicación oficial | {len(material['paginas'])} | Incluye todas las secciones visibles que distribuye el sitio para cada documento |
| Entradas de ID oficial de calidad inventariadas | {official_entries} | {official_count} IDs distintos; Keyboard_Navigation aparece en dos tablas |
| Filas de la matriz operativa | {len(rows)} | Criterios deduplicados, variantes, exclusiones e incidencias; no número literal de frases del sitio |

**No hay un porcentaje de conformidad global.** Los denominadores anteriores no incluyen documentación futura, todas las páginas transitivamente enlazadas, cuadros de cada imagen ni todas las combinaciones de dispositivo. La matriz especifica la evidencia y los límites por criterio. Los bloques de Specs permanecen parciales porque no existe una correspondencia formal entre los componentes CSS y cada token/variante Material.

## Catálogo primario

| URL y título | Sección | Acceso y URL final | Actualización editorial | Criterios/alcance |
| --- | --- | --- | --- | --- |
'''
for page in sources:
    url=page['url'];n=sum(base(row['fuente'])==base(url) for row in rows)
    area=url.split('/guides/')[-1].split('/')[0] if '/guides/' in url else 'Índice o calidad'
    disposition=f'{n} filas' if n else 'Índice, glosario, ejemplos o duplicación; sin regla independiente añadida'
    source_doc+='| '+link(page['titulo'] or 'Índice móvil',url)+' | '+area+' | '+str(page.get('http',page.get('acceso')))+'; '+link('final',page.get('final',url))+' | '+str(page.get('actualizada') or 'No publicada')+' | '+disposition+' |\n'
source_doc+='''
## Material: acceso real con JavaScript y publicación distribuida

La petición HTML simple devuelve un mensaje que exige JavaScript. **Eso no vuelve inaccesible todo Material.** Se abrió Buttons con Orca y se observaron los recursos públicos que carga el sitio; el bundle publicó un manifiesto de slugs y UUID. Se leyó ese manifiesto como datos, sin ejecutarlo, y se recuperaron los JSON públicos correspondientes. Su versión congelada es `'''+material['version']+'''`. El bundle y cada recurso tienen URL exacta y huella en [material.json](material.json).

| Documento Material | Secciones publicadas | Fecha editorial |
| --- | --- | --- |
'''
for page in material['paginas']:
    source_doc+='| '+link(page['titulo'],page['url'])+' | '+escape(', '.join(s['nombre'] for s in page['secciones']))+' | '+str(page.get('actualizada') or 'No publicada')+' |\n'
source_doc+='\n### Enlaces antiguos: resolución observada en navegador\n\n| Enlace de origen | Resultado real | Disposición |\n| --- | --- | --- |\n'
for item in material['resoluciones_navegador']:
    observed=item.get('observada',{})
    missing='cannot be found' in observed.get('main','')
    target=observed.get('url',item['solicitada'])
    disposition='Artículo no encontrado por la SPA; no se inventa sustitución' if missing else ('Herramienta; no artículo normativo' if 'theme-builder' in target else 'Redirección y contenido público observados; recurso incorporado al inventario')
    source_doc+='| '+link('origen',item['solicitada'])+' | '+link(observed.get('title','Error de acceso'),target)+' | '+disposition+' |\n'
source_doc+='''
El enlace malformado en el catálogo Android devuelve HTTP 404. Los tres enlaces Material que muestran «This page cannot be found» devuelven una aplicación web, no necesariamente HTTP 404. La diferencia queda registrada; **no se declara inaccesible todo el dominio** ni se usan esos enlaces como prueba de un defecto de Pathnode.

## Referencias directas de Android: disposición por URL

Estas páginas se descargaron y se inventariaron por título, encabezados, enlaces y fecha. La columna de disposición evita contar documentación de API como una pauta ya contrastada visualmente. Los criterios de calidad están tratados en su matriz; no se certifica código Android inexistente.

| Referencia | Fecha editorial | Disposición |
| --- | --- | --- |
'''
for page in references:
    source_doc+='| '+link(page.get('titulo') or page['url'],page['url'])+' | '+str(page.get('actualizada') or 'No publicada')+' | '+reference_disposition(page)+' |\n'
source_doc+='''
## Discrepancias de las fuentes y criterio de interpretación

1. Android `grids-and-units` enumera tres clases de ventana; el catálogo actual de Material distingue compacto, medio, ampliado, grande y extra grande. Se conserva contexto y versión: se evalúa adaptación por necesidad, sin afirmar que dos breakpoints CSS equivalgan a clases Android.
2. Material recomienda no envolver etiquetas de navegación a tamaño normal, pero su apartado de accesibilidad permite envolverlas al ampliar texto hasta 2x. El salto de «Recientes» a 200 % no se marca por sí solo como fallo.
3. Plus Jakarta Sans no se considera un fallo por no ser Roboto: las guías permiten personalizar tipografía si se mantiene legibilidad y fallback.
4. La hoja «Terminar guía» se compara principalmente con una bottom sheet de acciones. El límite de dos acciones de un diálogo básico no se aplica mecánicamente a esa hoja de cuatro opciones.
5. Un requisito de 48 dp/sp no se aprueba midiendo CSS px/rem. Donde Material habla expresamente de web y de 48×48 CSS px, se usa esa unidad y se identifica el alcance.
6. Las recomendaciones para video, widgets, notificaciones y otros factores de forma tienen condición. No se convierten en defectos por no ofrecerlos el producto.

El inventario distingue todo lo **identificado** de lo **validado**. No acredita exhaustividad de toda la red de enlaces de Android ni todas las ilustraciones interactivas de Material.
'''
write('fuentes.md',source_doc)

write('matriz.json',json.dumps({'fecha':DATE,'estados_permitidos':sorted(allowed),'resumen':dict(counts),'criterios':rows},ensure_ascii=False,indent=2))
matrix=f'''# Matriz de comparación Android / Material — {DATE}

Versión evaluada: `79dae3b0a869256dda228b876fc9daa735218364`, con archivos de auditoría nuevos y sin modificaciones al comportamiento de la app. Referencias: [fuentes](fuentes.md), [pruebas](pruebas.json) e [informe priorizado](informe.md).

La matriz tiene **{len(rows)} filas**. Cada fila en [matriz.json](matriz.json) contiene ID, URL, sección, fecha de consulta, paráfrasis, nivel, condición, pantalla/componente, método y entorno, evidencia, estado, impacto, prioridad, solución y aceptación. Las tablas siguientes condensan esos campos para lectura. La fecha de consulta común es {DATE}; no se omite del JSON.

## Cómo leer los estados

- **Cumple**: solo la propiedad y condiciones acotadas que se indican; no es conformidad global del componente o Android.
- **Cumple parcialmente**: hay implementación o prueba de una parte; el resto se identifica en solución/aceptación. No suma como pase completo.
- **No cumple**: diferencia comprobada respecto al patrón o criterio citado; no implica automáticamente un incumplimiento legal o WCAG.
- **No aplica**: la condición de producto no existe; no es una prueba de implementación.
- **No implementado**: falta una capacidad, integración o patrón indicado; no equivale a cumplimiento ni obliga a añadir funciones fuera del producto.
- **No verificable en este entorno**: falta dispositivo, compilación o fuente necesaria, sin inventar resultado.
- **Pendiente de revisar**: falta una revisión o medición que no se ha efectuado.

Los niveles distinguen recomendación de diseño, criterio de calidad Android y especificación de variante. No se equiparan los `should` con un mandato universal ni se deduce conformidad de una apariencia Material. Las agrupaciones de Specs y las exclusiones de funciones ausentes están identificadas y no afirman revisión numérica de cada token.

## Resumen

| Estado | Filas |
| --- | ---: |
'''
for state,count in counts.items():matrix+=f'| {state} | {count} |\n'
matrix+='\n## Índice y claves de evidencia\n\nLas claves EV enlazan a la evidencia concreta siguiente; cada fila conserva el texto completo en matriz.json. La condición y el nivel están explícitos en la fila estructurada. No se debe trasladar un resultado web a Android nativo.\n\n'
for key,value in E.items():
    matrix+='<a id="ev-'+key.lower()+'"></a>**EV-'+key+'** · '+CONTEXT.get(key,key)+': '+value+'\n\n'
for area in dict.fromkeys(row['area'] for row in rows):
    matrix+='\n## '+area+'\n\n'
    matrix+='| ID / pauta / fuente | Aplicación y nivel | Estado / prioridad | Evidencia y método | Solución y aceptación |\n| --- | --- | --- | --- | --- |\n'
    for row in [r for r in rows if r['area']==area]:
        key=row['clave_evidencia']
        short_method='Aplicabilidad' if row['estado']==NA else 'Límite sin prueba Android' if row['estado']==NV else 'Código y pruebas citadas'
        matrix+='| <a id="'+row['id']+'"></a>**'+row['id']+'** '+escape(row['pauta'])+' · '+link(row['seccion'],row['fuente'])+' | '+escape(row['condicion'])+' · '+escape(row['nivel'])+' | **'+row['estado']+'** · '+row['prioridad']+' | '+link('EV-'+key,'#ev-'+key.lower())+' · '+short_method+' | '+escape(row['solucion'])+' · **Aceptación:** '+escape(row['aceptacion'])+' |\n'
write('matriz.md',matrix)

def ids_for(fragment):
    return ', '.join(link(row['id'],'matriz.md#'+row['id']) for row in rows if fragment.lower() in row['pauta'].lower())

findings=[
 ('H01','P1','El aviso cubre Crear evento y su centro de foco','Frecuencia alta tras eliminar; esfuerzo web bajo',
  'T18 mide intersección de 160,687×50 CSS px, toda el área del FAB. T19 alcanza el FAB con Tab, pero elementFromPoint en su centro devuelve Deshacer del aviso. '+ids_for('No cubrir objetivos'),
  'Coordinar posición y espacio reservado del snackbar y del FAB. No resolverlo ocultando Deshacer ni reduciendo objetivos.',
  'Tras publicar, actualizar, eliminar y deshacer, en 320/390 px y horizontal: cero intersección con el objetivo y el indicador de foco; ambos siguen operables.',
  'evidencia/T19-foco-FAB-cubierto.png'),
 ('H02','P1','El selector de evento desborda al ampliar texto','Frecuencia ligada a accesibilidad; esfuerzo web bajo/medio',
  'T27: form scrollWidth=335 con ventana de 320; Taller llega a x=335,4. T25 detecta además desbordamiento del título inicial. '+ids_for('Permitir ampliar el texto'),
  'Revisar márgenes anidados del segmentado, tamaño mínimo de segmentos y adaptación cuando las etiquetas no caben. Permitir partir palabras del título cuando sea necesario, sin impedir la ampliación.',
  'A 200 % de texto y 320×568: todos los segmentos dentro del viewport y nombres completos; sin reducir la preferencia de fuente para ocultar el problema.',
  'evidencia/T27-formulario-200.png'),
 ('H03','P1','El sistema oscuro no cambia el tema de la app','Todas las vistas claras con preferencia oscura; esfuerzo medio',
  'T23: prefers-color-scheme:dark=true, pero .app mantiene rgb(245,250,248) y color-scheme=light. '+ids_for('Reflejar preferencia'),
  'Añadir esquema oscuro completo por roles, incluyendo gráficos y campos, con opción de respetar el sistema. Conservar respaldo estático.',
  'Inicio, lista, formulario, ayuda, ajustes y guía medidos en claro/oscuro/alto contraste sin forzar claro salvo elección explícita del usuario.',
  'pruebas.json'),
 ('H04','P1','Selección y contornos necesitan señales y contraste','Filtros y segmentados de uso frecuente; esfuerzo bajo',
  'contrastes.json: #AABCB5/#F5FAF8=1,884:1. Segmento seleccionado blanco sobre #E3E9ED=1,225:1, sin contorno funcional de 3:1; no hay checkmark. '+ids_for('Distinguir selección con checkmark'),
  'Añadir checkmark u otra forma de selección y bordes que contrasten; conservar estados aria-pressed/aria-checked.',
  'Selección visible sin color y bordes funcionales ≥3:1 en cada tema y escala. No basta con el contraste del texto.',
  'contrastes.json'),
 ('H05','P1','La ayuda promete cámara y compartición reales','Afecta confianza y entendimiento de la demo; esfuerzo bajo',
  'T24 conserva las respuestas que dicen que se muestran flechas sobre la imagen de cámara y que otros ven la ubicación; el código usa solo SVG y estado local. '+ids_for('lenguaje claro, específico y verdadero'),
  'Alinear Ayuda, perfil y mensajes de ubicación con los avisos de simulación. Separar claramente lo que haría una futura versión integrada.',
  'Cada explicación de cámara, permisos y ubicación indica simulación cuando corresponde y no promete transmisión, sensores ni protección reales.',
  'evidencia/T24-ayuda-1440.png'),
 ('H06','P2','La navegación no cambia en tamaños amplios','Tableta/escritorio; esfuerzo medio',
  'T21 mantiene .tabs en el pie a 1440×900 y usa los mismos iconos outline en todos los estados. '+ids_for('Usar navegación inferior solo'),
  'Introducir rail u otra presentación amplia justificada; ajustar tamaño medio y estado activo con relleno o mayor peso.',
  'Capturas y recorridos a compacto, medio y ampliado; mismo historial y destinos, iconos activos distinguibles y acciones alcanzables.',
  'evidencia/T21-inicio-1440.png'),
 ('H07','P2','Faltan hover y tooltips de varias acciones web','Ratón y descubrimiento de iconos; esfuerzo bajo/medio',
  'La hoja CSS define hover para .ib, no para .tab/.card/.li/.btn. Los iconos tienen aria-label, pero no tooltip. '+ids_for('Mostrar tooltip descriptivo'),
  'Añadir estados de hover diferenciables y tooltips para acciones solo de icono, disponibles también con foco.',
  'Hover y foco legibles en claro, oscuro y forced-colors; tooltip conciso, descartable y consistente con el nombre accesible.',
  'matriz.md'),
 ('H08','P2','La ayuda y los ajustes se estiran demasiado','Lectura en ventana grande; esfuerzo bajo',
  'T24 mide hasta 185 caracteres en una línea y 1240 CSS px de ancho. T22 registra filas de ajustes sin límite propio. '+ids_for('Mantener líneas de texto continuo'),
  'Acotar la anchura de lectura y agrupar ajustes sin filas excesivamente largas, por ejemplo con un límite en ch y un contenedor adaptativo.',
  'Medir texto continuo en español según criterio Line_Length o justificar una excepción de producto; no aplicar 45–75 a rótulos breves.',
  'evidencia/T24-ayuda-1440.png'),
 ('H09','P2','Filtros ocultos por scroll y acceso largo a Deshacer','Uso cotidiano y teclado; esfuerzo medio',
  'T20 registra una tira .chips con scroll horizontal. No existe atajo documentado para el aviso con acción. '+ids_for('Documentar un atajo web'),
  'Ofrecer reflujo o despliegue de todas las categorías y una forma breve, documentada y segura de llegar a Deshacer.',
  'En 320/390 px se pueden mostrar todas las opciones; el atajo no interfiere con escritura o navegación y devuelve al contexto.',
  'pruebas.json'),
 ('H10','P3','Hay diferencias de detalle con fichas Material','Acabado y consistencia; esfuerzo variable',
  'Matriz: marcas visuales de campos obligatorios, límites de hojas, anatomía y tokens por variante permanecen distintos o parcialmente cotejados.',
  'Elegir qué componentes adoptan Material y qué componentes propios se justifican. No añadir todos los componentes o M3 Expressive por obligación.',
  'Mapa explícito de variantes y excepciones con medidas; no atribuir a componentes CSS una implementación nativa.',
  'matriz.md'),
]

screen_info={
 'entrada':('Visitante y sesión','Dos tarjetas de entrada; sin sensores','Normal; sesión recordada evita entrada'),
 'login':('Sin sesión','Usuario, contraseña, Entrar','Obligatorios, error de credenciales, autocompletado'),
 'home':('Visitante, estudiante, personal','Búsqueda, grupos, frecuentes, navegación','Profesores solo con sesión; herramientas solo personal; aviso sin red'),
 'perfil':('Todos','Cuenta, ayuda, ajustes, sesión','Visitante / cuenta; ubicación compartida simulada'),
 'mapa':('Todos','Plano SVG, pisos, buscar','Sin destino; vista por piso; no mapa interior real'),
 'recientes':('Todos','Destinos recientes y navegación','Vacío y lista tras llegada; estado de la pestaña'),
 'lista':('Todos según grupo','Campo de búsqueda, chips o segmentado, filas','Filtros, sin resultados; profesores sin ubicación deshabilitados'),
 'ficha':('Evento o profesor navegable','Detalle y Cómo llegar','Lugares y puntos de atención omiten esta vista'),
 'permiso':('Destino elegido','Explicación, permitir y rechazar','Permiso de ubicación simulado, no diálogo Android'),
 'permisonegado':('Destino elegido','Abrir ajustes y elegir otra partida','Recuperación de rechazo'),
 'partida':('Destino elegido','Mapa pequeño, radios, confirmar','Entrada, ubicación simulada o elegir lugar'),
 'elegirlugar':('Destino elegido','Buscar y seleccionar lugar inicial','Filtrado y vacío'),
 'nav':('Ruta calculada de ejemplo','Mapa/AR, pisos, instrucción, terminar','Avance automático, seguimiento simulado, hoja de pausa/terminar'),
 'done':('Llegada simulada','Destino y volver al inicio','Agrega destino a recientes'),
 'tutorial':('Todos en contexto AR o ayuda','Consejos y Entendido','Una página, desplazable y con salida por logo'),
 'permisocam':('Guía AR','Explicación, permitir y rechazar','Cámara simulada: no getUserMedia'),
 'camaranegada':('Guía AR','Ajustes y seguir con mapa','Recuperación sin acceso a cámara'),
 'offline':('Acción bloqueada por estado sin red','Reintentar y ajustes','Red simulada y listener real del navegador; no red física probada'),
 'sinpermiso':('Rol insuficiente','Mensaje y regreso','Barrera de interfaz, no autorización de servidor'),
 'ayuda':('Todos','FAQ details y tutorial','Texto de algunas respuestas no aclara simulación'),
 'ajustes':('Todos','Switches de geo, cámara y red, Listo','Simulados, sin cambiar permisos del sistema'),
 'ubicacion':('Personal','Nivel, duración, compartir/detener','Estado local y vencimiento por temporizador, no geolocalización compartida'),
 'miseventos':('Personal','Periodos, lista, Crear evento','Vacío, crear, editar y aviso con Deshacer'),
 'crear':('Personal','Tipo, nombre, lugar, fecha, hora, descripción','Validación, publicación local, borrador, descartar y eliminar'),
}
code=Path('app.js').read_text(encoding='utf-8')
screen_slice=code[code.index('var PANTALLAS='):code.index('var tToast=')]
screen_names=re.findall(r'^  ([a-z]+):function',screen_slice,re.M)
assert set(screen_names)==set(screen_info),(screen_names,set(screen_info)-set(screen_names))
files={name:hashlib.sha256(Path(name).read_bytes()).hexdigest() for name in ('index.html','datos.js','app.js','styles.css')}
state={'fecha':DATE,'commit':'79dae3b0a869256dda228b876fc9daa735218364','hashes_sha256':files,
       'plataforma':'Web en Chromium Windows/Orca, no PWA instalada ni Android nativo',
       'pantallas':screen_info,'capacidades_reales':['HTML/CSS/JS','búsqueda local','persistencia local/sessionStorage','historial navegador','eventos locales'],
       'simuladas':['ubicación','permisos','cámara/AR','ruta y avance','compartición entre usuarios','cuentas de ejemplo'],
       'ausentes':['backend','APK/Gradle/AndroidManifest','notificaciones del sistema','widgets','sensores reales','seguridad de cuentas de producción']}
write('producto.json',json.dumps(state,ensure_ascii=False,indent=2))

incomplete=[t['name'] for t in tests['auditorias'] if t['incomplete']]
violations=sum(len(t['violations']) for t in tests['auditorias'])
report=f'''# Auditoría de diseño Android de Pathnode — {DATE}

**La comparación identificó diferencias concretas que impiden afirmar conformidad integral.** Las prioridades web son: corregir el aviso que cubre el FAB, el selector recortado al 200 %, el tema oscuro, la selección/contornos y las afirmaciones de cámara/ubicación en Ayuda. Se entrega una matriz de **{len(rows)} filas**, no una certificación Android ni WCAG.

Entregables: [matriz legible](matriz.md), [matriz estructurada](matriz.json), [fuentes y cobertura](fuentes.md), [inventario del producto](producto.json), [registro de pruebas](pruebas.json) y [medidas de contraste](contrastes.json).

## Versión, entorno y método

- Commit: `79dae3b0a869256dda228b876fc9daa735218364`. Se conservaron los archivos existentes; **no se modificó comportamiento de app ni se hizo commit o push** en esta tarea.
- Plataforma evaluada: web local en Orca, no web instalada ni app Android. Navegador: `{tests['metadata']['userAgent']}`.
- Tamaños actuales comprobados: 390×844, 1440×900, 320×568 con texto 200 %, 844×390 y 768×1024. La ampliación se hizo con raíz de 32 px: **no equivale a zoom real ni al ajuste de fuente Android**.
- Código: inspección de funciones y reglas concretas referidas en cada fila, con huellas SHA-256 en producto.json. Los números de línea corresponden a esta versión.
- Render: interacción por controles/DOM, árbol accesible, capturas revisadas, mediciones geométricas, contraste sRGB y axe-core 4.10.3. Las acciones de T19 usaron Tab real para demostrar foco cubierto; el resto del recorrido actual no se presenta como exclusivamente de teclado.
- Pruebas previas: plan.md documenta teclado completo, restauración y contraste de 2026-11-17. Se contrastó su código y se repitieron casos pertinentes; las afirmaciones no repetidas quedan como evidencia previa, sin aprobar automáticamente esta auditoría.

## Cobertura real y lectura de los estados

| Estado | Filas |
| --- | ---: |
'''
for status,count in counts.items():report+=f'| {status} | {count} |\n'
report+=f'''
Estos números **no son porcentajes de conformidad** ni representan la cantidad literal de frases de las fuentes. Hay criterios deduplicados, condiciones excluidas, variantes de prueba y bloques de tokens parciales. Se conservaron las **{official_entries} entradas de calidad, con {official_count} IDs oficiales distintos** de las tablas consultadas; Keyboard_Navigation aparece en dos tablas y no se cuenta como dos IDs distintos. No se sustituyeron por una puntuación agregada.

El catálogo primario contiene {len(sources)} entradas (móvil, raíz y dos referencias de calidad), con un enlace Android malformado. Se inventariaron {len(references)} referencias Android directas adicionales y {len(material['enlaces_directos'])} enlaces Material. Se recuperaron {len(material['paginas'])} documentos Material de la publicación `{material['version']}`. **No se suman estos contadores**, pues mezclan documentos, alias, índices y referencias. Los detalles, fechas, títulos, estados de acceso y enlaces directos están en fuentes.md y sus JSON.

Una limitación importante del catálogo es que **los tokens, números contenidos solo en diagramas y prototipos de todas las variantes no están aprobados uno a uno**: la matriz los registra como bloques parciales de Specs. Las referencias de API y los ejemplos de integración se inventarían, pero no se ejecutan ni se audita toda su implementación Android. Las páginas de otros factores de forma sin caso de producto se excluyen con motivo. Por ello, no debe describirse esta entrega como revisión completa de toda la documentación Android transitivamente enlazada.

## Inventario del producto y capacidades

Los datos proceden de datos.js. La app usa una función render que reemplaza la vista, un despachador data-a y formularios HTML. Los eventos se guardan en localStorage y el estado de navegación en sessionStorage. Las cuentas son ejemplos locales, no autenticación de producción. No hay backend, permisos Android, cámara, GPS ni compartición real entre equipos.

| Pantalla | Rol/contexto | Controles | Estados y límites |
| --- | --- | --- | --- |
'''
for name in screen_names:
    role,controls,states=screen_info[name]
    report+='| '+link(name,'../app.js')+' · app.js:'+str(next(i for i,line in enumerate(code.splitlines(),1) if name+':function' in line))+' | '+role+' | '+controls+' | '+states+' |\n'
report+='\n## Hallazgos y plan de corrección\n\n'
for fid,priority,title,cost,evidence,solution,acceptance,asset in findings:
    report+=f'''### {fid} · {priority} · {title}

{cost}. **Evidencia:** {evidence}

**Corrección propuesta:** {solution}

**Aceptación:** {acceptance}

[Ver evidencia]({asset}).

'''
report+='''## Orden sugerido de ejecución

1. **Correcciones web P1:** H01, H02, H04 y H05; después H03, que requiere revisar todos los pares de color. Dependencia: acuerdo sobre alcance de demo y esquema semántico. Repetir flujos de eventos, campos y guía tras cada cambio.
2. **Adaptación y puntero P2:** H06–H09, conservando el historial y los roles. Dependencia: decidir variantes compacta/media/ampliada y patrón de búsqueda/lista web.
3. **Sistema de diseño P3:** H10, con inventario de variantes y excepciones antes de retocar medidas solo para parecer Material. No se requiere añadir funciones opcionales.
4. **Validación externa antes de una afirmación Android:** disponer de build y dispositivos, probar TalkBack, Switch Access/Voice Access, IME, insets, gestos, restauración de proceso, densidad y rendimiento. No llamar integración nativa a un cambio CSS.

## Pruebas actuales y resultados

'''
report+=f'Se guardaron **{len(tests["auditorias"])} auditorías axe** con **{violations} infracciones detectadas**, pero **{len(incomplete)} ejecuciones con resultados incomplete**. La medición geométrica detectó problemas que axe no marcó: T18/T19, T25 y T27. Cero infracciones automáticas no acredita conformidad.\n\n'
report+='| Prueba | Dimensiones | axe | Revisión adicional |\n| --- | --- | --- | --- |\n'
for test in tests['auditorias']:
    extra=('Desbordamiento: '+', '.join(test['overflowingRegions'])) if test['overflow'] else 'Sin desbordamiento detectado por este método'
    if test['incomplete']:extra+='; incomplete: '+', '.join(test['incomplete'])
    report+='| '+test['name']+' | '+str(test['size'][0])+'×'+str(test['size'][1])+' | '+str(len(test['violations']))+' | '+extra+' |\n'
report+='''
Además, T18 registra rectángulos de FAB y aviso; T19 verifica por Tab y elementFromPoint el objetivo cubierto; T20 registra filtros desplazables; T21 observa navegación y peso/fill de iconos; T22 mide anchura de ajustes; T23 comprueba preferencia oscura y movimiento reducido; T24 mide caracteres por línea mediante Range; T27 conserva rectángulos de segmentos. Son observaciones, no una simulación de TalkBack.

T34 activó temporalmente alto contraste real de Windows: forced-colors=true, Canvas rgb(32,32,32), texto rgb(255,255,255). Se revisó su captura. El estado anterior se restauró y comprobó: flags 126 antes/después; forced-colors=false al finalizar. Es una paleta Windows, no todas las paletas ni Android. Ver restauracion-contraste.json.

T35 intentó un muestreo exploratorio de requestAnimationFrame durante la guía: obtuvo solo tres intervalos útiles en aproximadamente 2,56 s, con visibilityState visible. No existe baseline controlada ni traza de CPU/GPU; **no se deduce de ese dato ni 60 fps ni un fallo de rendimiento de la app**, y no se extrapola a Android. La validación de rendimiento permanece no verificable con este método y entorno. No se ejecutó Lighthouse; las treinta auditorías automáticas usan axe con etiquetas WCAG 2 A/AA, 2.1 AA y 2.2 AA.

### Contraste recalculado

| Par o caso | Ratio | Alcance |
| --- | ---: | --- |
'''
for case in contrasts['casos']:
    description=case['nombre']+((' · opacidad '+str(case['opacidad'])) if 'opacidad' in case else '')
    scope='Caso hipotético previo; la fuente actual usa .7' if case.get('opacidad')==.6 else 'Colores del código; no sustituye todas las capas renderizadas'
    report+='| '+description+' | '+str(case['ratio'])+':1 | '+scope+' |\n'
report+='''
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
'''
write('informe.md',report)
write('resumen.json',json.dumps({'fecha':DATE,'criterios':len(rows),'estados':dict(counts),'ids_calidad':official_count,'entradas_calidad':official_entries,
    'fuentes_primarias':len(sources),'referencias_android':len(references),'enlaces_material':len(material['enlaces_directos']),
    'documentos_material':len(material['paginas']),'auditorias_axe':len(tests['auditorias']),'infracciones_axe':violations,
    'auditorias_incomplete':len(incomplete),'hallazgos_priorizados':len(findings)},ensure_ascii=False,indent=2))
print(json.dumps({'criterios':len(rows),'estados':dict(counts),'hallazgos':len(findings),'salidas':['fuentes.md','matriz.md','informe.md']},ensure_ascii=True))
