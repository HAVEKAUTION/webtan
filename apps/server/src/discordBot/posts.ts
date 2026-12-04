/**
 * The posts the bot keeps in the read-only channels (docs/DISCORD_SERVER.md sections 2 and 6, launch-kit). Running
 * `pnpm discord-setup` again edits them in place, so change the words here. Discord allows 2000 characters a post.
 */
import { PUBLIC_SITE } from '../site';

export const SITE = PUBLIC_SITE;

export interface PostPlan {
  key: string;
  channel: string;
  content: string;
  /** A picture from launch-kit/, attached the first time only. */
  image?: string;
  pin?: boolean;
}

const welcome = `# Welcome to Webtan!

Webtan is a free island game for 2 to 6 players: roll, gather, trade and build, and be the first to 10 points.
Play it right here as an Activity in any voice channel, or in your browser at ${SITE}

**Play:** join <#table1>, press the Activities (rocket) button and pick Webtan. Looking for players? Post your table code in <#lfg>.
**Found a bug?** Use Report a bug in the game (it sends us the game's record), or post in <#bugReports>.
**Got an idea?** Post it in <#ideas> and vote with a thumbs-up on the ones you like.
**Stuck?** <#howToPlay>, <#faq>, then <#help>.

Please read <#rules> first. Have fun out there.`;

const rules = `# Server rules

Be good company: it's a game for friends.

**1. Follow Discord's rules.** Discord's Terms of Service and Community Guidelines apply here. You must be 13 or older to use Discord (and this server).
**2. Be kind.** No harassment, hate, slurs, threats, or bullying. Disagree about ideas, not people.
**3. Keep it clean.** No sexual, violent or shocking content. No spam, scams or self-promotion.
**4. Keep it private.** Don't share anyone's personal details, including your own address or phone number.
**5. Play fair.** No cheating, no exploiting bugs, no teaming in ranked. Found a cheat or a security problem? Message a Team member privately instead of posting it. It earns Bug Hunter.
**6. Right place, right post.** Bugs in <#bugReports>, ideas in <#ideas>, help in <#help>.
**7. English in public channels** so the team can moderate.
**8. The Team's call is final.** Breaking the rules means a warning, then a timeout, then a ban. Serious breaches (threats, sexual content involving minors, doxxing) mean an immediate ban and a report to Discord.

Something wrong? Use Discord's Report button, or message a Team member.
The game's own Fair play, Terms and Privacy: ${SITE}/fair-play, ${SITE}/terms, ${SITE}/privacy`;

const howToPlay = `# How to play

**In Discord:** join a voice channel (<#table1>, <#table2>, <#table3>), press the Activities (rocket) button and pick Webtan. Everyone in the channel sits at the same table with "Play with this channel".
**In a browser:** ${SITE}. On iPhone, Share > Add to Home Screen and it opens like an app.
**New to it?** The main menu offers a guided first game against two bots. It teaches everything as you play.

**Things to try**
1. A guided first game, then a solo game against bots.
2. A game with friends: Multiplayer > Casual > Create a table, and share the code in <#lfg>.
3. Quick chat and emotes: the bubble on your own banner. Build your emote deck in Profile > Emotes.
4. Ranked, once you have signed in and finished three games: Multiplayer > Ranked.
5. The weekly Cup, the map shelf and the map workshop.

**Your slash commands here:** \`/bug\` to report a bug, \`/status\` to check one, \`/profile\` for your Webtan card, \`/link\` to join your Discord to a Webtan account made with a passkey (get the code in Profile > Account).`;

const faq = `# FAQ

**How do I keep my progress on another device?** Sign in: Profile > Account. Sign in with Discord on the website and inside Discord and it's the same account everywhere.
**My save is gone.** Solo games live in the browser you played in. Clearing the browser's data clears them. Signed-in progress is kept on the server.
**The board is blank or black.** Webtan needs WebGL. Turn on hardware acceleration in your browser (or in Discord: Settings > Advanced) and reload. Still blank? Press 2D on the right side of the board.
**How does ranked work?** Sign in and finish three games. Multiplayer > Ranked puts you at a table with players near your rating.
**Is anything for sale?** No. Everything is earned by playing, and cosmetics never change the game.
**I found a bug.** Settings > Help > Report a bug in the game, or \`/bug\` here.`;

const knownIssues = `# Known issues

*Updated by the team. No need to report these again.*

Nothing listed yet. Found something? <#bugReports>`;

const roadmap = `# What's next

1. **The closed beta:** find what's broken or confusing, fix it fast.
2. **Music:** new tracks for each kind of island, and a music player with tracks to unlock.
3. **Public release:** Webtan verified by Discord, so anyone can start it in a voice channel.
4. **After release:** seasons, a campaign, new islands and the map workshop opened up.

Ideas move here from <#ideas> when we plan them.`;

const betaInfo = `# Beta: what to test

Play on whatever you normally use, and on a phone if you can: phones are where most layout problems hide.
Report everything with Report a bug in the game (it carries the game record), or \`/bug\` here.
You'll get a message from this bot when a bug you reported is fixed.

**Rewards:** everyone who plays in the closed beta gets the Founding Tester card, emblem and the Gilded profile theme. A report that leads to a fix earns Bug Hunter.`;

export const POSTS: PostPlan[] = [
  { key: 'welcome', channel: 'welcome', content: welcome, image: 'discord/server-banner-960x540.jpg' },
  { key: 'rules', channel: 'rules', content: rules },
  { key: 'howToPlay', channel: 'howToPlay', content: howToPlay },
  { key: 'faq', channel: 'faq', content: faq },
  { key: 'knownIssues', channel: 'knownIssues', content: knownIssues, pin: true },
  { key: 'roadmap', channel: 'roadmap', content: roadmap },
  { key: 'betaInfo', channel: 'betaInfo', content: betaInfo, pin: true },
];

/** `<#key>` placeholders become real channel mentions once the channels exist. */
export const fillChannels = (text: string, ids: Record<string, string>) =>
  text.replace(/<#(\w+)>/g, (m, key: string) => (ids[key] ? `<#${ids[key]}>` : `#${key}`));
