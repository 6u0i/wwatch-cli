# wwatch-cli

Poll a stub JSON-RPC endpoint for one address and print balance deltas as blocks advance.

## quick start

```sh
git clone https://github.com/6u0i/wwatch-cli.git
cd wwatch-cli
node --experimental-strip-types src/cli.ts 0x00000000000000000000000000000000000000ab --rpc http://localhost:8545
```

Node 22 or newer. No install step and no runtime dependencies.

## flags

| flag | default | notes |
| --- | --- | --- |
| address | required | 0x-prefixed 20-byte hex address |
| --rpc | http://localhost:8545 | JSON-RPC endpoint |
| --interval | 2000 | poll gap in ms |
| --timeout | 5000 | per-request timeout in ms |
| --decimals | 18 | display precision for ETH |
| --once | false | one sample then exit |
| --help | false | print usage |

Exit codes:

| code | meaning |
| --- | --- |
| 0 | clean exit |
| 2 | bad arguments |
| 3 | RPC or transport failure |

## sample

```sh
node --experimental-strip-types src/cli.ts 0x00000000000000000000000000000000000000ab --rpc http://localhost:8545 --interval 1500
```

```text
block=1201 balance=1.500000000000000000 ETH address=0x00000000000000000000000000000000000000ab
block=1202 delta=+0.250000000000000000 ETH balance=1.750000000000000000 ETH
block=1205 delta=-0.750000000000000000 ETH balance=1.000000000000000000 ETH
```

The watcher calls `eth_blockNumber` and `eth_getBalance`. It logs the first sample, then only logs when the block or balance changes. `--once` is useful in scripts and smoke tests.

## tests

```sh
node --experimental-strip-types --test tests/*.test.ts
```

RPC failures are retried on the next interval. `--timeout` bounds each request, and `--interval` has a 100 ms floor.
