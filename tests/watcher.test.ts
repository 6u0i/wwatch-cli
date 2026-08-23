import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, usage } from '../src/cli.ts';
import {
  describeDelta,
  formatDelta,
  formatSigned,
  formatUnits,
  normalizeAddress,
  parseBalanceResult,
  parseBlockNumber,
  parseHexQuantity,
} from '../src/watcher.ts';

const ADDRESS = '0x00000000000000000000000000000000000000ab';

test('normalizes addresses', () => {
  assert.equal(normalizeAddress('0x00000000000000000000000000000000000000AB'), ADDRESS);
});

test('rejects malformed addresses', () => {
  assert.throws(() => normalizeAddress('0x1234'), /40 hex/);
  assert.throws(() => normalizeAddress('00000000000000000000000000000000000000ab'), /0x/);
});

test('parses hex quantities', () => {
  assert.equal(parseHexQuantity('0x0'), 0n);
  assert.equal(parseHexQuantity('0x2a'), 42n);
  assert.equal(parseBalanceResult('0xde0b6b3a7640000'), 1_000_000_000_000_000_000n);
  assert.equal(parseBlockNumber('0x10'), 16);
});

test('rejects bad hex payloads', () => {
  assert.throws(() => parseHexQuantity('42'), /invalid hex/);
  assert.throws(() => parseHexQuantity('0x'), /invalid hex/);
  assert.throws(() => parseBlockNumber('0xffffffffffffffff'), /out of range/);
});

test('formats units', () => {
  assert.equal(formatUnits(1_500_000_000_000_000_000n), '1.500000000000000000');
  assert.equal(formatUnits(-250_000n, 6), '-0.250000');
  assert.equal(formatUnits(42n, 0), '42');
});

test('formats signed values', () => {
  assert.equal(formatSigned(250_000n, 6), '+0.250000');
  assert.equal(formatSigned(-250_000n, 6), '-0.250000');
  assert.equal(formatSigned(0n, 6), '0.000000');
});

test('describes deltas', () => {
  const up = describeDelta(10n, 25n, 7);
  assert.equal(up.direction, 'up');
  assert.equal(up.deltaWei, 15n);
  const down = describeDelta(25n, 10n, 8);
  assert.equal(down.direction, 'down');
  assert.equal(down.deltaWei, -15n);
  const flat = describeDelta(10n, 10n, 9);
  assert.equal(flat.direction, 'flat');
  assert.equal(flat.deltaWei, 0n);
});

test('formats delta lines', () => {
  const line = formatDelta(describeDelta(1_000n, 1_500n, 12), 3);
  assert.equal(line, 'block=12 delta=+0.500 ETH balance=1.500 ETH');
});

test('parses cli defaults', () => {
  const options = parseArgs([ADDRESS]);
  assert.equal(options.address, ADDRESS);
  assert.equal(options.rpc, 'http://localhost:8545');
  assert.equal(options.intervalMs, 2000);
  assert.equal(options.timeoutMs, 5000);
  assert.equal(options.decimals, 18);
  assert.equal(options.once, false);
});

test('parses cli flags', () => {
  const options = parseArgs([
    ADDRESS,
    '--rpc',
    'http://127.0.0.1:9000',
    '--interval',
    '250',
    '--timeout',
    '900',
    '--decimals',
    '6',
    '--once',
  ]);
  assert.equal(options.rpc, 'http://127.0.0.1:9000');
  assert.equal(options.intervalMs, 250);
  assert.equal(options.timeoutMs, 900);
  assert.equal(options.decimals, 6);
  assert.equal(options.once, true);
});

test('allows help without an address', () => {
  const options = parseArgs(['--help']);
  assert.equal(options.help, true);
  assert.match(usage(), /wwatch <address>/);
});

test('rejects bad cli input', () => {
  assert.throws(() => parseArgs([]), /address is required/);
  assert.throws(() => parseArgs([ADDRESS, '--wat']), /unknown flag/);
  assert.throws(() => parseArgs([ADDRESS, '--interval', '10']), /at least 100/);
  assert.throws(() => parseArgs([ADDRESS, '--decimals', '40']), /between 0 and 36/);
});
