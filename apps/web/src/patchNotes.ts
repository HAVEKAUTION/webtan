/**
 * Patch notes shown in Settings > What's new (owner 2026-12-04). Newest first, in players' words, a few lines each.
 * Add an entry with every release players will notice; DECISIONS.md keeps the technical side.
 */
export interface PatchNote {
  date: string;
  title: string;
  items: string[];
}

export const PATCH_NOTES: PatchNote[] = [
  {
    date: '2026-12-05',
    title: 'A new home for Webtan',
    items: [
      'Webtan now runs on Cloudflare instead of a home computer, so it stays up and is quicker to reach from anywhere.',
      'Sign in with Discord works on the new address, in the browser and in voice channels.',
      'Rewards you have already looked at stay looked at, in Discord and on every device: no more New rewards unlocked every time you sign in. The same goes for the News marker, the first-game offer and tips switched off.',
      'Coming back to Webtan loads much faster, because your browser keeps the game files.',
      'More people can play in Discord at the same time.',
      'Your account plays in one place at a time. Open Webtan in a second window or in Discord and it asks whether to play there instead; the other one stops, so nothing gets mixed up.',
      'Your recent matches now stay with your account: sign in anywhere, in the browser or in Discord, and your last 5 games are there to watch again.',
      'Fixed: a tile or two could stay oddly bright after quick rolls one after another. Every tile now always fades back to its own colour.',
      'Signed in, your islands from the Map workshop and your saved rule sets now follow you to every device and into Discord.',
      'The Road, Settlement and City buttons now show how many of each piece you have left, and so does the building costs card.',
      'The Solo menu is shorter: watch your games back from Profile, Matches.',
      'New Map workshop on the main menu: this week maps (the ranked map, the cup map and the players favourite), players maps, the map shelf, your own islands and the island builder, all in one place, each ready to play.',
      'Dropdown lists open in the game style instead of the browser plain list.',
      'Set any turn timer you like: pick Custom and type a time in seconds or minutes, from 15 seconds to 30 minutes.',
      'Games use far less data: online games are about 98% smaller over the network, which helps on phones.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'Quicker start in Discord',
    items: [
      'Opening Webtan in a Discord voice channel shows the menu straight away: no more waiting on a joining screen.',
      'Solo works in Discord from the first second. Discord sign-in finishes in the background, and Multiplayer opens when it is done.',
      'Multiplayer is no longer opened for you; Play with this channel is the first button inside it.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'The Webtan Discord server',
    items: [
      'Webtan has its own Discord server, with a bot that files bug reports (/bug), shows how they are going (/status) and shows your Webtan card (/profile).',
      'If you report a bug with /bug, the bot messages you when it is fixed.',
      'Settings > Help has Join our Discord and Known issues buttons. Signed in with a passkey? Profile > Account > Link your Discord joins your Discord to your account.',
      'The Privacy page now covers the bot, and bug reports are deleted from the server 14 days after their last change.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'A shorter game menu',
    items: [
      'The game menu opens short: Settings and the bug report tools fold away, and Leave game is always in view.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'A friendlier main menu',
    items: [
      'The main menu buttons have pictures now.',
      'Empty Statistics, Matches and Friends tabs in your profile explain what will appear there, with a button to get started.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'Watch your XP climb',
    items: [
      'At the end of a game your XP bar fills up from where you were to where you are now, with a pop when you reach a new level.',
      'The boxes inside menus (the ranked map, open tables, your stats) share one tidy parchment look.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'A new coat of paint',
    items: [
      'Every tab bar in the game now looks the same: the open tab is a raised gold chip.',
      'Sliders have a brass knob, tick boxes are on/off switches, and dropdowns match the parchment.',
      'Buttons are chunkier and press in when you tap them.',
      'Achievements you have not earned yet look like parchment waiting to be filled, not greyed out.',
      'On phones, the end-of-game buttons sit in two columns so you can see the results.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'A clearer board',
    items: [
      'Settlements, cities and roads are drawn much bigger, so you can tell them apart at a glance.',
      'Your cards are bigger on computers, and the count sits inside the card instead of covering the next one.',
      'New dice with a little depth, and the total of the roll beside them.',
      'Buttons you cannot use right now keep their wood look and only the picture fades.',
      'The desert has dunes, a cactus and old bones; the hills have rolling mounds and a smoking brick kiln.',
      'White, yellow and lime pieces have a stronger outline so they stand out on the mountains.',
      'Bigger building costs card on computers.',
      'On phones the toolbar folds into a Tools button, so the island is about a fifth bigger.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'Proper ships and invites you can see',
    items: [
      'The trading ships are rebuilt: a curved hull in the ship colour, a deck with rails, a cabin with lit windows, rigging and a crow nest.',
      'Ships sail like boats now: always bow first, turning in wide arcs and leaning into the turn, slowing to come alongside a harbour.',
      'Jimbob has a proper short buzz cut.',
      'When a friend invites you, a card pops up on the main screen with Join right on it. Invites also show at the top of every Multiplayer tab.',
      'Menus and windows sit in wooden plank frames with brass bolts.',
      'New game is a table setup: a card for each player and a preview of your island behind it.',
      'Twelve player colours, now with yellow, green, teal, brown and lime.',
      'The robber is a hooded bandit with a loot sack, not a plain pawn.',
      'Richer tile colours on the 3D board: golden wheat and deep green forests, as painted.',
      'The flat 2D board has the new bandit robber too.',
      'Six new emotes to earn: an islander for each kind of island (Farmer, Shepherd, Lumberjack, Miner, Brickmaker) and the desert Nomad for winning on all five.',
      'Emotes move now: the axe chops, the dice tumble, the sheep bounce.',
      'New Emotes tab in your profile: build a deck of 8 emotes to use in games from your collection. Every emote, calling card, emblem and title now has a rarity: Common, Rare, Epic or Legendary.',
      'Profile themes: seven backgrounds for your profile and player card, from Midnight sea to the drifting Aurora. Pick one in Profile, Showcase.',
      'Your name on your profile sits on its own wooden plate.',
      'On phones, menu panels open as a full page with a Back button; on big screens the menu is larger.',
      'The online table is set up like a new game: your island behind it and a card for each seat.',
      'On phones the island no longer hides under the buttons on the left.',
      'Privacy, Terms, Fair play and Credits now have their own web pages too, at /privacy, /terms, /fair-play and /credits.',
      'A proper app icon when you add Webtan to your home screen, and a picture of the island when you share the link.',
      'The game downloads about four times less on your first visit, so it opens faster on phones and in Discord.',
      'Phones stay cooler in long games: the board draws fewer frames while nothing is happening, and full speed returns as soon as you touch it.',
      'The sheep emotes are redrawn to look like real sheep: a long black face, ears out to the sides and a woolly fringe.',
      'Board codes: copy the code of any board from the game menu or the win screen, then pick Map, From a board code to play that exact island again, alone or with friends.',
      'Every board now gets a fairness rating (Fair, A little uneven or Wild) with the reasons, in the game menu and for board codes.',
      'New map: Random (resources spread out), where tiles of the same kind never sit together.',
      'Open tables and lobbies show each table rules at a glance, and after an online game the host can pick Same board again.',
      'The Map shelf: ten named islands to pick from the Map list, from the small Fishers Isle to the Great Lagoon for six. Fresh tiles every game.',
      'Map workshop (Solo menu): paint your own island, see how fair it is, try it against bots and share its code. Saved islands show up in the Map list.',
      'Rule sets: pick Standard, Quick game, Friendly, Competitive or Long game in one go, or save your own house rules.',
      'Ranked now plays a featured map that changes every fortnight. See this fortnight in Online, Ranked.',
      'The weekly cup (Online, Cup): a new cup every week with its own map and rules. Play a run of matches, up to 5 wins or 3 losses, and earn the Cup finalist title or the Golden cup card.',
      'New house rules in More options: 2 and 12 pay together, starting resources from both settlements, and your own development card deck.',
      'Duels can let players bid for the first seat: the higher bid goes first but needs that many more points to win.',
      'Players maps: publish your workshop islands for everyone from level 3, like the ones you enjoy, and play the most liked from the map picker.',
      'New game and the table screen are centred and split into Players, Island and Rules, with island cards that show each shape.',
      'The Weekly cup tab is easier to read: your run as marks, the rewards as tiles, and less text.',
      'The dice panel shows the last rolls in order, in the colour of whoever rolled them.',
      'A new Stats tab when a game ends: best harvest, master builder, biggest thief and every players numbers.',
      'Ranked and the weekly cup open after 3 finished online games.',
      'How to play has a page for players who already know the classic board game.',
      'Player cards show how often someone finishes their online games, and lobbies show it as a dot.',
      'Quicker turns: Roll for me in Settings, End turn glows when nothing is left to do, and Again in the Trade menu repeats your last bank trade.',
      'Settlements, cities and roads are bigger on the board, so you can tell whose is whose at a glance.',
    ],
  },
  {
    date: '2026-12-05',
    title: 'Bots for every level',
    items: [
      'A new, gentle Easy bot for learning the game. The old bots moved up one step: Normal, Hard and the new Expert.',
      'Tidier screens: cleaner Settings sliders, the Settings tabs on one row (the What is new tab is now News), full player names and a clearer chat button on phones.',
      'Each bot can have its own difficulty: in a solo game pick it in the seat list; at an online table the host picks it next to each bot.',
    ],
  },
  {
    date: '2026-12-04',
    title: 'Chat, emotes and a tidier table',
    items: [
      'Multiplayer has three tabs: Casual, Ranked and Friends. When a friend invites you, the invite shows on their own row with a Join button.',
      'Quick chat and emotes in every game, solo included: tap the bubble on your own banner. What anyone says comes out of their banner.',
      'Twelve emotes starring the island sheep; five are earned by playing. New phrases to answer "Anyone have...?" and some friendly banter.',
      'A lighter toolbar: dice stats are a tab in the game log, sound and How to play are in the game menu, blocking offers is on the offer card and in the game menu.',
      'Look at the board while making a trade, then bring the trade back as you left it.',
      'Finishing the guided first game earns the First chart calling card.',
      'Music is now about 70% smaller to download, with the same seamless loop.',
      'Quieter waves and softer wind. Settings now has tabs.',
      "The numbers on the board and the harbour signs use the game's own lettering.",
    ],
  },
  {
    date: '2026-12-03',
    title: 'Interface size and seamless music',
    items: [
      'Settings has an Interface size slider, and big screens get a bigger interface on their own.',
      'Music flows from its end back to its start with no gap.',
      'New lettering throughout, and Settings holds the Credits, Privacy, Fair play and Terms pages.',
      'A marker on your profile button when there is something to collect.',
    ],
  },
];
