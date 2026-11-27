import test from 'node:test';
import assert from 'node:assert/strict';
import { appendDigits, parseEntry, saleResult } from '../src/register.js';
import { guidedLevels, freeLevels } from '../src/scenarios.js';

test('el pago reemplaza el subtotal y el cambio anterior', () => {
  let value = appendDigits('3500', '1', true);
  for (const digit of '0000') value = appendDigits(value, digit);
  assert.equal(value, '10000');
  assert.equal(appendDigits('6500', '2', true), '2');
  assert.equal(appendDigits('0', '00'), '0');
});
test('no se admiten decimales, entradas inválidas ni más de nueve dígitos', () => {
  assert.equal(appendDigits('3500', '.'), '3500');
  assert.equal(appendDigits('999999999', '00'), '999999999');
  assert.equal(parseEntry('12.50'), 0);
  assert.equal(parseEntry('1000000000'), 0);
  assert.equal(parseEntry('150000'), 150000);
});
test('pagos exactos, cambio, monto insuficiente y límite de caja', () => {
  assert.deepEqual(saleResult(3500, 10000, 100000), { ok: true, tendered: 10000, change: 6500 });
  assert.deepEqual(saleResult(3500, 0, 0), { ok: true, tendered: 3500, change: 0 });
  assert.equal(saleResult(3500, 2000, 100000).ok, false);
  assert.equal(saleResult(1, 1, 999999999).ok, false);
});
test('los dos turnos conservan doce casos y balances coherentes', () => {
  for (const [levels, expectedBalance] of [[guidedLevels, 167500], [freeLevels, 221500]]) {
    assert.equal(levels.length, 12);
    const balance = levels.reduce((sum, level) => sum + (level.type === 'ra' ? level.expected.amount : level.type === 'po' ? -level.expected.amount : level.expected.total || 0), 0);
    assert.equal(balance, expectedBalance);
    assert.equal(levels.at(-1).type, 'report_z');
  }
});
