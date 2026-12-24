# How the fencer learned to fight

The fencer (`src/Fencer.ts`) is a stick man like the player, with the same rules. Only his head is different: a small neural network decides which keys he presses. Nobody told it what to do. It tried things out in many thousands of duels, and does more often what turned out well.

- **What he sees** (`sense` in `src/Head.ts`): where he and his rival are, how fast they move, whether somebody swings or parries, how many letters are left, which noun his rival has, and the nearest thing that flies at him. He sees his rival 0.2 seconds late and decides 15 times a second, so he has no quicker eyes than a person.
- **What he can do**: run left or right, jump, aim up or down, swing, parry.
- **What is good for him** (`GOOD` in `gym.js`): hitting, parrying and winning. Being hit costs more than a hit earns, so he is careful.
- **Whom he fights** (`players.js`): himself, older versions of himself, and made-up players with every noun. Those are beginners, average or good, and have habits. One rushes, one waits, one keeps swinging.

The method is called proximal policy optimization. It is written out in `train.py`, without any library for neural networks.

## Train him again

He learned with the nouns as they are now. After a change to `NOUNS`, `PARRY` or `DUEL` in `src/config.ts` he should practise again. If you change what he sees or can do, he has to start from nothing (`--new`).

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
