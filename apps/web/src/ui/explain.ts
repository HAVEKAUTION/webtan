/**
 * Explain mode (owner request): press the "?" button, then click anything to learn what it is, how it works and,
 * for actions, exactly why you can or can't do it right now. Text is built from the PlayerView and the engine's
 * LegalSummary, so the UI still never decides legality; it only describes what the engine already said.
 * Screen elements opt in with `data-help="<key>"`; board tiles are explained from their hex id.
 */
import {
  RESOURCES,
  pips,
  type DevCard,
  type LegalSummary,
  type PlayerView,
  type Resource,
} from '@webtan/engine';
import { createContext } from 'react';
import { DEV_HELP, DEV_NAME, RESOURCE_NAME } from './theme';

/** True while explain mode is on: disabled buttons stay clickable (greyed) so they can be explained. */
export const ExplainingContext = createContext(false);

export interface Explanation {
  title: string;
  lines: string[];
}

export interface ExplainContext {
  view: PlayerView;
  legal: LegalSummary | null;
  seat: number | null;
  names: (p: number) => string;
}

const COSTS: Record<'road' | 'settlement' | 'city' | 'dev', Partial<Record<Resource, number>>> = {
  road: { lumber: 1, brick: 1 },
  settlement: { lumber: 1, brick: 1, wool: 1, grain: 1 },
  city: { grain: 2, ore: 3 },
  dev: { wool: 1, grain: 1, ore: 1 },
};

const TERRAIN_RESOURCE: Record<string, Resource | null> = {
  forest: 'lumber',
  hills: 'brick',
  pasture: 'wool',
  fields: 'grain',
  mountains: 'ore',
  desert: null,
};
export const TERRAIN_NAME: Record<string, string> = {
  forest: 'Forest',
  hills: 'Hills',
  pasture: 'Pasture',
  fields: 'Fields',
  mountains: 'Mountains',
  desert: 'Desert',
};

function costText(c: Partial<Record<Resource, number>>) {
  return RESOURCES.filter((r) => c[r])
    .map((r) => `${c[r]} ${RESOURCE_NAME[r]}`)
    .join(', ');
}

/** "You are missing 1 Brick and 2 Ore", from your hand. */
function missing(ctx: ExplainContext, c: Partial<Record<Resource, number>>): string | null {
  const hand = ctx.seat === null ? null : ctx.view.players[ctx.seat]?.resources;
  if (!hand) return null;
  const short = RESOURCES.filter((r) => (c[r] ?? 0) > hand[r]).map(
    (r) => `${(c[r] ?? 0) - hand[r]} ${RESOURCE_NAME[r]}`,
  );
  return short.length ? `you are missing ${short.join(' and ')}.` : null;
}

function odds(n: number) {
  const p = pips(n);
  return `${n} is rolled ${p} time${p === 1 ? '' : 's'} in 36 on average (about ${Math.round((p / 36) * 100)}% of rolls).`;
}

/** Why a turn action is not available right now (or null if it is your moment to act). */
function turnBlocker(ctx: ExplainContext): string | null {
  const { view, legal, seat } = ctx;
  if (seat === null || !legal) return 'You are watching, not playing, so you cannot act.';
  if (view.phase.kind === 'gameOver') return 'The game is over.';
  if (view.turn.active !== seat)
    return `It is ${ctx.names(view.turn.active)}'s turn; you can build on your own turn.`;
  if (view.phase.kind === 'setup')
    return 'During setup you place a free settlement and road by clicking the board.';
  if (legal.canRoll) return 'Roll the dice first: building and trading come after the roll.';
  if (view.phase.kind === 'discard')
    return 'A 7 was rolled: everyone with more than 7 cards must discard first.';
  if (view.phase.kind === 'moveRobber') return 'Move the robber first (click a highlighted tile).';
  if (view.phase.kind === 'steal') return 'Choose who to rob first.';
  if (view.phase.kind === 'roadBuilding') return 'Place your free Road Building roads first.';
  if (view.tradeOffer) return 'Finish or cancel the open trade offer first.';
  return null;
}

