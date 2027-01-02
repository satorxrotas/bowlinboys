# Adding a week of scores

Players send photos of the paper sheet from "Upload Scores". The Google script saves them in Google Drive,
in the folder `Score sheets` inside `Bowlin' Boys`, named like:

    Week IV, Season 1 - 1 of 2 - Bryant Lake Bowl, Minneapolis, MN - from Coop - 2027-01-08 21.14.jpg

1. **Read the sheet.** Work out every frame for every player and game. Notation, ten frames split by spaces:
   `X` strike, `/` spare, `-` miss, digits for pins. Example: `9/ -/ X 9- 44 8- 81 X 8- 6/7`.
   On the paper a strike sits in the second box of a frame, and a spare is a filled-in corner.
   An unfinished game simply stops early. The circled total is the winner of that game.
2. **Check it.** Put it in a draft file with the totals written on the paper, and run
   `node --experimental-default-type=module tools/add-week.mjs draft.json`.
   The running totals written under each frame on the paper are the best way to find a misread frame.
   A total that doesn't match is either a misread frame or a mistake in the paper's adding. The frames win,
   but always point it out.
3. **Show it to Matt and wait for a yes.** Publishing sends alerts to everyone and can't be unsent.
4. **Publish.** Run step 2 again with `--add`, look at the scoreboard, leaderboard and players pages, commit, push to `main`.
   Everything else (streaks, milestones, badges, posts, alerts) follows from `scores/games.js` and `scores/news.json`.

A season is 24 games. It closes at the end of the night its 24th game is bowled, whoever is top of the leaderboard wins it,
and the next week is Week I of the next season. `add-week.mjs` works this out; the champion's badge, post and alert follow.

Never put player codes or birthdays in this repository. It is public.
