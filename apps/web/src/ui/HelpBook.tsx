/**
 * The help book (owner 2026-12-01: an encyclopedia of the rules with pictures). Every rule in our own words,
 * following docs/RULES.md section by section, with small diagrams of where pieces may go. Opens from the main
 * menu ("How to play") and from the game's side rail.
 */
import { Fragment, useState, type ReactNode } from 'react';
import {
  BankIcon,
  BookIcon,
  CityIcon,
  DevCardIcon,
  DieFace,
  EndTurnIcon,
  LargestArmyIcon,
  LongestRoadIcon,
  ResourceIcon,
  RoadIcon,
  RobberIcon,
  SettlementIcon,
  StarIcon,
  TradeIcon,
} from './icons';
import { RESOURCE_NAME } from './theme';

interface Chapter {
  id: string;
  title: string;
  body: ReactNode;
}

/**
 * The chapter list in three groups (owner 2026-12-05: "friendlier, easier to consume"): the few pages a new player
 * needs, then the rules one by one, then extras. The pages themselves stay in CHAPTERS.
 */
const GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Start here', ids: ['quick', 'goal', 'turn'] },
  {
    title: 'The rules',
    ids: ['land', 'setup', 'placing', 'odds', 'robber', 'build', 'trade', 'dev', 'awards', 'win'],
  },
  { title: 'Extras', ids: ['faq', 'fans', 'house', 'keys', 'words'] },
];

/** A "good to know" box at the end of a chapter: the mix-ups players actually ask about. */
const Know = ({ children }: { children: ReactNode }) => (
  <p className="hb-tip">
    <b>Good to know:</b> {children}
  </p>
);

/** A picture card for short chapters: an icon, a bold line, and a sentence. */
function HbCard({ icon, big, text }: { icon: ReactNode; big: string; text: string }) {
  return (
    <div className="hb-card">
      <span className="hb-card-icon">{icon}</span>
      <b>{big}</b>
      <span>{text}</span>
    </div>
  );
}

/** Each chapter's picture and one-line lead, shown in the page header (owner 2026-12-01: pages felt empty). */
const ART: Record<string, { icon: ReactNode; lead: string }> = {
  quick: { icon: <BookIcon size={44} />, lead: 'Everything you need for your first game.' },
  goal: { icon: <StarIcon size={44} />, lead: 'First to the target score wins.' },
  land: { icon: <ResourceIcon resource="grain" size={44} />, lead: 'Five resources, one per kind of land.' },
  setup: {
    icon: <SettlementIcon size={44} />,
    lead: 'Two settlements and two roads each, before the first roll.',
  },
  placing: {
    icon: <RoadIcon size={44} />,
    lead: 'One empty corner between buildings, and joined to your roads.',
  },
  turn: { icon: <DieFace value={6} size={40} />, lead: 'Roll, trade and build, end your turn.' },
  odds: { icon: <DieFace value={5} size={40} />, lead: 'Some numbers come up far more often than others.' },
  robber: { icon: <RobberIcon size={44} />, lead: 'A 7 wakes the robber.' },
  build: { icon: <CityIcon size={44} />, lead: 'What each piece costs.' },
  trade: { icon: <TradeIcon size={44} />, lead: 'With other players, the bank, or a harbour.' },
  dev: {
    icon: <DevCardIcon card="monopoly" size={44} />,
    lead: 'Five kinds of card, bought for wool, grain and ore.',
  },
  awards: { icon: <LongestRoadIcon size={44} />, lead: 'Two awards worth 2 points each.' },
  win: { icon: <StarIcon size={44} />, lead: 'How the game ends.' },
  house: { icon: <BookIcon size={44} />, lead: 'Optional rules the host can switch on.' },
  fans: { icon: <BookIcon size={44} />, lead: 'Already know the classic settling game? Start here.' },
  keys: { icon: <EndTurnIcon size={44} />, lead: 'Play without the mouse.' },
  faq: { icon: <BookIcon size={44} />, lead: 'Quick answers to the questions players ask most.' },
  words: { icon: <BankIcon size={44} />, lead: 'What the game means by some words.' },
};

