import test from 'node:test';
import assert from 'node:assert/strict';
import { encrypt, vapid, b64, unb64, goodEndpoint } from '../server/webpush.js';
import { eventMessages, reminders, due, local, soon } from '../server/messages.js';
import { clean, onDay, remind, slot } from '../server/prefs.js';

test('шифрування збігається з прикладом RFC 8291', async () => {
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', raw = unb64(pub), c = { name: 'ECDH', namedCurve: 'P-256' };
  const jwk = { kty: 'EC', crv: 'P-256', x: b64(raw.slice(1, 33)), y: b64(raw.slice(33)) };
  const keys = { publicKey: await crypto.subtle.importKey('raw', raw, c, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, c, true, ['deriveBits']) };
  const out = await encrypt('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { keys, salt: unb64('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b64(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('підпис сервера перевіряється відкритим ключем', async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const [, t] = (await vapid('https://web.push.apple.com/x', await crypto.subtle.exportKey('jwk', k.privateKey), 'K', 'https://e.com')).match(/t=([^,]+)/), [h, p, s] = t.split('.');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k.publicKey, unb64(s), new TextEncoder().encode(h + '.' + p)));
  assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://web.push.apple.com');
});
test('адреси: лише служби сповіщень', () => {
  assert.ok(goodEndpoint('https://web.push.apple.com/abc'));
  for (const u of ['http://web.push.apple.com/', 'https://evil.com/push.apple.com', 'https://xpush.apple.com.evil.com/', 'https://localhost/', 5]) assert.ok(!goodEndpoint(u), String(u));
});
const home = { a: 'Тест А', b: 'Тест Б', cat: 'Мурчик' }, tz = 'Europe/Kyiv';
const now = Date.parse('2026-12-16T06:10:00Z'), ev = (r, to) => eventMessages({ id: 'x', upd: now, at: now, ...r }, home, to, tz, now);
test('події: їжа, настрій, потреба; без старих, видалених і нотаток', () => {
  const f = { type: 'feed', by: 'a' };
  assert.equal(ev(f, 'b')[0].body, 'Погодовано о 08:10 (Тест А)'); assert.deepEqual(ev(f, 'a'), []);
  assert.deepEqual(ev({ ...f, del: true }, 'b'), []); assert.deepEqual(ev({ ...f, at: now - 36e5 }, 'b'), []); assert.deepEqual(ev({ ...f, upd: now - 36e5 }, 'b'), []);
  const m = { type: 'mood', who: 'b', level: 4, need: 'hug', note: 'секрет' };
  assert.deepEqual(ev(m, 'a').map(x => [x.kind, x.title, x.body]), [['level', 'Тест Б', 'Настрій: добре'], ['mood', 'Тест Б', 'Хоче обіймів']]); assert.deepEqual(ev(m, 'b'), []);
  assert.deepEqual(ev({ ...m, need: '' }, 'a').map(x => x.kind), ['level']); assert.notEqual(ev(m, 'a')[0].key, ev({ ...m, level: 2 }, 'a')[0].key);
});
test('бажання: лише нове і без таємниці про подарунок', () => {
  const w = { type: 'wish', by: 'a', owner: 'a', title: 'Плед' };
  assert.equal(ev(w, 'b')[0].body, 'Нове бажання: Плед'); assert.equal(ev({ ...w, owner: 'both' }, 'b')[0].body, 'Нове спільне бажання: Плед'); assert.equal(ev({ ...w, owner: 'b' }, 'b')[0].body, 'Записано твоє бажання: Плед');
  assert.deepEqual(ev(w, 'a'), []); assert.deepEqual(ev({ ...w, at: now - 3 * 864e5, reserved: true }, 'b'), []);
});
const P = clean(), at = (time, date = '2026-12-16') => ({ date, time }), run = (R, t, p = P) => reminders(R, home, 'a', t, tz, p, now);
test('розклад: справи, здоровʼя, їжа', () => {
  const R = [{ type: 'task', title: 'Моя', who: 'a', date: '2026-12-16' }, { type: 'task', title: 'Чужа', who: 'b', date: '2026-12-16' }, { type: 'task', title: 'Готова', who: 'both', date: '2026-12-16', done: true }, { type: 'task', title: 'Потім', who: 'both', date: '2026-12-17' },
    { type: 'task', title: 'Вчорашня ідея', kind: 'us', who: 'both', date: '2026-12-15' }, { type: 'care', title: 'Щеплення', next: '2026-12-19' }, { type: 'care', title: 'Вага', next: '2026-12-18' }];
  assert.deepEqual(run(R, at('09:00')).map(m => m.body), ['Моя', 'Щеплення: через 3 дні']); assert.deepEqual(run(R, at('09:05')), []);
  assert.deepEqual(['07:30', '17:00', '23:00'].map(t => run([], at(t))[0].body), ['Час снідати', 'Час обідати', 'Час вечеряти']);
  assert.deepEqual(run([{ type: 'feed', at: now - 36e5 }], at('07:30')), []); assert.equal(run([{ type: 'feed', at: now - 3 * 36e5 }], at('07:30')).length, 1); assert.equal(run([{ type: 'feed', at: now, del: true }], at('07:30')).length, 1);
  assert.equal(local(Date.parse('2026-07-01T06:00:00Z'), tz).time, '09:00'); assert.equal(local(Date.parse('2026-12-16T07:00:00Z'), tz).time, '09:00');
});
test('чий день народження і о котрій справа', () => {
  const b = { type: 'date', title: 'День народження', date: '2026-12-17', yearly: true, year: 2000 }, title = r => run([r], at('09:00'))[0].title;
  assert.equal(title({ ...b, who: 'b' }), 'День народження: Тест Б'); assert.equal(title({ ...b, whose: 'Мама' }), 'День народження: Мама'); assert.equal(title(b), 'День народження'); assert.equal(title({ ...b, title: 'Річниця', who: 'b' }), 'Річниця');
  const t = { type: 'task', who: 'both', date: '2026-12-16' };
  assert.equal(run([{ ...t, title: 'Прибрати' }, { ...t, title: 'Кіно', time: '20:30' }, { ...t, title: 'Кава', time: '10:00' }], at('09:00'))[0].body, 'Кава о 10:00, Кіно о 20:30, Прибрати');
});
test('за 2 години до події: кому, коли, без повторів', () => {
  const t = { id: 'task-1', type: 'task', title: 'Кіно', who: 'both', date: '2026-12-16', time: '20:30' }, n = (x, time, p = P, date) => soon([{ ...t, ...x }], 'a', at(time, date), p).length;
  assert.equal(soon([t], 'a', at('18:30'), P)[0].body, 'Через 2 години, о 20:30'); assert.equal(n({}, '18:31'), 0); assert.equal(n({ who: 'b' }, '18:30'), 0); assert.equal(n({ done: true }, '18:30'), 0); assert.equal(n({}, '18:30', clean({ soon: false })), 0);
  assert.equal(n({ date: '2026-12-17', time: '00:30' }, '22:30'), 1); assert.equal(n({ time: '11:00' }, '09:00'), 0); assert.equal(n({ time: '11:00' }, '09:00', clean({ tasks: false })), 1); assert.equal(n({ time: '' }, '18:30'), 0);
});
test('свій час, слова й вимкнене', () => {
  const p = clean({ lunch: { time: '18:33', text: ' Час   їсти ' }, tasks: { on: false }, care: { ahead: [7] } });
  assert.equal(run([], at('18:33'), p)[0].body, 'Час їсти'); assert.deepEqual(run([], at('18:30'), p), []); assert.deepEqual(run([], at('17:00'), p), []);
  assert.deepEqual(run([{ type: 'task', title: 'Т', who: 'both', date: '2026-12-16' }, { type: 'care', title: 'Вага', next: '2026-12-23' }, { type: 'care', title: 'Ліки', next: '2026-12-16' }], at('09:00'), p).map(m => m.body), ['Вага: через 7 днів']);
});
test('важливі дати: щорічні, разові, 29 лютого', () => {
  const r = { id: 'date-1', type: 'date', title: 'Річниця', date: '2026-03-10', yearly: true, year: 2019 };
  assert.deepEqual([at('09:00', '2027-03-10'), at('09:00', '2027-03-09'), at('09:00', '2027-03-03'), at('09:00', '2027-03-05')].map(t => run([r], t).map(m => m.body)), [['Сьогодні, 8 років'], ['Завтра, 8 років'], ['Через 7 днів, 8 років'], []]);
  assert.equal(run([{ ...r, yearly: false, date: '2027-01-01' }], at('09:00', '2026-12-31'))[0].body, 'Завтра');
  assert.equal(run([{ ...r, date: '2024-02-29', year: 0 }], at('09:00', '2027-02-28'))[0].body, 'Сьогодні, 3 роки');
});
test('нагадування: спільні й особисті, раз або щотижня', () => {
  const p = clean({ own: [{ id: 'x1', text: 'Полити квіти', time: '10:00', days: [2] }, { id: 'x2', text: 'Ні', time: '10:00', days: [] }, { id: 'x3', text: 'Вимкнене', time: '10:00', days: [2], on: false }] });
  const R = [{ id: 'remind-1', type: 'remind', text: 'Кіно', time: '10:00', date: '2026-12-16', days: [], on: true }, { id: 'remind-2', type: 'remind', text: 'Завтра', time: '10:00', date: '2026-12-17', days: [], on: true }, { id: 'remind-3', type: 'remind', text: 'Видалене', time: '10:00', date: '2026-12-16', days: [], del: true }];
  assert.equal(p.own.length, 2); assert.deepEqual(run(R, at('10:00'), p).map(m => [m.body, m.tag]), [['Кіно', 'remind-1'], ['Полити квіти', 'x1']]); assert.deepEqual(run(R, at('10:00', '2026-12-18'), p), []);
  assert.ok(onDay({ date: '', days: [6] }, '2026-12-20')); assert.equal(remind({ id: 'a', text: 'т', time: '10:00', date: '2026-12-16', days: [1] }).days.length, 0); assert.equal(remind({ id: 'a', text: ' ', time: '10:00', days: [1] }), null);
});
test('старі підписки: «так» і «ні» розуміємо, зайве відкидаємо', () => {
  const p = clean({ feed: false, bowl: true, evil: 1, care: { time: '99:99', ahead: ['x'] }, own: 'ні' });
  assert.equal(p.feed.on, false); assert.equal(p.bowl, undefined); assert.equal(p.evil, undefined); assert.deepEqual(p.lunch, { on: true, time: '17:00', text: 'Час обідати' }); assert.deepEqual(p.care, P.care); assert.deepEqual(p.own, []);
  assert.deepEqual(clean(p), p); assert.equal(slot('23:59'), '23:59'); assert.equal(slot('24:00'), ''); assert.equal(slot('7:00'), ''); assert.deepEqual(due(P, at('09:00')), ['tasks', 'care', 'dates']);
  const big = clean({ own: Array.from({ length: 30 }, (_, i) => ({ id: 'remind-mxqgcdvxabcdef' + i, text: 'я'.repeat(500), time: '10:00', days: [0, 1, 2, 3, 4, 5, 6] })) });
  assert.equal(big.own.length, 10); assert.ok(JSON.stringify(big).length < 3400);      // разом з адресою підписки має влізти в 4000
});

test('без улюбленця сповіщень про нього немає', async () => {
  const { eventMessages, reminders } = await import('../server/messages.js'), { clean } = await import('../server/prefs.js');
  const none = { a: 'Тест А', b: 'Тест Б', cat: '' }, pet = { ...none, cat: 'Мурчик' }, now = Date.parse('2026-12-17T07:00:00Z'), zone = 'Europe/Kyiv';
  const fed = { id: 'feed-1', type: 'feed', by: 'b', at: now - 1000, upd: now - 1000 }, care = { id: 'care-1', type: 'care', title: 'Щеплення', next: '2026-12-17' };
  assert.equal(eventMessages(fed, pet, 'a', zone, now).length, 1); assert.equal(eventMessages(fed, none, 'a', zone, now).length, 0);
  const at = (h, time) => reminders([care], h, 'a', { date: '2026-12-17', time }, zone, clean(), now).length;
  assert.equal(at(pet, '09:00'), 1); assert.equal(at(none, '09:00'), 0); assert.equal(at(pet, '07:30'), 1); assert.equal(at(none, '07:30'), 0);
});
