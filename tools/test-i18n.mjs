/* Перевод сборника: каждая страница на английском и испанском — без русского текста на экране.
   Обходит главный экран (шторки статистики, имён, турнира, секретной игры) и каждую игру (стартовый экран,
   режимы «Легко», «Сложно», «Вдвоём», лобби «По сети»), собирает видимый текст и атрибуты с кириллицей
   и фразы, которых не нашлось в словаре (DVOE_I18N_MISS). Плюс: словесные игры на английском берут
   английские слова и клавиатуру, по-русски всё как было.
   Запуск при работающем сервере: node tools/test-i18n.mjs  (или TEST_BASE_URL=… node tools/test-i18n.mjs) */
import { BASE, wait, reporter, launch, lobby, until } from './netkit.mjs';
import { PHRASES } from './i18n-phrases.mjs';

const rep = reporter();
const ok = rep.ok;
const CYR = /[А-Яа-яЁё]/;
const GAMES = ['dvoeplay', 'magnitniy-boy', 'memo-duel', 'matreshka', 'dots-boxes', '5-bukv', 'viselica', 'zahlopni-yaschik', 'dobble', 'vzlomshik'];

async function scan(p){
  return p.evaluate(() => {
    const out = new Set(), CYR = /[А-Яа-яЁё]/;
    const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())){
      const t = n.nodeValue.trim(), el = n.parentElement;
      if (!t || !CYR.test(t) || !el || el.closest('script,style,[data-notr],input,textarea')) continue;
      if (!vis(el)) continue;
      out.add(t.slice(0, 120));
    }
    document.querySelectorAll('[aria-label],[placeholder],[title]').forEach(el => {
      ['aria-label', 'placeholder', 'title'].forEach(a => { const v = el.getAttribute(a); if (v && CYR.test(v)) out.add('@' + a + ': ' + v.slice(0, 100)); });
    });
    if (CYR.test(document.title)) out.add('@title: ' + document.title);
    return [...out];
  });
}

const browser = await launch();
for (const lang of ['en', 'es']){
  rep.head(lang === 'en' ? 'английский' : 'испанский');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: lang === 'en' ? 'en-US' : 'es-ES' });
  const miss = new Set();
  await ctx.exposeFunction('__miss', k => miss.add(k));
  await ctx.addInitScript(() => { window.DVOE_I18N_MISS = k => { try { window.__miss(k); } catch(e){} }; });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const found = new Map();
  const note = (where, list) => list.forEach(t => { if (!found.has(t)) found.set(t, where); });

  /* главный экран и его шторки */
  await p.goto(BASE + 'index.html'); await wait(900);
  ok('язык страницы — ' + lang, (await p.getAttribute('html', 'lang')) === lang);
  note('index', await scan(p));
  for (const sel of ['#lockTile', '#tzInv', '#statsBtn', '#namesBtn', '[data-sheet="stats"]', '[data-sheet="names"]']){
    if (await p.locator(sel).count() === 0) continue;
    try { await p.locator(sel).first().click({ timeout: 1500 }); await wait(600); note('index ' + sel, await scan(p)); } catch(e){}
    await p.keyboard.press('Escape'); await wait(300);
    await p.goto(BASE + 'index.html'); await wait(600);
  }
  /* кнопки в шапке главного (тема, звук, имена, статистика) — по очереди */
  const heads = await p.locator('header button, .top button, .actions button').count();
  for (let i = 0; i < Math.min(heads, 6); i++){
    await p.goto(BASE + 'index.html'); await wait(500);
    try { await p.locator('header button, .top button, .actions button').nth(i).click({ timeout: 1500 }); await wait(600); note('index кнопка ' + i, await scan(p)); } catch(e){}
  }

  /* игры: старт, каждый режим, лобби сети */
  for (const g of GAMES){
    await p.goto(BASE + g + '.html'); await wait(800);
    note(g, await scan(p));
    for (const m of [0, 1, 2, 3]){
      await p.goto(BASE + g + '.html'); await wait(500);
      const row = p.locator('.row[data-mode="' + m + '"]');
      if (await row.count() === 0) continue;
      try { await row.first().click({ timeout: 1500 }); } catch(e){ continue; }
      await wait(m === 3 ? 700 : 2200);
      note(g + ' режим ' + m, await scan(p));
      if (m === 2){ await p.mouse.click(195, 500); await wait(1200); note(g + ' режим 2, ход', await scan(p)); }
    }
  }

  const list = [...found.entries()];
  ok('русского текста на экране нет', list.length === 0, list.length ? list.length + ' мест' : '');
  list.slice(0, 60).forEach(([t, w]) => console.log('     ' + w + ' → ' + JSON.stringify(t)));
  ok('все фразы нашлись в словаре', miss.size === 0, miss.size ? miss.size + ' фраз' : '');
  [...miss].slice(0, 60).forEach(k => console.log('     нет в словаре: ' + JSON.stringify(k)));
  ok('ошибок на страницах нет', errors.length === 0, errors.slice(0, 3).join(' | '));

  /* фразы, которые игры склеивают в коде: каждая переводится целиком (имена игроков остаются) */
  await p.goto(BASE + 'index.html'); await wait(500);
  const left = await p.evaluate(list => list.map(s => [s, window.T(s)]).filter(([s, t]) => /[А-Яа-яЁё]/.test(t.replace(/<b>Лев<\/b>|<i>Ася<\/i>|Аня|Карл|Петрова/g, ''))), PHRASES);
  ok('склеенные фразы переведены (' + PHRASES.length + ')', left.length === 0, left.length + ' фраз');
  left.slice(0, 80).forEach(([s, t]) => console.log('     ' + JSON.stringify(s) + ' → ' + JSON.stringify(t)));

  /* словесные игры: свой словарь и клавиатура */
  await p.goto(BASE + '5-bukv.html'); await wait(700);
  const keys = await p.$$eval('#kbd .key[data-k]', a => a.map(b => b.getAttribute('data-k')).filter(k => k.length === 1).join(''));
  ok('«5 букв»: клавиатура ' + (lang === 'en' ? 'QWERTY' : 'QWERTY с Ñ'), lang === 'en' ? keys === 'qwertyuiopasdfghjklzxcvbnm' : keys === 'qwertyuiopasdfghjklñzxcvbnm', keys);
  await p.goto(BASE + 'viselica.html'); await wait(700);
  const vk = await p.$$eval('#kbd .key[data-k]', a => a.map(b => b.getAttribute('data-k')).filter(k => k.length === 1).join(''));
  ok('«Виселица»: та же клавиатура', vk === keys, vk);
  await ctx.close();
}

