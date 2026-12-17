# Working on Debatable

This is the guide for anyone helping build the game. Read the [README](README.md) first for how the game plays.

## The short version

1. Edit files in `src/` or `topics/`. Never edit `index.html` by hand.
2. Run `python3 src/build.py`. It rebuilds `index.html`.
3. Open `index.html` in a browser and try your change.
4. Commit on a new branch and open a pull request to `main`.
5. Zuhair reviews it. Once it's merged, GitHub Pages puts it live at https://zuhairsiddiqui05-rgb.github.io/Debatable/ in a minute or two.

Keep each feature in **its own pull request**, so it can be reviewed and merged on its own. Add a screenshot or two to the PR (or to `preview/`) so the change can be checked without running it.

You only need Python 3 to build. There's no npm, no install step, and no server. The finished site is one static HTML file.

## Where things live

| File | What's in it |
| --- | --- |
| `src/head.html` | The page head and main CSS |
| `src/extra.css` | More CSS (lobby, courtroom, the 4 switchable looks) |
| `src/app.js` | The whole game: screens, modes, timers, scoring, settings |
| `src/cases.js` | All Courtroom cases |
| `src/party.js` | Parties: the lobby, roles, phones following the host |
| `src/mqroom.js` | Live sync between the host and phones (see below) |
| `src/vendor/` | Libraries copied in so the site works offline: a QR code maker and MQTT.js |
| `src/build.py` | Glues everything into `index.html` |
| `topics/topic-bank.js` | Every debate topic, grouped by category |
| `topics/trivia-bank.js` | Every trivia question, grouped by category |
| `src/flags.js` | Flag pictures (base64 SVGs from flag-icons, MIT) for the Geography flag questions |
| `src/trivia.js`, `src/trivia.css` | The Trivia game: Jeopardy (buzz in / take turns) and Multiple Choice |
| `preview/` | Review screenshots |

Useful spots in `src/app.js`:

- `DEFCFG` (near the top) holds the debate defaults: 60s research, 60s openings, 5 minute open round, 2 interruptions.
- `DEFCC` holds the Courtroom defaults: 120s case review, 60s openings, 4 minutes each to build the case, 2 objections, Best of 3.
- `MODES` holds the mode names and descriptions.
- `SUBS` lists the subsections for Anime, Popular Video Games and Superheroes.

`build.py` makes two versions of the game. The one that matters for the website is `index.html` at the repo root. It also writes `build/claude-artifact.html`, a version that runs inside claude.ai with an AI judge option. That one is ignored by git, so you can skip it.

## How phones sync

There's no backend. The host's screen and the phones talk through free public MQTT brokers (HiveMQ, with EMQX as a backup) over a secure websocket, in `src/mqroom.js`. A party is a 4-letter code. The host sends the full game state every few seconds and phones redraw from it. Phones send their name and chosen role back.

Things to know:

- It needs internet, and anyone who guesses a party code could listen in. That's fine for a party game, but don't send anything private through it.
- **Sync on real phones hasn't been fully tested yet.** It was tested with a fake broker. If you can, try a real game with 2 or 3 phones and report what breaks.

## Adding or changing debate topics

Topics live in `topics/topic-bank.js`. Each one looks like this:

```js
T("Who's better, LeBron or Jordan?", "LeBron", "Jordan"),
```

That's the question, then Red's side, then Blue's side. For Anime, Video Games and Superheroes, add a fourth part with the subsection, or a list if it fits more than one:

```js
T("Did Sasuke deserve to be forgiven?", "He deserved it", "He didn't", "Naruto"),
T("Who would win, Gojo or Shanks?", "Gojo", "Shanks", ["Jujutsu Kaisen", "One Piece"]),
```

A subsection name must match one in `SUBS` in `src/app.js` exactly. Each subsection should have at least 15 topics.

### Topic rules

These are Zuhair's rules. Please follow them:

