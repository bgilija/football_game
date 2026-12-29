import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * Makes the key that signs test versions for Android and gives it to GitHub, `npm run android:key`.
 * It is run once by the owner. The key stays outside of the repository. Without the same key a new
 * version cannot be installed over an old one.
 */
const folder = join(homedir(), 'pixel-career-key');
const store = join(folder, 'pixel-career.p12');
const note = join(folder, 'password.txt');
const ALIAS = 'pixelcareer';

function findKeytool(): string {
  const java = process.platform === 'win32' ? 'C:\\Program Files\\Java' : '/usr/lib/jvm';
  const exe = process.platform === 'win32' ? 'keytool.exe' : 'keytool';
  const places = [
    ...(process.env.JAVA_HOME ? [process.env.JAVA_HOME] : []),
    ...(existsSync(java) ? readdirSync(java).map((name) => join(java, name)) : []),
  ];
  const found = places.map((place) => join(place, 'bin', exe)).find((file) => existsSync(file));
  return found ?? 'keytool';
}

if (existsSync(store)) console.log(`The key in ${folder} is used again.`);
else {
  mkdirSync(folder, { recursive: true });
  const password = randomBytes(24).toString('hex');
  execFileSync(
    findKeytool(),
    [
      ...['-genkeypair', '-storetype', 'PKCS12', '-keystore', store, '-alias', ALIAS],
      ...['-keyalg', 'RSA', '-keysize', '4096', '-validity', '10950'],
      ...['-dname', 'CN=Pixel Career', '-storepass', password, '-keypass', password],
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
  writeFileSync(note, password);
  console.log(`The key was made in ${folder}. Keep a copy of this folder.`);
}

const secrets = {
  ANDROID_KEYSTORE: readFileSync(store).toString('base64'),
  ANDROID_KEYSTORE_PASSWORD: readFileSync(note, 'utf8').trim(),
};
for (const [name, value] of Object.entries(secrets)) {
  // Through the standard input, so that it never appears in a list of processes.
  const { status } = spawnSync('gh', ['secret', 'set', name], {
    input: value,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  if (status !== 0) {
    console.error(`GitHub did not take ${name}. Is "gh auth status" fine?`);
    process.exit(1);
  }
}
console.log('Done. The next version is signed with this key.');
