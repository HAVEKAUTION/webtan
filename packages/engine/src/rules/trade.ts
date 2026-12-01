/** Trading: bank, ports, players (RULES §7). Only the active player, only in Main. */
import { ruleError, type RuleError } from '../errors';
import type { GameState } from '../state';
import { RESOURCES, totalCards, type PlayerId, type ResourceCounts } from '../types';
import { cancelOffer, player, requireActive, tradeRate, wrongPhase, type Handler } from './common';

function requireMain(s: GameState, p: PlayerId, what: string): RuleError | undefined {
  const notActive = requireActive(s, p);
  if (notActive) return notActive;
  if (s.phase.kind !== 'main') return wrongPhase(s, what);
  return undefined;
}

/** RULES §7.1, §7.2, §7.4 — always at the player's best rate. */
export const bankTrade: Handler<'bankTrade'> = (s, a, ctx) => {
  const e = requireMain(s, a.player, 'trade');
  if (e) return e;
  if (a.give === a.get) return ruleError('BAD_TRADE', 'Pick a different resource to receive.');
  const rate = tradeRate(s, a.player, a.give);
  const pl = player(s, a.player);
  if (pl.resources[a.give] < rate)
    return ruleError('NOT_ENOUGH_CARDS', `You need ${rate} ${a.give} for this trade.`);
  if (s.bank[a.get] < 1) return ruleError('BANK_EMPTY', `The bank has no ${a.get} left.`);
  pl.resources[a.give] -= rate;
  s.bank[a.give] += rate;
  pl.resources[a.get] += 1;
  s.bank[a.get] -= 1;
  ctx.events.push({ type: 'BankTraded', player: a.player, give: a.give, giveCount: rate, get: a.get });
};

export function hasCards(have: ResourceCounts, need: ResourceCounts): boolean {
  return RESOURCES.every((r) => have[r] >= need[r]);
}

/** RULES §7.3 offer shape checks. */
export function offerError(
  s: GameState,
  p: PlayerId,
  give: ResourceCounts,
  get: ResourceCounts,
  to: PlayerId[],
  getAny = 0,
) {
  if (getAny > 0) {
    // "N for anything": the other side names their cards in a counter-offer
    if (getAny > 4) return ruleError('BAD_TRADE', 'Ask for at most 4 cards of anything.');
    if (totalCards(get) !== 0)
      return ruleError('BAD_TRADE', 'Ask for anything, or for named cards, not both.');
    if (totalCards(give) === 0)
      return ruleError('BAD_TRADE', 'Both sides of a trade must include at least one card.');
  } else if (totalCards(give) === 0 || totalCards(get) === 0) {
    return ruleError('BAD_TRADE', 'Both sides of a trade must include at least one card.');
  }
  if (RESOURCES.some((r) => give[r] > 0 && get[r] > 0)) {
    return ruleError('BAD_TRADE', "You can't trade a resource for the same resource.");
  }
  if (to.length === 0 || to.includes(p) || new Set(to).size !== to.length) {
    return ruleError('BAD_TRADE', 'Offer the trade to one or more other players.');
  }
  if (!hasCards(player(s, p).resources, give))
    return ruleError('NOT_ENOUGH_CARDS', "You don't have those cards.");
  return null;
}

export const proposeTrade: Handler<'proposeTrade'> = (s, a, ctx) => {
  const e = requireMain(s, a.player, 'trade');
  if (e) return e;
  const err = offerError(s, a.player, a.give, a.get, a.to, a.getAny ?? 0);
  if (err) return err;
  cancelOffer(s, ctx, 'replaced');
  const to = a.to.slice().sort((x, y) => x - y);
  s.tradeOffer = {
    from: a.player,
    give: { ...a.give },
    get: { ...a.get },
    to,
    ...(a.getAny ? { getAny: a.getAny } : {}),
    responses: Object.fromEntries(to.map((p) => [p, 'pending' as const])),
  };
  ctx.events.push({
    type: 'TradeProposed',
    player: a.player,
    give: { ...a.give },
    get: { ...a.get },
    to,
    ...(a.getAny ? { getAny: a.getAny } : {}),
  });
};

