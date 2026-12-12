// Adds an app's own Android code to the freshly generated Capacitor project (run by build-mobile.sh).
// Sources: native/android/<id>/*.java (Android) and java/<id>/core/*.java (shared plain Java).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const [id, appId] = process.argv.slice(2);
const gradleExtra = `native/android/${id}/extra.gradle`;
const target = `android/app/src/main/java/${appId.replaceAll('.', '/')}`;
mkdirSync(target, { recursive: true });
for (const dir of [`native/android/${id}`, `java/${id}/core`]) {
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir).filter(f => f.endsWith('.java'))) cpSync(`${dir}/${file}`, `${target}/${file}`);
}
if (existsSync(gradleExtra)) appendFileSync('android/app/build.gradle', '\n' + readFileSync(gradleExtra, 'utf8'));

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
const patchPath = `native/android/${id}/manifest.json`;
if (existsSync(patchPath)) {
  const patch = JSON.parse(readFileSync(patchPath, 'utf8'));
  let xml = readFileSync(manifestPath, 'utf8');
  const replace = (from, to) => {
    if (!xml.includes(from)) throw new Error(`AndroidManifest.xml: "${from}" not found, the Capacitor template changed`);
    xml = xml.replace(from, to);
  };
  if (patch.allowBackup === false) replace('android:allowBackup="true"', 'android:allowBackup="false"');
  if (patch.activity) replace('</activity>', `${patch.activity.join('\n')}\n</activity>`);
  if (patch.manifest) replace('</manifest>', `${patch.manifest.join('\n')}\n</manifest>`);
  writeFileSync(manifestPath, xml);
}
console.log(`native code added for ${id}`);
