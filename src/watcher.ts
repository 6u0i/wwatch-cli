export type BalanceSnapshot = {
  address: string;
  wei: bigint;
  block: number;
  observedAt: number;
};

export type BalanceDelta = {
  previousWei: bigint;
  currentWei: bigint;
  deltaWei: bigint;
  direction: 'up' | 'down' | 'flat';
  block: number;
};

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const HEX_RE = /^0x[0-9a-fA-F]+$/;

export function normalizeAddress(value: string): string {
  if (!ADDRESS_RE.test(value)) {
    throw new Error('address must be 0x followed by 40 hex characters');
  }
  return value.toLowerCase();
}

export function parseHexQuantity(value: unknown): bigint {
  if (typeof value !== 'string' || !HEX_RE.test(value)) {
    throw new Error('invalid hex quantity');
  }
  return BigInt(value);
}

export function parseBalanceResult(result: unknown): bigint {
  return parseHexQuantity(result);
}

export function parseBlockNumber(result: unknown): number {
  const block = parseHexQuantity(result);
  if (block > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('block number out of range');
  }
  return Number(block);
}

export function describeDelta(
  previousWei: bigint,
  currentWei: bigint,
  block: number,
): BalanceDelta {
  const deltaWei = currentWei - previousWei;
  const direction = deltaWei > 0n ? 'up' : deltaWei < 0n ? 'down' : 'flat';
  return { previousWei, currentWei, deltaWei, direction, block };
}

export function formatUnits(value: bigint, decimals = 18): string {
  if (decimals < 0 || decimals > 36) {
    throw new Error('decimals must be between 0 and 36');
  }
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = absolute / base;
  const fraction = absolute % base;
  const sign = negative ? '-' : '';
  if (decimals === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${fraction.toString().padStart(decimals, '0')}`;
}

export function formatSigned(value: bigint, decimals = 18): string {
  if (value > 0n) return `+${formatUnits(value, decimals)}`;
  return formatUnits(value, decimals);
}

export function formatSnapshot(snapshot: BalanceSnapshot, decimals = 18): string {
  return `block=${snapshot.block} balance=${formatUnits(snapshot.wei, decimals)} ETH address=${snapshot.address}`;
}

export function formatDelta(delta: BalanceDelta, decimals = 18): string {
  return `block=${delta.block} delta=${formatSigned(delta.deltaWei, decimals)} ETH balance=${formatUnits(delta.currentWei, decimals)} ETH`;
}
