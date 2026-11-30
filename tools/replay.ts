import { ENGINE_VERSION } from '@webtan/engine';

const file = process.argv[2];
if (!file) {
  console.log('Usage: pnpm replay <path-to-log.json>');
  process.exit(1);
}
console.log(`Webtan engine ${ENGINE_VERSION}: replay is implemented in M1.`);
