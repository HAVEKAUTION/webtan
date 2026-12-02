/**
 * pnpm fuzz:all — the fuzz run spread over every CPU core (owner 2026-12-03: "simulate hundreds of thousands, if
 * not millions of games"). Each core plays its own share of the games (FUZZ_SHARD); failures are saved to
 * bug-reports/ as usual. Leave it running overnight:
 *
 *   FUZZ_GAMES=1000000 pnpm fuzz:all
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const n = Number(process.env.FUZZ_WORKERS ?? Math.max(1, availableParallelism() - 1));
const games = Number(process.env.FUZZ_GAMES ?? 100_000);
const here = dirname(fileURLToPath(import.meta.url));
const t0 = Date.now();
console.log(`Webtan fuzz on ${n} cores: ${games} games`);

let played = 0;
let failed = 0;
let codes = 0;
const runs = Array.from(
  { length: n },
  (_, k) =>
    new Promise<void>((done) => {
      const child = spawn(process.execPath, ['--import', 'tsx', join(here, 'fuzz.ts')], {
        env: { ...process.env, FUZZ_SHARD: `${k}/${n}`, FUZZ_GAMES: String(games) },
      });
      let out = '';
      child.stdout.on('data', (d: Buffer) => {
        const text = String(d);
        out += text;
        for (const line of text.split('\n'))
          if (line.startsWith('FAIL') || line.includes('saved ')) console.log(`[core ${k}] ${line.trim()}`);
      });
      child.stderr.on('data', (d: Buffer) => process.stderr.write(`[core ${k}] ${String(d)}`));
      child.on('close', (code) => {
        const m = /Played (\d+) games/.exec(out);
        const w = /Finished with a winner: (\d+)\/(\d+)/.exec(out);
        played += m ? Number(m[1]) : 0;
        failed += w ? Number(w[2]) - Number(w[1]) : 0;
        if (code) codes++;
        done();
      });
    }),
);
const tick = setInterval(
  () => console.log(`  ...still running, ${((Date.now() - t0) / 60000).toFixed(1)} min`),
  60_000,
);
await Promise.all(runs);
clearInterval(tick);
const secs = (Date.now() - t0) / 1000;
console.log(
  `\nPlayed ${played} games on ${n} cores in ${secs.toFixed(0)} s (${(played / secs).toFixed(0)} games/s)`,
);
console.log(failed || codes ? `FAILED: ${failed} game(s); see bug-reports/` : 'No failures.');
process.exit(failed || codes ? 1 : 0);
