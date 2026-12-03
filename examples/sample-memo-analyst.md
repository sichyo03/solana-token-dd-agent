# Due-Diligence Memo — Wrapped SOL (SOL)
Generated 2026-12-03T12:51:03.664Z by the Solana Token Due-Diligence Agent. Every figure below is from a CoinGecko API response; endpoints are cited per section. Data by CoinGecko.

## Token identity
- Name / symbol: **Wrapped SOL (SOL)**
- Solana mint: `So11111111111111111111111111111111111111112`
- Decimals: 9 · Total supply: 13,895,876.348
- Source: `GET /onchain/networks/solana/tokens/{mint}`

## Price & market
- Price: **$63.03** · Market cap: $878,346,303 · FDV: $878,458,785
- Change: 24h -12.84% · 7d -10.89% · 30d -31.73%
- ATH: $290.3 (-78.29% from ATH) · 24h volume: $401,718,166
- Source: `GET /coins/{id}` + onchain token record

## Liquidity (Solana DEX)
- Total DEX reserve: **$16,061,602,301** · FDV/liquidity ratio: 0.1×
- Pool MONERO / SOL (raydium-clmm): liquidity $1,995,343,692, 24h volume $2,119,997
- Pool SOL / USDC (orca): liquidity $16,290,574, 24h volume $129,851,761
- Pool XRP / SOL (raydium-clmm): liquidity $701,636,373, 24h volume $997,639
- Pool MONERO / SOL (raydium-clmm): liquidity $2,033,036,082, 24h volume $311,872
- Pool BUFFETT / SOL (raydium-clmm): liquidity $152,927,203, 24h volume $2,294,800
- Source: `GET /onchain/networks/solana/tokens/{mint}` (+ `/pools` with key)

## Holders & security
- Holders: 4,351,908 · top 10 hold 60.2279% · 11–20: 4.5266% · 21–40: 3.8112% · rest: 31.4343%
- Mint authority: renounced · Freeze authority: renounced · Honeypot: unknown · GT score: 89.6103896103896
- Source: `GET /onchain/networks/solana/tokens/{mint}/info`

## Category comparables (Crypto-Backed Tokens)
| Symbol | Name | Market cap | Price | 24h |
|---|---|---|---|---|
| WSTETH | Wrapped stETH | $7,064,944,008 | $1,885 | -10.61% |
| WBTC | Wrapped Bitcoin | $6,026,523,453 | $51,385 | -14.41% |
| WBETH | Wrapped Beacon ETH | $5,828,931,710 | $1,667 | -10.90% |
| CBBTC | Coinbase Wrapped BTC | $5,579,658,644 | $51,448 | -14.38% |
| AWETH | Aave v3 WETH | $3,720,632,291 | $1,511 | -10.17% |
- Source: `GET /coins/markets?category=…`

## Risk flags (thresholds stated)
- ⚠️ HOLDER CONCENTRATION: top 10 holders own 60.2279% (> 50% threshold).

## Verdict
**HIGH RISK — severe flags present; do not size up without resolving them.**
What would change this: A liquidity break below $100k, a live mint/freeze authority, or top-10 concentration above 50% would change this verdict.

---
Endpoints used: `/onchain/networks/solana/tokens/So11111111111111111111111111111111111111112`, `/coins/wrapped-solana`, `/coins/markets?vs_currency=usd&category=asset-backed-tokens&order=market_cap_desc&per_page=8&page=1`, `/onchain/networks/solana/tokens/So11111111111111111111111111111111111111112/pools?page=1`, `/onchain/networks/solana/tokens/So11111111111111111111111111111111111111112/info`
Data by [CoinGecko](https://www.coingecko.com/en/api). This memo is research tooling, not financial advice.
