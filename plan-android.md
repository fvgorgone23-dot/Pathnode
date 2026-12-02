# Plan de trabajo: app Android de Pathnode con Capacitor (desde 2026-12-02)

> Plan temporal. Lo técnico, cuando exista, va en comentarios de `capacitor.config.json`, `android/` y `app.js`; este
> archivo se borra al terminar. Reemplaza la recomendación "seguir en web" de `plan-ar.md`: la app instalada se justifica
> por el barómetro (detectar el piso), que la web no puede leer.

## Investigación (2026-12-02)

| Tema | Resultado | Fuente |
|---|---|---|
| Versión | Capacitor **9.0.0** (`npm view`). Pide Node ≥ 24 (hay 24.19) | npm |
| Herramientas | Plantilla oficial de Capacitor 9: **Java 21**, Gradle 9.8.2, Android Gradle Plugin 9.4.1, compileSdk/targetSdk **37**, **minSdk 26 (Android 8.0+)** | `@capacitor/cli@9.0.0` → `android-template` |
| Cámara y GPS de la página | `BridgeWebChromeClient` de Capacitor atiende `onPermissionRequest` (cámara) y `onGeolocationPermissionsShowPrompt` (GPS): basta declarar `CAMERA` y `ACCESS_FINE/COARSE_LOCATION` en el manifiesto. Sin plugins | código de `@capacitor/android@9.0.0` |
| Brújula | El WebView de Android es Chromium: da `deviceorientationabsolute` igual que Chrome. Sin plugin | — |
| Barómetro | `@capgo/capacitor-barometer` **9.0.0** (compatible con Capacitor 9, gratis): presión en hPa. En Android no da altitud relativa: se calcula desde la presión. El de Capawesome es de pago | npm, capgo.app |
| Mapa | La política de teselas de OpenStreetMap exige un Referer y un User-Agent que identifiquen la app; un WebView con origen `https://localhost` puede quedar bloqueado | operations.osmfoundation.org/policies/tiles |

## Decisiones

- **La app carga la página publicada** (`server.url` = GitHub Pages) en vez de llevar una copia de los archivos:
  1. Los lugares nuevos y los arreglos llegan a la app sin instalar un APK nuevo.
  2. El mapa pide las teselas con el Referer de github.io, igual que la web.
  3. Sin internet el mapa tampoco funcionaría, así que una copia local no ganaría nada.

  Una página local avisa si no hay conexión (`server.errorPath`).
- **Herramientas sin Android Studio:** Java 21 y el SDK de línea de comandos en `C:\Users\fr673\Android`. Android Studio
  queda opcional, para depurar.
- **Identificador** `app.pathnode.guia`, nombre "Pathnode", ícono desde `logo.svg`.
- **Lo nativo se detecta en la web** (`window.Capacitor`): la misma página sirve al navegador y a la app.

## Fases

| # | Fase | Comprobación |
|---|---|---|
| 1 | Instalar Java 21 y el SDK (plataforma 37, build-tools, platform-tools) | `java -version`, `sdkmanager --list_installed` |
| 2 | Proyecto Capacitor: `package.json`, `capacitor.config.json`, carpeta `android/`, permisos en el manifiesto, ícono | `npx cap sync android` sin errores |
| 3 | APK de depuración | `gradlew assembleDebug` → `app-debug.apk` |
| 4 | Probar en un teléfono Android: mapa, cámara, GPS, brújula, guía completa | Lista de abajo |
| 5 | **Barómetro → piso**: plugin, línea base al entrar al edificio (planta baja), unos 3,2 m por piso; la guía muestra "Piso N" y confirma el piso al llegar | Subir y bajar un piso real con el teléfono |
| 6 | (Después) QR en escaleras y ascensores para fijar edificio, piso y punto; flechas ancladas con ARCore | — |

## Criterio de comprobación (fase 4, teléfono Android real)

1. La app se instala desde el APK y abre a pantalla completa con el ícono de Pathnode.
2. El mapa carga las teselas y muestra los lugares publicados.
3. Pide la cámara y el GPS con los diálogos de Android, y la guía AR muestra la cámara trasera.
4. La flecha y el cono giran con la brújula.
5. Sin internet muestra el aviso de conexión y no una pantalla en blanco.

## Riesgos

- **Sin teléfono Android no hay forma de probar la app.** El usuario prueba en iPhone.
- **Teléfonos sin barómetro** (gama baja): la fase 5 debe detectarlo y seguir sin piso.
- **Teselas de OSM:** si un día bloquean, pasar a un proveedor con clave (MapTiler o Stadia) o a teselas propias.
- **`server.url`:** Capacitor lo documenta para desarrollo. Para Play Store convendría empaquetar los archivos y resolver las
  teselas aparte. Para el MVP y la instalación directa del APK sirve.
