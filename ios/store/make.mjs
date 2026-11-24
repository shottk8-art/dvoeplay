/* Скриншоты с подписями: raw/N.png + shot.html → captioned/N.jpg (6,9″, 1320×2868) и captioned-6.3/N.jpg (1206×2622).
   Запуск: node ios/store/make.mjs (после raw.mjs). */
import pw from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const DIR = new URL('./', import.meta.url).pathname;
const CAPS = [
  ['10 игр для двоих', 'На одном телефоне, против ИИ или по сети'],
  ['И одна секретная', 'Победите на «Сложно» во всех — и она откроется'],
  ['Обыграйте ИИ', 'Лёгкий и сложный соперник'],
  ['Доббль на скорость', 'Кто первым найдёт общий символ'],
  ['Турнир с фантами', 'Проигравший выполняет задание соперника'],
  ['Играйте по сети', 'Код из пяти цифр — и вы в одной партии']
];
mkdirSync(DIR + 'captioned', { recursive: true }); mkdirSync(DIR + 'captioned-6.3', { recursive: true });
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 1320, height: 2868 } });
for (let i = 0; i < CAPS.length; i++){
  const n = i + 1, q = new URLSearchParams({ img: 'raw/' + n + '.png', t: CAPS[i][0], s: CAPS[i][1] });
  await p.goto('file://' + DIR + 'shot.html?' + q); await p.waitForTimeout(500);
  const f = DIR + 'captioned/' + n + '.jpg';
  await p.screenshot({ path: f, type: 'jpeg', quality: 92 });
  execFileSync('sips', ['-z', '2622', '1206', f, '--out', DIR + 'captioned-6.3/' + n + '.jpg'], { stdio: 'ignore' });
  console.log('готово', n);
}
await b.close();
