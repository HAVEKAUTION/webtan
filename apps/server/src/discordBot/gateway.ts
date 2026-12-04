/**
 * Discord lets a bot post messages only after it has connected to its live "gateway" at least once. The setup does
 * that once (connect, say who it is, wait for Ready, leave); the bot itself never keeps a connection open (D237).
 */
export async function identifyOnce(token: string, timeoutMs = 20_000): Promise<void> {
  const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error('Discord gateway did not answer'));
    }, timeoutMs);
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(String(ev.data)) as { op: number; t?: string };
      if (m.op === 10)
        ws.send(
          JSON.stringify({
            op: 2,
            d: { token, intents: 0, properties: { os: 'linux', browser: 'webtan', device: 'webtan' } },
          }),
        );
      else if (m.op === 0 && m.t === 'READY') {
        clearTimeout(timer);
        ws.close(1000);
        resolve();
      } else if (m.op === 9) {
        clearTimeout(timer);
        ws.close();
        reject(new Error('Discord did not accept the bot token'));
      }
    });
    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('Could not reach the Discord gateway'));
    });
  });
}
