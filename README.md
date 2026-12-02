# GiroLife · Modo Dictador (Fase 1)

App personal minimalista (React + Vite + Tailwind + Lucide) con almacenamiento 100 % local,
empaquetada para Android con Capacitor.

## Estructura

```
girolife-app/
├─ capacitor.config.json        appId com.girolife.app, webDir=dist
├─ scripts/patch-android.mjs    añade permisos de notificaciones al AndroidManifest
├─ .github/workflows/build-apk.yml   compila el APK en cada push / release
├─ assets/icon-only.png         icono 1024px (para @capacitor/assets)
├─ public/icon.svg              icono / favicon
└─ src/
   ├─ services/                 ← capa de datos y plataforma (lo único que toca localStorage / Capacitor)
   │  ├─ storage.js             load/save, esquema, formato de backup
   │  ├─ backup.js              exportar (descarga o "Compartir" en Android) / importar
   │  └─ notifications.js       notificaciones locales del Dictador
   ├─ store/StoreProvider.jsx   estado global + acciones (useStore)
   ├─ lib/                      lógica pura: fechas, selectores, stats, veredicto, seed
   ├─ hooks/useNow.js
   ├─ components/               Nav, QuickCapture (+), CheckInCard, DayCloseModal,
   │                            CalendarView, TaskForm/TaskEditor, DictatorMascot, ui
   └─ pages/                    Today, Inbox, Dictator, Settings, ComingSoon
```

Para ampliar (Uni, Hábitos, Gym, Social): añade una página en `src/pages/`, quítale `soon: true`
en `components/Nav.jsx` y enrútala en `App.jsx`. Si necesitas datos nuevos, extiende el estado en
`services/storage.js` (`emptyState`) y las acciones en `store/StoreProvider.jsx`.

## Poner en marcha (web)

```bash
npm install
npm run dev
```

La primera vez se cargan datos de ejemplo. En Ajustes puedes hacer Reset para empezar de cero.

## Publicar versiones (automático)

Cada `git push` a `main` ejecuta el workflow. Si el campo `version` de `package.json` es nuevo
(p. ej. `1.1.0` → tag `v1.1`, `1.2.0` → `v1.2`), compila el APK, crea la release y le adjunta
`girolife-v1.1.apk`. Si esa versión ya existe, no hace nada.

Para sacar una versión nueva: sube `version` en `package.json`, commit y push. Si no la subes,
el APK nuevo tendría el mismo versionCode y Android no lo instalaría encima.

## Compilar en local (opcional)

Requiere Node 18+, JDK 17 y Android Studio / SDK.

```bash
npx cap add android          # solo la primera vez
npm run android:debug        # build + sync + gradle assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
npm run cap:open             # abrir en Android Studio
```

Icono de la app (opcional): `npm i -D @capacitor/assets && npx @capacitor/assets generate --android`.

## Notificaciones del Dictador

`@capacitor/local-notifications` ya está integrado. En Ajustes → *Notificaciones del Dictador*
→ Activar (pide permiso en Android 13+). Se programa un aviso "¿Has hecho …?" para cuando vence
cada tarea planificada y se reprograman solas al cambiar las tareas. En Android 12+ los avisos a
la hora exacta dependen del permiso de "alarmas y recordatorios" (ya declarado en el manifest);
si el sistema lo restringe, actívalo en Ajustes de Android → Apps → GiroLife.

## Copias de seguridad

Ajustes → Exportar genera `girolife-backup-AAAA-MM-DD.json`. En Android se abre el menú
*Compartir* (guárdalo en Drive, Descargas, etc.). Importar lo restaura en otro dispositivo.
Los datos viven solo en el dispositivo: si desinstalas la app, se pierden. Exporta de vez en cuando.

## Reglas del Dictador

- Una tarea "vence" en `inicio + duración`. Mientras haya vencidas sin responder, la tarjeta de
  check-in queda fija arriba.
- Disciplina = completadas / (completadas + "No" del check-in + reprogramaciones del cierre del día).
- "Enquistada" = pendiente y pospuesta más de 2 veces.
- Una nota con +24 h en el Inbox se marca en rojo.

## Actualizar la app sin desinstalar (firma fija)

Android solo instala encima si el APK tiene la **misma firma** y un `versionCode` mayor. El workflow
ya sube el `versionCode` solo (según el tag de la release). Para la firma, crea una clave UNA vez:

```bash
keytool -genkeypair -v -keystore girolife.keystore -alias girolife -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 girolife.keystore        # en macOS: base64 -i girolife.keystore
```

En GitHub → Settings → Secrets and variables → Actions, crea 4 secretos:
`KEYSTORE_B64` (la salida de base64), `KEYSTORE_PASSWORD`, `KEY_ALIAS` (girolife) y `KEY_PASSWORD`.
Guarda `girolife.keystore` en un lugar seguro (si la pierdes, tendrás que desinstalar una vez más).
No lo subas al repositorio.

La primera vez con la firma nueva hay que desinstalar la versión anterior; a partir de ahí, cada
APK nuevo se instala encima conservando tus datos. Evita mezclar APKs compilados en local con los de
Actions (firmas distintas).
