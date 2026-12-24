// Opens the game in a browser without a window, and lets training/gym.js run duels in it.
// One request per line on the standard input, one answer per line on the standard output.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const server = await createServer({ root, logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch();

// Nobody looks and nobody listens, so effects and sounds only cost time.
const script = (body) => (route) => route.fulfill({ contentType: 'text/javascript', body });
const effects = [...readFileSync(`${root}src/effects.ts`, 'utf8').matchAll(/^export function (\w+)/gm)].map(([, name]) => name);

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  page.on('pageerror', (error) => console.error(error.stack));
  await page.route(/\/src\/effects\.ts/, script(effects.map((name) => `export const ${name} = () => {};`).join('\n')));
  await page.route(/\/src\/sound\.ts/, script('export const sound = { on: false, play() {}, toggle() {} };'));
  await page.goto(`http://localhost:${server.httpServer.address().port}/`);
  await page.waitForFunction(() => window.game);
  await page.evaluate(async () => {
    window.gym = await import('/training/gym.js');
    await window.gym.open();
  });
  return page;
}

let page = await openPage();
let answers = 0;
console.log('ready');

const weights = (file) => readFileSync(file).toString('base64');
for await (const line of createInterface({ input: process.stdin })) {
  const { what, now, old = [], hunters = [], ghosts = [], twins = [], out, ...rest } = JSON.parse(line);
  const { rows, hunted, twinned, results, ...table } = await page.evaluate(({ what, ...request }) => window.gym[what](request), { what, now: now && weights(now), old: old.map(weights), hunters: hunters.map(weights), ghosts: ghosts.map(weights), twins: twins.map(weights), ...rest });
  if (rows) writeFileSync(out, Buffer.from(rows, 'base64'));
  if (hunted !== undefined) writeFileSync(`${out}.hunted`, Buffer.from(hunted, 'base64'));
  if (twinned !== undefined) writeFileSync(`${out}.twinned`, Buffer.from(twinned, 'base64'));
  console.log(JSON.stringify(results ?? table));
  // The browser never forgets the long texts it has sent, so now and then it gets a new page.
  if (++answers % 12 === 0) {
    await page.close();
    page = await openPage();
  }
}
await browser.close();
await server.close();
