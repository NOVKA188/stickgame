# stickgame

A 2D platformer that takes place in a student's notebook. Everything is drawn in pencil, by code: there are no image files.

You find words and put them together to change what you can do: a **noun** is something you hold, an **adjective** changes it (sword, BIG sword), a **verb** is a move and an **adverb** changes that (slide, slide quickly).

| Nouns | Adjectives | Verbs | Adverbs |
| --- | --- | --- | --- |
| **sword** | **BIG**: reaches further, hits harder, but is slower | **slide** | **quickly**: much faster |
| **hammer**: slow but strong, slams the ground when struck down in the air | **light**: much quicker | **spin**: whirls the noun around him, hits both sides and knocks shots away | **upwards**: takes him up |
| **boomerang**: hits on its way out and back, fetches words | **bouncy**: a strike down throws him very high, even off the ground | **vanish**: he is erased, and drawn again further on. Enemies are no obstacle, walls are | **forever**: goes on until Shift is pressed again |
| **umbrella**: hold Space in the air to float, keeps off what falls | **sticky**: enemies are stuck for a moment | **fold**: he becomes a paper plane, as low as a slide. S dives and gets faster, W turns that speed into height | **dangerously**: hurts everyone in its way |
| **spear**: stabs far ahead, through several enemies | **double**: everything it hits is hit again | **pull**: throws a thread at the crosshair. Walls, ceilings, rulers and heavy enemies pull him there, light enemies come to him and are dizzy | **safely**: nothing can hurt him during the verb |
| **bow**: shoots arrows | **burning**: sets enemies on fire, and they pass it on | **undo**: he goes back through the last two and a half seconds, and gets up to two lost letters back. It even works in the middle of a hit | **twice**: the second one right after it is free |
| **bomb**: blows up everything near it, and throws him up without hurting him. The next one takes a moment | **hungry**: hurting enemies gives his letters back | | |
| **dagger**: very quick, hits twice as hard from behind | **electric**: its hits jump on to the two nearest enemies. One that is alone feels it twice | | |
| **scythe**: slow, one swing hits on both sides of him | **magnetic**: its swings pull light enemies closer, hit heavy ones a bit harder and catch shots, and what he throws finds its way | | |
| **whip**: cracks at whatever is far ahead, and knocks shots away | **angry**: the fewer letters he has left, the harder it hits | | |
| **shield**: pushes hard, and keeps off one hit from the front. Then it needs three seconds | **lucky**: one hit in four counts three times, and enemies lose more words | | |
| **slingshot**: three paper balls that fan out, so it is strongest close up. They bounce off walls once | | | |
| **yo-yo**: stays at the cursor for as long as you hold the button, and hits again and again | | | |
| **pencil**: draws a line at the cursor that he can stand on for a while. Two before he has to land | | | |

Every noun is held in its own way, and has its own attacks. Strike again right after an attack, and many of them go on with a different one.

### Where words come from

Only the sword and the slide lie in the levels. All other words come from boxes, enemies, and a few secret places that hold a different word every time.

- **Boxes hold a noun he does not have,** or an adjective when he has all nouns. Touch or strike them. Each one opens once until the words are erased.

- **Some enemies wear a word.** It is written above their head and changes them. **BIG**: larger, twice the health. **light**: hops away from a strike, then needs a moment. **bouncy**: hops all the time. **sticky**: its hits glue his feet. **quickly**: attacks sooner and rests less. **dangerously**: spikes, touching it always hurts, and its attacks erase two letters. **forever**: gets up again once. **double**: splits into two small ones. **hungry**: its hits make it healthier. **safely**: a bubble keeps off the first hit. **angry**: once it is hurt, it attacks sooner and rests less. **magnetic**: pulls him closer before it strikes. **electric**: after its hits he cannot use his noun for a moment. **lucky**: some hits miss it, but it always drops its word.
- **Beaten, they may drop it.** Many kinds can also drop one certain word without wearing it (see `drops` in `src/mobs.ts`), and every boss but the last one always drops one.
- **He can carry six words.** The number is on the words page (B). The small cross next to a word throws it out, and then it is gone. He can only find it again in a box or from an enemy.
- **When he loses all his letters, all his words are gone too,** and he is back at the start of the first level. R costs him his words as well, but he stays in the same level.
- **After the last level the words are erased as well,** and the next time starts with none. The Collected words page remembers all he ever had.

