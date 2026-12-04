/**
 * The bot's slash commands (BETA.md 4b, D237), registered in the Webtan server by `pnpm discord-setup`. Discord
 * sends each use to /api/discord/interactions (interactions.ts).
 */
import { BUG_STATUSES } from '../bugReports';
import { P } from './rest';

export const COMMANDS = [
  { name: 'bug', description: 'Report a bug in Webtan', type: 1 },
  {
    name: 'status',
    description: 'How a bug report is going',
    type: 1,
    options: [{ type: 3, name: 'report', description: 'The report number, e.g. 3f9a0c12be', required: true }],
  },
  { name: 'profile', description: 'Your Webtan card: level, games and rating', type: 1 },
  {
    name: 'link',
    description: 'Join your Discord to your Webtan account (get the code in Profile > Account)',
    type: 1,
    options: [{ type: 3, name: 'code', description: 'The six-letter code from the game', required: true }],
  },
  {
    name: 'mark',
    description: 'Team: move a bug report along',
    type: 1,
    default_member_permissions: String(P.MANAGE_MESSAGES),
    options: [
      { type: 3, name: 'report', description: 'The report number', required: true },
      {
        type: 3,
        name: 'status',
        description: 'Where it is now',
        required: true,
        choices: BUG_STATUSES.filter((s) => s !== 'new').map((s) => ({ name: s, value: s })),
      },
    ],
  },
];
