/* Охота за русским текстом на английском и испанском: прогоняет все проверки игр с I18N_HUNT=en|es
   (netkit переключает язык окон и пишет каждый видимый кириллический текст и каждую фразу мимо словаря)
   и печатает сводку. Сами проверки при этом падают — они написаны по русским надписям, это нормально.
   Запуск при работающем сервере: node tools/i18n-hunt.mjs [en|es]  → docs/i18n/hunt-<lang>.json */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';

const SUITES = ['test-dvoeplay','test-matreshka','test-magnit','test-dots','test-memo','test-5bukv','test-yaschik','test-viselica',
  'test-dobble','test-vzlomshik','test-lock','test-sheet-drag','test-i18n','test-names','test-theme','test-hero','test-pair','test-tour',
  'test-keyboard','test-layout','test-app','test-lost','test-soak','test-dialog-visibility','test-motion'];
const langs = process.argv[2] ? [process.argv[2]] : ['en', 'es'];
let total = 0;
for (const lang of langs){
  const out = new URL('../docs/i18n/hunt-' + lang + '.jsonl', import.meta.url).pathname;
  if (existsSync(out)) rmSync(out);
  for (const s of SUITES){
    process.stdout.write(lang + ' ' + s + ' … ');
    const r = spawnSync('node', ['tools/' + s + '.mjs'], { env: { ...process.env, I18N_HUNT: lang, I18N_HUNT_OUT: out }, encoding: 'utf8', timeout: 240000 });
    console.log(r.status === null ? 'стоп по времени' : 'готово');
  }
  const rows = existsSync(out) ? readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  /* имена, которые проверки вписывают игрокам (и «<b>Лев</b>» из проверки экранирования), — не перевод */
  const NAMES = /<b>Лев<\/b>|<i>Ася<\/i>|Аня|Карл|Сергей|Константин|Александра|Оля|Ася|Лев/g;
  const CYR = /[А-Яа-яЁё]/;
  const map = new Map();
  rows.filter(r => CYR.test(r.text.replace(NAMES, ''))).forEach(r => { const k = r.kind + '\t' + r.text; if (!map.has(k)) map.set(k, new Set()); map.get(k).add(r.url); });
  const list = [...map.entries()].map(([k, u]) => { const [kind, text] = k.split('\t'); return { kind, text, pages: [...u] }; })
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.text.localeCompare(b.text));
  writeFileSync(out.replace(/\.jsonl$/, '.json'), JSON.stringify(list, null, 1));
  rmSync(out);
  console.log('\n' + lang + ': ' + list.length + ' находок');
  list.forEach(x => console.log('  ' + x.kind + '  ' + JSON.stringify(x.text) + '  ' + x.pages.join(',')));
  total += list.length;
}
process.exit(total ? 1 : 0);
