import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EN, EN_COUNT, EN_QUESTIONS } from '../src/en.js';
import { QUESTIONS } from '../src/questions.js';
import { pick } from '../src/i18n.js';
import * as P from '../server/prefs.js';
import { eventMessages, reminders, soon } from '../server/messages.js';
import { request } from '../server/ai.js';
import { dishRequest, findRequest } from '../server/cook.js';

const CY = /[а-яіїєґ]/i, files = fs.readdirSync(new URL('../src/', import.meta.url)).filter(f => /\.jsx?$/.test(f) && !['en.js', 'i18n.js', 'Test.jsx', 'questions.js', 'search.js'].includes(f));
const code = files.map(f => [f, fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')]);
// Рядки з коду: tr('…'), tr("…") і tr`…${}…` (вкладені дужки рахуємо)
function keys(s) {
  const out = [];
  for (const m of s.matchAll(/\btr\((?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\)/g)) out.push((m[1] ?? m[2]).replace(/\\n/g, '\n'));
  for (const m of s.matchAll(/\btr`/g)) {
    let i = m.index + 3, n = 0, k = '';
    while (s[i] !== '`') {
      if (s[i] === '$' && s[i + 1] === '{') { let d = 1; i += 2; while (d) { if (s[i] === '{') d++; if (s[i] === '}') d--; i++; } k += `{${n++}}`; } else k += s[i++];
    }
    out.push(k);
  }
  return out;
}
test('англійською перекладено кожен напис, і підстановки збігаються', () => {
  const used = new Set(code.flatMap(([, s]) => keys(s)));
  assert.ok(used.size > 500);
  assert.deepEqual([...used].filter(k => !(k in EN)), []);
  assert.deepEqual(Object.keys(EN).filter(k => !used.has(k)), [], 'зайве у словнику');
  const holes = s => (s.match(/\{\d\}/g) || []).sort().join();
  for (const [k, v] of Object.entries(EN)) { assert.ok(v.trim() || !k.trim(), k); assert.equal(holes(v), holes(k), k); assert.ok(!CY.test(v.replace('Мурмяу', '')), v); }
});
test('у коді немає українських рядків повз переклад', () => {
  for (const [f, s] of code) for (const line of s.split('\n')) {
    const bare = line.replace(/\/\*.*?\*\//g, '').replace(/(^|\s)\/\/.*$/, '').replace(/\btr\('(?:[^'\\]|\\.)*'\)|\btr\("[^"]*"\)/g, '').replace(/plural\([^)]*\)/g, '').replace(/\/[^/\n]*[а-яіїєґ][^\n]*?\/[iu]*\.test|= \/.*$|, EDIT.*$|const IDEAS.*$/gi, '');
    if (/tr`|Мова \/ Language|'Українська'/.test(line) || f === 'ai.js') continue;
    assert.ok(!CY.test(bare), `${f}: ${bare.trim().slice(0, 140)}`);
  }
});
test('питань дня порівну обома мовами', () => { assert.equal(EN_QUESTIONS.length, QUESTIONS.length); assert.equal(new Set(EN_QUESTIONS).size, QUESTIONS.length); assert.deepEqual(Object.keys(EN_COUNT), ['рік', 'місяць', 'день', 'раз']); });

test('сповіщення мовою телефона, власні слова не чіпаємо', () => {
  const uk = P.clean({}), en = P.clean({ ...uk, lang: 'en' });
  assert.equal(uk.lang, 'uk'); assert.equal(en.lunch.text, 'Time for lunch'); assert.equal(P.clean({ ...en, lang: 'uk' }).lunch.text, 'Час обідати');
  assert.equal(P.clean({ ...uk, lang: 'en', tasks: { text: 'Гайда' } }).tasks.text, 'Гайда');
  const home = { a: 'Тест А', b: 'Тест Б', cat: 'Мурчик' }, now = Date.UTC(2026, 11, 17, 9), mood = { id: 'mood-1', type: 'mood', who: 'b', level: 4, need: 'hug', upd: now };
  assert.deepEqual(eventMessages(mood, home, 'a', 'UTC', now, 'en').map(m => m.body), ['Mood: good', 'Would love a hug']);
  assert.deepEqual(eventMessages(mood, home, 'a', 'UTC', now).map(m => m.body), ['Настрій: добре', 'Хоче обіймів']);
  const task = n => ({ id: 'task-' + n, type: 'task', title: 'T' + n, date: '2026-12-17', time: n ? '' : '11:00', who: 'both', kind: 'home' }), t = { date: '2026-12-17', time: '09:00' };
  const got = reminders([0, 1, 2, 3, 4].map(task).concat({ id: 'date-1', type: 'date', title: 'Birthday', who: 'b', date: '2000-12-18', yearly: true }), home, 'a', t, 'UTC', en, now);
  assert.deepEqual(got.map(m => [m.title, m.body]), [['For today', 'T0 at 11:00, T1, T2 and 2 more'], ['Birthday: Тест Б', 'Tomorrow, 26 years']]);
  assert.equal(soon([task(0)], 'a', t, { ...en, tasks: { on: false } })[0].body, 'In 2 hours, at 11:00');
});
test('котик відповідає мовою застосунку', () => {
  const ask = [{ type: 'user_input', content: [{ type: 'text', text: 'Hi' }] }];
  assert.match(request(ask, 'm', 'f', false, 'en').system_instruction, /so reply in English[\s\S]*is a woman\.$/);
  assert.match(request(ask, 'm', '', false).system_instruction, /Відповідай українською/);
  assert.match(dishRequest('borscht', 'm', 'en').system_instruction, /natural English/); assert.match(dishRequest('борщ', 'm').system_instruction, /natural Ukrainian/);
  assert.match(findRequest('x', 'm', 'en').system_instruction, /in correct English/); assert.match(findRequest('x', 'm').system_instruction, /in correct Ukrainian/);
});
test('перша мова за мовою телефона', () => { assert.deepEqual(['uk-UA', 'ru-RU', 'ru', 'en-US', 'pl-PL', ''].map(pick), ['uk', 'uk', 'uk', 'en', 'en', 'uk']); });