function buildHelp(
  ctx: ExplainContext,
  kind: 'road' | 'settlement' | 'city',
  title: string,
  what: string,
  rule: string,
): Explanation {
  const lines = [what, `Costs ${costText(COSTS[kind])}.`, rule];
  const block = turnBlocker(ctx);
  const legal = ctx.legal;
  const me = ctx.seat === null ? null : ctx.view.players[ctx.seat];
  if (block) lines.push(`Right now: ${block}`);
  else if (legal && me) {
    const supply =
      kind === 'road' ? me.supply.roads : kind === 'settlement' ? me.supply.settlements : me.supply.cities;
    const spots =
      kind === 'road'
        ? legal.roadEdges
        : kind === 'settlement'
          ? legal.settlementVertices
          : legal.cityVertices;
    if (supply === 0)
      lines.push(`Right now: you have no ${kind === 'city' ? 'cities' : `${kind}s`} left in your supply.`);
    else if (!legal.affordable[kind])
      lines.push(`Right now: ${missing(ctx, COSTS[kind]) ?? 'you cannot afford it.'}`);
    else if (spots.length === 0)
      lines.push(
        kind === 'settlement'
          ? 'Right now: you can afford it, but there is no legal spot: it must touch one of your roads and have no building on a neighbouring corner.'
          : kind === 'city'
            ? 'Right now: you have no settlement to upgrade.'
            : 'Right now: there is no free edge touching your roads or buildings.',
      );
    else
      lines.push(
        `Right now: you can build one. ${spots.length} spot${spots.length === 1 ? '' : 's'} will light up.`,
      );
  }
  return { title, lines };
}

function devHelp(ctx: ExplainContext, c: DevCard, fresh: boolean): Explanation {
  const lines = [DEV_HELP[c]];
  if (c === 'victoryPoint') {
    lines.push(
      'Victory Point cards are never played: they count for you automatically and stay hidden until you win.',
    );
    return { title: DEV_NAME[c], lines };
  }
  lines.push('You may play at most one development card per turn, and never a card bought this same turn.');
  if (c === 'knight')
    lines.push(
      'You may play a Knight before rolling. The first player with 3 Knights played takes Largest Army (2 points).',
    );
  if (fresh)
    lines.push('Right now: you bought this card this turn, so it becomes playable on your next turn.');
  else if (ctx.legal?.playable[c as keyof LegalSummary['playable']])
    lines.push('Right now: you can play it. Click the card.');
  else {
    const block = turnBlocker(ctx);
    if (ctx.view.turn.devCardPlayed && ctx.view.turn.active === ctx.seat)
      lines.push('Right now: you have already played a development card this turn.');
    else if (block && !(c === 'knight' && ctx.legal?.canRoll)) lines.push(`Right now: ${block}`);
    else if (c === 'roadBuilding')
      lines.push('Right now: you have no legal place for a road, or no roads left.');
    else lines.push('Right now: it cannot be played at this moment.');
  }
  return { title: DEV_NAME[c], lines };
}

function resourceHelp(ctx: ExplainContext, r: Resource): Explanation {
  const { view, seat } = ctx;
  const lines = [
    `${RESOURCE_NAME[r]} comes from ${Object.entries(TERRAIN_RESOURCE).find(([, x]) => x === r)?.[0] ?? ''} tiles.`,
  ];
  const uses = (Object.keys(COSTS) as (keyof typeof COSTS)[]).filter((k) => COSTS[k][r]);
  lines.push(`It is used for: ${uses.map((u) => (u === 'dev' ? 'development cards' : `${u}s`)).join(', ')}.`);
  if (seat !== null) {
    const mine = new Set<number>();
    view.board.hexes.forEach((h, i) => {
      if (TERRAIN_RESOURCE[h.terrain] !== r || h.number == null) return;
      const around = view.board.topology.hexVertices[i] ?? [];
      if (around.some((v) => view.vertices[v]?.owner === seat)) mine.add(h.number);
    });
    lines.push(
      mine.size
        ? `You collect it when ${[...mine].sort((a, b) => a - b).join(', ')} ${mine.size === 1 ? 'is' : 'are'} rolled.`
        : 'None of your buildings touch a tile that makes it yet: trade for it, or build next to one.',
    );
    const rate = ctx.legal?.tradeRates[r];
    if (rate)
      lines.push(
        `The bank gives you any card for ${rate} ${RESOURCE_NAME[r]}${rate < 4 ? ' (your harbour rate)' : ''}.`,
      );
  }
  return { title: RESOURCE_NAME[r], lines };
}

