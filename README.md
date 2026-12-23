# stickgame

A 2D platformer that takes place in a student's notebook. Everything is drawn in pencil, by code: there are no image files.

You find words and put them together to change what you can do: a **noun** is something you hold, an **adjective** changes it (sword, BIG sword), a **verb** is a move and an **adverb** changes that (slide, slide quickly).

Made with [Phaser 4](https://phaser.io), TypeScript and Vite.

## Controls

| Key | Action |
| --- | --- |
| A / D or arrow keys | run |
| Space, W or up | jump (hold to go higher), also off a wall |
| S or down | drop through a ruler |
| Left mouse button | use your noun (swing the sword) |
| Right mouse button | parry, just before a hit lands |
| Shift | use your verb (slide) |
| B | open your words, only while playing |
| R | start again |
| Esc | main menu |

There is no explaining text inside the game itself. Explanations belong on the How to play page.

## Work on it from your computer

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/NOVKA188/stickgame.git
cd stickgame
npm install
npm run dev
```

Open the address it prints. The page reloads by itself when you save a file. Add `?debug` to the address to see the collision boxes.

## Where things are

| File | What it does |
| --- | --- |
| `src/level.ts` | The level, drawn with letters. Edit it to move platforms, words and enemies. |
| `src/mobs.ts`, `src/Mob.ts`, `src/mobArt.ts` | The enemies: their health, how they behave, and how they are drawn |
| `src/words.ts` | Every word in the game, how often a verb can be used, and which words are found and equipped |
| `src/config.ts` | Camera zoom, pencil darkness, run speed, jump height, gravity, wall jump, hearts, parry timing, slide and sword |
| `src/Player.ts` | Controls, movement and what the words do |
| `src/scenes/` | Main menu, game, equip menu, and the hearts and equipped words on top of the game |
| `src/ui.ts` | Buttons, handwriting and paper slips for the menus |
| `src/stickman.ts`, `src/sword.ts` | The stick man's poses and animations, and his sword |
| `src/terrain.ts`, `src/paper.ts` | Drawing of the platforms and the notebook pages |
| `src/pencil.ts` | The pencil itself |

## Website

Every push to `main` builds the game and publishes it to https://novka188.github.io/stickgame/ (see `.github/workflows/deploy.yml`).

This needs two settings on GitHub, once: the repository is public (or you have GitHub Pro), and **Settings > Pages > Source** is set to **GitHub Actions**.
