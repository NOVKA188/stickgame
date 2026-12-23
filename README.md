# stickgame

A 2D platformer that takes place in a student's notebook. Everything is drawn in pencil, by code: there are no image files.

You find words and put them together to change what you can do: a **noun** is something you hold, an **adjective** changes it (sword, BIG sword), a **verb** is a move and an **adverb** changes that (slide, slide quickly).

| Nouns | Adjectives | Verbs | Adverbs |
| --- | --- | --- | --- |
| **sword** | **BIG**: reaches further, hits harder | **slide** | **quickly**: much faster |
| **hammer**: slow but strong, slams the ground when struck down in the air | **light**: much quicker | | **upwards**: slides up walls, shoots up out of the air |
| **boomerang**: hits on its way out and back, fetches words | **bouncy**: a strike down throws him very high, even off the ground | | **forever**: only a wall, a jump or Shift ends it |
| **umbrella**: hold Space in the air to float, keeps off what falls | **sticky**: enemies are stuck for a moment | | **dangerously**: hurts everyone in its way |

### Where words come from

Only the sword and the slide lie in the levels. All other words come from enemies, plus a few secret places that hold a different word every time.

- **Some enemies wear a word.** It is written above their head and changes them. **BIG**: larger, twice the health. **light**: hops away from a strike, then needs a moment. **bouncy**: hops all the time. **sticky**: its hits glue his feet. **quickly**: attacks sooner and rests less. **dangerously**: spikes, touching it always hurts, and hits erase two letters. **forever**: gets up again once.
- **Beaten, they may drop it.** Erasers, paper cranes, pens and paper planes can also drop a word without wearing one, and the stapler always drops one.
- **He can carry six words.** The number is on the words page (B). The small cross next to a word throws it away.
- **After the last level the words are erased,** and the next time starts with none. The Collected words page remembers all he ever had.

Made with [Phaser 4](https://phaser.io), TypeScript and Vite.

## Controls

| Key | Action |
| --- | --- |
| A / D or arrow keys | run |
| Space | jump (hold to go higher), also off a wall |
| Left mouse button | use your noun |
| Right mouse button | parry, just before a hit lands. It covers every side. A parry that blocks nothing needs almost a second before the next one |
| W or S (up or down), held | strike up or down |
| Shift | use your verb (slide). In the air it is a dive |
| S + Space | drop through a ruler |
| B | open your words, only while playing |
| R | start again |
| Esc | main menu |
| M | sound on or off |

His health is the word "health" in the corner. Every hit erases a letter.

### Moves that take practice

- **Bounce:** strike down in the air on an enemy or a drop of ink. Paper cranes are made for this, they do not mind. Neither does a pushpin that is stuck in a wall.
- **Slide jump:** jump out of a slide to keep its speed, plus a bit. Slide again on landing to get even faster. Jumping in the very last moment of a slide does not wear the verb.
- **Dive:** press Shift in the air to shoot down into a slide. Once per jump. A wall, a bounce or an air parry gives it back.
- **Air parry:** a parry in the air throws you up, higher than a jump.
- **Wall kick:** jump right after hitting a wall at high speed, and you leave it just as fast.

There are two levels. Walk off the right edge of the last page to turn it, and off the left edge of the first page to go back. After the last level come the end and the main menu. Play goes on in the level you were in.

### Bosses

A boss waits on the last page of each level: a **stapler** in the first, a **calculator** in the second. The doors shut behind you, your health is whole again, and the boss's name at the bottom of the screen is its health. Every attack has its own warning and can be dodged or parried. A parried bite or fall makes the boss dizzy, and then it takes more damage. What it shoots flies back when you parry it. At half health it gets faster. Bouncing on its head works once or twice, then it shoots straight up.

If you lose, or press R, you start again right at its door.

There is no explaining text inside the game itself. Explanations belong on the How to play page.

## Work on it from your computer

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/NOVKA188/stickgame.git
cd stickgame
npm install
npm run dev
```

Open the address it prints. The page reloads by itself when you save a file. Add `?debug` to the address to see the collision boxes, or `?level=2` to begin at the second level (that works on the website too).

## Where things are

| File | What it does |
| --- | --- |
| `src/levels.ts` | The levels, drawn with letters. Edit it to move platforms, words and enemies, or to add a level. |
| `src/level.ts` | The level he is in right now, which cracked blocks are broken and which doors are shut |
| `src/mobs.ts`, `src/Mob.ts`, `src/mobArt.ts` | The enemies: their health, how they behave, and how they are drawn |
| `src/Boss.ts`, `src/bossArt.ts` | The bosses: their attacks and how they are drawn |
| `src/Fight.ts`, `src/Door.ts` | The room of a boss: doors, camera, start and end of the fight |
| `src/Shot.ts`, `src/face.ts` | Everything enemies shoot, and the eyes they have |
| `src/words.ts` | Every word in the game, how often a verb can be used, and which words he carries and has equipped |
| `src/effects.ts`, `src/rubber.ts` | Dust, scraps of paper, crossed out and ripped enemies, shaking, the eraser |
| `src/sound.ts` | Every sound. They are made by code too, there are no sound files |
| `src/config.ts` | How many words he can carry, what words do on enemies, camera zoom, pencil darkness, run speed, jump height, gravity, wall jump, the health word, parry timing, the slide, and what the nouns and adjectives do |
| `src/Player.ts` | Controls, movement and what the words do |
| `src/Boomerang.ts`, `src/Crack.ts` | The boomerang on its way, and blocks that break |
| `src/scenes/` | Main menu, game, equip menu, and the health word and equipped words on top of the game |
| `src/ui.ts` | Buttons, handwriting and paper slips for the menus |
| `src/stickman.ts`, `src/nounArt.ts` | The stick man's poses and animations, and what he holds |
| `src/terrain.ts`, `src/paper.ts`, `src/pages.ts` | Drawing of the platforms and the notebook pages |
| `src/pencil.ts` | The pencil itself |

## New enemies

`.claude/agents/mob-designer.md` is an agent for [Claude Code](https://claude.com/claude-code) that comes up with enemies for this game. Ask Claude Code for mob ideas in this folder and it reads the current code first, so its ideas fit. It only designs, it does not change the game.

## Website

Every push to `main` builds the game and publishes it to https://novka188.github.io/stickgame/ (see `.github/workflows/deploy.yml`).

This needs two settings on GitHub, once: the repository is public (or you have GitHub Pro), and **Settings > Pages > Source** is set to **GitHub Actions**.
