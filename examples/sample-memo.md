# Due-Diligence Memo — Wrapped SOL (SOL)
Generated 2026-12-03T12:44:16.539Z by the Solana Token Due-Diligence Agent. Every figure below is from a CoinGecko API response; endpoints are cited per section. Data by CoinGecko.

## Token identity
- Name / symbol: **Wrapped SOL (SOL)**
- Solana mint: `So11111111111111111111111111111111111111112`
- Decimals: 9 · Total supply: 13,936,565.267
- Source: `GET /onchain/networks/solana/tokens/{mint}`

## Price & market
- Price: **$63.31** · Market cap: $882,182,329 · FDV: $882,182,329
- Change: 24h -12.47% · 7d -10.51% · 30d -31.43%
- ATH: $290.3 (-78.19% from ATH) · 24h volume: $404,985,262
- Source: `GET /coins/{id}` + onchain token record

## Liquidity (Solana DEX)
- Total DEX reserve: **$16,063,267,981** · FDV/liquidity ratio: 0.1×
- Per-pool breakdown: **requires Analyst key** (endpoint returned 401 without a key). Top pool ids from the token record: solana_8cMgHPCdGTUxRgxtbBWss47dVK7Qeqi6F6Y4sPmDkatZ, solana_Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE, solana_9wMeqFAU2S3ac9qkzgfiVcw2T6d8NsEhpwQWkpwmqh9b
- Source: `GET /onchain/networks/solana/tokens/{mint}` (+ `/pools` with key)

## Holders & security
- Holder concentration and mint/freeze-authority flags: **requires Analyst key** — not exposed on the keyless demo API. No values invented.
- Source: `GET /onchain/networks/solana/tokens/{mint}/info`

## Category comparables (Crypto-Backed Tokens)
| Symbol | Name | Market cap | Price | 24h |
|---|---|---|---|---|
| WSTETH | Wrapped stETH | $7,091,222,277 | $1,892 | -9.97% |
| WBTC | Wrapped Bitcoin | $6,078,811,469 | $51,831 | -13.51% |
| WBETH | Wrapped Beacon ETH | $5,856,175,435 | $1,675 | -10.28% |
| CBBTC | Coinbase Wrapped BTC | $5,615,964,035 | $51,783 | -13.40% |
| AWETH | Aave v3 WETH | $3,720,632,291 | $1,511 | -10.17% |
- Source: `GET /coins/markets?category=…`

## Risk flags (thresholds stated)
- None triggered by the fetched numbers (liquidity ≥ $1M, FDV/mcap ≤ 1.5×, |24h| ≤ 20%, ATH drawdown > −90%).

## Verdict
**NO FLAGS from available data — still verify holders/security once the Analyst key is active.**
What would change this: Holder/security data (Analyst key) or a liquidity break below $100k would change this verdict.

---
Endpoints used: `/onchain/networks/solana/tokens/So11111111111111111111111111111111111111112`, `/coins/wrapped-solana`, `/coins/markets?vs_currency=usd&category=asset-backed-tokens&order=market_cap_desc&per_page=8&page=1`
Unavailable without the Analyst key: Top DEX pools — requires Analyst key (401); Holder concentration & security flags — requires Analyst key (429)
Data by [CoinGecko](https://www.coingecko.com/en/api). This memo is research tooling, not financial advice.
