import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSigned, formatUnits, parseHexQuantity } from '../src/watcher.ts';

test('keeps zero delta unsigned', () => {
  assert.equal(formatSigned(0n, 6), '0.000000');
});

test('rejects empty hex payloads', () => {
  assert.throws(() => parseHexQuantity('0x'), /invalid hex quantity/);
});

test('honors zero decimals', () => {
  assert.equal(formatUnits(42n, 0), '42');
});
