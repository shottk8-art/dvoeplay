/* Собирает русские фразы интерфейса сборника: текст разметки, атрибуты (placeholder, aria-label, title, content)
   и строки в скриптах — настоящим разбором JS (парсер Babel из Playwright), без комментариев и без словарей
   (массивы из десятков слов, слитные строки слов). Склейки вида 'Игра ' + n + ' из ' + m попадают шаблоном «Игра {} из {}».
   Запуск из collection:  node tools/i18n-extract.mjs             → docs/i18n/strings.json  ({ фраза: [файлы] })
                          node tools/i18n-extract.mjs --missing en → что ещё не переведено в public/i18n/en.js */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { babelParse, traverse } = require('../node_modules/playwright/lib/transform/babelBundle.js');

const PUB = new URL('../public/', import.meta.url).pathname;
const CYR = /[А-Яа-яЁё]/;
const files = readdirSync(PUB).filter(f => /\.(html|js)$/.test(f) && f !== 'sw.js' && !/^(i18n|words-)/.test(f) && f !== 'privacy.html');
const out = {};
const add = (s, f) => {
  s = String(s).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  if (!s || !CYR.test(s)) return;
  if (s.length > 25 && !/\s/.test(s)) return;               // слитная строка слов — словарь
  (out[s] ||= new Set()).add(f);
};
const ent = t => t.replace(/&nbsp;/g, ' ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&mdash;/g, '—').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
function htmlText(h, f) {
  h.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
   .replace(/<!--[\s\S]*?-->/g, ' ')
   .replace(/\b(?:placeholder|aria-label|title|alt|content|data-label|data-t)="([^"]*)"/gi, (_, v) => { add(ent(v), f); return ' '; })
   .replace(/<[^>]+>/g, '\n').split('\n').forEach(t => add(ent(t), f));
}
function scanJs(code, f) {
  let ast;
  try { ast = babelParse(code, f, false); } catch (e) { console.error('не разобрал', f, e.message); return; }
  const skip = new WeakSet();
  const lit = n => n && (n.type === 'StringLiteral' || (n.type === 'TemplateLiteral' && n.expressions.length === 0));
  const litVal = n => n.type === 'StringLiteral' ? n.value : n.quasis.map(q => q.value.cooked).join('');
  /* склейка через + → «текст {} текст» */
  function flat(n, parts) {
    if (n.type === 'BinaryExpression' && n.operator === '+') { flat(n.left, parts); flat(n.right, parts); return; }
    if (lit(n)) parts.push({ s: litVal(n) }); else parts.push({ v: true });
  }
  traverse(ast, {
    ArrayExpression(p) {
      const els = p.node.elements.filter(Boolean);
      if (els.length >= 30 && els.filter(lit).length >= 30) { p.skip(); }   // словарь
    },
    BinaryExpression(p) {
      if (p.node.operator !== '+' || (p.parent.type === 'BinaryExpression' && p.parent.operator === '+')) return;
      const parts = []; flat(p.node, parts);
      if (!parts.some(x => x.v) || !parts.some(x => x.s && CYR.test(x.s))) return;
      let s = parts.map(x => x.v ? '{}' : x.s).join('');
      if (/<[a-z/]/i.test(s)) htmlText(s.replace(/\{\}/g, '\n'), f);   // разметка: берём куски текста
      else add(s, f + ' (склейка)');
    },
    TemplateLiteral(p) {
      const n = p.node;
      const s = n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? '{}' : '')).join('');
      if (!CYR.test(s)) return;
      if (/<[a-z/]/i.test(s)) htmlText(s.replace(/\{\}/g, '\n'), f); else add(s, f);
    },
    StringLiteral(p) {
      const v = p.node.value;
      if (!CYR.test(v)) return;
      if (/<[a-z/]/i.test(v)) { htmlText(v, f); return; }
      add(v, f);
    }
  });
}
for (const f of files) {
  const src = readFileSync(PUB + f, 'utf8');
  if (f.endsWith('.js')) { scanJs(src, f); continue; }
  htmlText(src, f);
  for (const m of src.matchAll(/<script\b(?![^>]*type="text\/plain")[^>]*>([\s\S]*?)<\/script>/gi)) scanJs(m[1], f);
}
mkdirSync(new URL('../docs/i18n/', import.meta.url).pathname, { recursive: true });
const sorted = Object.fromEntries(Object.keys(out).sort().map(k => [k, [...out[k]]]));
writeFileSync(new URL('../docs/i18n/strings.json', import.meta.url).pathname, JSON.stringify(sorted, null, 1));
const li = process.argv.indexOf('--missing');
if (li > 0) {
  const lang = process.argv[li + 1];
  globalThis.window = globalThis; globalThis.DVOE_I18N = {};
  await import(new URL(`../public/i18n-${lang}.js`, import.meta.url).href);
  const dict = globalThis.DVOE_I18N[lang] || {};
  const pats = Object.keys(dict).filter(k => k.includes('{}')).map(k => new RegExp('^' + k.split('{}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'));
  const has = k => k in dict || pats.some(r => r.test(k));
  const miss = Object.keys(sorted).filter(k => !has(k) && !/^[а-яё]$/.test(k) && !k.startsWith('[net]'));
  console.log(miss.length + ' без перевода (' + lang + ')'); miss.forEach(k => console.log(' ', JSON.stringify(k), sorted[k].join(',')));
} else console.log(Object.keys(sorted).length + ' фраз → docs/i18n/strings.json');
