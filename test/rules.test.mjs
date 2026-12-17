import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('правила бази: нова родина лише із запрошенням, жодних кодів у файлі', () => {
  const t = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(t, /&& known\(code, id\);/); assert.match(t, /exists\(\S+\/invites\/\$\(pass\)\)/); assert.doesNotMatch(t, /allow[^;]*list/);
  assert.doesNotMatch(t, /'[a-z0-9]{16,}'/);
});
