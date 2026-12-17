# Debatable

Debate anything. Fight for sides you wouldn't.

**Play it here:** https://zuhairsiddiqui05-rgb.github.io/Debatable/

Debatable is a party game you run on one big screen (a laptop or TV), with players following along on their phones. It has two halves:

- **Debate**: Red team vs Blue team debates on any topic, from basketball to politics to anime.
- **Courtroom**: a mock trial where a Prosecution and a Defense argue a made-up criminal case, then everyone finds out what really happened.

Speeches are spoken out loud, not typed. A person plays the judge and gives the points.

New here and want to work on it? Read [CONTRIBUTING.md](CONTRIBUTING.md). It covers how the game works in detail, the rules for writing topics and cases, and how to change the site.

## How a night of play works

1. The host opens the site on the big screen and picks Debate or Courtroom.
2. They choose a mode and settings, then reach the **lobby**.
3. Players scan the QR code or type the 4-letter party code on their phones. No account is needed. Everyone starts in the **Audience**, then taps a tile to pick a role (Red, Blue, Judge, or Prosecution, Defense, Judge, Jury in Courtroom).
4. Once the game starts, roles are locked until it ends.

## Debate modes

Each debate goes like this:

| Step | Time |
| --- | --- |
| Research (both teams) | 1 minute |
| Opening speech, each team | 1 minute each |
| Open round, both teams talk freely | 5 minutes |

Each team's leader (Red Chief, Blue Captain) gives the opening, whatever they actually believe. Leaders take turns, so nobody leads two rounds in a row. During the open round, each team gets **2 interruptions**. The Interrupt button is faded for the team that already has the floor.

**Scoring:** the judge splits **5 points** between the two teams after each debate (for example 3 to 2, or 5 to 0). The judge can give points from their phone with plus and minus buttons, then Lock in.

The two modes:

- **Single topic**: best of three debates. If a team leads after two, they win. A tie means a third debate. Topics come from the bank, a shuffle, or the host types their own.
- **Pick for your opponent**: each team picks a topic and side for the other team. Also best of three. If it's tied after two, a 50/50 spin decides which of the first two topics you debate again. A setup option, "Both teams pick new topics", has each team pick a new topic for the other instead, and the coin decides between those.

Topic categories include Basketball, Football, UFC, Politics, Food, Popular Video Games, Anime and Superheroes. Anime, Video Games and Superheroes have **subsections** (like Naruto, One Piece, GTA, Halo, Batman, The Boys). Pick "All" or choose the ones you want.

## Trivia

Quiz battles for 2 or 3 teams with names you choose, in 11 categories (including History and Geography), with at least 45 questions each. Jeopardy uses a classic 100 to 500 board, with buzzing as a setting (on: teams buzz in from their own phones, off: teams take turns); Multiple Choice gives each team a turn against the clock, and a miss can be stolen by the next team. Before each game the teams pick the categories from their phones, and a 50/50 wheel decides the last one. Multiple Choice lets the host pick the difficulty and has a wager round after every 10 questions. Phones can buzz in, pick tiles, lock in answers and bets, and rename their team in the lobby. The judge marks Jeopardy answers on their phone.

## Courtroom

- A judge, a Prosecution team, a Defense team, and an optional Jury.
- Each side gets time to review the case, a 1 minute opening, then 4 minutes to make its case.
- Each side has **2 objections**. Sustained means the objection comes back. Overruled means it's gone.
- **Verdict:** with no jury, the judge decides. With a jury, jurors vote on their phones and the majority wins. A Guilty vote goes to the judge, who can uphold it or overturn it. Not Guilty is final.
- After the verdict, the game reveals whether the crime really happened. Many cases have a twist, such as self-defense, an accident, or the wrong person.
- Match lengths: **Best of 3, 5 or 7**, or a single **Quick Match**. Case types are Homicides, Robberies, Money Laundering, or Mixed. Cases are shuffled each game with no repeats.

## Files

- `index.html` is the live site. It's built, so don't edit it by hand.
- `src/` holds the code, and `src/build.py` builds `index.html`.
- `topics/topic-bank.js` holds every debate topic.
- `src/cases.js` holds every Courtroom case.
- `preview/` holds screenshots used when reviewing changes.

Anything merged into `main` goes live on the site within a minute or two.
