# stickgame

A 2D platformer that takes place in a student's notebook. Everything is drawn in pencil, by code: there are no image files.

Made with [Phaser 4](https://phaser.io), TypeScript and Vite.

## Controls

| Key | Action |
| --- | --- |
| A / D or arrow keys | run |
| Space, W or up | jump (hold to go higher) |
| S or down | drop through a ruler |
| R | restart |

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
| `src/level.ts` | The level, drawn with letters. Edit it to move platforms. |
| `src/config.ts` | Run speed, jump height, gravity, colors |
| `src/Player.ts` | Controls and movement |
| `src/stickman.ts` | The stick man's poses and animations |
| `src/terrain.ts`, `src/paper.ts` | Drawing of the platforms and the notebook pages |
| `src/pencil.ts` | The pencil itself |

## Website

Every push to `main` builds the game and publishes it to https://novka188.github.io/stickgame/ (see `.github/workflows/deploy.yml`).

This needs two settings on GitHub, once: the repository is public (or you have GitHub Pro), and **Settings > Pages > Source** is set to **GitHub Actions**.
