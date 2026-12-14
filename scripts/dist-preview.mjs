import { spawnSync } from 'node:child_process';

const PREVIEW_VERSION = process.env.FILOTECA_PREVIEW_VERSION?.trim() || '2.1.0-preview.1';
const env = {
  ...process.env,
  FILOTECA_CHANNEL: 'preview',
  FILOTECA_VERSION: PREVIEW_VERSION,
};

function run(command, args) {
  const result =
    process.platform === 'win32'
      ? spawnSync(
          [command, ...args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' '),
          { stdio: 'inherit', shell: true, env },
        )
      : spawnSync(command, args, { stdio: 'inherit', env });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log(`Building Filoteca ${PREVIEW_VERSION} (channel=preview, without Opportunities/MercadoLibre)...`);
run('npm', ['run', 'build']);
run('npx', [
  'electron-builder',
  '--win',
  '--x64',
  '--publish',
  'never',
  '--config.directories.output=release/preview',
  `--config.extraMetadata.version=${PREVIEW_VERSION}`,
]);
