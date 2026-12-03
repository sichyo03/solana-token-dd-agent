# Solana Token Due-Diligence Agent

An agent that writes a **grounded due-diligence memo** for any Solana token — every figure traceable to a CoinGecko API response, nothing invented. Built for the CoinGecko **"Long Tail" hackathon** (Superteam Earn, AI Agents track).

Give it a Solana mint address or a ticker; it returns a memo covering token identity, price/market data, DEX liquidity, holder concentration and security flags (when the API key allows), category comparables, computed risk flags with stated thresholds, and a verdict with a "what would change this" line.

## Setup

Requires Node.js ≥ 18 (uses global `fetch`). No dependencies.

```bash
cp .env.example .env   # optional: add your CoinGecko API key
node agent.mjs So11111111111111111111111111111111111111112
node agent.mjs BONK
node agent.mjs BONK --json
```

Without a key the agent uses CoinGecko's public demo API: token identity, price, market cap, ATH distance, 24h/7d/30d changes, total DEX reserve and category comparables all work; per-pool breakdowns, holder distribution and security flags are marked **"requires Analyst key"** in the memo (those onchain endpoints return 401 without a key). With `COINGECKO_API_KEY` set, the agent switches to the Pro API base and unlocks them.

On the author's machine the agent can also run keyless through a local bridge (`COINGECKO_BRIDGE`, default `~/workspace/custom-connectors/custom.coingecko/bin/cg.py`): when no env key is set and that helper exists, calls are routed through it and the key is attached from a secure vault, never entering this process or repo. Judges running the agent elsewhere just set `COINGECKO_API_KEY` as above — the bridge is inert when the helper is absent.

## Example output (excerpt)

```
# Due-Diligence Memo — Wrapped SOL (SOL)
## Price & market
- Price: $63.31 · Market cap: $882,182,329 · FDV: $882,182,329
- Change: 24h -12.47% · 7d -10.51% · 30d -31.43%
- ATH: $290.30 (-78.19% from ATH)
## Verdict
NO FLAGS from available data — still verify holders/security once the Analyst key is active.
```

Full samples: [`examples/sample-memo.md`](examples/sample-memo.md) (keyless demo API) and [`examples/sample-memo-analyst.md`](examples/sample-memo-analyst.md) (Analyst key: per-pool liquidity, holder distribution and security flags populated).

## Screenshots

Real runs against the CoinGecko Analyst API (3 Dec 2026), rendered from live terminal output:

**1. Wrapped SOL by mint** — full memo: identity, price/market, per-pool Solana DEX liquidity, holders & security (mint/freeze authority renounced), category comparables, risk flags, verdict. Note the HOLDER CONCENTRATION flag fires honestly here: the top-10 holders of wrapped SOL (custodians/bridges) hold 60.4%, above the stated 50% threshold.

![Wrapped SOL memo run](screenshots/1-wrapped-sol-memo.png)

**2. BONK by ticker** — ticker resolved to its Solana mint; FDV/LIQUIDITY STRETCH (134×) and DEEP DRAWDOWN (−96.5% from ATH) flags fire; verdict ELEVATED RISK with a "what would change this" line.

![BONK memo run](screenshots/2-bonk-memo.png)

**3. JSON mode** (`--json`) — the same grounded data as structured JSON, with every source endpoint listed, for piping into other tools.

![JSON output mode](screenshots/3-json-output.png)

## How CoinGecko API is used

CoinGecko data is the product: the memo is assembled exclusively from these endpoints, and each section cites its source endpoint inline.

| Endpoint | What it feeds |
|---|---|
| `GET /onchain/networks/solana/tokens/{mint}` | Identity (name, symbol, decimals, supply), onchain price, FDV, total DEX reserve, top pool ids |
| `GET /coins/{id}` | Price, market cap, FDV, 24h/7d/30d change, ATH + distance, categories |
| `GET /search?query=` + `platforms.solana` | Ticker → Solana mint resolution |
| `GET /coins/markets?category=…` | 3–5 same-category comparables with market cap/price |
| `GET /onchain/networks/solana/tokens/{mint}/pools` *(key)* | Per-pool liquidity + 24h volume |
| `GET /onchain/networks/solana/tokens/{mint}/info` *(key)* | Holder distribution, security flags (mint/freeze authority) |

Risk flags are computed from these numbers with explicit thresholds (liquidity < $100k / < $1M, FDV/mcap > 3× / > 1.5×, FDV/liquidity > 100×, |24h| > 20%, ATH drawdown beyond −90%, top-10 holders > 50%).

## How Solana is used

The agent is Solana-native: it resolves tickers to **Solana mint addresses** via CoinGecko's platform mapping, reads the token's **Solana onchain record** (network id `solana`), measures **Solana DEX liquidity** (total reserve + per-pool data from Solana DEXes), and checks Solana-specific security properties (mint authority, freeze authority) from the onchain token info endpoint.

## Attribution

Data by [CoinGecko](https://www.coingecko.com/en/api), per the CoinGecko attribution guide — every memo carries the attribution line and endpoint citations. This tool is research tooling, not financial advice.

## Built from 1 Dec 2026

This project was built during the Long Tail hackathon window (from 1 December 2026) for the AI Agents track. API keys are never committed; `.env.example` shows the expected variable only.
