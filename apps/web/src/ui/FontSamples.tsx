/**
 * Font samples for the owner to choose from (RELEASE_PLAN 2c "One style", D180). Open the site with ?fonts to see
 * three open-licence pairings on the same pieces of the game (a trade-desk panel, a banner, the status line,
 * buttons, port and number tokens). Loaded only on this page, so the game itself doesn't download them.
 */
import '@fontsource/alegreya/500.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/alegreya/800.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/800.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import '@fontsource/bitter/600.css';
import '@fontsource/bitter/800.css';
import '@fontsource/source-sans-3/500.css';
import '@fontsource/source-sans-3/700.css';

const PAIRS = [
  {
    key: 'A',
    name: 'Alegreya + Alegreya Sans',
    note: 'Storybook serif titles, warm and classic',
    display: 'Alegreya',
    body: 'Alegreya Sans',
    dw: 800,
    bw: 500,
  },
  {
    key: 'B',
    name: 'Fraunces + Nunito',
    note: 'Chunky, friendly titles; soft, rounded text',
    display: 'Fraunces',
    body: 'Nunito',
    dw: 800,
    bw: 600,
  },
  {
    key: 'C',
    name: 'Bitter + Source Sans 3',
    note: 'Sturdy slab titles; plain, very readable text',
    display: 'Bitter',
    body: "'Source Sans 3'",
    dw: 800,
    bw: 500,
  },
  {
    key: 'Now',
    name: 'Today (no bundled font)',
    note: 'Whatever serif your device has, for comparison',
    display: 'Georgia, serif',
    body: 'Georgia, serif',
    dw: 700,
    bw: 400,
  },
];

export default function FontSamples() {
  return (
    <div className="font-samples">
      <h1>Pick a font</h1>
      <p>
        The same bits of the game in each pairing. Look on your phone and on a computer; tell Claude the
        letter you like (or "A titles with C text").
      </p>
      {PAIRS.map((p) => (
        <section key={p.key} className="fs-pair" style={{ fontFamily: p.body, fontWeight: p.bw }}>
          <h2 style={{ fontFamily: p.display, fontWeight: p.dw }}>
            {p.key}. {p.name}
          </h2>
          <p className="fs-note">{p.note}</p>
          <div className="fs-row">
            <div className="fs-banner">
              <span className="fs-star" style={{ fontFamily: p.display, fontWeight: p.dw }}>
                7
              </span>
              <span>
                <b style={{ fontFamily: p.display, fontWeight: p.dw }}>Orange</b>
                <small>Cards 5 · Knights 2</small>
              </span>
            </div>
            <div className="fs-status" style={{ fontFamily: p.display, fontWeight: p.dw }}>
              White bot's turn
            </div>
          </div>
          <div className="fs-desk">
            <h3 style={{ fontFamily: p.display, fontWeight: p.dw }}>Offer a trade</h3>
            <div className="fs-desk-row">
              <b className="minus">You give</b> <span>2 Lumber, 1 Grain</span>
            </div>
            <div className="fs-desk-row">
              <b className="plus">You get</b> <span>1 Ore</span>
            </div>
            <p>
              Tip: Place a settlement on a highlighted corner. More dots under a number means it rolls more
              often.
            </p>
            <div className="fs-buttons">
              <button className="primary" style={{ fontFamily: p.display, fontWeight: p.dw }}>
                Send offer
              </button>
              <button style={{ fontFamily: p.body }}>Cancel</button>
            </div>
          </div>
          <div className="fs-tokens" style={{ fontFamily: p.display, fontWeight: p.dw }}>
            <span>6</span>
            <span className="red">8</span>
            <span>10</span>
            <span>3:1</span>
            <span>2:1</span>
          </div>
        </section>
      ))}
    </div>
  );
}
