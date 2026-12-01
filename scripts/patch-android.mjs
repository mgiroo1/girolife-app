// Añade (de forma idempotente) los permisos necesarios para notificaciones locales
// al AndroidManifest.xml generado por `npx cap add android`.
import fs from 'node:fs';

const file = 'android/app/src/main/AndroidManifest.xml';
if (!fs.existsSync(file)) {
  console.log(`[patch-android] ${file} no existe todavía (ejecuta "npx cap add android" primero). Nada que hacer.`);
  process.exit(0);
}

const PERMISSIONS = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
];

let xml = fs.readFileSync(file, 'utf8');
const missing = PERMISSIONS.filter((p) => !xml.includes(`android:name="${p}"`));

if (missing.length === 0) {
  console.log('[patch-android] Permisos ya presentes.');
} else {
  const block = missing.map((p) => `    <uses-permission android:name="${p}" />`).join('\n') + '\n';
  if (!xml.includes('</manifest>')) {
    console.error('[patch-android] Manifest inesperado, no se ha modificado.');
    process.exit(1);
  }
  xml = xml.replace('</manifest>', `${block}</manifest>`);
  fs.writeFileSync(file, xml);
  console.log(`[patch-android] Permisos añadidos: ${missing.join(', ')}`);
}

// ---------------------------------------------------------------------------
// Versión y firma estable, para poder ACTUALIZAR encima sin desinstalar.
//  - VERSION_CODE / VERSION_NAME  -> versionCode (debe subir siempre) y versionName
//  - KEYSTORE_PATH (+ KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD) -> firma fija
// Los valores sensibles se leen en Gradle desde variables de entorno (no se escriben en el archivo).
// ---------------------------------------------------------------------------
const gradleFile = 'android/app/build.gradle';
if (fs.existsSync(gradleFile)) {
  let g = fs.readFileSync(gradleFile, 'utf8');

  if (process.env.VERSION_CODE) {
    g = g.replace(/versionCode\s+\d+/, `versionCode ${parseInt(process.env.VERSION_CODE, 10)}`);
  }
  if (process.env.VERSION_NAME) {
    g = g.replace(/versionName\s+"[^"]*"/, `versionName "${process.env.VERSION_NAME}"`);
  }

  if (process.env.KEYSTORE_PATH && !g.includes('LIFEOS_SIGNING')) {
    const block = `
    // LIFEOS_SIGNING: firma estable para que las actualizaciones se instalen encima
    signingConfigs {
        debug {
            storeFile file(System.getenv('KEYSTORE_PATH'))
            storePassword System.getenv('KEYSTORE_PASSWORD')
            keyAlias System.getenv('KEY_ALIAS')
            keyPassword System.getenv('KEY_PASSWORD')
        }
    }
`;
    g = g.replace(/android\s*\{/, (m) => `${m}${block}`);
    console.log('[patch-android] Firma fija aplicada.');
  } else if (!process.env.KEYSTORE_PATH) {
    console.log('[patch-android] AVISO: sin KEYSTORE_PATH; la firma cambiará en cada build y no podrás actualizar encima.');
  }

  fs.writeFileSync(gradleFile, g);
  if (process.env.VERSION_CODE) {
    console.log(`[patch-android] versionCode=${process.env.VERSION_CODE} versionName=${process.env.VERSION_NAME || '(sin cambio)'}`);
  }
}
