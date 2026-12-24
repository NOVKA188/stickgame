# How the fencer learned to fight

The fencer (`src/Fencer.ts`) is a stick man like the player. Only two things are different. He draws his sword back before he swings, lunges forward with it and then needs a moment (the numbers are in `DUEL` in `src/config.ts`). While it is drawn back he can hold it there, so nobody knows when the swing comes, or put it down again to lure out a parry. Right next to his rival he strikes sooner, and does not lunge. And a small neural network decides which keys he presses. Nobody told it what to do. It tried things out in many thousands of duels, and does more often what turned out well.

- **What he sees** (`sense` in `src/Head.ts`): where he and his rival are, how fast they move, whether somebody swings or parries, how many letters are left, which noun his rival has, and the nearest thing that flies at him. He also knows how his rival usually answers an attack (`Habits`), how his own last two attacks went, and which mood he is in. He sees his rival 0.2 seconds late and decides 15 times a second, so he has no quicker eyes than a person.
- **What he can do**: run left or right, jump, aim up or down, swing, stop a swing before it comes, parry. How long he holds a swing back is up to chance (`holdSteps`), so there is no rhythm to learn.
- **What is good for him** (`GOOD` in `gym.js`): hitting, parrying and winning. Being hit costs a bit more than a hit earns, so he is careful. An attack that looks like the one before costs him something, and so does drawing back for just as long as the last time. When a parry falls for his trick he gets something.
- **His mood** (`MOODS` in `gym.js`): every few seconds he feels like something else. In one mood he pushes forward, in one he waits for a mistake, and in one he plays tricks. Each time he also likes to be nearer or further away. In each of them other things are good for him, so he does not fight the same way all the time.
- **Whom he fights** (`players.js`): himself, older versions of himself, and made-up players with every noun. Those are beginners, average, good or experts, and have habits. One rushes, one waits, one keeps swinging, and some of those with a bow or a bomb stand on the upper ruler and shoot down. The hardest of all is the **hunter**: a second network that plays the side of the player, with every noun. It learns at the same time, but only to beat him, so whatever he does too often is punished soon.

The method is called proximal policy optimization. It is written out in `train.py`, without any library for neural networks.

## Train him again

He learned with the nouns as they are now. After a change to `NOUNS`, `PARRY` or `DUEL` in `src/config.ts` he should practise again. If you add something to what he sees (at the end of `sense`), he keeps what he knows. If you change it, he has to start from nothing (`--new`).

You need Python with numpy, and Playwright for the browser that runs the duels:

```bash
pip install numpy
```

```bash
npm install --no-save playwright && npx playwright install chromium
```

```bash
python3 training/train.py 35
```

This lets him practise for 35 minutes and then writes what he learned to `src/brain.ts`. To see how often he wins, noun by noun:

```bash
python3 training/train.py --check
```

In the game he gets more furious with every round he loses: he draws back for a shorter time and is ready again sooner (`fury` in `DUEL`, from 0 up to 2). `--check --fury 2` shows how he does then.

| He wins against | beginners | average | good | experts |
| --- | --- | --- | --- | --- |
| before the recorded duels, in the first round (fury 0.2) | 80% | 88% | 76% | 74% |
| now, in the first round | 96% | 95% | 86% | 88% |
| now, in full fury | 97% | 97% | 93% | 88% |

Four of ten players with something that flies stand on the upper ruler here. Nobody did that before the first recorded duels showed it, and he had no idea how to get up there. Now every bit of the way up to his rival is good for him (`wayUp` in `gym.js`).

The hunter still wins three of four duels against him. It has no slow start to its swings, and has practised for hours only to beat him. It uses what a very good player could use too.

He draws back for something between 3 and 27 steps, some attacks are only a trick, and he is in the air about half of the time.

These are the made-up players, not real people.

## Learn from real duels

The game records every duel against him, in the browser it is played in. The page *Recorded duels* shows them again, and *save all* puts them into one file. With that file he can practise on somebody who fights like the person in the recordings:

```bash
python3 training/train.py 35 --duels stickgame-duels-2026-12-24.json
```

First a network learns to do in every moment what the player did in the recordings: the **ghost**. How often it does the same as the player, in stretches it has not seen before, is printed at the start. The more duels there are, the more it is like the player.

The ghost never changes, but a player gets used to the fencer. So there is also a **twin**. It begins as the ghost and learns to beat him, but the further it moves away from how the ghost fights, the more that costs it (`LIKE_THE_GHOST` in `train.py`). The fencer meets one of the two in more than every third duel, with the nouns that the player has used.

This is what the first recorded duels were good for:

| He wins against | before | now | now, in full fury |
| --- | --- | --- | --- |
| a ghost that he has never met | 79% | 88% | 89% |
| the twin, after its training | 37% | 54% | 57% |

A recording (`src/film.ts`) is not a video. It holds the keys, the places and the letters of both in every step of 1/60 second, and the game plays them again. After a change to the rules both are still moved to where they were.
