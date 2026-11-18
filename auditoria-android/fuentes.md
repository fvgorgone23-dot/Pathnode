# Fuentes oficiales y cobertura — 2026-11-18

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
| URLs del catálogo móvil, incluida la raíz | 37 | No equivale al número de artículos únicos: hay índices y alias |
| Entradas primarias con HTTP 200 | 38 | Incluye calidad básica y el índice adaptativo |
| Entradas primarias con HTTP 404 | 1 | Enlace malformado, no una pauta inventada |
| Referencias Android directas adicionales | 178 | Inventario y disposición explícita; no revisión exhaustiva de toda la implementación |
| Enlaces Material directos | 62 | Algunos son alias o enlaces antiguos |
| Documentos Material recuperados desde su publicación oficial | 44 | Incluye todas las secciones visibles que distribuye el sitio para cada documento |
| Entradas de ID oficial de calidad inventariadas | 124 | 123 IDs distintos; Keyboard_Navigation aparece en dos tablas |
| Filas de la matriz operativa | 545 | Criterios deduplicados, variantes, exclusiones e incidencias; no número literal de frases del sitio |

**No hay un porcentaje de conformidad global.** Los denominadores anteriores no incluyen documentación futura, todas las páginas transitivamente enlazadas, cuadros de cada imagen ni todas las combinaciones de dispositivo. La matriz especifica la evidencia y los límites por criterio. Los bloques de Specs permanecen parciales porque no existe una correspondencia formal entre los componentes CSS y cada token/variante Material.

## Catálogo primario

