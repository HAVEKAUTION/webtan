import { describe, expect, it } from 'vitest';
import { parseClientMessage } from './validate';

describe('client message shapes (security pass)', () => {
  it('accepts well-formed messages', () => {
    expect(parseClientMessage('{"t":"sit","seat":2}')).toEqual({ t: 'sit', seat: 2 });
    expect(parseClientMessage('{"t":"action","action":{"type":"rollDice","player":0}}')).not.toBeNull();
    expect(
      parseClientMessage('{"t":"hello","clientId":"abcdefgh","name":"Sam","protocol":3,"room":"new"}'),
    ).not.toBeNull();
  });

  it.each([
    'not json',
    'null',
    '[]',
    '{"t":"sit","seat":"0"}',
    '{"t":"sit","seat":1.5}',
    '{"t":"sit","seat":-1}',
    '{"t":"color","color":"red"}',
    '{"t":"setSeat","seat":1,"kind":"god"}',
    '{"t":"options","options":"x"}',
    '{"t":"action","action":null}',
    '{"t":"action","action":{"type":"rollDice","player":"0"}}',
    '{"t":"hello","clientId":5,"name":"x","protocol":3}',
    '{"t":"__proto__"}',
  ])('refuses %s', (raw) => {
    expect(parseClientMessage(raw)).toBeNull();
  });
});

describe('cross-play hello (D155)', () => {
  it('accepts a known platform and refuses anything else', () => {
    const hello = (extra: string) =>
      parseClientMessage(`{"t":"hello","clientId":"abcdefgh","name":"Sam","protocol":3${extra}}`);
    expect(hello(',"platform":"discord","phone":true')).not.toBeNull();
    expect(hello(',"platform":"web"')).not.toBeNull();
    expect(hello(',"platform":"<script>"')).toBeNull();
    expect(hello(',"phone":"yes"')).toBeNull();
  });
});

describe('quick chat messages (D169)', () => {
  it('only a phrase number, never text', () => {
    expect(parseClientMessage('{"t":"chat","phrase":3}')).not.toBeNull();
    expect(parseClientMessage('{"t":"chat","phrase":"hello"}')).toBeNull();
    expect(parseClientMessage('{"t":"chat","text":"anything"}')).toBeNull();
  });
});