- **Both sides must be arguable.** No side that's doomed from the start. If nobody could seriously defend one side, cut the topic.
- **Neutral wording.** Don't load the question with words that pick a side, like "crime" or "disrespectful".
- **Phrase it as a plain question**, like "Who's better, LeBron or Jordan?" or "Is medium rare the best way to cook a steak?"
- **Fair matchups only.** Pick names fans know, including mid-niche ones, and make sure the matchup is close. In anime power matchups, the opponent needs a real counter. For example, Gojo vs Shanks works because Haki can get past Infinity. Without a counter, Infinity just ends the debate.
- **"Greatest ever" questions only for big shows** like One Piece, Naruto and Attack on Titan.
- **Sports should include all-time debates**, not only the current season.
- Mix in some deeper, bigger-picture questions too (for example "Did Sasuke deserve to be forgiven?"), not only "who's better".
- Topics already in the bank have been reviewed and approved, so don't rewrite them without asking.

## Adding or changing trivia questions

Questions live in `topics/trivia-bank.js`:

```js
Q(3,"How many NBA championships did Kobe Bryant win?","5",["4","6","3"]),
```

That's the difficulty (1 to 5, used for the 100 to 500 rows in Jeopardy), the question, the right answer, then three wrong answers (used in Multiple Choice). Rules:

- **Facts must be checkable and not change.** No "current" records, this season's stats, or anything a new game or season could change.
- **One clearly right answer**, and wrong answers that sound plausible but are clearly wrong.
- Keep at least 2 questions per difficulty in each category so Jeopardy boards vary between games.
- Every category needs **at least 45 questions** (Zuhair, Dec 17). There are 14 categories now, including History, Geography, Music, Internet and Cars. Movies is called "Movies & TV" and has TV questions too.

## Adding or changing Courtroom cases

Cases live in `src/cases.js`. Each case has a crime type (`homicide`, `robbery` or `laundering`), a title, a charge, a defendant, the story, evidence, witnesses, and the truth that's revealed after the verdict. Copy an existing case as a template.

There are 36 cases now: 12 per crime type, with 6 truly guilty and 6 not guilty in each. Keep that balance when adding more.

### Case rules

- **Balanced.** A case should feel close to 50-50. A 60-40 lean is the most it should have.
- **No smoking gun.** No single clue should settle the case. Most clues should cut both ways.
- **Twists are good.** Self-defense, an accident, the wrong person, a crime that never happened.
- **The truth stays hidden until after the verdict.** Nothing in the story, evidence or witnesses should give it away.

## Rules for how the game behaves

These were decided by Zuhair. Check before changing them:

- The judge splits 5 points per debate between the teams.
- Single topic and Pick for your opponent are best of three, and end after two if a team leads.
- Roles lock once a game starts, until the final screen (debates) or the verdict reveal (Courtroom).
- People who join mid-game land in the Audience, follow along live, and their picked role starts next round or case.
- In the Courtroom, say Prosecution and Defense, never Red and Blue. Colors: brown for Prosecution, dark grey for Defense, black for the Judge.
- Only one judge at a time. The first person to take the seat keeps it; anyone else who picks Judge stays in the Audience.
- Courtroom setup has "Who decides?": Judge only, Jury only, or Judge and jury. With Jury only there's no judge seat, jurors vote on every objection, and the jury's verdict is final.
- Every objection shows a 10 second OBJECTION! popup on all screens. The judge rules (Sustain the Objection / Overrule the Objection), or the jurors vote. If time runs out with no ruling, the objection is sustained; a jury goes by the votes cast, and a tie or no votes means sustained.
- Leaving the party (closing the tab or tapping Leave) frees your role right away. A refresh rejoins with the same role.
- Every team has one leader: Red Chief, Blue Captain, Lead Prosecutor, Lead Defense, Lead Juror. Everyone else is an agent (Red Agent, Blue Agent, Prosecutor, Defense Attorney, Juror). There's no lead judge. Players pick a team first, then leader or agent.
- In games that can run more than 2 rounds (Single topic, Pick for your opponent, Courtroom Best of 3 or more), leaders take turns: the Red Chief, Blue Captain, Lead Prosecutor and Lead Defense can't lead two rounds in a row. The next teammate who hasn't led yet takes over. A team of one keeps its leader. The Lead Juror doesn't rotate.
- Courtroom: if a game with a jury starts with exactly one juror and nobody in the judge's seat, that juror becomes the judge and the game runs as Judge only.
- Pick for your opponent tiebreaker: by default a 50/50 spin (the wheel) picks topic 1 or topic 2 to debate again (same sides). The setup option "Both teams pick new topics" has both teams pick a new topic and side for the other, then the coin picks one.
- Leaders give the opening speeches. After that, anyone on a team can interrupt or object from their phone, and whoever interrupts takes the floor.
- The judge runs the clock from their phone (Start/Pause, +30s, Next phase). The host's screen keeps those buttons as a backup, except +30s, which only the judge has. With no judge, the Lead Juror can add 30 seconds.
- The Lead Juror's vote breaks jury ties, on objections and on the verdict.
- Before the open round (debates) and Making your case (Courtroom), each team gets a 15 second vote on who starts. Players can tap Not Me to leave the vote. A tie, or no votes, is a random pick. A team with one player skips the vote.
- The public site has a human judge only. There's no AI judge or mic there, and it should stay free with no accounts.
- Keep the look light and clean.