Made with [Phaser 4](https://phaser.io), TypeScript and Vite.

## Controls

| Key | Action |
| --- | --- |
| A / D or arrow keys | run |
| Space | jump (hold to go higher), also off a wall. In ink every press is a stroke up, and in wind holding it lifts you |
| Left mouse button | use your noun |
| Mouse | aim everything he throws or shoots: boomerang, bow, bomb, slingshot, yo-yo, and the line of the pencil. The verb pull goes there too |
| 1, 2, 3, 4 | change your noun. The words page shows which number is which |
| Right mouse button | parry, just before a hit lands. It covers every side. A parry that blocks nothing needs almost a second before the next one |
| W or S (up or down), held | strike up or down with everything else |
| Shift | use your verb. A slide in the air is a dive. Press it again to stop flying or to let go of the thread |
| S + Space | drop through a ruler |
| B | open your words, only while playing |
| R | start this level again, without words |
| Esc | main menu. It also lets the mouse out of the game |
| M | sound on or off |

While you play, the mouse stays inside the game, so a click never lands next to it. Esc lets it out, and Play takes it again. Going to another window opens the words page as a pause.

His health is the word "health" in the corner. Every hit erases a letter. Without letters he starts again from the very first page, with no words.

### Moves that take practice

- **Bounce:** strike down in the air on an enemy or a drop of ink. Paper cranes are made for this, they do not mind. Neither does a pushpin that is stuck in a wall.
- **Slide jump:** jump out of a slide to keep its speed, plus a bit. Slide again on landing to get even faster. Jumping in the very last moment of a slide does not wear the verb.
- **Dive:** press Shift in the air to shoot down into a slide. Once per jump. A wall, a bounce or an air parry gives it back.
- **Air parry:** a parry in the air throws you up, higher than a jump.
- **Swoop:** as a paper plane, dive with S and then pull up with W. The deeper the dive, the higher he goes. Any noun, a jump or Shift makes him himself again, with all his speed.
- **Let go:** press Shift while the thread still pulls, and he flies on as fast as he is. Space lets go with a jump.
- **Wall kick:** jump right after hitting a wall at high speed, and you leave it just as fast.

- **Swing parry:** when an enemy strikes with a noun, swing your own close-range noun at it just before it lands. That is a parry too, but only to the side you swing at, and only if you did not swing right before. Enemies without a noun, what they shoot and the bosses still need the right mouse button. For now the fencer is the only one who holds a noun.

### Ground

- **White-out** is slippery, and slides go twice as far on it.
- **Pencil tips** hurt, but a strike down bounces off them.
- **Ink** is for swimming.
- **Rubber** throws you up, higher with Space held.
- **Glue** makes you slow.
- **Wind** carries you up while you hold Space, faster under an umbrella.
- **Sticky notes** come off soon after you step on them, and come back later.

There are four levels: ruled paper, squared paper, a sketchbook with white-out, pencil tips and ink, and music paper with rubber, wind, glue and sticky notes. Walk off the right edge of the last page to turn it, and off the left edge of the first page to go back. After the last level come the end and the main menu. Play goes on in the level you were in, unless you lost.

### Bosses

A boss waits on the last page of each level: a **stapler**, a **calculator**, **scissors** and a **metronome**, which does everything on the beat. The doors shut behind you, your health is whole again, and the boss's name at the bottom of the screen is its health. Every attack has its own warning and can be dodged or parried. A parried bite or fall makes the boss dizzy, and then it takes more damage. What it shoots flies back when you parry it. At half health it gets faster. Bouncing on its head works once or twice, then it shoots straight up.

If you press R, you start this level again. If you lose, it is the very first page. Both cost all your words, like everywhere.

### Duels

Choose Duel in the main menu, then a noun he has had before (the sword is always there), and fight the **fencer**: another stick man, with a mask and a sword. He moves, hits and parries like you, and his name is his health. Heavy nouns take two letters at once.

- He draws his sword back, for everyone to see, and then lunges forward with it. But he can also hold it there for a moment, or put it down again to lure out a parry. Right next to you he strikes sooner, and without the lunge. Swing in the last moment before it lands, or use the right mouse button, and he is parried and sees stars. Or jump over him.
- After a lunge he needs a moment before the next one. That is when you can hit him.
- While his sword moves, it knocks away what flies at him from the front, and pencil lines too. Shoot in between, or from above.
- Two swings that begin in the same moment clash. Both are thrown back, and nobody is hurt.
- After a round the next one begins. He always fights as well as he can. Every round he loses makes him more furious: he draws back for a shorter time and is ready again sooner. It takes about nine lost rounds until he is as fast as he can be. A round he wins calms him down a little. He also remembers how you usually answer his attacks, even after the page was closed. R starts a round again, and Esc goes back to the menu.

**Every duel is recorded.** *Recorded duels* on the Duel page shows the list, the newest first: when it was, the noun, who won, how long it took and the letters both had left. Click on one to watch it again, Esc goes back. The recordings stay in the browser they were played in, because the website has no server. *save all* puts them into one file, and with that file the fencer can [practise](training/README.md#learn-from-real-duels) on somebody who fights like you.

A duel changes nothing about the words he carries or the level he is in.

Nobody wrote down how the fencer has to fight. He is a small neural network that has learned it in duels, against itself and against made-up players with every noun. He sees you about a fifth of a second late, like a person would. See [training](training/README.md).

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
| `src/bosses.ts`, `src/Boss.ts`, `src/Scissors.ts`, `src/Metronome.ts` | The bosses and their attacks. How they are drawn is in the files with `Art` in their name |
| `src/Fight.ts`, `src/Door.ts` | The room of a boss: doors, camera, start and end of the fight |
| `src/Duel.ts`, `src/Fencer.ts` | Two stick men against each other, and the one with the mask |
| `src/film.ts`, `src/films.ts` | Records duels and shows them again, and where they are kept |
| `src/grudge.ts` | What the fencer remembers of the duels before |
| `src/Head.ts`, `src/brain.ts`, `training/` | How the fencer decides, what he has learned, and how he learned it |
| `src/Shot.ts`, `src/face.ts` | Everything enemies shoot, and the eyes they have |
| `src/words.ts` | Every word in the game, how often a verb can be used, and which words he carries and has equipped |
| `src/effects.ts`, `src/rubber.ts` | Dust, scraps of paper, crossed out and ripped enemies, shaking, the eraser |
| `src/sound.ts` | Every sound. They are made by code too, there are no sound files |
| `src/config.ts` | How many words he can carry, what words do on enemies, the ground, camera zoom, pencil darkness, run speed, jump height, gravity, wall jump, the health word, parry timing, the slide, and what the nouns and adjectives do |
| `src/Player.ts` | Movement of a stick man, and what the words do |
| `src/controls.ts` | Keyboard and mouse |
| `src/Boomerang.ts`, `src/Arrow.ts`, `src/Bomb.ts`, `src/YoYo.ts`, `src/DrawnLine.ts` | What he throws and shoots, and the line that the pencil draws |
| `src/Thread.ts`, `src/Past.ts` | The thread of the verb pull and what it can hold on to, and what the verb undo remembers |
| `src/Box.ts`, `src/Crack.ts`, `src/StickyNote.ts` | Boxes with words, blocks that break, notes that come off |
| `src/air.ts` | The surface of the ink, and the lines in the wind |
| `src/cursor.ts` | Keeps the mouse in the game, draws a cursor in its menus and the crosshair |
| `src/scenes/` | Main menu, game, equip menu, and the health word and equipped words on top of the game |
| `src/ui.ts` | Buttons, handwriting and paper slips for the menus |
| `src/stickman.ts`, `src/nounArt.ts` | The stick man's poses and animations, and what he holds |
| `src/stances.ts` | How he holds each noun while he stands, runs, jumps, falls and parries |
| `src/attacks.ts`, `src/smear.ts` | The attacks of each noun, moment by moment, and the pencil strokes that follow them |
| `src/terrain.ts`, `src/paper.ts`, `src/pages.ts` | Drawing of the platforms and the notebook pages |
| `src/pencil.ts` | The pencil itself |

## New nouns

1. Add it to `NOUNS` in `src/config.ts`: how long an attack takes, which part of it hits, how far and how hard.
2. Add the word and what it does to `WORDS` in `src/words.ts`. From then on boxes can hold it. To let an enemy drop it, add it to the `drops` of that enemy in `src/mobs.ts`.
3. Draw it in `src/nounArt.ts`.
4. Give it a grip in `src/stances.ts` and its attacks in `src/attacks.ts`. Bow and slingshot have no attacks there, they are aimed instead.

TypeScript tells you what is still missing.

## New enemies

`.claude/agents/mob-designer.md` is an agent for [Claude Code](https://claude.com/claude-code) that comes up with enemies for this game. Ask Claude Code for mob ideas in this folder and it reads the current code first, so its ideas fit. It only designs, it does not change the game.

## Website

Every push to `main` builds the game and publishes it to https://novka188.github.io/stickgame/ (see `.github/workflows/deploy.yml`).

This needs two settings on GitHub, once: the repository is public (or you have GitHub Pro), and **Settings > Pages > Source** is set to **GitHub Actions**.
