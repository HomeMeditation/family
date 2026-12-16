import test from 'node:test';
import assert from 'node:assert/strict';
import { encrypt, vapid, b64, unb64, goodEndpoint } from '../server/webpush.js';
import { eventMessage, reminders, local } from '../server/messages.js';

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
test('подія: їжа і потреба, без старих, видалених і нотаток', () => {
  const now = Date.parse('2026-12-16T06:10:00Z'), f = { id: 'feed-1', type: 'feed', by: 'a', at: now, upd: now };
  assert.equal(eventMessage(f, home, tz, now).body, 'Погодовано о 08:10 (Тест А)');
  assert.equal(eventMessage({ ...f, del: true }, home, tz, now), null);
  assert.equal(eventMessage({ ...f, at: now - 36e5 }, home, tz, now), null);
  const m = eventMessage({ id: 'm', type: 'mood', who: 'b', need: 'hug', note: 'секрет', upd: now }, home, tz, now);
  assert.deepEqual([m.title, m.body], ['Тест Б', 'Хоче обіймів']);
  assert.equal(eventMessage({ id: 'm', type: 'mood', who: 'b', need: '', upd: now }, home, tz, now), null);
  assert.equal(eventMessage({ id: 'w', type: 'wish', reserved: true, upd: now }, home, tz, now), null);
});
test('нагадування: ранок і вечір', () => {
  const at = h => ({ date: '2026-12-16', hour: h });
  const R = [{ type: 'task', title: 'Моя', who: 'a', date: '2026-12-16' }, { type: 'task', title: 'Чужа', who: 'b', date: '2026-12-16' }, { type: 'task', title: 'Готова', who: 'both', date: '2026-12-16', done: true }, { type: 'task', title: 'Потім', who: 'both', date: '2026-12-17' },
    { type: 'care', title: 'Щеплення', next: '2026-12-19' }, { type: 'care', title: 'Вага', next: '2026-12-18' }];
  assert.deepEqual(reminders(R, home, 'a', at(9), tz).map(m => m.body), ['Моя', 'Щеплення: через 3 дні']);
  assert.deepEqual(reminders(R, home, 'a', at(20), tz).map(m => m.kind), ['bowl']);
  assert.deepEqual(reminders([{ type: 'feed', at: Date.parse('2026-12-15T22:30:00Z') }], home, 'a', at(20), tz), []);
  assert.equal(local(Date.parse('2026-07-01T06:00:00Z'), tz).hour, 9);
  assert.equal(local(Date.parse('2026-12-16T07:00:00Z'), tz).hour, 9);
});