/** A tiny board: three hexes meeting at a corner, with marked corners and edges. */
function Diagram({
  ok = [],
  bad = [],
  built = [],
  roads = [],
  caption,
}: {
  ok?: number[];
  bad?: number[];
  built?: number[];
  roads?: [number, number][];
  caption: string;
}) {
  // corners of a three-hex cluster, numbered for the chapters below
  const hex = (cx: number, cy: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return `${cx + Math.cos(a) * 40},${cy + Math.sin(a) * 40}`;
    }).join(' ');
  const P: [number, number][] = [
    [80, 40],
    [115, 60],
    [115, 100],
    [80, 120],
    [45, 100],
    [45, 60],
    [150, 120],
    [150, 160],
    [115, 180],
    [80, 160],
    [185, 100],
    [185, 60],
    [150, 40],
  ];
  return (
    <figure className="hb-fig">
      <svg viewBox="0 0 230 210" width={230} height={210} aria-label={caption}>
        <polygon points={hex(80, 80)} fill="#7fae4a" stroke="#3a2a1c" strokeWidth={2} />
        <polygon points={hex(115, 140)} fill="#d98a35" stroke="#3a2a1c" strokeWidth={2} />
        <polygon points={hex(150, 80)} fill="#d9c25a" stroke="#3a2a1c" strokeWidth={2} />
        {roads.map(([a, b], i) => (
          <line
            key={i}
            x1={P[a]![0]}
            y1={P[a]![1]}
            x2={P[b]![0]}
            y2={P[b]![1]}
            stroke="#2e6fd8"
            strokeWidth={7}
            strokeLinecap="round"
          />
        ))}
        {built.map((v) => (
          <rect
            key={`b${v}`}
            x={P[v]![0] - 8}
            y={P[v]![1] - 8}
            width={16}
            height={16}
            fill="#2e6fd8"
            stroke="#3a2a1c"
            strokeWidth={2}
          />
        ))}
        {ok.map((v) => (
          <circle
            key={`o${v}`}
            cx={P[v]![0]}
            cy={P[v]![1]}
            r={8}
            fill="#7cc46a"
            stroke="#1d4a1a"
            strokeWidth={2}
          />
        ))}
        {bad.map((v) => (
          <g key={`x${v}`} stroke="#c23b2a" strokeWidth={4} strokeLinecap="round">
            <line x1={P[v]![0] - 6} y1={P[v]![1] - 6} x2={P[v]![0] + 6} y2={P[v]![1] + 6} />
            <line x1={P[v]![0] + 6} y1={P[v]![1] - 6} x2={P[v]![0] - 6} y2={P[v]![1] + 6} />
          </g>
        ))}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const Cost = ({ items }: { items: [Parameters<typeof ResourceIcon>[0]['resource'], number][] }) => (
  <span className="hb-cost">
    {items.map(([r, n]) => (
      <span key={r} title={RESOURCE_NAME[r]}>
        {Array.from({ length: n }, (_, i) => (
          <ResourceIcon key={i} resource={r} size={22} />
        ))}
      </span>
    ))}
  </span>
);

const PIPS: [number, number][] = [
  [2, 1],
  [3, 2],
  [4, 3],
  [5, 4],
  [6, 5],
  [8, 5],
  [9, 4],
  [10, 3],
  [11, 2],
  [12, 1],
];

export const SHORTCUTS: [string, string][] = [
  ['R or Space', 'Roll the dice'],
  ['E', 'End your turn'],
  ['1 / 2 / 3', 'Build a road / settlement / city (press again to cancel)'],
  ['D', 'Switch between the 3D and the flat board'],
  ['Esc', 'Cancel what you were doing, or close a window'],
  [
    'Tab, then Enter',
    'On the flat board: move between the highlighted spots (each is read out by name), choose one, then Enter again to build',
  ],
];

export const CHAPTERS: Chapter[] = [
  {
    id: 'quick',
    title: 'The game in one minute',
    body: (
      <>
        <div className="hb-steps">
          <HbCard
            icon={<SettlementIcon size={40} />}
            big="1. Settle"
            text="Everyone places two settlements, each with a road, on corners where tiles meet."
          />
          <HbCard
            icon={
              <span className="hb-dice">
                <DieFace value={2} size={30} />
                <DieFace value={6} size={30} />
              </span>
            }
            big="2. Roll and collect"
            text="Each turn starts with a roll. Tiles with that number give cards to the buildings around them."
          />
          <HbCard
            icon={<TradeIcon size={40} />}
            big="3. Trade and build"
            text="Swap cards, then spend them on roads, settlements, cities and development cards."
          />
          <HbCard
            icon={<StarIcon size={40} />}
            big="4. Reach 10 points"
            text="Settlements are worth 1, cities 2. First to 10 on their own turn wins."
          />
        </div>
        <Know>
          a 7 means no cards for anyone: the robber moves instead (see The robber). Keep 7 cards or fewer when
          you can, or you may lose half.
        </Know>
        <p>
          That is the whole game. The rest of this book explains each part, with pictures. In a game, the
          buttons light up only when you can afford something, and clicking a spot you can't use tells you
          why.
        </p>
      </>
    ),
  },
  {
    id: 'goal',
    title: 'The goal',
    body: (
      <>
        <p>
          You are settling a new island. Build, trade and grow, and be the first to reach the target score
          (usually <b>10 points</b>) <b>on your own turn</b>.
        </p>
        <div className="hb-cards">
          <HbCard icon={<SettlementIcon size={40} />} big="1 point" text="each settlement" />
          <HbCard icon={<CityIcon size={40} />} big="2 points" text="each city" />
          <HbCard
            icon={<LongestRoadIcon size={40} />}
            big="2 points"
            text="Longest Road, while you hold it"
          />
          <HbCard
            icon={<LargestArmyIcon size={40} />}
            big="2 points"
            text="Largest Army, while you hold it"
          />
          <HbCard
            icon={<DevCardIcon card="victoryPoint" size={40} />}
            big="1 point"
            text="each Victory Point card (kept secret)"
          />
        </div>
      </>
    ),
  },
  {
    id: 'faq',
    title: 'Common questions',
    body: (
      <dl className="hb-words">
        <dt>Does a settlement need two roads?</dt>
        <dd>
          No, one of your roads touching the corner is enough. The next corner along is always too close.
        </dd>
        <dt>Does the robber stop building, or a harbour?</dt>
        <dd>Neither. It only stops its tile producing.</dd>
        <dt>Does a Knight make people discard?</dt>
        <dd>No, only a rolled 7 does.</dd>
        <dt>How many development cards can I buy or play?</dt>
        <dd>Buy as many as you can pay for; play one a turn, never on the turn you bought it.</dd>
        <dt>Can I play a card before rolling?</dt>
        <dd>Yes, but then it is your one card for that turn.</dd>
        <dt>Do my own settlements break my road?</dt>
        <dd>No, only other players' buildings do.</dd>
        <dt>Can I trade right after building on a harbour?</dt>
        <dd>Yes, in the same turn.</dd>
        <dt>Can I use another player's harbour?</dt>
        <dd>No, only harbours you have built on.</dd>
        <dt>Can I trade before the robber has moved after a 7?</dt>
        <dd>No, discards and the robber come first. Then you carry on with your turn as normal.</dd>
        <dt>What if the bank runs out of a resource?</dt>
        <dd>
          If only one player is owed it, they get whatever is left. If several are, nobody gets that resource
          that roll.
        </dd>
        <dt>Can I steal from someone with no cards?</dt>
        <dd>No, there is nothing to take.</dd>
        <dt>Can I give cards away, or trade for promises?</dt>
        <dd>No. A trade is always cards for cards, there and then.</dd>
        <dt>I had enough points without noticing. Did I win?</dt>
        <dd>Yes: the game checks for you, and ends the moment you reach the target on your turn.</dd>
      </dl>
    ),
  },
  {
    id: 'fans',
    title: 'Coming from the board game?',
    body: (
      <>
        <p>
          If you have played the classic island-settling board game, you already know how to play. The rules,
          building costs, development deck, robber and awards work the way you remember. A few things to know:
        </p>
        <ul>
          <li>
            <b>Names:</b> the resources are Lumber, Brick, Wool, Grain and Ore, from Forest, Hills, Pasture,
            Fields and Mountains.
          </li>
          <li>
            <b>Trading:</b> offer to everyone or to chosen players, answer with a counter-offer, or ask for
            &ldquo;any 2 cards&rdquo; and let them choose. Bank and harbour trades are one tap.
          </li>
          <li>
            <b>Two players:</b> the duel plays to 15, discards only above 9, and protects anyone on 2 points
            or fewer from the robber. You can also bid points for the first seat.
          </li>
          <li>
            <b>Fairer luck if you want it:</b> balanced dice, a fairness rating for every board, and boards
            that keep the same resources apart.
          </li>
          <li>
            <b>Islands:</b> random islands, ten named maps on the map shelf, a workshop to make your own, and
            board codes to replay any island exactly.
          </li>
          <li>
            <b>Online:</b> a turn timer so nobody waits forever, a card tracker if the table wants one, ranked
            games, and a weekly cup.
          </li>
          <li>
            <b>Your table, your rules:</b> house rules such as the robber&rsquo;s toll, both settlements
            paying at the start, or your own development deck (see House rules and settings).
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'land',
    title: 'The island and its resources',
    body: (
      <>
        <p>Each land tile gives one resource when its number is rolled. The desert gives nothing.</p>
        <ul className="hb-res">
          <li>
            <ResourceIcon resource="lumber" size={26} /> Forest gives <b>Lumber</b>
          </li>
          <li>
            <ResourceIcon resource="brick" size={26} /> Hills give <b>Brick</b>
          </li>
          <li>
            <ResourceIcon resource="wool" size={26} /> Pasture gives <b>Wool</b>
          </li>
          <li>
            <ResourceIcon resource="grain" size={26} /> Fields give <b>Grain</b>
          </li>
          <li>
            <ResourceIcon resource="ore" size={26} /> Mountains give <b>Ore</b>
          </li>
        </ul>
        <p>
          Buildings sit on the corners where tiles meet, so one settlement can collect from up to three tiles.
          Harbours on the coast give better trading rates to whoever builds next to them.
        </p>
      </>
    ),
  },
  {
    id: 'setup',
    title: 'Setting up',
    body: (
      <>
        <p>
          Everyone places a settlement and a road next to it, in turn order. Then everyone places a second
          pair in <b>reverse</b> order, so the last player places twice in a row.
        </p>
        <div className="hb-order" aria-label="Placing order with four players: 1, 2, 3, 4, then 4, 3, 2, 1">
          {[1, 2, 3, 4].map((n) => (
            <span key={`a${n}`}>{n}</span>
          ))}
          <i>then</i>
          {[4, 3, 2, 1].map((n) => (
            <span key={`b${n}`} className="second">
              {n}
            </span>
          ))}
        </div>
        <p>
          Your <b>second</b> settlement gives you one card from each tile around it, so you start with a few
          cards. The distance rule (next chapter) applies from the very first settlement.
        </p>
        <Know>
          starting on a harbour is fine. Setup is the only time a settlement can go anywhere; after that,
          everything you build must join your own roads.
        </Know>
      </>
    ),
  },
  {
    id: 'placing',
    title: 'Where you may build',
    body: (
      <>
        <p>
          <b>The distance rule:</b> a settlement needs every neighbouring corner to be empty. So there is
          always at least one empty corner between two buildings, whoever owns them. One road touching the
          corner is all a settlement needs; it is the empty corner in between that makes your road two pieces
          long before you can build again.
        </p>
        <Diagram
          built={[1]}
          bad={[0, 2, 12]}
          ok={[4, 6]}
          caption="Blue has a settlement. The red corners are too close."
        />
        <p>
          <b>After setup</b>, a new settlement must also touch one of your own roads. A road must join one of
          your roads, settlements or cities, and roads can't pass through another player's building.
        </p>
        <Diagram
          built={[1]}
          roads={[
            [1, 2],
            [2, 6],
          ]}
          ok={[6]}
          bad={[2, 3]}
          caption="Blue's road reaches a corner two steps away: a settlement may go there."
        />
        <p>
          <b>Cities</b> replace one of your own settlements (the settlement piece comes back to you), so they
          never break the distance rule.
        </p>
        <Know>
          a settlement never needs two roads. One road touching the corner is enough. It only feels like two
          because the corner next to your own building is always too close.
        </Know>
        <Know>
          coastal corners count like any other. Buildings can't be moved once placed, and nobody can reserve a
          corner. Your first city doesn't need all five settlements built, but it must replace a settlement
          already on the board, and that settlement goes back to you to build again.
        </Know>
        <p className="hb-tip">
          Tip: in a game, click a corner you can't build on and the game tells you why.
        </p>
      </>
    ),
  },
  {
    id: 'turn',
    title: 'Your turn',
    body: (
      <>
        <div className="hb-steps">
          <HbCard
            icon={
              <span className="hb-dice">
                <DieFace value={4} size={30} />
                <DieFace value={3} size={30} />
              </span>
            }
            big="1. Roll"
            text="Every tile showing the total pays the buildings around it: one card per settlement, two per city."
          />
          <HbCard
            icon={<TradeIcon size={40} />}
            big="2. Trade and build"
            text="In any order, as often as you can afford."
          />
          <HbCard icon={<EndTurnIcon size={40} />} big="3. End your turn" text="The next player rolls." />
        </div>
        <p className="hb-tip">
          You may play one development card per turn, even before rolling (usually a Knight, to move the
          robber off your tile first).
        </p>
        <Know>
          a card played before the roll is your one card for the turn. Production can't be turned down: every
          card you are owed comes to you.
        </Know>
        <Know>
          with 5 or 6 players, everyone else gets a chance to build between turns. When a turn ends, the next
          players in order may build roads, settlements and cities or buy a card, then press <b>Done</b>. No
          trading and no cards played then. Anyone who can't afford anything is skipped, and points scored
          this way win at the start of your own turn.
        </Know>
      </>
    ),
  },
  {
    id: 'odds',
    title: 'Numbers and odds',
    body: (
      <>
        <p>
          Two dice make some totals far more likely than others. The dots under each number on a tile show how
          many of the 36 dice combinations roll it: more dots, more often.
        </p>
        <table className="hb-odds">
          <tbody>
            <tr>
              <th>Total</th>
              {PIPS.map(([n]) => (
                <td key={n} className={n === 6 || n === 8 ? 'hot' : ''}>
                  {n}
                </td>
              ))}
            </tr>
            <tr>
              <th>Ways out of 36</th>
              {PIPS.map(([n, w]) => (
                <td key={n}>{w}</td>
              ))}
            </tr>
          </tbody>
        </table>
        <p>
          7 can be rolled 6 ways, the most of all, but no tile has a 7: it wakes the robber instead. 6 and 8
          are printed in red because they are the busiest tiles.
        </p>
        <div className="hb-dice">
          <DieFace value={3} size={36} />
          <DieFace value={4} size={36} />
          <span>= 7, the robber</span>
        </div>
      </>
    ),
  },
  {
    id: 'robber',
    title: 'The robber',
    body: (
      <>
        <p>When a 7 is rolled:</p>
        <ol>
          <li>Everyone holding more than 7 cards discards half of them (rounded down), choosing which.</li>
          <li>
            The roller moves the robber to any other tile. While it sits there, that tile produces nothing.
          </li>
          <li>
            The roller steals one random card from a player with a building on that tile (if anyone there has
            cards). You can pick who, or leave it to chance.
          </li>
        </ol>
        <p>Playing a Knight card does steps 2 and 3, with no discarding.</p>
        <Know>
          the robber doesn't stop anyone building on its tile, and a harbour next to it still works. You can
          move the robber twice in one turn: once for a 7 and once with a Knight.
        </Know>
        <Know>
          you discard once per 7, even if you still hold more than 7 afterwards, and no trading until the 7 is
          dealt with. The robber must move to a different tile; the desert is allowed, and you still steal
          from someone next to it. A Knight never makes anyone discard.
        </Know>
      </>
    ),
  },
  {
    id: 'build',
    title: 'Building costs',
    body: (
      <table className="hb-costs">
        <tbody>
          <tr>
            <th>
              <RoadIcon size={28} /> Road
            </th>
            <td>
              <Cost
                items={[
                  ['lumber', 1],
                  ['brick', 1],
                ]}
              />
            </td>
            <td>Extends your reach; counts toward Longest Road</td>
          </tr>
          <tr>
            <th>
              <SettlementIcon size={28} /> Settlement
            </th>
            <td>
              <Cost
                items={[
                  ['lumber', 1],
                  ['brick', 1],
                  ['wool', 1],
                  ['grain', 1],
                ]}
              />
            </td>
            <td>1 point</td>
          </tr>
          <tr>
            <th>
              <CityIcon size={28} /> City
            </th>
            <td>
              <Cost
                items={[
                  ['grain', 2],
                  ['ore', 3],
                ]}
              />
            </td>
            <td>2 points, double production</td>
          </tr>
          <tr>
            <th>
              <DevCardIcon card="knight" size={28} /> Development card
            </th>
            <td>
              <Cost
                items={[
                  ['wool', 1],
                  ['grain', 1],
                  ['ore', 1],
                ]}
              />
            </td>
            <td>A surprise from the deck</td>
          </tr>
        </tbody>
      </table>
    ),
  },
  {
    id: 'trade',
    title: 'Trading',
    body: (
      <>
        <p>Only the player whose turn it is can trade, after rolling.</p>
        <ul>
          <li>
            <b>With other players:</b> offer any cards for any cards. Others accept, decline or make a
            counter-offer; you pick who to trade with.
          </li>
          <li>
            <b>With the bank:</b> 4 of one resource for 1 of any other.
          </li>
          <li>
            <b>At a harbour</b> you have built on: 3:1 harbours trade any 3 matching cards for 1; a 2:1
            harbour trades 2 of its own resource for 1.
          </li>
        </ul>
        <Know>
          a harbour works the moment you build on it, even in the same turn. Trades are always out in the
          open, and nobody can give cards away for nothing.
        </Know>
        <Know>
          only the player whose turn it is trades: two other players can't swap between themselves, and there
          is no trading on credit. A harbour helps only the player built on it. A resource the robber is
          blocking can still be traded for.
        </Know>
      </>
    ),
  },
  {
    id: 'dev',
    title: 'Development cards',
    body: (
      <>
        <p>You may play one per turn, but not on the turn you bought it (Victory Points are never played).</p>
        <ul className="hb-res">
          <li>
            <DevCardIcon card="knight" size={26} /> <b>Knight:</b> move the robber and steal. Three or more
            played Knights can earn Largest Army.
          </li>
          <li>
            <DevCardIcon card="roadBuilding" size={26} /> <b>Road Building:</b> place two roads for free.
          </li>
          <li>
            <DevCardIcon card="yearOfPlenty" size={26} /> <b>Year of Plenty:</b> take any two cards from the
            bank.
          </li>
          <li>
            <DevCardIcon card="monopoly" size={26} /> <b>Monopoly:</b> name a resource; everyone hands you all
            of theirs.
          </li>
          <li>
            <DevCardIcon card="victoryPoint" size={26} /> <b>Victory Point:</b> 1 hidden point.
          </li>
        </ul>
        <Know>
          you can buy as many as you can pay for, but play only one a turn. Buy them early: a card can't be
          played on the turn you bought it.
        </Know>
        <Know>
          Victory Point cards are not limited to one a turn: when they take you to the target, they all count
          at once and you win. Used Road Building, Year of Plenty and Monopoly cards leave the game.
        </Know>
      </>
    ),
  },
  {
    id: 'awards',
    title: 'Longest Road and Largest Army',
    body: (
      <>
        <p>
          <b>Longest Road</b> (2 points) goes to the first player with an unbroken road of 5 or more segments.
          Someone else takes it only by building a strictly longer one. A road is broken by another player's
          building on one of its corners.
        </p>
        <p>
          <b>Largest Army</b> (2 points) goes to the first player to play 3 Knights, and moves to anyone who
          plays more.
        </p>
        <Know>
          your own settlements never break your road, only other players' do. Six roads round one tile count
          as 6. Knights still in your hand don't count toward the army.
        </Know>
        <Know>
          a tie never takes Longest Road from its holder. If someone cuts the holder's road, the holder keeps
          the award while still (joint) longest; otherwise it goes to a single longest player with 5 or more,
          or to nobody. Losing an award loses its 2 points.
        </Know>
      </>
    ),
  },
  {
    id: 'win',
    title: 'Winning',
    body: (
      <>
        <div className="hb-cards">
          <HbCard
            icon={<StarIcon size={44} />}
            big="Reach the target on your turn"
            text="Hidden Victory Point cards count. The moment you get there, you win: no need to wait."
          />
        </div>
        <Know>
          if you already have enough points when your turn starts, you win straight away, without rolling.
          Reaching the target on someone else's turn counts at the start of your next turn.
        </Know>
        <p>
          The game then shows everyone the results: the standings, the story of the match, the dice and what
          you earned. You can watch the whole game again from Matches.
        </p>
      </>
    ),
  },
  {
    id: 'house',
    title: 'House rules and settings',
    body: (
      <ul>
        <li>
          <b>Balanced dice:</b> rolls come from a hidden deck of all 36 dice pairs, so totals follow their
          true odds closely and long droughts are rare.
        </li>
        <li>
          <b>Robber's toll:</b> whoever last moved the robber collects one of its tile's resource every time
          that tile's number is rolled, until someone moves the robber again.
        </li>
        <li>
          <b>Protect players on 2 points or fewer</b> (friendly robber): the robber can't be moved next to
          anyone with 2 points or fewer. If every tile is protected, the rule lifts for that move.
        </li>
        <li>
          <b>Turn timer:</b> one clock for your whole turn (rolling, the robber, building and cards all share
          it; it never restarts mid-turn). When it runs out the game rolls if needed and ends your turn,
          without spending your cards, so nobody waits forever.
        </li>
        <li>
          <b>2 and 12 pay together:</b> a roll of 2 or 12 makes both the 2 and the 12 tiles produce.
        </li>
        <li>
          <b>Starting resources from both settlements</b> instead of only the second.
        </li>
        <li>
          <b>Your own development deck:</b> choose how many of each card is in it.
        </li>
        <li>
          <b>Seat bidding</b> (two players): each secretly bids extra points to go first; the higher bid
          starts but needs that many more points to win.
        </li>
        <li>
          <b>Leave it to chance:</b> after a 7 you may let the game pick the victim at random. A Knight is
          always your own choice.
        </li>
      </ul>
    ),
  },
  {
    id: 'keys',
    title: 'Keyboard shortcuts',
    body: (
      <dl className="hb-words">
        {SHORTCUTS.map(([k, what]) => (
          <Fragment key={k}>
            <dt>{k}</dt>
            <dd>{what}</dd>
          </Fragment>
        ))}
      </dl>
    ),
  },
  {
    id: 'words',
    title: 'Words used in the game',
    body: (
      <dl className="hb-words">
        <dt>Corner</dt>
        <dd>A point where tiles meet; settlements and cities go here.</dd>
        <dt>Edge</dt>
        <dd>The side between two corners; roads go here.</dd>
        <dt>Production</dt>
        <dd>Cards handed out when a tile's number is rolled.</dd>
        <dt>Harbour</dt>
        <dd>A coastal spot with a better trade rate for whoever builds there.</dd>
        <dt>Pips</dt>
        <dd>The dots under a number: how many dice combinations roll it.</dd>
        <dt>Bank</dt>
        <dd>All cards not in anyone's hand. If it runs short, production of that resource may be cut.</dd>
      </dl>
    ),
  },
];

export function HelpBook({ onClose, start = 'quick' }: { onClose: () => void; start?: string }) {
  const [at, setAt] = useState(start);
  const order = GROUPS.flatMap((g) => g.ids);
  const i = Math.max(0, order.indexOf(at));
  const ch = CHAPTERS.find((c) => c.id === order[i])!;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="helpbook" role="dialog" aria-label="How to play" onClick={(e) => e.stopPropagation()}>
        <nav className="hb-nav">
          <h2>How to play</h2>
          {GROUPS.map((g) => (
            <Fragment key={g.title}>
              <h4 className="hb-group">{g.title}</h4>
              {g.ids.map((id) => {
                const c = CHAPTERS.find((x) => x.id === id)!;
                return (
                  <button key={id} className={id === at ? 'on' : ''} onClick={() => setAt(id)}>
                    {c.title}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </nav>
        <article className="hb-page">
          <header className="hb-head">
            <span className="hb-head-icon">{ART[ch.id]?.icon}</span>
            <div>
              <small>
                Page {i + 1} of {order.length}
              </small>
              <h3>{ch.title}</h3>
              {ART[ch.id] && <p className="hb-lead">{ART[ch.id]!.lead}</p>}
            </div>
          </header>
          <div className="hb-body">{ch.body}</div>
          <div className="hb-turn">
            <button disabled={i === 0} onClick={() => setAt(order[i - 1]!)}>
              Previous
            </button>
            <button onClick={onClose}>Close</button>
            <button disabled={i === order.length - 1} onClick={() => setAt(order[i + 1]!)}>
              Next
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
