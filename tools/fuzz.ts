import { ENGINE_VERSION } from '@webtan/engine';

const games = Number(process.env.FUZZ_GAMES ?? 2000);
console.log(`Webtan engine ${ENGINE_VERSION}: fuzzing (${games} games) is implemented in M2.`);
