// Publica el instalador de PC en GitHub Releases SIN pasar por la validación de «publish» de electron-builder.
// Genera el manifiesto que lee el actualizador (latest.yml en estable, beta.yml en beta) y crea el release con `gh`.
// Uso (desde desktop/):  node publish-release.cjs <carpeta-de-salida> <versión> <beta:true|false>
// Requiere GH_TOKEN (en Actions: secrets.GITHUB_TOKEN). Con DRY_RUN=1 solo escribe el .yml y muestra el comando.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const [dir, version, betaArg] = process.argv.slice(2);
if (!dir || !version) {
  console.error('Uso: node publish-release.cjs <carpeta> <versión> <true|false>');
  process.exit(2);
}
const beta = betaArg === 'true';
const prefix = beta ? 'GiroLife-Beta-Setup-' : 'GiroLife-Setup-';
const installer = `${prefix}${version}.exe`;
const exe = path.join(dir, installer);
if (!fs.existsSync(exe)) {
  console.error(`No existe el instalador esperado: ${exe}\nContenido de ${dir}: ${fs.readdirSync(dir).join(', ')}`);
  process.exit(1);
}

const buf = fs.readFileSync(exe);
const sha512 = crypto.createHash('sha512').update(buf).digest('base64');
const ymlName = beta ? 'beta.yml' : 'latest.yml';
const yml =
  `version: ${version}\n` +
  `files:\n  - url: ${installer}\n    sha512: ${sha512}\n    size: ${buf.length}\n` +
  `path: ${installer}\nsha512: ${sha512}\nreleaseDate: '${new Date().toISOString()}'\n`;
const ymlPath = path.join(dir, ymlName);
fs.writeFileSync(ymlPath, yml);
console.log(`Escrito ${ymlPath}\n${yml}`);

const tag = `v${version}`;
const files = [exe, ymlPath];
const bm = `${exe}.blockmap`; // (si existe; el actualizador cae a descarga completa si falta)
if (fs.existsSync(bm)) files.push(bm);

const title = `${beta ? 'GiroLife Beta' : 'GiroLife'} ${version}`;
const notes = beta ? 'Versión BETA del programa de PC (pruebas).' : 'Programa de PC GiroLife.';
const create = ['release', 'create', tag, ...files, '--title', title, '--notes', notes, beta ? '--prerelease' : '--latest'];
if (process.env.GITHUB_SHA) create.push('--target', process.env.GITHUB_SHA);

if (process.env.DRY_RUN === '1') {
  console.log('DRY_RUN: gh', create.join(' '));
  process.exit(0);
}
let r = spawnSync('gh', create, { stdio: 'inherit', shell: false });
if (r.status !== 0) {
  // ¿ya existía (reintento)? subimos/reemplazamos los archivos
  console.log('create falló; intento subir a un release existente…');
  r = spawnSync('gh', ['release', 'upload', tag, ...files, '--clobber'], { stdio: 'inherit' });
}
process.exit(r.status === 0 ? 0 : 1);
