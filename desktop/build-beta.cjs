// Compila «GiroLife Beta»: otro appId, otro nombre, otro instalador y otros datos.
// No modifica ningún archivo del repositorio: parte de la config de package.json y la ajusta en memoria.
// Uso (desde desktop/):  npm run build:beta       (versión opcional: GIRO_BETA_VERSION=0.23.0-beta.3)
const { build, Platform } = require('electron-builder');
const pkg = require('./package.json');

const version = process.env.GIRO_BETA_VERSION || `${pkg.version}-beta`;
const config = {
  ...pkg.build,
  appId: `${pkg.build.appId}.beta`,
  productName: 'GiroLife Beta',
  directories: { ...pkg.build.directories, output: 'release-beta' },
  nsis: {
    ...pkg.build.nsis,
    artifactName: 'GiroLife-Beta-Setup-${version}.exe',
    shortcutName: 'GiroLife Beta',
  },
  // Publica en GitHub Releases como pre-release con canal «beta» (genera beta.yml, no latest.yml)
  publish: [{ provider: 'github', owner: pkg.build.publish[0].owner, repo: pkg.build.publish[0].repo, channel: 'beta', releaseType: 'prerelease' }],
  extraMetadata: { name: 'girolife-pc-beta', productName: 'GiroLife Beta', version, beta: true },
};

// GIRO_PUBLISH=1 (lo pone el workflow, con GH_TOKEN) sube el instalador y beta.yml a GitHub
build({ targets: Platform.WINDOWS.createTarget(), config, publish: process.env.GIRO_PUBLISH === '1' ? 'always' : 'never' })
  .then((files) => console.log('Instalador beta:', files.join(', ')))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
