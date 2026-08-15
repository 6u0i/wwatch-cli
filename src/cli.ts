#!/usr/bin/env -S node --experimental-strip-types
import { pathToFileURL } from 'node:url';
import {
  describeDelta,
  formatDelta,
  formatSnapshot,
  normalizeAddress,
  parseBalanceResult,
  parseBlockNumber,
  type BalanceDelta,
  type BalanceSnapshot,
} from './watcher.ts';

export type CliOptions = {
  address: string;
  rpc: string;
  intervalMs: number;
  timeoutMs: number;
  decimals: number;
  once: boolean;
  help: boolean;
};

const DEFAULT_RPC = 'http://localhost:8545';

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    address: '',
    rpc: DEFAULT_RPC,
    intervalMs: 2000,
    timeoutMs: 5000,
    decimals: 18,
    once: false,
    help: false,
  };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--once') {
      options.once = true;
      continue;
    }
    if (arg === '--rpc' || arg === '--interval' || arg === '--timeout' || arg === '--decimals') {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`missing value for ${arg}`);
      i += 1;
      if (arg === '--rpc') {
        options.rpc = value;
      } else {
        const parsed = Number(value);
        if (!Number.isInteger(parsed) || parsed < 0) {
          throw new Error(`${arg} must be a non-negative integer`);
        }
        if (arg === '--interval') options.intervalMs = parsed;
        if (arg === '--timeout') options.timeoutMs = parsed;
        if (arg === '--decimals') options.decimals = parsed;
      }
      continue;
    }
    if (arg.startsWith('-')) throw new Error(`unknown flag: ${arg}`);
    positional.push(arg);
  }
  if (positional.length > 1) throw new Error('expected one address');
  options.address = positional[0] ?? '';
  if (!options.help && options.address === '') throw new Error('address is required');
  if (options.help) return options;
  options.address = normalizeAddress(options.address);
  if (options.intervalMs < 100) throw new Error('--interval must be at least 100 ms');
  if (options.timeoutMs < 100) throw new Error('--timeout must be at least 100 ms');
  if (options.decimals < 0 || options.decimals > 36) {
    throw new Error('--decimals must be between 0 and 36');
  }
  return options;
}

export function usage(): string {
  return [
    'usage: wwatch <address> [--rpc URL] [--interval MS] [--timeout MS] [--decimals N] [--once]',
    '',
    'Poll a stub JSON-RPC endpoint and log address balance deltas.',
  ].join('\n');
}

type RpcPayload = {
  jsonrpc: '2.0';
  id: number;
  method: string;
  params: unknown[];
};

async function rpcCall<T>(
  url: string,
  method: string,
  params: unknown[],
  timeoutMs: number,
): Promise<T> {
  const payload: RpcPayload = { jsonrpc: '2.0', id: 1, method, params };
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`rpc http ${response.status}`);
  const body = (await response.json()) as {
    result?: unknown;
    error?: { message?: string };
  };
  if (body.error) throw new Error(body.error.message ?? 'rpc error');
  return body.result as T;
}

export async function readSnapshot(options: CliOptions): Promise<BalanceSnapshot> {
  const [blockResult, balanceResult] = await Promise.all([
    rpcCall<string>(options.rpc, 'eth_blockNumber', [], options.timeoutMs),
    rpcCall<string>(options.rpc, 'eth_getBalance', [options.address, 'latest'], options.timeoutMs),
  ]);
  return {
    address: options.address,
    wei: parseBalanceResult(balanceResult),
    block: parseBlockNumber(blockResult),
    observedAt: Date.now(),
  };
}

function writeLine(line: string): void {
  process.stdout.write(`${line}\n`);
}

export async function watch(options: CliOptions, stdout = writeLine): Promise<void> {
  let previous: BalanceSnapshot | undefined;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    while (!stopped) {
      const snapshot = await readSnapshot(options);
      if (previous === undefined) {
        stdout(formatSnapshot(snapshot, options.decimals));
      } else if (snapshot.block !== previous.block || snapshot.wei !== previous.wei) {
        const delta: BalanceDelta = describeDelta(previous.wei, snapshot.wei, snapshot.block);
        stdout(formatDelta(delta, options.decimals));
      }
      previous = snapshot;
      if (options.once) break;
      await new Promise<void>((resolve) => setTimeout(resolve, options.intervalMs));
    }
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
  }
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  try {
    const options = parseArgs(argv);
    if (options.help) {
      writeLine(usage());
      return 0;
    }
    await watch(options);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown failure';
    process.stderr.write(`wwatch: ${message}\n`);
    return message.includes('rpc') || message.includes('fetch') ? 3 : 2;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}
