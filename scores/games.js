// Every game the Bowlin' Boys have bowled, oldest week first.
// One line per player, ten frames separated by spaces, just like the paper sheet:
//   X strike    / spare    - miss    e.g. "9/ -/ X 9- 44 8- 81 X 8- 6/7"
// Totals, standings, strikes and spares are all worked out from the frames.
// An unfinished game can simply stop early; it is shown but left out of the averages.
// Everyone in the league, so players who haven't bowled yet can still set up a profile
export const roster = ['Joe', 'Coop', 'Matt', 'Max', 'Sadie', 'Bill'];

// Where most weeks are played. A week bowled somewhere else gets its own:  place: { name: '...', city: '...' }
export const HOME = { name: 'Bryant Lake Bowl', city: 'Minneapolis, MN' };

// Canceled weeks. They stay on the lists, crossed out, and can't be opened.
export const canceled = [{ week: 'II', season: 1 }];

// After adding a week, run: node tools/make-news.mjs   (it prepares the message board posts and notifications)
export const weeks = [
  {
    season: 1,
    week: 'I',
    place: HOME,
    games: [
      {
        Max: '6/ 8- 7- 81 4/ 8- 8- 6- 6- -7',
        // First ball of frame 1 is faded on the sheet; 3 is a best guess (no effect on the score)
        Joe: '3/ -/ 63 8/ 9/ 7- 8- 9/ X 41',
        Coop: 'X 5- -7 -8 9- 7/ -9 7/ 4- -9',
      },
      {
        Max: '9- 43 9/ 71 9- 71 8- 8/ 7- 71',
        Joe: 'X 4/ 1/ 9/ 81 4/ 9- 9/ X 81',
        Coop: '7- X 34 36 X 9/ X X 63 5/1',
      },
      {
        Max: 'X 71 9/ 9- 6/ 9- 7- 81 8- 72',
        Joe: '3/ X 8- X 9- 4/ 81 35 9- 7/9',
        Coop: '4- 1/ X X 6/ 54 X 7/ 6/ 8/9',
      },
      {
        Max: '8/ 81 7/ 7- 9/ 54 42 X 9/ 35',
        Joe: '63 9- 9- 9- X 7- X 72 X 9-',
        Coop: '6- 53 X 72 9/ -/ -8 X 8- 5/8',
      },
    ],
  },
  {
    season: 1,
    week: 'III',
    place: HOME,
    games: [
      {
        Joe: '9/ -/ X 9- 44 8- 81 X 8- 6/7',
        Coop: '71 8- 7- 62 X 9/ 6/ 62 34 X9/',
        Max: '44 8- -9 6- 71 43 5/ 8/ 17 8-',
        Sadie: '6- 1- -- -- -- 4-',
        Matt: '7/ X 9- 52 X 9/ 9/ 71 54 13',
      },
      {
        // Paper sheet says 112: frame 9 was added as 7 instead of 17 (spare + 7)
        Matt: '9- 8/ 9/ 6/ 8- -3 -7 3/ 8/ 7-',
        Joe: '8- 4/ 8/ 72 8/ 8- X 8- 9/ X9-',
        Coop: '31 X 7- 6- 81 9- 53 7- X X17',
        Max: '72 9- 9/ 8/ 9/ 62 63 9/ 7/ 3/X',
      },
      {
        Joe: '9- 9- 53 6- 9/ 9/ 8- 62 7/ 51',
        Coop: 'X X 72 9- X 8/ 8/ 35 63 6/7',
        Max: '61 36 81 X 8/ 72 81 9- 6- 43',
        Matt: '5/ 63 17 -9 8- 6/ 15 7- 9- 8-',
      },
    ],
  },
];
