/** The online table lobby: seats, options, invites and the table code. Split out of Menus.tsx (D270). */
import { isDiscord, openDiscordInvite } from '../discord/discord';
import { Suspense, useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { MenuBackdrop } from './Backdrop';
import { FairnessBadge, readCode } from './BoardCode';
import { IslandLook, MapPicker } from './MapPicker';
import { SetupShell } from './SetupShell';
import { RuleBadges } from './OpenTables';
import { RuleSetPicker } from './RuleSets';
import { RuleExtras } from './RuleExtras';
import { webglAvailable } from '../render/webgl';
import { mapSizeFor, type BotLevel, BOT_LEVEL_NAMES } from '@webtan/engine';
import type { NetSession } from '../session/net';
import { changedRules, mapName, pickRules, ruleBadges, type RoomOptions } from '@webtan/protocol';
import { BotIcon } from './icons';
import { colorById } from './theme';
import { account } from '../account/account';
import { friends } from '../account/friends';
import { PlayerCard, ReliabilityDot } from './profile/PlayerCard';
import { PlatformIcon } from './PlatformIcon';
import { Select } from './Select';
import { TurnTimerPicker } from './TurnTimerPicker';
import { BOT_LEVEL_CHOICES, ColorPicker } from './MenuParts';

export function Lobby({ session, onBack }: { session: NetSession; onBack: () => void }) {
  // someone's player card (D144), by friend code
  const [card, setCard] = useState<string | null>(null);
  // the host's board code box (D212): only a real board is sent to the table
  const [codeOn, setCodeOn] = useState(!!session.lobby?.options.mapCode);
  const [codeDraft, setCodeDraft] = useState(session.lobby?.options.mapCode ?? '');
  useSyncExternalStore(session.subscribe, () => session.lobby);
  useSyncExternalStore(session.subscribe, () => session.status);
  useSyncExternalStore(session.subscribe, () => session.lastError);
  const lobby = session.lobby;
  if (session.noRoom) {
    return (
      <div className="menu">
        <p>{session.noRoom}</p>
        <button onClick={onBack}>Back</button>
      </div>
    );
  }
  if (session.status !== 'open' || !lobby) {
    return (
      <div className="menu">
        <p>{session.status === 'closed' ? 'Lost connection to the server, retrying…' : 'Connecting…'}</p>
        <button onClick={onBack}>Back</button>
      </div>
    );
  }
  const me = session.me;
  const isHost = lobby.hostId === me;
  const mySeat = lobby.seats.findIndex((s) => s.kind === 'human' && s.clientId === me);
  const o = lobby.options;
  // only the first seat you could take is the big orange one
  const firstFree = lobby.seats.findIndex((s) => !s.clientId || (lobby.started && !s.connected));
  // a Quick play table (D273) uses the standard game and starts by itself: no settings, no Start button
  const setup = isHost && !lobby.started && !lobby.quick;
  const invite = (
    <>
      <div className="hint people">
        <span>{lobby.clients.filter((c) => c.connected).length} connected:</span>
        {lobby.clients
          .filter((c) => c.connected)
          .map((c) => (
            <span key={c.id} className="person">
              {c.name}
              {c.id === lobby.hostId && ' (host)'}
              {c.id === me && ' (you)'}
              {isHost && c.id !== me && (
                <button
                  className="link-button"
                  title={`Remove ${c.name} from this table. They won't be able to rejoin it.`}
                  onClick={() => session.remove(c.id)}
                >
                  Remove
                </button>
              )}
            </span>
          ))}
      </div>
      {lobby.code !== 'LAN' && !lobby.started && <InviteFriends table={lobby.code} />}
    </>
  );
  return (
    <div className="new-game-screen lobby-screen">
      {webglAvailable() && (
        <Suspense fallback={null}>
          {/* the island this table will play on: its type and size (audit 02: the lobby like New game) */}
          <MenuBackdrop
            biome={o.biome}
            size={mapSizeFor(o.playerCount, o.islandSize)}
            kind={o.mapKind}
            map={o.mapCode ? (readCode(o.mapCode).map ?? undefined) : undefined}
          />
        </Suspense>
      )}
      <div className="home-shade" />
      <div className="menu new-game">
        {card && <PlayerCard code={card} onClose={() => setCard(null)} />}
        <SetupShell
          title={lobby.started ? 'Table: game running' : 'Table'}
          badge={
            o.ranked && (
              <span
                className="ranked-badge"
                title="Rated game: every seat a signed-in person, standard rules"
              >
                Ranked
              </span>
            )
          }
          top={
            <>
              {o.ranked && (
                <p className="hint">
                  Ranked: everyone must be signed in and no seat can be a bot. Leaving or going AFK places you
                  last and gives a short ranked cooldown.
                </p>
              )}
              {lobby.quick && !lobby.started && (
                <QuickCountdown key={`${lobby.quick.startsInMs}`} ms={lobby.quick.startsInMs} />
              )}
              {lobby.code !== 'LAN' && <TableCode code={lobby.code} />}
            </>
          }
          tabs={
            setup
              ? [
                  {
                    id: 'players',
                    label: 'Players',
                    sub: `${o.playerCount} at the table`,
                    body: (
                      <>
                        <label>
                          Players{' '}
                          <Select
                            value={o.playerCount}
                            onChange={(e) => {
                              const n = Number(e.target.value) as RoomOptions['playerCount'];
                              // RULES §1.9 duel preset (still editable); leaving the duel restores the standard switches
                              session.setOptions(
                                n === 2
                                  ? {
                                      playerCount: 2,
                                      victoryPoints: 15,
                                      discardLimit: 9,
                                      friendlyRobber: true,
                                    }
                                  : o.playerCount === 2
                                    ? {
                                        playerCount: n,
                                        victoryPoints: 10,
                                        discardLimit: 7,
                                        friendlyRobber: false,
                                      }
                                    : { playerCount: n },
                              );
                            }}
                          >
                            <option value={2}>2 (duel: first to 15)</option>
                            <option value={3}>3</option>
                            <option value={4}>4</option>
                            <option value={5}>5 (large island)</option>
                            <option value={6}>6 (large island)</option>
                          </Select>
                        </label>
                        <label title="Ranked: every seat a signed-in person, standard rules, a turn timer. The server rates the result; leaving or going AFK places you last and gives a short ranked cooldown.">
                          Ranked{' '}
                          <Select
                            value={o.ranked ? 'yes' : 'no'}
                            onChange={(e) => session.setOptions({ ranked: e.target.value === 'yes' })}
                          >
                            <option value="no">No (casual)</option>
                            <option value="yes">Yes (rated, standard rules)</option>
                          </Select>
                        </label>
                        {!o.ranked && (
                          <label title="Public: your table shows in Multiplayer > Open tables while it waits, so anyone can join a free seat. Set seats to Person for them to sit in.">
                            Public table{' '}
                            <Select
                              value={o.listed ? 'yes' : 'no'}
                              onChange={(e) => session.setOptions({ listed: e.target.value === 'yes' })}
                            >
                              <option value="no">No (code only)</option>
                              <option value="yes">Yes (in Open tables)</option>
                            </Select>
                          </label>
                        )}
                        <div className="seat-grid">
                          {lobby.seats.map((s, i) => {
                            const profile = s.clientId
                              ? lobby.clients.find((c) => c.id === s.clientId)?.profile
                              : undefined;
                            return (
                              <div
                                key={i}
                                className={`seat-card ${s.kind === 'bot' ? 'bot' : 'human'} ${s.clientId === me ? 'mine' : ''}`}
                                style={{ '--pc': colorById(s.color) } as CSSProperties}
                              >
                                <div className="seat-card-top">
                                  <span className="seat-badge" aria-hidden>
                                    {s.kind === 'bot' ? <BotIcon /> : i + 1}
                                  </span>
                                  <span className="seat-name">
                                    {s.kind === 'bot' ? (
                                      s.name
                                    ) : !s.clientId ? (
                                      <span className="seat-open">Open seat</span>
                                    ) : profile ? (
                                      <button
                                        className="link-btn"
                                        title="See their player card"
                                        onClick={() => setCard(profile)}
                                      >
                                        {s.name}
                                      </button>
                                    ) : (
                                      s.name
                                    )}
                                  </span>
                                  {s.kind === 'human' && (
                                    <PlatformIcon platform={s.platform} phone={s.phone} />
                                  )}
                                  {s.kind === 'human' && s.clientId && (
                                    <ReliabilityDot
                                      r={lobby.clients.find((c) => c.id === s.clientId)?.reliability}
                                    />
                                  )}
                                  {s.clientId === me && <span className="seat-tag">you</span>}
                                  {s.clientId && s.clientId === lobby.hostId && (
                                    <span className="seat-tag">host</span>
                                  )}
                                  {s.kind === 'human' && s.clientId && !s.connected && (
                                    <span className="seat-tag off">offline</span>
                                  )}
                                </div>
                                {mySeat === i && !lobby.started && (
                                  <ColorPicker
                                    value={s.color}
                                    taken={lobby.seats.map((x) => x.color)}
                                    onPick={(c) => session.setColor(c)}
                                  />
                                )}
                                <div className="seat-actions">
                                  {mySeat !== i && (!s.clientId || (lobby.started && !s.connected)) && (
                                    <button
                                      className={mySeat < 0 && i === firstFree ? 'primary' : ''}
                                      onClick={() => session.sit(i)}
                                    >
                                      Sit here
                                    </button>
                                  )}
                                  {mySeat === i && !lobby.started && (
                                    <button onClick={() => session.stand()}>Stand up</button>
                                  )}
                                  {isHost &&
                                    !(lobby.quick && !lobby.started) &&
                                    s.kind === 'human' &&
                                    s.clientId !== me && (
                                      <button onClick={() => session.setSeat(i, 'bot')}>Make bot</button>
                                    )}
                                  {s.kind === 'bot' &&
                                    (isHost && !lobby.started && !o.ranked ? (
                                      <Select
                                        aria-label={`${s.name} difficulty`}
                                        value={s.level ?? o.botLevel}
                                        onChange={(e) => session.setBotLevel(i, e.target.value as BotLevel)}
                                      >
                                        {BOT_LEVEL_CHOICES.map((l) => (
                                          <option key={l} value={l}>
                                            {BOT_LEVEL_NAMES[l]}
                                          </option>
                                        ))}
                                      </Select>
                                    ) : (
                                      <small className="hint">{BOT_LEVEL_NAMES[s.level ?? o.botLevel]}</small>
                                    ))}
                                  {isHost && s.kind === 'bot' && !lobby.started && (
                                    <button onClick={() => session.setSeat(i, 'human')}>
                                      Open for a person
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {invite}
                      </>
                    ),
                  },
                  {
                    id: 'island',
                    label: 'Island',
                    sub: o.mapCode ? 'Board from a code' : mapName(o.mapKind),
                    body: (
                      <>
                        <MapPicker
                          kind={o.mapKind}
                          code={codeDraft}
                          useCode={codeOn}
                          onKind={(k) => session.setOptions({ mapKind: k })}
                          onCode={(c) => {
                            setCodeDraft(c);
                            // only a real board reaches the server; the box says what's wrong meanwhile
                            if (readCode(c).map) session.setOptions({ mapCode: c.trim() });
                          }}
                          onUseCode={(on) => {
                            setCodeOn(on);
                            if (!on && o.mapCode) session.setOptions({ mapCode: '' });
                          }}
                          players={o.playerCount}
                        />
                        {lobby.lastBoard && o.mapCode !== lobby.lastBoard && (
                          <button
                            className="same-board"
                            title="Play the island from your last game again, with these rules"
                            onClick={() => {
                              setCodeOn(true);
                              setCodeDraft(lobby.lastBoard!);
                              session.setOptions({ mapCode: lobby.lastBoard! });
                            }}
                          >
                            Same board again
                          </button>
                        )}
                        {!codeOn && !o.mapKind.startsWith('shelf:') && (
                          <IslandLook
                            biome={o.biome}
                            size={o.islandSize}
                            onBiome={(b) => session.setOptions({ biome: b })}
                            onSize={(v) => session.setOptions({ islandSize: v })}
                          />
                        )}
                      </>
                    ),
                  },
                  {
                    id: 'rules',
                    label: 'Rules',
                    sub: o.ranked
                      ? 'Ranked'
                      : changedRules(pickRules(o), o.playerCount)
                        ? `${changedRules(pickRules(o), o.playerCount)} changed`
                        : 'Standard',
                    body: (
                      <>
                        {!o.ranked && (
                          <RuleSetPicker
                            players={o.playerCount}
                            rules={pickRules(o)}
                            onApply={(r) => session.setOptions(r)}
                          />
                        )}
                        <details className="more-options">
                          <summary>More options</summary>
                          <label>
                            Points to win{' '}
                            <input
                              type="number"
                              min={3}
                              max={20}
                              value={o.victoryPoints}
                              onChange={(e) => session.setOptions({ victoryPoints: Number(e.target.value) })}
                            />
                          </label>
                          <label title="Balanced: every dice pair comes up once before any repeats too much, so totals follow the true odds closely (less luck)">
                            Dice{' '}
                            <Select
                              value={o.dice}
                              onChange={(e) =>
                                ((d: 'random' | 'balanced') => session.setOptions({ dice: d }))(
                                  e.target.value as 'random' | 'balanced',
                                )
                              }
                            >
                              <option value="random">Random</option>
                              <option value="balanced">Balanced (less luck)</option>
                            </Select>
                          </label>
                          <label title="Your group's house rule: whoever moves the robber collects that tile's resource every time it rolls, until someone moves it">
                            Robber{' '}
                            <Select
                              value={o.robberToll ? 'toll' : 'block'}
                              onChange={(e) =>
                                ((t: boolean) => session.setOptions({ robberToll: t }))(
                                  e.target.value === 'toll',
                                )
                              }
                            >
                              <option value="block">Blocks its tile (standard)</option>
                              <option value="toll">Collects a toll (house rule)</option>
                            </Select>
                          </label>
                          <label title="Friendly robber: the robber can't be moved next to anyone with 2 points or fewer, so new players get a fair start">
                            Protect players on 2 points or fewer{' '}
                            <Select
                              value={o.friendlyRobber ? 'yes' : 'no'}
                              onChange={(e) =>
                                ((t: boolean) => session.setOptions({ friendlyRobber: t }))(
                                  e.target.value === 'yes',
                                )
                              }
                            >
                              <option value="no">No</option>
                              <option value="yes">Yes (they can't be robbed)</option>
                            </Select>
                          </label>
                          <RuleExtras
                            value={o}
                            players={o.playerCount}
                            onChange={(v) => session.setOptions(v)}
                          />
                          <label title="Card tracker: everyone can open a panel showing what each player is probably holding, worked out from what the whole table saw">
                            Card tracker{' '}
                            <Select
                              value={(o.cardTracker ?? false) ? 'yes' : 'no'}
                              onChange={(e) => session.setOptions({ cardTracker: e.target.value === 'yes' })}
                            >
                              <option value="yes">On</option>
                              <option value="no">Off (keep count yourself)</option>
                            </Select>
                          </label>
                          <label title="How many cards of each kind the bank has left">
                            Bank cards left{' '}
                            <Select
                              value={(o.showBank ?? true) ? 'yes' : 'no'}
                              onChange={(e) => session.setOptions({ showBank: e.target.value === 'yes' })}
                            >
                              <option value="yes">Shown</option>
                              <option value="no">Hidden</option>
                            </Select>
                          </label>
                          <label title="On a 7, everyone holding more cards than this gives back half">
                            Discard on a 7 above{' '}
                            <Select
                              value={o.discardLimit}
                              onChange={(e) =>
                                session.setOptions({ discardLimit: Number(e.target.value) as 7 | 9 })
                              }
                            >
                              <option value={7}>7 cards (standard)</option>
                              <option value={9}>9 cards (duel)</option>
                            </Select>
                          </label>
                          <label>
                            Turn timer{' '}
                            <TurnTimerPicker
                              value={o.turnSeconds}
                              onChange={(turnSeconds) => session.setOptions({ turnSeconds })}
                            />
                          </label>
                          <label>
                            All bots{' '}
                            <Select
                              value={o.botLevel}
                              onChange={(e) => session.setOptions({ botLevel: e.target.value as BotLevel })}
                            >
                              {BOT_LEVEL_CHOICES.map((l) => (
                                <option key={l} value={l}>
                                  {BOT_LEVEL_NAMES[l]}
                                </option>
                              ))}
                            </Select>
                          </label>
                          <label>
                            Bot speed{' '}
                            <Select
                              value={o.botDelayMs}
                              onChange={(e) => session.setOptions({ botDelayMs: Number(e.target.value) })}
                            >
                              <option value={1500}>Slow</option>
                              <option value={900}>Normal</option>
                              <option value={350}>Fast</option>
                              <option value={60}>Instant</option>
                            </Select>
                          </label>
                        </details>
                      </>
                    ),
                  },
                ]
              : [
                  {
                    id: 'table',
                    label: 'Table',
                    body: (
                      <>
                        <div className="seat-grid">
                          {lobby.seats.map((s, i) => {
                            const profile = s.clientId
                              ? lobby.clients.find((c) => c.id === s.clientId)?.profile
                              : undefined;
                            return (
                              <div
                                key={i}
                                className={`seat-card ${s.kind === 'bot' ? 'bot' : 'human'} ${s.clientId === me ? 'mine' : ''}`}
                                style={{ '--pc': colorById(s.color) } as CSSProperties}
                              >
                                <div className="seat-card-top">
                                  <span className="seat-badge" aria-hidden>
                                    {s.kind === 'bot' ? <BotIcon /> : i + 1}
                                  </span>
                                  <span className="seat-name">
                                    {s.kind === 'bot' ? (
                                      s.name
                                    ) : !s.clientId ? (
                                      <span className="seat-open">Open seat</span>
                                    ) : profile ? (
                                      <button
                                        className="link-btn"
                                        title="See their player card"
                                        onClick={() => setCard(profile)}
                                      >
                                        {s.name}
                                      </button>
                                    ) : (
                                      s.name
                                    )}
                                  </span>
                                  {s.kind === 'human' && (
                                    <PlatformIcon platform={s.platform} phone={s.phone} />
                                  )}
                                  {s.kind === 'human' && s.clientId && (
                                    <ReliabilityDot
                                      r={lobby.clients.find((c) => c.id === s.clientId)?.reliability}
                                    />
                                  )}
                                  {s.clientId === me && <span className="seat-tag">you</span>}
                                  {s.clientId && s.clientId === lobby.hostId && (
                                    <span className="seat-tag">host</span>
                                  )}
                                  {s.kind === 'human' && s.clientId && !s.connected && (
                                    <span className="seat-tag off">offline</span>
                                  )}
                                </div>
                                {mySeat === i && !lobby.started && (
                                  <ColorPicker
                                    value={s.color}
                                    taken={lobby.seats.map((x) => x.color)}
                                    onPick={(c) => session.setColor(c)}
                                  />
                                )}
                                <div className="seat-actions">
                                  {mySeat !== i && (!s.clientId || (lobby.started && !s.connected)) && (
                                    <button
                                      className={mySeat < 0 && i === firstFree ? 'primary' : ''}
                                      onClick={() => session.sit(i)}
                                    >
                                      Sit here
                                    </button>
                                  )}
                                  {mySeat === i && !lobby.started && (
                                    <button onClick={() => session.stand()}>Stand up</button>
                                  )}
                                  {isHost &&
                                    !(lobby.quick && !lobby.started) &&
                                    s.kind === 'human' &&
                                    s.clientId !== me && (
                                      <button onClick={() => session.setSeat(i, 'bot')}>Make bot</button>
                                    )}
                                  {s.kind === 'bot' &&
                                    (isHost && !lobby.started && !o.ranked ? (
                                      <Select
                                        aria-label={`${s.name} difficulty`}
                                        value={s.level ?? o.botLevel}
                                        onChange={(e) => session.setBotLevel(i, e.target.value as BotLevel)}
                                      >
                                        {BOT_LEVEL_CHOICES.map((l) => (
                                          <option key={l} value={l}>
                                            {BOT_LEVEL_NAMES[l]}
                                          </option>
                                        ))}
                                      </Select>
                                    ) : (
                                      <small className="hint">{BOT_LEVEL_NAMES[s.level ?? o.botLevel]}</small>
                                    ))}
                                  {isHost && s.kind === 'bot' && !lobby.started && (
                                    <button onClick={() => session.setSeat(i, 'human')}>
                                      Open for a person
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {invite}
                        <p>
                          {lobby.started
                            ? 'The game is running. Take a free seat to join it.'
                            : `Waiting for the host to start… (${o.playerCount} players)`}
                        </p>
                        <RuleBadges badges={ruleBadges(o)} />
                        {o.mapCode && readCode(o.mapCode).map && (
                          <FairnessBadge map={readCode(o.mapCode).map!} players={o.playerCount} />
                        )}
                      </>
                    ),
                  },
                ]
          }
          summary={
            <>
              {lobby.seats.filter((x) => x.clientId).length} of {o.playerCount} seats taken
              {session.lastError && <span className="error"> {session.lastError.message}</span>}
            </>
          }
          actions={
            <>
              {setup && (
                <button className="primary lobby-start" onClick={() => session.start()}>
                  Start game
                </button>
              )}
              {isHost && lobby.started && (
                <button onClick={() => session.backToLobby()}>End this game and set up a new one</button>
              )}
              <button onClick={onBack}>Leave</button>
            </>
          }
        />
      </div>
    </div>
  );
}

/** The join code, big and easy to read out, with a copy button (friends type it on the Online screen). */
/** Online friends you can invite to this table (signed-in players only; account/friends.ts). */
export function InviteFriends({ table }: { table: string }) {
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  const [sent, setSent] = useState<Record<string, 'sent' | string>>({});
  // Always shown (owner 2026-12-02 never saw it when nobody was online): Discord's own invite inside Discord,
  // the friends list when signed in, and the table code for anyone else.
  const here = signedIn ? list.friends.filter((f) => f.online && f.table !== table) : [];
  return (
    <div className="menu-card invite-friends">
      <b>Invite friends</b>
      {isDiscord() && (
        <button className="primary" onClick={() => void openDiscordInvite()}>
          Invite from Discord
        </button>
      )}
      <p className="hint">
        Anyone can join with the table code <b>{table}</b>: in a browser at {location.host}, or in Discord
        (Online, Join with code).
      </p>
      {signedIn && !here.length && <p className="hint">None of your friends are online right now.</p>}
      {!signedIn && (
        <p className="hint">Sign in (Profile, Account) to invite friends from your friends list.</p>
      )}
      <ul className="fr-list">
        {here.map((f) => (
          <li key={f.friendCode} className="online">
            <span className="fr-dot" aria-hidden />
            <span className="fr-name">{f.name}</span>
            {sent[f.friendCode] === 'sent' ? (
              <span className="fr-where">Invited</span>
            ) : (
              <button
                onClick={() =>
                  friends.act('invite', f.friendCode, table).then(
                    () => setSent((s) => ({ ...s, [f.friendCode]: 'sent' })),
                    (e: unknown) =>
                      setSent((s) => ({ ...s, [f.friendCode]: e instanceof Error ? e.message : 'Failed' })),
                  )
                }
              >
                {sent[f.friendCode] ?? 'Invite'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TableCode({ code }: { code: string }) {
  const [copied, setCopied] = useState<'no' | 'copied' | 'failed'>('no');
  return (
    <div className="table-code">
      <span>Table code</span>
      <b>{code}</b>
      <button
        onClick={() => {
          // the clipboard is missing on plain-http LAN addresses, and may be refused: say so
          if (!navigator.clipboard) return setCopied('failed');
          navigator.clipboard.writeText(code).then(
            () => setCopied('copied'),
            () => setCopied('failed'),
          );
        }}
      >
        {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Copy blocked: read it out' : 'Copy'}
      </button>
      <small>Friends open Online, choose Join with code, and type this.</small>
    </div>
  );
}

/** Island size (owner wishlist "pick island size"): automatic, or either island for any number of players. */

/** Quick play (D273): when the server starts this table, counted down here from the last lobby message. */
function QuickCountdown({ ms }: { ms: number | null }) {
  // a new lobby message remounts this (key), so the deadline is set once from it
  const [deadline] = useState(() => (ms === null ? null : Date.now() + ms));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [deadline]);
  const left = deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
  return (
    <p className="hint quick-countdown" role="status">
      <b>Quick play.</b>{' '}
      {left === null
        ? 'The countdown starts when someone sits down.'
        : left > 0
          ? `The game starts in ${left} s. Bots take any empty seats then.`
          : 'Starting...'}{' '}
      Invite friends to fill the seats with people.
    </p>
  );
}