export function explainHex(ctx: ExplainContext, h: number): Explanation {
  const { view } = ctx;
  const hex = view.board.hexes[h];
  if (!hex) return { title: 'Tile', lines: [] };
  const r = TERRAIN_RESOURCE[hex.terrain];
  const lines: string[] = [];
  if (!r) lines.push('The desert produces nothing. The robber usually starts here.');
  else lines.push(`${TERRAIN_NAME[hex.terrain]} produce ${RESOURCE_NAME[r]}.`);
  if (hex.number != null) {
    lines.push(
      `When ${hex.number} is rolled, every settlement touching it collects 1 ${r ? RESOURCE_NAME[r] : ''} and every city collects 2.`,
    );
    lines.push(
      odds(hex.number) +
        (hex.number === 6 || hex.number === 8 ? ' Red numbers are the most likely rolls.' : ''),
    );
  }
  if (view.robberHex === h)
    lines.push('The robber is here: this tile produces nothing until the robber moves away.');
  if (view.robberHex === h && view.config.robberToll)
    lines.push(
      view.robberOwner === null
        ? "House rule: whoever moves the robber next collects this tile's resource each time it rolls."
        : `House rule: ${ctx.names(view.robberOwner)} collects a toll from this tile each time it rolls.`,
    );
  const owners = new Map<number, string[]>();
  for (const v of view.board.topology.hexVertices[h] ?? []) {
    const b = view.vertices[v];
    if (!b) continue;
    owners.set(b.owner, [...(owners.get(b.owner) ?? []), b.kind]);
  }
  if (owners.size)
    lines.push(
      'Built here: ' +
        [...owners].map(([p, ks]) => `${ctx.names(p)} (${ks.map((k) => k).join(', ')})`).join('; ') +
        '.',
    );
  else lines.push('Nobody has built on its corners yet.');
  return { title: TERRAIN_NAME[hex.terrain] ?? 'Tile', lines };
}

export function explainVertex(ctx: ExplainContext, v: number): Explanation {
  const b = ctx.view.vertices[v];
  const tiles = (ctx.view.board.topology.vertexHexes[v] ?? []).map((h) => ctx.view.board.hexes[h]!);
  const lines = [
    'A corner where up to three tiles meet. Buildings here collect from every touching tile.',
    `Touching: ${tiles.map((t) => `${TERRAIN_NAME[t.terrain]}${t.number ? ` (${t.number})` : ''}`).join(', ') || 'only sea'}.`,
  ];
  const port = ctx.view.board.vertexPort[v];
  if (port)
    lines.push(
      port === 'any'
        ? 'A 3:1 harbour: a building here lets you trade any 3 matching cards for 1 with the bank.'
        : `A 2:1 ${RESOURCE_NAME[port]} harbour: a building here trades 2 ${RESOURCE_NAME[port]} for any 1 card.`,
    );
  if (b) lines.push(`${ctx.names(b.owner)} has a ${b.kind} here.`);
  else
    lines.push(
      'Settlements need every neighbouring corner empty (the distance rule) and, after setup, one of your roads.',
    );
  return {
    title: b ? (b.kind === 'city' ? 'City' : 'Settlement') : port ? 'Harbour corner' : 'Corner',
    lines,
  };
}

export function explainEdge(ctx: ExplainContext, e: number): Explanation {
  const owner = ctx.view.edges[e];
  return {
    title: 'Road spot',
    lines: [
      'Roads run along tile edges. A new road must touch one of your roads, settlements or cities.',
      owner === null || owner === undefined
        ? 'Nobody owns this edge yet.'
        : `${ctx.names(owner)} has a road here.`,
      'The longest unbroken road of 5 or more earns Longest Road (2 points).',
    ],
  };
}