| URL y título | Sección | Acceso y URL final | Actualización editorial | Criterios/alcance |
| --- | --- | --- | --- | --- |
| [Mobile \| UI Design \| Android Developers](https://developer.android.com/design/ui/mobile) | Índice o calidad | 200; [final](https://developer.android.com/design/ui/mobile) | No publicada | Índice, glosario, ejemplos o duplicación; sin regla independiente añadida |
| [Material Components](https://developer.android.com/design/ui/mobile/guides/components/material-overview) | components | 200; [final](https://developer.android.com/design/ui/mobile/guides/components/material-overview) | 2023-12-20 | Índice, glosario, ejemplos o duplicación; sin regla independiente añadida |
| [Accessibility](https://developer.android.com/design/ui/mobile/guides/foundations/accessibility) | foundations | 200; [final](https://developer.android.com/design/ui/mobile/guides/foundations/accessibility) | 2023-05-08 | 12 filas |
| [Glossary](https://developer.android.com/design/ui/mobile/guides/foundations/glossary) | foundations | 200; [final](https://developer.android.com/design/ui/mobile/guides/foundations/glossary) | 2023-05-08 | Índice, glosario, ejemplos o duplicación; sin regla independiente añadida |
| [Android system bars](https://developer.android.com/design/ui/mobile/guides/foundations/system-bars) | foundations | 200; [final](https://developer.android.com/design/ui/mobile/guides/foundations/system-bars) | 2026-11-10 | 6 filas |
| [Notifications](https://developer.android.com/design/ui/mobile/guides/home-screen/notifications) | home-screen | 200; [final](https://developer.android.com/design/ui/mobile/guides/home-screen/notifications) | 2026-03-02 | 10 filas |
| [Layout basics](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-basics) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-basics) | 2026-11-10 | 5 filas |
| [Predictive back design](https://developer.android.com/design/ui/mobile/guides/patterns/predictive-back) | patterns | 200; [final](https://developer.android.com/design/ui/mobile/guides/patterns/predictive-back) | 2024-10-24 | 3 filas |
| [Themes](https://developer.android.com/design/ui/mobile/guides/styles/themes) | styles | 200; [final](https://developer.android.com/design/ui/mobile/guides/styles/themes) | 2025-05-09 | 6 filas |
| [Samples \| Mobile \| UI Design \| Android Developers](https://developer.android.com/design/ui/mobile/samples) | Índice o calidad | 200; [final](https://developer.android.com/design/ui/mobile/samples) | No publicada | Índice, glosario, ejemplos o duplicación; sin regla independiente añadida |
| [Translate iOS designs to Android](https://developer.android.com/design/ui/mobile/guides/foundations/translate-designs) | foundations | 200; [final](https://developer.android.com/design/ui/mobile/guides/foundations/translate-designs) | 2026-10-05 | 5 filas |
| [Live update notifications](https://developer.android.com/design/ui/mobile/guides/home-screen/live-updates) | home-screen | 200; [final](https://developer.android.com/design/ui/mobile/guides/home-screen/live-updates) | 2026-03-02 | 6 filas |
| [Picture-in-picture](https://developer.android.com/design/ui/mobile/guides/home-screen/picture-in-picture) | home-screen | 200; [final](https://developer.android.com/design/ui/mobile/guides/home-screen/picture-in-picture) | 2026-09-15 | 6 filas |
| [Widgets](https://developer.android.com/design/ui/mobile/guides/home-screen/widgets) | home-screen | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets) | 2026-11-17 | 4 filas |
| [Adapt layouts](https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/adapt-layout) | 2026-11-10 | 6 filas |
| [App Anatomy](https://developer.android.com/design/ui/mobile/guides/layout-and-content/app-anatomy) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/app-anatomy) | 2026-11-10 | 2 filas |
| [Common layouts](https://developer.android.com/design/ui/mobile/guides/layout-and-content/common-layouts) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/common-layouts) | 2026-11-10 | 5 filas |
| [Content composition and structure](https://developer.android.com/design/ui/mobile/guides/layout-and-content/content-structure) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/content-structure) | 2026-11-10 | 6 filas |
| [Edge-to-edge design](https://developer.android.com/design/ui/mobile/guides/layout-and-content/edge-to-edge) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/edge-to-edge) | 2026-11-10 | 5 filas |
| [Grids and units](https://developer.android.com/design/ui/mobile/guides/layout-and-content/grids-and-units) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/grids-and-units) | 2026-11-10 | 5 filas |
| [Images and graphics](https://developer.android.com/design/ui/mobile/guides/layout-and-content/images-graphics) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/images-graphics) | 2026-11-10 | 6 filas |
| [Immersive content](https://developer.android.com/design/ui/mobile/guides/layout-and-content/immersive-content) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/immersive-content) | 2026-11-10 | 3 filas |
| [Layouts and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns) | 2026-11-10 | 6 filas |
| [Foldable Postures and orientation](https://developer.android.com/design/ui/mobile/guides/layout-and-content/postures-and-orientation) | layout-and-content | 200; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/postures-and-orientation) | 2026-11-10 | 5 filas |
| [Help and Feedback screens](https://developer.android.com/design/ui/mobile/guides/patterns/help-content) | patterns | 200; [final](https://developer.android.com/design/ui/mobile/guides/patterns/help-content) | 2025-05-14 | 3 filas |
| [Authentication & Onboarding](https://developer.android.com/design/ui/mobile/guides/patterns/onboarding) | patterns | 200; [final](https://developer.android.com/design/ui/mobile/guides/patterns/onboarding) | 2026-05-19 | 9 filas |
| [User authentication with passkeys](https://developer.android.com/design/ui/mobile/guides/patterns/passkeys) | patterns | 200; [final](https://developer.android.com/design/ui/mobile/guides/patterns/passkeys) | 2024-10-14 | 1 filas |
| [Settings](https://developer.android.com/design/ui/mobile/guides/patterns/settings) | patterns | 200; [final](https://developer.android.com/design/ui/mobile/guides/patterns/settings) | 2025-12-10 | 10 filas |
| [Android color for mobile design](https://developer.android.com/design/ui/mobile/guides/styles/color) | styles | 200; [final](https://developer.android.com/design/ui/mobile/guides/styles/color) | 2024-12-12 | 10 filas |
| [Widgets](https://developer.android.com/design/ui/mobile/guides/widgets) | widgets | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets) | 2026-11-17 | 2 filas |
| [Adapt widgets across form factors](https://developer.android.com/design/ui/mobile/guides/widgets/adapt) | widgets | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets/adapt) | 2026-10-20 | 5 filas |
| [Widget configuration](https://developer.android.com/design/ui/mobile/guides/widgets/configuration) | widgets | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets/configuration) | 2025-07-25 | 6 filas |
| [Discovery and promotion](https://developer.android.com/design/ui/mobile/guides/widgets/discovery-promotion) | widgets | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets/discovery-promotion) | 2026-10-23 | 5 filas |
| [Canonical widget layouts](https://developer.android.com/design/ui/mobile/guides/widgets/layouts) | widgets | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets/layouts) | 2026-10-15 | 7 filas |
| [Sizing](https://developer.android.com/design/ui/mobile/guides/widgets/sizing) | widgets | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets/sizing) | 2026-10-23 | 3 filas |
| [Style](https://developer.android.com/design/ui/mobile/guides/widgets/style) | widgets | 200; [final](https://developer.android.com/design/ui/mobile/guides/widgets/style) | 2026-01-21 | 4 filas |
| [404 Not Found](https://developer.android.com/design/ui/mobile/guides/layout-and-content/and%20the%20%60NavigationBar%60%20used%20in%20the%0A%60NavigationSuiteScaffold%60%20while%20folded) | layout-and-content | 404; [final](https://developer.android.com/design/ui/mobile/guides/layout-and-content/and%20the%20%60NavigationBar%60%20used%20in%20the%0A%60NavigationSuiteScaffold%60%20while%20folded) | No publicada | 1 filas |
| [Core app quality guidelines](https://developer.android.com/docs/quality-guidelines/core-app-quality) | Índice o calidad | 200; [final](https://developer.android.com/docs/quality-guidelines/core-app-quality) | 2026-11-13 | 75 filas |
| [Adaptive app quality guidelines](https://developer.android.com/docs/quality-guidelines/adaptive-app-quality) | Índice o calidad | 200; [final](https://developer.android.com/docs/quality-guidelines/adaptive-app-quality) | 2026-11-13 | Índice, glosario, ejemplos o duplicación; sin regla independiente añadida |

## Material: acceso real con JavaScript y publicación distribuida

La petición HTML simple devuelve un mensaje que exige JavaScript. **Eso no vuelve inaccesible todo Material.** Se abrió Buttons con Orca y se observaron los recursos públicos que carga el sitio; el bundle publicó un manifiesto de slugs y UUID. Se leyó ese manifiesto como datos, sin ejecutarlo, y se recuperaron los JSON públicos correspondientes. Su versión congelada es `2026-11-17_08-50-14`. El bundle y cada recurso tienen URL exacta y huella en [material.json](material.json).

| Documento Material | Secciones publicadas | Fecha editorial |
| --- | --- | --- |
| [Material Design](https://m3.material.io/) | Tab 1 | 2026-07-08T11:13:50.193Z |
| [Components](https://m3.material.io/components) | Tab 1 | 2026-11-17T00:48:39.995Z |
| [App bars](https://m3.material.io/components/app-bars) | Overview, Specs, Guidelines, Accessibility | 2026-07-24T06:22:06.561Z |
| [Badges](https://m3.material.io/components/badges) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T06:58:42.753Z |
| [Bottom sheets](https://m3.material.io/components/bottom-sheets) | Overview, Specs, Guidelines, Accessibility | 2026-07-28T07:45:12.661Z |
| [Buttons](https://m3.material.io/components/buttons) | Overview, Specs, Guidelines, Accessibility | 2026-07-24T06:19:49.216Z |
| [Cards](https://m3.material.io/components/cards) | Overview, Specs, Guidelines, Accessibility | 2026-07-24T06:14:10.548Z |
| [Carousel](https://m3.material.io/components/carousel) | Overview, Specs, Guidelines, Accessibility | 2026-08-18T17:48:11.944Z |
| [Checkbox](https://m3.material.io/components/checkbox) | Overview, Specs, Guidelines, Accessibility | 2026-08-12T09:53:04.800Z |
| [Chips](https://m3.material.io/components/chips) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:05:14.328Z |
| [Dialogs](https://m3.material.io/components/dialogs) | Overview, Specs, Guidelines, Accessibility | 2026-07-28T07:11:33.307Z |
| [Divider](https://m3.material.io/components/divider) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:13:07.955Z |
| [Extended FABs](https://m3.material.io/components/extended-fab) | Overview, Specs, Guidelines, Accessibility | 2026-07-27T13:55:35.429Z |
| [FABs](https://m3.material.io/components/floating-action-button) | Overview, Specs, Guidelines, Accessibility | 2026-07-27T13:59:42.096Z |
| [Icon buttons](https://m3.material.io/components/icon-buttons) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:05:22.141Z |
| [Lists](https://m3.material.io/components/lists) | Overview, Specs, Guidelines, Accessibility | 2026-08-06T17:09:16.197Z |
| [Navigation bar](https://m3.material.io/components/navigation-bar) | Overview, Specs, Guidelines, Accessibility | 2026-07-28T07:36:27.700Z |
| [Navigation drawer](https://m3.material.io/components/navigation-drawer) | Overview, Specs, Guidelines, Accessibility | 2026-07-30T05:22:52.002Z |
| [Navigation rail](https://m3.material.io/components/navigation-rail) | Overview, Specs, Guidelines, Accessibility | 2026-07-24T07:30:37.949Z |
| [Progress indicators](https://m3.material.io/components/progress-indicators) | Overview, Specs, Guidelines, Accessibility | 2026-07-29T13:37:52.778Z |
| [Radio button](https://m3.material.io/components/radio-button) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:17:47.331Z |
| [Search](https://m3.material.io/components/search) | Overview, Specs, Guidelines, Accessibility | 2026-07-27T04:04:05.736Z |
| [Segmented buttons](https://m3.material.io/components/segmented-buttons) | Overview, Specs, Guidelines, Accessibility | 2026-09-16T18:18:17.328Z |
| [Side sheets](https://m3.material.io/components/side-sheets) | Overview, Specs, Guidelines, Accessibility | 2026-07-28T07:57:48.089Z |
| [Sliders](https://m3.material.io/components/sliders) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:13:18.037Z |
| [Snackbar](https://m3.material.io/components/snackbar) | Overview, Specs, Guidelines, Accessibility | 2026-07-28T08:03:08.607Z |
| [Switch](https://m3.material.io/components/switch) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:03:01.922Z |
| [Tabs](https://m3.material.io/components/tabs) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:03:01.541Z |
| [Text fields](https://m3.material.io/components/text-fields) | Overview, Specs, Guidelines, Accessibility | 2026-09-08T08:21:17.878Z |
| [Tooltips](https://m3.material.io/components/tooltips) | Overview, Specs, Guidelines, Accessibility | 2026-07-17T07:03:02.412Z |
| [Style guide](https://m3.material.io/foundations/content-design/style-guide) | UX writing best practices, Word choice, Grammar and punctuation | 2026-08-04T07:53:19.197Z |
| [Customizing Material](https://m3.material.io/foundations/customization) | Tab 1 | 2026-07-17T04:59:31.042Z |
| [Designing](https://m3.material.io/foundations/designing) | Overview, Color contrast, Structure, Flow, Elements | 2026-07-17T05:01:47.617Z |
| [Breakpoints](https://m3.material.io/foundations/layout/breakpoints) | Overview, Compact, Medium, Expanded, Large & extra-large | 2026-07-17T04:55:59.912Z |
| [Overview](https://m3.material.io/foundations/layout/layout-overview) | Overview, Parts of layout, Adaptive design | 2026-08-18T21:59:38.343Z |
| [Dynamic](https://m3.material.io/styles/color/dynamic) | Choosing a source, User-generated source, Content-based source | 2026-07-17T05:04:01.999Z |
| [Color system](https://m3.material.io/styles/color/system) | Overview, How the system works | 2026-07-23T20:32:56.894Z |
| [Color roles](https://m3.material.io/styles/color/roles) | Tab 1 | 2026-07-27T13:48:22.900Z |
| [Icons](https://m3.material.io/styles/icons) | Overview, Designing icons, Applying icons | 2026-07-17T05:07:23.551Z |
| [Easing and duration](https://m3.material.io/styles/motion/easing-and-duration) | Applying easing and duration, Tokens & specs | 2026-07-17T05:03:58.337Z |
| [Transitions](https://m3.material.io/styles/motion/transitions) | Transition patterns, Applying transitions | 2026-07-17T05:34:42.925Z |
| [Typography](https://m3.material.io/styles/typography) | Overview, Fonts, Type scale & tokens, Applying type, Editorial treatments | 2026-08-28T15:09:40.768Z |
| [Toolbars](https://m3.material.io/components/toolbars) | Overview, Specs, Guidelines, Accessibility | 2026-07-28T08:14:45.120Z |
| [Shape](https://m3.material.io/styles/shape) | Overview & principles, Corner radius scale, Shape morph | 2026-07-17T05:28:54.725Z |

### Enlaces antiguos: resolución observada en navegador

| Enlace de origen | Resultado real | Disposición |
| --- | --- | --- |
| [origen](https://m3.material.io/components/bottom-app-bar) | [Material Design](https://m3.material.io/components/bottom-app-bar) | Artículo no encontrado por la SPA; no se inventa sustitución |
| [origen](https://m3.material.io/components/bottom-app-bar/overview) | [Toolbars – Material Design 3](https://m3.material.io/components/toolbars/overview) | Redirección y contenido público observados; recurso incorporado al inventario |
| [origen](https://m3.material.io/components/top-app-bar) | [Material Design](https://m3.material.io/components/top-app-bar) | Artículo no encontrado por la SPA; no se inventa sustitución |
| [origen](https://m3.material.io/foundations/accessible-design/design-to-implementation) | [Material Design](https://m3.material.io/foundations/accessible-design/design-to-implementation) | Artículo no encontrado por la SPA; no se inventa sustitución |
| [origen](https://m3.material.io/styles/color/the-color-system/accessibility) | [Color roles - Material Design 3](https://m3.material.io/styles/color/roles/accessibility) | Redirección y contenido público observados; recurso incorporado al inventario |
| [origen](https://m3.material.io/styles/color/the-color-system/color-roles) | [Color roles - Material Design 3](https://m3.material.io/styles/color/roles/color-roles) | Redirección y contenido público observados; recurso incorporado al inventario |
| [origen](https://m3.material.io/styles/color/the-color-system/custom-colors) | [Color roles - Material Design 3](https://m3.material.io/styles/color/roles/custom-colors) | Redirección y contenido público observados; recurso incorporado al inventario |
| [origen](https://m3.material.io/styles/shape/shape-scale-tokens) | [Shape - Material Design 3](https://m3.material.io/styles/shape/shape-morph) | Redirección y contenido público observados; recurso incorporado al inventario |
| [origen](https://m3.material.io/theme-builder) | [Material Theme Builder](https://material-foundation.github.io/material-theme-builder/) | Herramienta; no artículo normativo |

El enlace malformado en el catálogo Android devuelve HTTP 404. Los tres enlaces Material que muestran «This page cannot be found» devuelven una aplicación web, no necesariamente HTTP 404. La diferencia queda registrada; **no se declara inaccesible todo el dominio** ni se usan esos enlaces como prueba de un defecto de Pathnode.

## Referencias directas de Android: disposición por URL

Estas páginas se descargaron y se inventariaron por título, encabezados, enlaces y fecha. La columna de disposición evita contar documentación de API como una pauta ya contrastada visualmente. Los criterios de calidad están tratados en su matriz; no se certifica código Android inexistente.

| Referencia | Fecha editorial | Disposición |
| --- | --- | --- |
| [Get 12L](https://developer.android.com/about/versions/12/12L/get) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Behavior changes: Apps targeting Android 14 or higher](https://developer.android.com/about/versions/14/behavior-changes-14) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Background Execution Limits](https://developer.android.com/about/versions/oreo/background) | 2026-03-03 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Design your navigation graph](https://developer.android.com/design/patterns/navigation) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Onboarding](https://developer.android.com/design/ui/ai-glasses/guides/interaction/onboarding) | 2026-05-19 | Otro factor de forma fuera del producto; no se audita su normativa específica |
| [Pointer interactions](https://developer.android.com/design/ui/desktop/guides/interaction/pointer-interactions) | 2026-03-03 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Furry friends and adaptive APIs](https://developer.android.com/design/ui/gallery/social/pawparazzi) | 2026-08-17 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [TV \| UI Design \| Android Developers](https://developer.android.com/design/ui/tv) | No publicada | Otro factor de forma fuera del producto; no se audita su normativa específica |
| [Wear \| UI Design \| Android Developers](https://developer.android.com/design/ui/wear) | No publicada | Otro factor de forma fuera del producto; no se audita su normativa específica |
| [FlexBox](https://developer.android.com/develop/adaptive-apps/guides/flexbox) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Support foldable display modes](https://developer.android.com/develop/adaptive-apps/guides/foldables/support-foldable-display-modes) | 2026-09-29 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Query information for adaptive layouts with mediaQuery](https://developer.android.com/develop/adaptive-apps/guides/mediaquery) | 2026-11-17 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [App bars](https://developer.android.com/develop/ui/compose/components/app-bars) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Jetpack Glance](https://developer.android.com/develop/ui/compose/glance) | 2026-09-15 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Build UI with Glance](https://developer.android.com/develop/ui/compose/glance/build-ui) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Images and graphics in Compose](https://developer.android.com/develop/ui/compose/graphics) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Brush: gradients and shaders](https://developer.android.com/develop/ui/compose/graphics/draw/brush) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Customize an image](https://developer.android.com/develop/ui/compose/graphics/images/customize) | 2026-11-17 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Build adaptive navigation](https://developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Canonical layouts](https://developer.android.com/develop/ui/compose/layouts/adaptive/canonical-layouts) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Support different display sizes](https://developer.android.com/develop/ui/compose/layouts/adaptive/support-different-display-sizes) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Use window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Use window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/window-size-classes) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About window insets](https://developer.android.com/develop/ui/compose/layouts/insets) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About system bar protection](https://developer.android.com/develop/ui/compose/layouts/system-bars) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Provide Direct Share targets](https://developer.android.com/develop/ui/compose/sharing/direct-share-targets) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Send data to other apps](https://developer.android.com/develop/ui/compose/sharing/send) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About cutouts](https://developer.android.com/develop/ui/compose/system/cutouts) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About window insets](https://developer.android.com/develop/ui/compose/system/insets) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Use insets in Views and Compose](https://developer.android.com/develop/ui/compose/system/insets-views-compose) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Use Material 3 insets](https://developer.android.com/develop/ui/compose/system/material-insets) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Style text](https://developer.android.com/develop/ui/compose/text/style-text) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Create a basic widget](https://developer.android.com/develop/ui/views/appwidgets) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Widget discoverability](https://developer.android.com/develop/ui/views/appwidgets/discoverability) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Enhance your widget](https://developer.android.com/develop/ui/views/appwidgets/enhance) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Provide flexible widget layouts](https://developer.android.com/develop/ui/views/appwidgets/layouts) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Haptics design principles](https://developer.android.com/develop/ui/views/haptics/haptics-principles) | 2026-10-26 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Adaptive icons](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Splash screens](https://developer.android.com/develop/ui/views/launch/splash-screen) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Support display cutouts](https://developer.android.com/develop/ui/views/layout/display-cutout) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Display content edge-to-edge in views](https://developer.android.com/develop/ui/views/layout/edge-to-edge) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Hide system bars for immersive mode](https://developer.android.com/develop/ui/views/layout/immersive) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Create dynamic lists with RecyclerView Part of Android Jetpack .](https://developer.android.com/develop/ui/views/layout/recyclerview) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Control and animate the software keyboard](https://developer.android.com/develop/ui/views/layout/sw-keyboard) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Darken web content in WebView](https://developer.android.com/develop/ui/views/layout/webapps/dark-theme) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About notifications in Views](https://developer.android.com/develop/ui/views/notifications) | 2026-05-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Create and manage notification channels](https://developer.android.com/develop/ui/views/notifications/channels) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [People and conversations](https://developer.android.com/develop/ui/views/notifications/conversations) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Notification runtime permission](https://developer.android.com/develop/ui/views/notifications/notification-permission) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Use picture-in-picture (PiP)](https://developer.android.com/develop/ui/views/picture-in-picture) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Create custom Quick Settings tiles for your app](https://developer.android.com/develop/ui/views/quicksettings-tiles) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Enable users to personalize their color experience in your app](https://developer.android.com/develop/ui/views/theming/dynamic-colors) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Ensure compatibility with gesture navigation](https://developer.android.com/develop/ui/views/touch-and-input/gestures/gesturenav) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Restrictions on non-SDK interfaces](https://developer.android.com/distribute/best-practices/develop/restrictions-non-sdk-interfaces) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Meet Google Play's target API level requirement](https://developer.android.com/distribute/best-practices/develop/target-sdk) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Tier 1 — Adaptive differentiated](https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-1) | 2026-11-13 | Evaluada por IDs oficiales en matriz |
| [Tier 2 — Adaptive optimized](https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-2) | 2026-11-13 | Evaluada por IDs oficiales en matriz |
| [Tier 3 — Adaptive ready](https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-3) | 2026-11-13 | Evaluada por IDs oficiales en matriz |
| [ID map](https://developer.android.com/docs/quality-guidelines/archive/adaptive/id-map-ls-adaptive) | 2026-03-23 | Archivo histórico; no sustituye versión vigente |
| [Large screen app quality](https://developer.android.com/docs/quality-guidelines/archive/adaptive/large-screen-app-quality) | 2026-02-26 | Archivo histórico; no sustituye versión vigente |
| [Tier 2 — Adaptive optimized](https://developer.android.com/docs/quality-guidelines/archive/adaptive/tier-2-2026-04-07) | 2026-11-13 | Archivo histórico; no sustituye versión vigente |
| [Core app quality](https://developer.android.com/docs/quality-guidelines/archive/core/core-app-quality-2021-02-10) | 2026-09-21 | Archivo histórico; no sustituye versión vigente |
| [Core app quality](https://developer.android.com/docs/quality-guidelines/archive/core/core-app-quality-2021-05-17) | 2026-09-21 | Archivo histórico; no sustituye versión vigente |
| [Core app quality guidelines](https://developer.android.com/docs/quality-guidelines/archive/core/core-app-quality-2026-03-20) | 2026-11-13 | Archivo histórico; no sustituye versión vigente |
| [Adaptive app quality guidelines](https://developer.android.com/docs/quality-guidelines/large-screen-app-quality) | 2026-11-13 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Widget quality](https://developer.android.com/docs/quality-guidelines/widget-quality) | 2026-11-13 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Android vitals](https://developer.android.com/google/play/vitals) | 2026-10-19 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Build your first app \| Get started \| Android Developers](https://developer.android.com/guide) | No publicada | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About Android App Bundles](https://developer.android.com/guide/app-bundle) | 2026-11-16 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Other Play guides \| Android Developers](https://developer.android.com/guide/app-bundle/asset-delivery) | 2026-10-06 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Overview of Play Feature Delivery](https://developer.android.com/guide/app-bundle/play-feature-delivery) | 2026-11-13 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Restrictions on non-SDK interfaces](https://developer.android.com/guide/app-compatibility/restrictions-non-sdk-interfaces) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Background tasks overview](https://developer.android.com/guide/background) | 2026-11-06 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Introduction to activities](https://developer.android.com/guide/components/activities/intro-activities) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Tasks and the back stack](https://developer.android.com/guide/components/activities/tasks-and-back-stack) | 2026-11-13 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Common intents](https://developer.android.com/guide/components/intents-common) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Intents and intent filters](https://developer.android.com/guide/components/intents-filters) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Add support for the predictive back gesture](https://developer.android.com/guide/navigation/predictive-back-gesture) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Google Play In-App Reviews API](https://developer.android.com/guide/playcore/in-app-review) | 2026-01-30 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [App install location](https://developer.android.com/guide/topics/data/install-location) | 2026-04-27 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Vector drawables overview](https://developer.android.com/guide/topics/graphics/vector-drawable-resources) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Canonical layouts](https://developer.android.com/guide/topics/large-screens/large-screen-canonical-layouts) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [<activity>](https://developer.android.com/guide/topics/manifest/activity-element) | 2026-07-06 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [<application>](https://developer.android.com/guide/topics/manifest/application-element) | 2026-08-21 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [<permission>](https://developer.android.com/guide/topics/manifest/permission-element) | 2025-02-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [<provider>](https://developer.android.com/guide/topics/manifest/provider-element) | 2026-07-01 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [<receiver>](https://developer.android.com/guide/topics/manifest/receiver-element) | 2026-07-01 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [<service>](https://developer.android.com/guide/topics/manifest/service-element) | 2026-07-01 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [<uses-sdk>](https://developer.android.com/guide/topics/manifest/uses-sdk-element) | 2026-10-30 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Manage audio focus](https://developer.android.com/guide/topics/media-apps/audio-focus) | 2026-11-12 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Media3 ExoPlayer](https://developer.android.com/guide/topics/media/exoplayer) | 2026-10-21 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Media controls](https://developer.android.com/guide/topics/media/media-controls) | 2026-11-12 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Define a custom app permission](https://developer.android.com/guide/topics/permissions/defining) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Permissions on Android](https://developer.android.com/guide/topics/permissions/overview) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Optimize your app for autofill](https://developer.android.com/guide/topics/text/autofill-optimize) | 2026-10-26 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Make apps more accessible](https://developer.android.com/guide/topics/ui/accessibility/apps) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Principles for improving app accessibility](https://developer.android.com/guide/topics/ui/accessibility/principles) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Test your app's accessibility](https://developer.android.com/guide/topics/ui/accessibility/testing) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Use notification bubbles for conversations](https://developer.android.com/guide/topics/ui/bubbles) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [People and conversations](https://developer.android.com/guide/topics/ui/conversations) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Implement dark theme](https://developer.android.com/guide/topics/ui/look-and-feel/darktheme) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Use picture-in-picture (PiP)](https://developer.android.com/guide/topics/ui/picture-in-picture) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Back up user data with Auto Backup](https://developer.android.com/identity/data/autobackup) | 2026-10-26 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Test backup and restore](https://developer.android.com/identity/data/testingbackup) | 2026-02-26 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About Credential Manager](https://developer.android.com/identity/sign-in/credential-manager) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About Restore Credentials](https://developer.android.com/identity/sign-in/restore-credentials) | 2026-11-05 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Implement Restore Credentials with Credential Manager](https://developer.android.com/identity/sign-in/restore-credentials-implementation) | 2026-11-05 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Scaffold](https://developer.android.com/jetpack/compose/components/scaffold) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Design systems in Compose](https://developer.android.com/jetpack/compose/designsystems) | 2026-11-06 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Custom design systems in Compose](https://developer.android.com/jetpack/compose/designsystems/custom) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Material Design 3 in Compose](https://developer.android.com/jetpack/compose/designsystems/material3) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Material Components \| Jetpack Compose \| Android Developers](https://developer.android.com/jetpack/compose/layouts/material) | 2025-07-11 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Lazy lists and lazy grids](https://developer.android.com/jetpack/compose/lists) | 2026-11-14 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Semantics](https://developer.android.com/jetpack/compose/semantics) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Overview \| Gallery \| Android Developers](https://developer.android.com/large-screens/gallery) | No publicada | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Using a media session](https://developer.android.com/media/legacy/mediasession) | 2026-11-12 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Manage audio focus](https://developer.android.com/media/optimize/audio-focus) | 2026-11-12 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Play media in the background](https://developer.android.com/media/platform/mediaplayer/background) | 2024-12-11 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Improve your app's security](https://developer.android.com/privacy-and-security/security-best-practices) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Security checklist](https://developer.android.com/privacy-and-security/security-tips) | 2026-09-01 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [R.dimen](https://developer.android.com/reference/android/R.dimen) | 2026-08-03 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Activity](https://developer.android.com/reference/android/app/Activity) | 2026-09-16 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Notification.CallStyle](https://developer.android.com/reference/android/app/Notification.CallStyle) | 2026-08-03 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [PictureInPictureParams.Builder](https://developer.android.com/reference/android/app/PictureInPictureParams.Builder) | 2026-08-28 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [BlendMode](https://developer.android.com/reference/android/graphics/BlendMode) | 2026-10-09 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [AnimatedVectorDrawable](https://developer.android.com/reference/android/graphics/drawable/AnimatedVectorDrawable) | 2026-08-03 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Drawable](https://developer.android.com/reference/android/graphics/drawable/Drawable) | 2026-08-03 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [VectorDrawable](https://developer.android.com/reference/android/graphics/drawable/VectorDrawable) | 2026-08-03 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [WindowInsets](https://developer.android.com/reference/android/view/WindowInsets) | 2026-08-03 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [PathInterpolator](https://developer.android.com/reference/androidx/core/animation/PathInterpolator) | 2026-06-24 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [GradientProtection](https://developer.android.com/reference/androidx/core/view/insets/GradientProtection) | 2026-06-24 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Activity](https://developer.android.com/reference/kotlin/android/app/Activity) | 2026-08-28 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [PendingIntent](https://developer.android.com/reference/kotlin/android/app/PendingIntent) | 2026-02-26 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [AudioManager](https://developer.android.com/reference/kotlin/android/media/AudioManager) | 2026-08-28 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [StrictMode](https://developer.android.com/reference/kotlin/android/os/StrictMode) | 2026-02-26 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Builder](https://developer.android.com/reference/kotlin/android/os/StrictMode.ThreadPolicy.Builder) | 2026-02-26 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [WebSettings](https://developer.android.com/reference/kotlin/android/webkit/WebSettings) | 2026-02-13 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [WebView](https://developer.android.com/reference/kotlin/android/webkit/WebView) | 2026-10-09 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Arrangement](https://developer.android.com/reference/kotlin/androidx/compose/foundation/layout/Arrangement) | 2026-06-24 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [LazyColumn](https://developer.android.com/reference/kotlin/androidx/compose/foundation/lazy/LazyColumn.composable) | 2026-09-09 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [androidx.compose.material3](https://developer.android.com/reference/kotlin/androidx/compose/material3/package-summary) | 2026-11-04 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Alignment](https://developer.android.com/reference/kotlin/androidx/compose/ui/Alignment) | 2026-07-01 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Brush](https://developer.android.com/reference/kotlin/androidx/compose/ui/graphics/Brush) | 2026-07-01 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [AlignmentLine](https://developer.android.com/reference/kotlin/androidx/compose/ui/layout/AlignmentLine) | 2026-08-06 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [NotificationCompat.Builder](https://developer.android.com/reference/kotlin/androidx/core/app/NotificationCompat.Builder) | 2026-08-06 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [NotificationCompat.MessagingStyle](https://developer.android.com/reference/kotlin/androidx/core/app/NotificationCompat.MessagingStyle) | 2026-06-24 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [WindowInsetsAnimationCompat](https://developer.android.com/reference/kotlin/androidx/core/view/WindowInsetsAnimationCompat) | 2026-08-06 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [WebViewAssetLoader](https://developer.android.com/reference/kotlin/androidx/webkit/WebViewAssetLoader) | 2026-08-06 | Referencia de API Android; inventariada, no se validan parámetros ni ejecución nativa |
| [Android Studio Preview \| Android Developers](https://developer.android.com/studio/preview) | 2026-11-16 | Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada |
| [Install a preview version of Android Studio](https://developer.android.com/studio/preview/install-preview) | 2026-03-06 | Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada |
| [Power Profiler](https://developer.android.com/studio/profile/power-profiler) | 2026-03-06 | Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada |
| [Add multi-density vector graphics](https://developer.android.com/studio/write/vector-asset-studio) | 2026-11-13 | Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada |
| [Overview of Android CLI](https://developer.android.com/tools/agents/android-cli) | 2026-10-27 | Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada |
| [Overview of Android skills](https://developer.android.com/tools/agents/android-skills) | 2026-10-28 | Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada |
| [Create and manage virtual devices](https://developer.android.com/tools/devices) | 2026-10-28 | Herramienta de desarrollo; no es evidencia de diseño ni prueba ejecutada |
| [ANRs](https://developer.android.com/topic/performance/issues/anr) | 2026-10-29 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Crashes](https://developer.android.com/topic/performance/issues/crash) | 2026-11-16 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Slow rendering](https://developer.android.com/topic/performance/issues/render) | 2026-11-06 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Analyze power use with Battery Historian](https://developer.android.com/topic/performance/power/battery-historian) | 2026-05-19 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Inspect rendering speed](https://developer.android.com/topic/performance/rendering/inspect-gpu-rendering) | 2026-09-15 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Security checklist](https://developer.android.com/topic/security/best-practices) | 2026-09-01 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Network security configuration](https://developer.android.com/training/articles/security-config) | 2026-08-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Update your security provider to protect against SSL exploits](https://developer.android.com/training/articles/security-gms-provider) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Security with network protocols](https://developer.android.com/training/articles/security-ssl) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Best practices for unique identifiers](https://developer.android.com/training/articles/user-data-ids) | 2026-10-30 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Ensure compatibility with gesture navigation](https://developer.android.com/training/gestures/gesturenav) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Optimize for Doze and App Standby](https://developer.android.com/training/monitoring-device-state/doze-standby) | 2026-10-22 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Support different pixel densities](https://developer.android.com/training/multiscreen/screendensities) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Create a notification](https://developer.android.com/training/notify-user/build-notification) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Create and manage notification channels](https://developer.android.com/training/notify-user/channels) | 2026-11-10 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Create a group of notifications](https://developer.android.com/training/notify-user/group) | 2026-10-15 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Minimize your permission requests](https://developer.android.com/training/permissions/evaluating) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Request runtime permissions](https://developer.android.com/training/permissions/requesting) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Show a biometric authentication dialog](https://developer.android.com/training/sign-in/biometric-auth) | 2026-10-12 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [About Credential Manager](https://developer.android.com/training/sign-in/passkeys) | 2026-10-28 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Fundamentals of testing Android apps](https://developer.android.com/training/testing/fundamentals) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |
| [Wear Material Theming](https://developer.android.com/training/wearables/design/theme) | 2025-05-20 | Otro factor de forma fuera del producto; no se audita su normativa específica |
| [Build a device policy controller](https://developer.android.com/work/dpc/build-dpc) | 2026-10-23 | Implementación/recurso complementario; aplicabilidad nativa revisada, no se afirma revisión de todos sus ejemplos o reglas |

## Discrepancias de las fuentes y criterio de interpretación

1. Android `grids-and-units` enumera tres clases de ventana; el catálogo actual de Material distingue compacto, medio, ampliado, grande y extra grande. Se conserva contexto y versión: se evalúa adaptación por necesidad, sin afirmar que dos breakpoints CSS equivalgan a clases Android.
2. Material recomienda no envolver etiquetas de navegación a tamaño normal, pero su apartado de accesibilidad permite envolverlas al ampliar texto hasta 2x. El salto de «Recientes» a 200 % no se marca por sí solo como fallo.
3. Plus Jakarta Sans no se considera un fallo por no ser Roboto: las guías permiten personalizar tipografía si se mantiene legibilidad y fallback.
4. La hoja «Terminar guía» se compara principalmente con una bottom sheet de acciones. El límite de dos acciones de un diálogo básico no se aplica mecánicamente a esa hoja de cuatro opciones.
5. Un requisito de 48 dp/sp no se aprueba midiendo CSS px/rem. Donde Material habla expresamente de web y de 48×48 CSS px, se usa esa unidad y se identifica el alcance.
6. Las recomendaciones para video, widgets, notificaciones y otros factores de forma tienen condición. No se convierten en defectos por no ofrecerlos el producto.

El inventario distingue todo lo **identificado** de lo **validado**. No acredita exhaustividad de toda la red de enlaces de Android ni todas las ilustraciones interactivas de Material.
