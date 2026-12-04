/**
 * Run inside the home server's container by `pnpm cloud-move` (D245): every table of the accounts database
 * (parents before the tables that point at them, blobs as base64) and the bot's and bug reports' files, as JSON.
 * Read-only.
 */
export const DUMP_JS = `
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const d = new DatabaseSync('/data/accounts.db', { readOnly: true });
const names = d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((r) => r.name);
const deps = Object.fromEntries(names.map((n) => [n, d.prepare('PRAGMA foreign_key_list(' + n + ')').all().map((f) => f.table).filter((t) => t !== n)]));
const order = [];
const visit = (n) => { if (order.includes(n)) return; for (const p of deps[n] || []) visit(p); order.push(n); };
names.forEach(visit);
const cell = (v) => (v instanceof Uint8Array ? { $b64: Buffer.from(v).toString('base64') } : typeof v === 'bigint' ? Number(v) : v);
const tables = order.map((name) => ({ name, rows: d.prepare('SELECT * FROM ' + name).all().map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, cell(v)]))) }));
const files = {};
for (const f of ['discord-server.json', 'discord-bot.json']) if (fs.existsSync('/data/' + f)) files[f] = fs.readFileSync('/data/' + f, 'utf8');
if (fs.existsSync('/data/bugs')) for (const f of fs.readdirSync('/data/bugs')) if (/^[0-9a-f]{10}\\.json$/.test(f)) files['bugs/' + f] = fs.readFileSync('/data/bugs/' + f, 'utf8');
process.stdout.write(JSON.stringify({ tables, files }));
`;