### Trivia rules (Zuhair, Dec 17)

- Two Trivia modes: Jeopardy and Multiple Choice. Buzzing is a Jeopardy setting (on by default). On is buzz in, off is take turns (Zuhair, Dec 17).
- Trivia has **no Red/Blue and no leaders**. It's 2 or 3 teams. The host can name them on the setup screen, and anyone on a team can rename it from their phone in the lobby. The newest edit wins, a blank name keeps "Team N", and names lock when the game starts.
- **Teams pick the categories** (Zuhair, Dec 17), on a draft screen after the lobby. 2 teams: 3 picks each, the first 2 are locked in, and a 50/50 spin decides whose 3rd pick makes it. 3 teams: 2 picks each, the first is locked in; a 3-way spin picks one team's 2nd pick, that team comes off the wheel, and the last two spin 50/50. Always 5 categories. A category can only be picked by one team. A small red note at the top explains the spin.
- **Only the team whose turn it is picks a Jeopardy tile**, from their phones. The judge and other teams can't pick for them.
- Jeopardy is a classic grid: 5 categories, 100 to 500. Buzzing on: each team buzzes from its own phones, right adds the points, wrong subtracts them and the other teams can still buzz; whoever gets it right picks next. Buzzing off: the picking team answers, a miss passes the steal to the next team, no minus points, picks rotate.
- **Teams only buzz for themselves** (Zuhair, Dec 17). A phone's buzz only counts for the team that phone is on. The judge, the audience and other teams can never buzz for a team. Buzzing needs a party, since one shared screen would let anyone buzz for anyone, so with no party the lobby asks you to open one or turn buzzing off.
- **Only the judge marks Jeopardy answers**, never the host. In a party, Jeopardy can't start until someone takes the Judge spot (the host can take it). Multiple Choice checks answers itself.
- **The host screen doesn't play for teams** (Zuhair, Dec 17). In a party, buzzing, locking in, interrupting and objecting happen on team phones. The host screen only shows those buttons for a team the host joined. With no party (one screen), they stay on the host screen.
- Multiple Choice takes turns: 100 for a right answer, a miss or time running out lets the next team steal for 50 from the choices left. Anyone on the team can lock in from their phone. 10, 20 or 30 questions. After the teams pick categories, the host picks which difficulty levels (100 to 500) the questions come from.
- **Wager round** after every 10 Multiple Choice questions: every team bets any part of its points (0 points means it sits out), then every team answers one 400 or 500 question from the chosen categories. Right wins the bet (it doubles), wrong loses it.
- **The 50/50 wheel** (Zuhair, Dec 17) is used for every random team pick in every mode, including the Pick for your opponent tiebreaker: a circle split into team colors with a thick line that circles inside for about 2 seconds and lands on a random spot. `spinMake` and `wheelHTML` in `src/app.js`.

## Ideas and open questions

- Real-phone sync needs a proper test.
- There are 4 switchable looks (Clean, Broadcast, Playful, Minimal). None has been picked as the default yet.
- Some smaller details were guesses that haven't been confirmed (none open right now).