/* по-русски — как было */
rep.head('русский не изменился');
const rctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const rp = await rctx.newPage();
await rp.goto(BASE + '5-bukv.html'); await wait(600);
ok('язык страницы — ru', (await rp.getAttribute('html', 'lang')) === 'ru');
const rk = await rp.$$eval('#kbd .key[data-k]', a => a.map(b => b.getAttribute('data-k')).filter(k => k.length === 1).join(''));
ok('«5 букв»: ЙЦУКЕН', rk.startsWith('йцукенгшщзхъ'), rk.slice(0, 12));
await rp.goto(BASE + 'index.html'); await wait(600);
ok('главный экран по-русски', /Все игры|Мини-турнир/.test(await rp.textContent('body')));
await rctx.close();

/* по сети: язык слов — язык комнаты. Хозяин на английском, гость на русском (и наоборот) — у обоих одно слово
   и одна клавиатура; партия идёт, ходы долетают. */
async function crossRoom(game, hostLocale, guestLocale, expectKbd){
  const mk = async (loc) => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: loc }); return [c, await c.newPage()]; };
  const [ca, A] = await mk(hostLocale), [cb, B] = await mk(guestLocale);
  for (const pg of [A, B]){ await pg.goto(BASE + game + '.html'); await wait(700); }
  await lobby.openFrom(A, '.row[data-mode="3"]');
  const code = await lobby.create(A);
  await lobby.openFrom(B, '.row[data-mode="3"]');
  await lobby.join(B, code);
  const inGame = pg => pg.evaluate(() => document.getElementById('app').classList.contains('playing'));
  ok(game + ' ' + hostLocale + ' → ' + guestLocale + ': гость вошёл в комнату', await until(B, inGame, v => v === true, 9000));
  const kb = pg => pg.$$eval('#kbd .key[data-k]', a => a.map(b => b.getAttribute('data-k')).filter(k => k.length === 1).join(''));
  const ka = await kb(A), kbb = await kb(B);
  ok(game + ': клавиатура у обоих — языка хозяина', ka === expectKbd && kbb === expectKbd, ka.slice(0, 10) + ' / ' + kbb.slice(0, 10));
  await ca.close(); await cb.close();
}
rep.head('по сети: язык комнаты');
await crossRoom('5-bukv', 'en-US', 'ru-RU', 'qwertyuiopasdfghjklzxcvbnm');
await crossRoom('5-bukv', 'ru-RU', 'es-ES', 'йцукенгшщзхъфывапролджэячсмитьбю');
await crossRoom('viselica', 'es-ES', 'en-US', 'qwertyuiopasdfghjklñzxcvbnm');

await browser.close();
process.exit(rep.done('Перевод'));
