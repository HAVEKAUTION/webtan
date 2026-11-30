/**
 * pnpm replay <file>
 * Replays an exported game log (or a fuzz bug report containing one) headlessly, then prints the final state
 * or the first failing action. Exit code 1 if an action failed.
 */
import { readFileSync } from 'node:fs';
import { ENGINE_VERSION, replay, type GameLog } from '@webtan/engine';
import { summarise } from './lib/summary';

const file = process.argv[2];
if (!file) {
  console.log('Usage: pnpm replay <path-to-log.json>');
  process.exit(2);
}

const raw = JSON.parse(readFileSync(file, 'utf8')) as GameLog | { log: GameLog };
const log: GameLog = 'log' in raw ? raw.log : raw;
if (!log || !Array.isArray(log.actions)) {
  console.error('That file does not look like a Webtan game log (no "actions" list).');
  process.exit(2);
}

console.log(
  `Replaying ${log.actions.length} actions (log engine ${log.engineVersion}, this engine ${ENGINE_VERSION})`,
);
if (log.engineVersion !== ENGINE_VERSION) console.log('Note: engine versions differ; results may not match.');

const r = replay(log);
console.log(summarise(r.state));
if (r.error) {
  console.log(`\nFIRST ERROR at action #${r.error.index}: ${r.error.error.code}: ${r.error.error.message}`);
  console.log(`Action: ${JSON.stringify(r.error.action)}`);
  process.exit(1);
}
console.log('\nAll actions applied cleanly.');
