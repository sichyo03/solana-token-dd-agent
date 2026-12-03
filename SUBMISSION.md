# Submission pack — CoinGecko "Long Tail" hackathon (Superteam Earn, AI Agents track)

Deadline: **15 Dec 2026, 23:59 UTC**. Submit from Sichyo's phone (Superteam Earn account already signed in there). Copy each field below exactly.

---

## Field: Link to Your Submission

```
https://github.com/sichyo03/solana-token-dd-agent
```

## Field: Anything Else

```
Solana Token Due-Diligence Agent: give it a Solana mint address or ticker and it writes a grounded due-diligence memo — token identity, price/market data, per-pool Solana DEX liquidity, holder concentration, security flags (mint/freeze authority), category comparables, computed risk flags with stated thresholds, and a verdict with a "what would change this" line. Every figure is traced to a CoinGecko API endpoint cited inline in the memo (onchain token record, pools, token info, coin detail, category markets); nothing is invented, and sections that need a key are marked "requires Analyst key" when run keyless. Solana usage: tickers are resolved to Solana mints, liquidity is read from Solana DEX pools, and Solana-specific authorities are checked from the onchain token info endpoint. Built from 1 Dec 2026 during the hackathon window; API keys are never committed (env or secure-vault bridge only). Research tooling, not financial advice. Data by CoinGecko.
```

## Field: Tweet Link / demo video

Fill after the ≤3-minute demo video is uploaded (YouTube/Loom/X). Script outline below.

---

## Demo video script outline (≤3 min)

- **0:00–0:20 — Problem.** "Checking a Solana token by hand means juggling explorers, DEX pages and holder lists — and most AI summaries invent numbers. This agent writes a due-diligence memo where every figure comes from a CoinGecko API response, cited inline." Show the repo README.
- **0:20–1:20 — Run the agent (Wrapped SOL).** Run `node agent.mjs So11111111111111111111111111111111111111112`. Walk the memo top to bottom: identity → price & market → Solana DEX liquidity per pool → holders & security (mint/freeze authority renounced) → category comparables. Point at the `Source:` endpoint line under each section.
- **1:20–2:20 — Risk flags (BONK).** Run `node agent.mjs BONK`. Show the ticker→mint resolution, then the flags: FDV/LIQUIDITY STRETCH 134× (>100× threshold), DEEP DRAWDOWN −96.5% from ATH (beyond −90%), verdict ELEVATED RISK, and the "what would change this" line. Mention thresholds are stated in the README.
- **2:20–3:00 — Close.** Show `--json` mode briefly and the endpoint table in the README. "Keyless it runs on the demo API; with a CoinGecko Analyst key the pool/holder/security sections unlock. The key is never committed — env var or vault bridge. Research tooling, not financial advice. Data by CoinGecko."

## Notes

- Screenshots for the README are in `screenshots/` (real Analyst runs, 3 Dec 2026).
- Full sample memos: `examples/sample-memo.md` (keyless) and `examples/sample-memo-analyst.md` (Analyst key).
- Never show the API key, `.env`, or email in the video/screenshots.