export const respondTrade: Handler<'respondTrade'> = (s, a, ctx) => {
  if (s.phase.kind !== 'main' || !s.tradeOffer)
    return ruleError('NO_TRADE_OFFER', 'There is no open trade offer.');
  if (!s.tradeOffer.to.includes(a.player))
    return ruleError('NOT_OFFERED_TO_YOU', 'That offer is not for you.');
  if (a.accept && s.tradeOffer.getAny)
    return ruleError(
      'BAD_TRADE',
      "They asked for anything: say which cards you'd give with a counter-offer.",
    );
  if (a.accept && !hasCards(player(s, a.player).resources, s.tradeOffer.get)) {
    return ruleError('NOT_ENOUGH_CARDS', "You don't have the cards they're asking for.");
  }
  s.tradeOffer.responses[a.player] = a.accept ? 'accepted' : 'declined';
  ctx.events.push({ type: 'TradeResponded', player: a.player, accept: a.accept });
};

export const confirmTrade: Handler<'confirmTrade'> = (s, a, ctx) => {
  const e = requireMain(s, a.player, 'trade');
  if (e) return e;
  const offer = s.tradeOffer;
  if (!offer) return ruleError('NO_TRADE_OFFER', 'There is no open trade offer.');
  if (offer.responses[a.with] !== 'accepted') {
    return ruleError('TRADE_NOT_ACCEPTED', 'That player has not accepted your offer.');
  }
  const me = player(s, a.player);
  const them = player(s, a.with);
  if (!hasCards(me.resources, offer.give) || !hasCards(them.resources, offer.get)) {
    return ruleError('NOT_ENOUGH_CARDS', 'One of you no longer has the cards for this trade.');
  }
  for (const r of RESOURCES) {
    me.resources[r] += offer.get[r] - offer.give[r];
    them.resources[r] += offer.give[r] - offer.get[r];
  }
  s.tradeOffer = null;
  ctx.events.push({ type: 'TradeCompleted', from: a.player, with: a.with, give: offer.give, get: offer.get });
};

/** RULES §7.3 counter-offers: an addressee answers with their own terms; they must hold what they'd give. */
export const counterTrade: Handler<'counterTrade'> = (s, a, ctx) => {
  const offer = s.tradeOffer;
  if (s.phase.kind !== 'main' || !offer) return ruleError('NO_TRADE_OFFER', 'There is no open trade offer.');
  if (!offer.to.includes(a.player)) return ruleError('NOT_OFFERED_TO_YOU', 'That offer is not for you.');
  const err = offerError(s, a.player, a.give, a.get, [offer.from]);
  if (err) return err;
  if (offer.getAny && totalCards(a.give) !== offer.getAny)
    return ruleError(
      'BAD_TRADE',
      `They asked for ${offer.getAny} card${offer.getAny > 1 ? 's' : ''} of anything.`,
    );
  offer.responses[a.player] = 'countered';
  offer.counters = { ...offer.counters, [a.player]: { give: { ...a.give }, get: { ...a.get } } };
  ctx.events.push({ type: 'TradeCountered', player: a.player, give: { ...a.give }, get: { ...a.get } });
};

export const acceptCounter: Handler<'acceptCounter'> = (s, a, ctx) => {
  const e = requireMain(s, a.player, 'trade');
  if (e) return e;
  const counter = s.tradeOffer?.counters?.[a.with];
  if (!s.tradeOffer || s.tradeOffer.responses[a.with] !== 'countered' || !counter) {
    return ruleError('NO_COUNTER_OFFER', "That player hasn't made a counter-offer.");
  }
  const me = player(s, a.player);
  const them = player(s, a.with);
  // The counter is in their terms: they give counter.give and get counter.get.
  if (!hasCards(me.resources, counter.get) || !hasCards(them.resources, counter.give)) {
    return ruleError('NOT_ENOUGH_CARDS', 'One of you no longer has the cards for this trade.');
  }
  for (const r of RESOURCES) {
    me.resources[r] += counter.give[r] - counter.get[r];
    them.resources[r] += counter.get[r] - counter.give[r];
  }
  s.tradeOffer = null;
  ctx.events.push({
    type: 'TradeCompleted',
    from: a.player,
    with: a.with,
    give: counter.get,
    get: counter.give,
  });
};

export const cancelTrade: Handler<'cancelTrade'> = (s, a, ctx) => {
  const e = requireMain(s, a.player, 'cancel a trade');
  if (e) return e;
  if (!s.tradeOffer) return ruleError('NO_TRADE_OFFER', 'There is no open trade offer.');
  s.tradeOffer = null;
  ctx.events.push({ type: 'TradeCancelled', reason: 'cancelled' });
};
