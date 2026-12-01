import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { backupFileName, buildBackup, parseBackup } from './storage.js';

// En el navegador descarga el .json. En Android lo guarda en caché y abre el
// menú "Compartir" (Drive, Descargas, WhatsApp, correo...) porque las descargas
// por <a download> no funcionan dentro del WebView de Capacitor.
export async function exportBackup(state) {
  const name = backupFileName();
  const json = JSON.stringify(buildBackup(state), null, 2);

  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({
      path: name,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: name, url: res.uri, dialogTitle: 'Guardar copia de seguridad' });
    return name;
  }

  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}

export async function readBackupFile(file) {
  return parseBackup(await file.text());
}
