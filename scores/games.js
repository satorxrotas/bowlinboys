// Every game the Bowlin' Boys have bowled. Add new weeks at the bottom.
// One line per player, ten frames separated by spaces, just like the paper sheet:
//   X strike    / spare    - miss    e.g. "9/ -/ X 9- 44 8- 81 X 8- 6/7"
// Totals, standings, strikes and spares are all worked out from the frames.
// An unfinished game can simply stop early; it is shown but left out of the averages.
// Everyone in the league, so players who haven't bowled yet can still set up a profile
export const roster = ['Joe', 'Coop', 'Matt', 'Max', 'Sadie', 'Bill'];

export const weeks = [
  {
    season: 1,
    week: 'III',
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
