/* Сырые кадры для App Store: экран iPhone 6,9″ (440×956 точек, ×3 = 1320×2868).
   Запуск при работающем локальном сервере сборника:  node ios/store/raw.mjs  → ios/store/raw/1..6.png
   Память игрока задана заранее (имена, немного истории), чтобы главный экран был живым. */
import pw from 'playwright';
const BASE = process.env.TEST_BASE_URL || 'http://localhost:8787/';
const OUT = new URL('./raw/', import.meta.url).pathname;
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const H = Date.now() - 3600e3, D = 864e5;
const MEMORY = {
  v: 1, theme: 'light', names: { me: 'Карл', friend: 'Аня' },
  games: {
    'matreshka':  { plays: 6, w1: 4, w2: 2, draws: 0, last: H,         note: 'Счёт 4 : 2', mode: 2 },
    'dobble':     { plays: 9, w1: 5, w2: 4, draws: 0, last: H - D,     note: 'Очков 21 : 18', mode: 2 },
    'dvoeplay':   { plays: 4, w1: 2, w2: 2, draws: 0, last: H - 2 * D, note: 'Счёт 2 : 2', mode: 2 },
    '5-bukv':     { plays: 3, w1: 0, w2: 0, solved: 2, last: H - 3 * D, note: 'Решено 2 из 3', mode: 0 }
  },
  hard: { 'dvoeplay': 1, 'matreshka': 1, '5-bukv': 1, 'dobble': 1 }
};

const browser = await pw.chromium.launch();
async function phone(hero){
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript(([m, h]) => {
    try { if (!sessionStorage.getItem('seeded')){
      const d = Object.assign({}, m); if (h) d.hero = h;
      localStorage.setItem('dvoeplay:v1', JSON.stringify(d)); sessionStorage.setItem('seeded', '1'); } } catch(e){}
  }, [MEMORY, hero]);
  return ctx.newPage();
}
const shot = (p, n) => p.screenshot({ path: OUT + n + '.png' }).then(() => console.log('кадр', n));
const tap = async (p, sel, fx = .5, fy = .5) => {
  const b = await p.locator(sel).boundingBox();
  await p.mouse.click(b.x + b.width * fx, b.y + b.height * fy);
};

/* 1 — главный экран: плашка «Продолжить» и мини-турнир */
let p = await phone('new');
await p.goto(BASE + 'index.html'); await wait(1600);
await shot(p, 1);

/* 2 — все игры и секретная плитка */
await p.evaluate(() => document.getElementById('bento').scrollIntoView({ block: 'center' }));
await p.evaluate(() => window.scrollBy(0, 700)); await wait(900);
await shot(p, 2);
await p.context().close();

/* 3 — «4 в ряд» против ИИ на «Сложно», середина партии */
p = await phone();
await p.goto(BASE + 'dvoeplay.html'); await wait(800);
await p.locator('.row[data-mode="1"]').click(); await wait(1200);
for (const col of [3, 2, 4, 3, 5]){ await tap(p, '#board', (col + .5) / 7, .5); await wait(1700); }
await shot(p, 3);
await p.context().close();

/* 4 — «Доббль» вдвоём на одном телефоне */
p = await phone();
await p.goto(BASE + 'dobble.html'); await wait(800);
await p.locator('.row[data-mode="2"]').click(); await wait(2600);
await shot(p, 4);
await p.context().close();

/* 5 — мини-турнир: настройка */
p = await phone();
await p.goto(BASE + 'index.html'); await wait(1200);
await p.locator('#tzInv').click(); await wait(900);
await shot(p, 5);
await p.context().close();

/* 6 — по сети: комната с кодом */
p = await phone();
await p.goto(BASE + 'matreshka.html'); await wait(800);
await p.locator('.row[data-mode="3"]').click(); await wait(700);
await p.locator('#npNew').click();
await p.waitForFunction(() => /^\d{5}$/.test(document.getElementById('npCode').textContent), null, { timeout: 8000 });
await wait(700);
await shot(p, 6);
await p.context().close();

await browser.close();
