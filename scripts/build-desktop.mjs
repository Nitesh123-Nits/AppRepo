// Builds the desktop installer(s) for every app (or the ids given) on the current OS.
// Usage: node scripts/build-desktop.mjs [app-id ...]   Output: dist/
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const builder = require('electron-builder');
const apps = JSON.parse(readFileSync('native/apps.json', 'utf8')).filter(a => !a.platforms || a.platforms.includes('desktop'))
  .filter(a => process.argv.length < 3 || process.argv.slice(2).includes(a.id));
const version = process.env.VERSION || '1.0.0';
for (const a of apps) {
  execSync(`node scripts/prepare-web.mjs ${a.id}`, { stdio: 'inherit' });
  const f = a.file;
  await builder.build({
    publish: 'never',
    config: {
      appId: a.appId, productName: a.name, copyright: '© Nitesh Kumar Sah',
      extraMetadata: { name: a.id, version, main: 'native/electron/main.js', description: a.name },
      directories: { output: 'dist', buildResources: `native/icons/${a.id}` },
      files: ['native/electron/**', 'package.json'],
      extraResources: [{ from: 'www', to: 'www' }],
      afterPack: 'native/electron/after-pack.js',
      win: { target: [{ target: 'nsis', arch: ['x64'] }, { target: 'portable', arch: ['x64'] }] },
      nsis: { oneClick: true, perMachine: false, createDesktopShortcut: true, createStartMenuShortcut: true, artifactName: `${f}-Setup-\${version}.\${ext}` },
      portable: { artifactName: `${f}-Portable-\${version}.\${ext}` },
      mac: { target: [{ target: 'dmg', arch: ['arm64', 'x64'] }], category: 'public.app-category.productivity', identity: null, artifactName: `${f}-\${version}-mac-\${arch}.\${ext}` },
      linux: { target: ['AppImage'], category: 'Office', artifactName: `${f}-\${version}.\${ext}` },
    },
  });
  console.log(`✓ ${a.name} desktop built`);
}
