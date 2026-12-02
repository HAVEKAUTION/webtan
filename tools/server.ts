/**
 * pnpm server: put Webtan on the owner's home server (Ubuntu + Docker), or update it there (docs/DEPLOY.md,
 * "Home server"). Run from this PC; the server then runs the game around the clock without this PC.
 *
 * First time: asks for the server's SSH login (saved in data/server.txt), makes an SSH key so later runs need no
 * password, sends the committed code over SSH (git archive: nothing uncommitted, no data/, no secrets), and runs
 * deploy/setup.sh there, which asks for the Tailscale key and the Discord keys right on the server. Later runs:
 * send the new code, rebuild, restart. Accounts and keys stay on the server between updates.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

const say = (s: string) => process.stdout.write(`\n[server] ${s}\n`);
const saved = join(process.cwd(), 'data', 'server.txt');

async function serverLogin(): Promise<string> {
  if (existsSync(saved)) {
    const s = readFileSync(saved, 'utf8').trim();
    if (s) return s;
  }
  say('Which server? Type your SSH login, the same as you use with ssh, for example:  jim@192.168.1.20');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const login = (await rl.question('> ')).trim().replace(/^ssh\s+/, '');
  rl.close();
  if (!/^[\w.-]+@[\w.-]+$/.test(login)) {
    say('That does not look like name@address. Run pnpm server again.');
    process.exit(1);
  }
  mkdirSync(join(process.cwd(), 'data'), { recursive: true });
  writeFileSync(saved, login + '\n');
  return login;
}

/** An SSH key on this PC, added to the server once (asks for the server password that one time). */
function ensureKey(login: string) {
  const key = join(homedir(), '.ssh', 'id_ed25519');
  if (!existsSync(key + '.pub')) {
    mkdirSync(join(homedir(), '.ssh'), { recursive: true });
    execFileSync('ssh-keygen', ['-t', 'ed25519', '-N', '', '-q', '-f', key], { stdio: 'inherit' });
  }
  const ok = spawnSync('ssh', [
    '-o',
    'BatchMode=yes',
    '-o',
    'StrictHostKeyChecking=accept-new',
    login,
    'true',
  ]);
  if (ok.status === 0) return;
  say('Type your server password once (it stays hidden). After this, no more passwords.');
  const r = spawnSync(
    'ssh',
    [
      '-o',
      'StrictHostKeyChecking=accept-new',
      login,
      'mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys',
    ],
    { input: readFileSync(key + '.pub'), stdio: ['pipe', 'inherit', 'inherit'] },
  );
  if (r.status !== 0) {
    say(
      `Could not log in to ${login}. Check the address, or delete data/server.txt and run pnpm server again.`,
    );
    process.exit(1);
  }
}

function upload(login: string): Promise<void> {
  say('Sending the game to the server...');
  return new Promise((resolve, reject) => {
    // BUILD_ID: the commit, for the build id on every page and report (the archive has no .git; vite.config.ts)
    const id = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim();
    const archive = spawn(
      'git',
      ['archive', '--format=tar.gz', `--add-virtual-file=BUILD_ID:${id}`, 'HEAD'],
      {
        stdio: ['ignore', 'pipe', 'inherit'],
      },
    );
    const ssh = spawn('ssh', [login, 'mkdir -p ~/webtan && tar xzf - -C ~/webtan'], {
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    archive.stdout.pipe(ssh.stdin);
    ssh.on('close', (code) => (code === 0 ? resolve() : reject(new Error('upload failed'))));
  });
}

const login = await serverLogin();
ensureKey(login);
try {
  await upload(login);
} catch {
  say('Sending failed. Is the server on? Copy the messages above and send them to Claude.');
  process.exit(1);
}
const run = spawnSync('ssh', ['-t', login, 'cd ~/webtan && sh deploy/setup.sh'], { stdio: 'inherit' });
if (run.status === 0) {
  // every successful deploy gets a tag, so going back is one command (docs/DEPLOY.md, "Going back")
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
  spawnSync('git', ['tag', `deploy-${stamp}`], { stdio: 'ignore' });
}
process.exit(run.status ?? 1);
