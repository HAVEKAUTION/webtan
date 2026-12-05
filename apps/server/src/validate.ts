/**
 * Shape checks for messages from clients (security pass 2026-12-01). The room and the engine check the rules;
 * this only makes sure every field has the type it claims, so "0", 1.5 or null never reach them.
 */
import type { ClientMessage } from '@webtan/protocol';
import { isBotLevel } from '@webtan/engine';

const isInt = (x: unknown, lo: number, hi: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const isPlainObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** Returns the message if it is well formed, otherwise null. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isPlainObject(m) || typeof m.t !== 'string') return null;
  switch (m.t) {
    case 'hello':
      return typeof m.clientId === 'string' &&
        typeof m.name === 'string' &&
        typeof m.protocol === 'number' &&
        (m.room === undefined || typeof m.room === 'string') &&
        (m.session === undefined || (typeof m.session === 'string' && m.session.length <= 100)) &&
        (m.platform === undefined || m.platform === 'discord' || m.platform === 'web') &&
        (m.phone === undefined || typeof m.phone === 'boolean') &&
        (m.device === undefined || (typeof m.device === 'string' && m.device.length <= 64))
        ? (m as ClientMessage)
        : null;
    case 'watch':
      return typeof m.protocol === 'number' &&
        typeof m.device === 'string' &&
        m.device.length <= 64 &&
        (m.where === 'discord' || m.where === 'web') &&
        typeof m.region === 'string' &&
        m.region.length <= 10 &&
        typeof m.visitor === 'string' &&
        m.visitor.length <= 40 &&
        (m.session === undefined || (typeof m.session === 'string' && m.session.length <= 100))
        ? (m as ClientMessage)
        : null;
    case 'here':
      return m.take === true ? (m as ClientMessage) : null;
    case 'chat':
      return isInt(m.phrase, 0, 99) ? (m as ClientMessage) : null;
    case 'emote':
      return isInt(m.emote, 0, 99) ? (m as ClientMessage) : null;
    case 'pause':
      return ['ask', 'yes', 'no', 'resume'].includes(m.do as string) ? (m as ClientMessage) : null;
    case 'sit':
      return isInt(m.seat, 0, 5) ? (m as ClientMessage) : null;
    case 'color':
      return isInt(m.color, 0, 31) ? (m as ClientMessage) : null;
    case 'setSeat':
      return isInt(m.seat, 0, 5) && (m.kind === 'human' || m.kind === 'bot') ? (m as ClientMessage) : null;
    case 'botLevel':
      return isInt(m.seat, 0, 5) && isBotLevel(m.level) ? (m as ClientMessage) : null;
    case 'remove':
      return typeof m.clientId === 'string' && m.clientId.length <= 64 ? (m as ClientMessage) : null;
    case 'options':
      return isPlainObject(m.options) ? (m as ClientMessage) : null;
    case 'action':
      return isPlainObject(m.action) && typeof m.action.type === 'string' && isInt(m.action.player, 0, 5)
        ? (m as ClientMessage)
        : null;
    case 'entropy':
      return typeof m.value === 'string' && /^[0-9a-zA-Z-]{8,64}$/.test(m.value)
        ? (m as ClientMessage)
        : null;
    case 'stand':
    case 'start':
    case 'backToLobby':
    case 'getLog':
    case 'back':
      return m as ClientMessage;
    default:
      return null;
  }
}
