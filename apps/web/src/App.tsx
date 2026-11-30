import { ENGINE_VERSION } from '@webtan/engine';

export function App() {
  return (
    <main className="placeholder">
      <h1>Webtan</h1>
      <p>The island is still being built.</p>
      <p className="version">
        Engine version <code>{ENGINE_VERSION}</code>
      </p>
    </main>
  );
}
