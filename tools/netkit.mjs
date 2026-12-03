/* Общая оснастка для сетевых тестов: два окна браузера, живой сервер.
   Пользуются ею тесты всех игр серии. */
import pw from 'playwright';
const { chromium } = pw;

export const BASE = process.env.TEST_BASE_URL || 'http://localhost:8787/';
export const wait = (ms) => new Promise(r => setTimeout(r, ms));

export function reporter(){
  const st = { failed: 0 };
  st.ok = (name, cond, extra) => {
    if (cond) console.log('  ok  ', name);
    else { st.failed++; console.log('  ПЛОХО', name, extra === undefined ? '' : JSON.stringify(extra)); }
    return !!cond;
  };
  st.head = (t) => console.log(t);
  st.done = (title) => {
    console.log(st.failed ? '\n' + title + ': ПРОВАЛЕНО ' + st.failed : '\n' + title + ': чисто');
    return st.failed;
  };
  return st;
}

/* «Взломщик кода» закрыт, пока не пройдено «Сложно» в остальных девяти играх
   (index.html, GAMES с lock:true). Наборы проверок играют во все десять,
   поэтому стенд по умолчанию начинает с открытой игрой: отметки d.hard
   кладутся в память перед каждой страницей, если их там нет. Закрытую игру
   проверяет test-lock.mjs — ему нужен launch({ locked: true }). */
const HARD_IDS = ['dvoeplay','magnitniy-boy','memo-duel','matreshka','dots-boxes','5-bukv','viselica','zahlopni-yaschik','dobble'];
/* те же отметки готовым объектом — для тестов, которые сами кладут память
   «только если пусто»: стенд успевает раньше них, поэтому они кладут и это */
export const HARD = Object.fromEntries(HARD_IDS.map(id => [id, 1]));
function unlockAll(ids){
  try{
    var d = JSON.parse(localStorage.getItem('dvoeplay:v1') || 'null') || { v: 1, games: {} };
    if (d.hard) return;
    d.hard = {}; ids.forEach(function(id){ d.hard[id] = 1; });
    localStorage.setItem('dvoeplay:v1', JSON.stringify(d));
  }catch(e){}
}

function huntScript(){
  const CYR = /[А-Яа-яЁё]/, seen = new Set();
  window.DVOE_I18N_MISS = k => { if (!seen.has('m' + k)){ seen.add('m' + k); try { window.__hunt('miss', k, location.pathname); } catch(e){} } };
  const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const report = t => { if (!seen.has('t' + t)){ seen.add('t' + t); try { window.__hunt('text', t, location.pathname); } catch(e){} } };
  function scan(){
    if (!document.body) return;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())){
      const t = n.nodeValue.trim(), el = n.parentElement;
      if (!t || !CYR.test(t) || !el || el.closest('script,style,[data-notr],input,textarea,noscript')) continue;
      if (vis(el)) report(t.slice(0, 160));
    }
    document.querySelectorAll('[aria-label],[placeholder],[title]').forEach(el => ['aria-label','placeholder','title'].forEach(a => { const v = el.getAttribute(a); if (v && CYR.test(v) && !el.closest('[data-notr]')) report('@' + a + ': ' + v.slice(0, 120)); }));
    if (CYR.test(document.title)) report('@title: ' + document.title);
  }
  setInterval(scan, 250);
}

export async function launch(opts = {}){
  /* Два окна в одном браузере: невидимому Chromium придерживает таймеры, и
     игра там отстаёт. У живых игроков по телефону на каждого, так что это
     артефакт стенда — отключаем, иначе тесты врут. */
  const browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}),
    args: ['--disable-background-timer-throttling',
           '--disable-backgrounding-occluded-windows',
           '--disable-renderer-backgrounding']
  });
  /* Сборник переведён (i18n.js): язык берётся из языка браузера. Проверки написаны по русским надписям —
     по умолчанию русский; английский и испанский проверяет test-i18n.mjs (opts.locale или свой locale в newContext). */
  /* Охота за русским текстом: I18N_HUNT=en|es I18N_HUNT_OUT=файл — все окна на этом языке, и любой видимый
     кириллический текст (в любой момент партии) и фраза мимо словаря пишутся в файл. Проверки при этом,
     конечно, падают — они написаны по русским надписям; смысл в списке находок (tools/i18n-hunt.mjs). */
  const HUNT = process.env.I18N_HUNT, HUNT_OUT = process.env.I18N_HUNT_OUT;
  const make = browser.newContext.bind(browser);
  browser.newContext = async (o = {}, ...rest) => {
    const ctx = HUNT
      ? await make({ ...o, locale: HUNT === 'es' ? 'es-ES' : 'en-US' }, ...rest)
      : await make({ locale: opts.locale || 'ru-RU', ...o }, ...rest);
    if (!opts.locked) await ctx.addInitScript(unlockAll, HARD_IDS);
    if (HUNT && HUNT_OUT){
      const { appendFileSync } = await import('node:fs');
      await ctx.exposeFunction('__hunt', (kind, text, url) => appendFileSync(HUNT_OUT, JSON.stringify({ kind, text, url: String(url).replace(/^.*\//, '').replace(/\?.*$/, '') }) + '\n'));
      await ctx.addInitScript(huntScript);
    }
    return ctx;
  };
  return browser;
}

export async function tab(browser, rep, label){
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => {
    rep.failed++;
    console.log('  ОШИБКА В СТРАНИЦЕ ' + label + ':', e.message);
  });
  page.on('console', m => {
    if (m.text().indexOf('[net]') === 0) console.log('     ' + label + ' ' + m.text());
  });
  return page;
}

/* ---------- лобби: те же элементы во всех играх, они из net.js ---------- */
export const lobby = {
  async openFrom(page, rowSelector){
    await page.locator(rowSelector).click();
    await page.waitForSelector('.np-sheet', { state: 'attached' });
  },
  async create(page, prev){
    await page.locator('#npNew').click();
    await page.waitForFunction(old => {
      const t = document.getElementById('npCode').textContent;
      return /^\d{5}$/.test(t) && t !== old;
    }, prev || null, { timeout: 8000 });
    return (await page.locator('#npCode').textContent()).trim();
  },
  async join(page, code){
    if (!(await lobby.open(page))) throw new Error('лобби не открыто — сначала lobby.openFrom');
    await page.locator('#npHas').click();
    await page.locator('#npInput').fill(code);       /* fill шлёт input — вход по пятой цифре */
  },
  msg(page){ return page.locator('#npMsg').textContent(); },
  warned(page){
    return page.evaluate(() => {
      const w = document.querySelector('.np-warn');
      return w ? { shown: w.classList.contains('np-show'), text: w.textContent } : null;
    });
  },
  open(page){ return page.evaluate(() => document.body.classList.contains('np-open')); }
};

/* ждём, пока функция от состояния страницы станет истинной */
export async function until(page, look, fn, ms = 9000){
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < ms){
    last = await look(page);
    if (fn(last)) return true;
    await wait(150);
  }
  console.log('     … так и не дождались, последнее состояние:', JSON.stringify(last));
  return false;
}

/* клик по центру элемента с долей смещения (для полей-сеток) */
export async function tapAt(page, selector, fx, fy){
  const b = await page.locator(selector).boundingBox();
  await page.mouse.move(b.x + b.width * fx, b.y + b.height * fy);
  await page.mouse.down();
  await page.mouse.up();
}