export function explain(ctx: ExplainContext, key: string): Explanation | null {
  const [k, arg] = key.split(':') as [string, string | undefined];
  const { view, legal, seat } = ctx;
  switch (k) {
    case 'road':
      return buildHelp(
        ctx,
        'road',
        'Road',
        'Roads extend your reach so you can found new settlements.',
        'It must join your own roads or buildings.',
      );
    case 'settlement':
      return buildHelp(
        ctx,
        'settlement',
        'Settlement',
        'A settlement is worth 1 point and collects from the tiles it touches.',
        'It needs one of your roads leading to it and no building on any neighbouring corner.',
      );
    case 'city':
      return buildHelp(
        ctx,
        'city',
        'City',
        'Upgrade one of your settlements: worth 2 points and collects double.',
        'The settlement goes back to your supply.',
      );
    case 'devcard': {
      const lines = [
        `Buy a random development card for ${costText(COSTS.dev)}.`,
        `${view.devDeckCount} left in the deck.`,
      ];
      const block = turnBlocker(ctx);
      if (block) lines.push(`Right now: ${block}`);
      else if (view.devDeckCount === 0) lines.push('Right now: the deck is empty.');
      else if (legal && !legal.canBuyDevCard)
        lines.push(`Right now: ${missing(ctx, COSTS.dev) ?? 'you cannot buy one.'}`);
      else lines.push('Right now: you can buy one.');
      return { title: 'Development card', lines };
    }
    case 'trade': {
      const lines = [
        'With players: offer some of your cards for some of theirs. Anyone may accept; you pick who to trade with.',
        'With the bank: give 4 of one kind for 1 of anything. A 3:1 harbour lets you give 3 of any kind; a 2:1 harbour, 2 of its kind.',
      ];
      const block = turnBlocker(ctx);
      if (block) lines.push(`Right now: ${block}`);
      if (legal) {
        const better = RESOURCES.filter((r) => legal.tradeRates[r] < 4).map(
          (r) => `${RESOURCE_NAME[r]} ${legal.tradeRates[r]}:1`,
        );
        if (better.length) lines.push(`Your harbour rates: ${better.join(', ')}.`);
        else lines.push('You have no harbour yet: build a settlement on a harbour corner to trade cheaper.');
      }
      return { title: 'Trade', lines };
    }
    case 'roll':
      return {
        title: 'Roll the dice',
        lines: [
          'Every tile showing the total produces for the buildings around it (unless the robber is on it).',
          'A 7 produces nothing: players holding more than 7 cards discard half, and you move the robber.',
          'You may play a Knight before rolling.',
        ],
      };
    case 'random-robber':
      return {
        title: 'Random robber',
        lines: [
          'Lets fate decide: the robber jumps to a random allowed tile and robs a random player there.',
          'Use the board instead to pick the tile and victim yourself. Only after a 7: with a Knight you always choose.',
        ],
      };
    case 'steal':
      return {
        title: 'Robbing',
        lines: [
          'After moving the robber you take one random card from a player with a building on that tile.',
          'You only see public facts: how many cards each has, development cards held, knights played, road length and points. Never which cards.',
          '"Leave it to chance" lets the game pick the player, and everyone is told it was random.',
        ],
      };
    case 'end-turn':
      return {
        title: 'End turn',
        lines: [
          'Passes play to the next player. Cards bought this turn become playable on your next turn.',
          'With 5 or 6 players the others may first build, one at a time (no trading or cards); each presses Done.',
        ],
      };
    case 'res':
      return resourceHelp(ctx, arg as Resource);
    case 'dev':
      return devHelp(ctx, arg as DevCard, false);
    case 'dev-new':
      return devHelp(ctx, arg as DevCard, true);
    case 'player': {
      const p = Number(arg);
      const pl = view.players[p];
      if (!pl) return null;
      const lines = [
        `${pl.publicPoints} point${pl.publicPoints === 1 ? '' : 's'} on the table (hidden Victory Point cards are not shown).`,
        `${pl.resourceCount} resource card${pl.resourceCount === 1 ? '' : 's'} and ${pl.devCardCount} development card${pl.devCardCount === 1 ? '' : 's'} in hand.`,
        `${pl.knightsPlayed} Knight${pl.knightsPlayed === 1 ? '' : 's'} played; longest road ${pl.longestRoad}.`,
        `Left in supply: ${pl.supply.roads} roads, ${pl.supply.settlements} settlements, ${pl.supply.cities} cities.`,
      ];
      if (view.awards.longestRoad === p) lines.push('Holds Longest Road (2 points).');
      if (view.awards.largestArmy === p) lines.push('Holds Largest Army (2 points).');
      lines.push(`First to ${view.config.victoryPoints} points wins.`);
      return { title: ctx.names(p) + (p === seat ? ' (you)' : ''), lines };
    }
    case 'dice': {
      const lines = ['Two dice: totals near 7 are most common, 2 and 12 the rarest.'];
      if (view.turn.dice)
        lines.unshift(
          `Last roll: ${view.turn.dice[0]} + ${view.turn.dice[1]} = ${view.turn.dice[0] + view.turn.dice[1]}.`,
        );
      return { title: 'Dice', lines };
    }
    case 'costs':
      return {
        title: 'Building costs',
        lines: [
          `Road: ${costText(COSTS.road)}.`,
          `Settlement (1 point): ${costText(COSTS.settlement)}.`,
          `City (2 points): ${costText(COSTS.city)}.`,
          `Development card: ${costText(COSTS.dev)}.`,
        ],
      };
    case 'status':
      return {
        title: 'What is happening',
        lines: [turnBlocker(ctx) ?? 'It is your turn: build, trade or play a card, then end your turn.'],
      };
    case 'menu':
      return { title: 'Menu', lines: ['Leave the table. Local games are saved, so you can continue later.'] };
    case 'log':
      return { title: 'Game log', lines: ['Everything that has happened this game, newest at the bottom.'] };
    case 'stats':
      return {
        title: 'Dice stats',
        lines: [
          'How often each total has been rolled, for the whole game or per player, against what fair dice would give.',
        ],
      };
    case 'cards':
      return {
        title: 'Cards',
        lines: [
          'The bank: how many of each resource and development card are left.',
          'Card tracker: what each player is probably holding, worked out from what everyone at the table saw (harvests, builds, trades, discards). A steal between two other players hides which card moved, so some cards show as a range.',
        ],
      };
    case 'block':
      return {
        title: 'Block trades',
        lines: [
          'Hide and automatically decline every trade offer for the rest of this game. Click again to allow offers.',
        ],
      };
    case 'copy':
      return {
        title: 'Copy game log',
        lines: [
          "Copies this game's full record. Paste it to report a bug, or open it later in the theatre to watch the game back.",
        ],
      };
    case 'compass':
      return {
        title: 'Reset view',
        lines: [
          'Puts the camera back to the starting view. Drag to move, scroll or pinch to zoom, right-drag or two-finger twist to turn and tilt. Double-click the sea to reset too.',
        ],
      };
    case 'view-switch':
      return {
        title: '2D / 3D',
        lines: [
          'Switch between the 3D island and the flat board. The D key does the same. Your choice is remembered on this device.',
        ],
      };
    case 'rules':
      return {
        title: 'How to play',
        lines: [
          'Opens the rule book: every rule of the game in plain words, with pictures of where you may build.',
        ],
      };
    case 'sound':
      return {
        title: 'Sound',
        lines: [
          'Turns all sound on or off: the music, the sea and wind, and the game sounds.',
          'Volumes for each are in Settings on the main menu.',
        ],
      };
    case 'timer':
      return {
        title: 'Turn timer',
        lines: [
          'The host chose a time limit for each turn; the ring around Roll / End turn shows what is left.',
          'It is one clock for your whole turn: rolling, the robber, building and cards all share it, and it never restarts mid-turn.',
          'Discarding after a 7 gets its own short limit (a third, at least 20 seconds), and your turn clock waits meanwhile.',
          'When it runs out the game takes the smallest step for you: it rolls, ends your turn, declines a trade, discards your largest piles, or lets chance move the robber. It never spends your cards.',
        ],
      };
    case 'explain':
      return {
        title: 'Explain mode',
        lines: [
          'While this is on, clicking anything explains it instead of doing it. Click the button again (or press Esc) to play normally.',
        ],
      };
    default:
      return null;
  }
}
