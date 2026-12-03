#!/usr/bin/env node
// Solana Token Due-Diligence Agent — CoinGecko "Long Tail" hackathon (Superteam Earn, AI Agents track).
// Input: a Solana token mint address or ticker. Output: a grounded Markdown memo (or JSON with --json).
// Every figure is taken from a CoinGecko API response and cited with its endpoint. Nothing is invented:
// sections whose endpoints need a paid key are marked "requires Analyst key".
//
// Usage: node agent.mjs <mint-or-ticker> [--json]
// Env:   COINGECKO_API_KEY — when set, the Pro API base + x-cg-pro-api-key header are used.

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { promisify } from "node:util";

const execFileP = promisify(execFile);

const API_KEY = process.env.COINGECKO_API_KEY || "";
const BASE = API_KEY ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const NETWORK = "solana";

// Optional local bridge: when no env key is set but the Muse custom-connector
// helper exists on this machine, route calls through it. The helper attaches the
// API key from the Secure Vault, so the key never appears in this process or repo.
// Judges running the agent elsewhere simply set COINGECKO_API_KEY instead.
const BRIDGE = process.env.COINGECKO_BRIDGE || `${process.env.HOME}/workspace/custom-connectors/custom.coingecko/bin/cg.py`;
const USE_BRIDGE = !API_KEY && existsSync(BRIDGE);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cgViaBridge(path) {
  try {
    let stdout;
    try {
      ({ stdout } = await execFileP("python3", [BRIDGE, path], { maxBuffer: 32 * 1024 * 1024 }));
    } catch (first) {
      if (!/timed out|ETIMEDOUT/i.test(first.stderr || first.message)) throw first;
      await sleep(3000); // transient network timeout: one retry
      ({ stdout } = await execFileP("python3", [BRIDGE, path], { maxBuffer: 32 * 1024 * 1024 }));
    }
    return JSON.parse(stdout);
  } catch (e) {
    const m = /HTTP (\d+)/.exec(e.stderr || "");
    const err = new Error(`CoinGecko ${m ? m[1] : "error"} on ${path}: ${(e.stderr || e.message).trim().split("\n").pop()}`);
    err.status = m ? Number(m[1]) : null;
    err.path = path;
    throw err;
  }
}

async function cg(path) {
  if (USE_BRIDGE) return cgViaBridge(path);
  const url = BASE + path;
  const headers = { accept: "application/json", "user-agent": "solana-token-dd-agent/1.0 (CoinGecko Long Tail hackathon)" };
  if (API_KEY) headers["x-cg-pro-api-key"] = API_KEY;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, { headers });
    if (res.status === 429 && attempt === 0) {
      await sleep(3000); // rate limit: back off once, then retry
      continue;
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = body?.status?.error_message || body?.error || res.statusText;
      const err = new Error(`CoinGecko ${res.status} on ${path}: ${msg}`);
      err.status = res.status;
      err.path = path;
      throw err;
    }
    return body;
  }
  throw new Error(`CoinGecko rate limit persisted on ${path}`);
}

const isMint = (s) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);

async function resolveInput(input) {
  if (isMint(input)) return { mint: input, coinId: null };
  const search = await cg(`/search?query=${encodeURIComponent(input)}`);
  const coin = (search.coins || []).find(
    (c) => c.symbol?.toLowerCase() === input.toLowerCase() || c.id === input.toLowerCase()
  ) || search.coins?.[0];
  if (!coin) throw new Error(`No CoinGecko coin found for "${input}"`);
  const detail = await cg(`/coins/${coin.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`);
  const mint = detail.platforms?.[NETWORK];
  if (!mint) throw new Error(`Coin ${coin.id} has no Solana platform address on CoinGecko`);
  return { mint, coinId: coin.id };
}

const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
const usd = (v) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "n/a"
    : "$" + v.toLocaleString("en-US", { maximumFractionDigits: v < 1 ? 6 : v < 1000 ? 2 : 0 });
const pct = (v) => (v === null || v === undefined ? "n/a" : (v >= 0 ? "+" : "") + v.toFixed(2) + "%");

async function collect(input) {
  const { mint, coinId: resolvedId } = await resolveInput(input);
  const data = { input, mint, sources: [], unavailable: [] };

  // 1) Onchain token record. Keyless demo access is intermittent (401s seen in testing),
  //    so a failure degrades gracefully to coin-detail data instead of aborting the memo.
  const tokenPath = `/onchain/networks/${NETWORK}/tokens/${mint}`;
  let coinId = resolvedId;
  try {
    const token = await cg(tokenPath);
    data.sources.push(tokenPath);
    const a = token.data.attributes;
    data.identity = {
      name: a.name, symbol: a.symbol, mint: a.address, decimals: a.decimals,
      totalSupply: num(a.normalized_total_supply), image: a.image_url || null,
    };
    data.onchain = {
      priceUsd: num(a.price_usd), marketCapUsd: num(a.market_cap_usd), fdvUsd: num(a.fdv_usd),
      totalReserveUsd: num(a.total_reserve_in_usd), volume24hUsd: num(a.volume_usd?.h24),
      topPoolIds: (token.data.relationships?.top_pools?.data || []).map((p) => p.id),
    };
    coinId = coinId || a.coingecko_coin_id;
  } catch (e) {
    data.unavailable.push(`Onchain token record (${e.status || "error"}: ${e.message.split(": ").pop()})`);
    data.identity = { name: null, symbol: null, mint, decimals: null, totalSupply: null, image: null };
    data.onchain = { priceUsd: null, marketCapUsd: null, fdvUsd: null, totalReserveUsd: null, volume24hUsd: null, topPoolIds: [] };
  }

  // 2) Coin detail: price changes, ATH, categories (demo API).
  if (!coinId) {
    try {
      const byContract = await cg(`/coins/${NETWORK}/contract/${mint}`);
      coinId = byContract.id;
      data.sources.push(`/coins/${NETWORK}/contract/{mint}`);
    } catch (e) {
      data.unavailable.push(`Coin lookup by contract (${e.status || "error"})`);
    }
  }
  if (coinId) {
    const coinPath = `/coins/${coinId}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`;
    const coin = await cg(coinPath);
    data.sources.push(`/coins/${coinId}`);
    if (!data.identity.name) {
      data.identity.name = coin.name;
      data.identity.symbol = coin.symbol?.toUpperCase();
      data.identity.decimals = coin.detail_platforms?.[NETWORK]?.decimal_place ?? null;
      data.identity.totalSupply = coin.market_data?.total_supply ?? null;
    }
    const md = coin.market_data || {};
    data.market = {
      coinId, categories: coin.categories || [],
      priceUsd: md.current_price?.usd ?? null,
      marketCapUsd: md.market_cap?.usd ?? null,
      fdvUsd: md.fully_diluted_valuation?.usd ?? null,
      volume24hUsd: md.total_volume?.usd ?? null,
      change24h: md.price_change_percentage_24h ?? null,
      change7d: md.price_change_percentage_7d ?? null,
      change30d: md.price_change_percentage_30d ?? null,
      athUsd: md.ath?.usd ?? null,
      athChangePct: md.ath_change_percentage?.usd ?? null,
      circulatingSupply: md.circulating_supply ?? null,
      totalSupply: md.total_supply ?? null,
      maxSupply: md.max_supply ?? null,
    };

    // 3) Category comparables: first non-ecosystem category, else Solana Ecosystem.
    //    Category ids are resolved from /coins/categories/list (names don't slugify reliably).
    const cat = (coin.categories || []).find((c) => !/ecosystem|wrapped/i.test(c)) || "Solana Ecosystem";
    let catId = cat.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    try {
      const catList = await cg(`/coins/categories/list`);
      const hit = catList.find((c) => c.name === cat);
      if (hit) catId = hit.category_id;
    } catch { /* fall back to the slug */ }
    try {
      const marketsPath = `/coins/markets?vs_currency=usd&category=${catId}&order=market_cap_desc&per_page=8&page=1`;
      const markets = await cg(marketsPath);
      data.sources.push(marketsPath);
      data.comparables = {
        category: cat,
        rows: markets.filter((m) => m.id !== coinId).slice(0, 5).map((m) => ({
          symbol: m.symbol?.toUpperCase(), name: m.name,
          marketCapUsd: m.market_cap, priceUsd: m.current_price,
          change24h: m.price_change_percentage_24h,
        })),
      };
    } catch (e) {
      data.unavailable.push(`Category comparables (${e.message})`);
    }
  }

  // 4) Top pools — requires an API key on the onchain API.
  const poolsPath = `/onchain/networks/${NETWORK}/tokens/${mint}/pools?page=1`;
  try {
    const pools = await cg(poolsPath);
    data.sources.push(poolsPath);
    data.pools = (pools.data || []).slice(0, 5).map((p) => ({
      name: p.attributes?.name,
      liquidityUsd: num(p.attributes?.reserve_in_usd),
      volume24hUsd: num(p.attributes?.volume_usd?.h24),
      dex: p.relationships?.dex?.data?.id || null,
    }));
  } catch (e) {
    data.unavailable.push(`Top DEX pools — requires Analyst key (${e.status || "error"})`);
    data.pools = null;
  }

  // 5) Token info: holders + security flags — requires an API key.
  const infoPath = `/onchain/networks/${NETWORK}/tokens/${mint}/info`;
  try {
    const info = await cg(infoPath);
    data.sources.push(infoPath);
    const ia = info.data?.attributes || {};
    const dist = ia.holders?.distribution_percentage || null;
    data.tokenInfo = {
      holders: ia.holders ? {
        count: ia.holders.count ?? null,
        distribution: dist ? {
          top_10: num(dist.top_10), "11_20": num(dist["11_20"]),
          "21_40": num(dist["21_40"]), rest: num(dist.rest),
        } : null,
        lastUpdated: ia.holders.last_updated || null,
      } : null,
      security: {
        mint_authority: ia.mint_authority ?? null,
        freeze_authority: ia.freeze_authority ?? null,
        is_honeypot: ia.is_honeypot ?? null,
        gt_score: ia.gt_score ?? null,
        gt_verified: ia.gt_verified ?? null,
      },
      description: ia.description || null,
    };
  } catch (e) {
    data.unavailable.push(`Holder concentration & security flags — requires Analyst key (${e.status || "error"})`);
    data.tokenInfo = null;
  }

  data.risk = riskFlags(data);
  data.verdict = verdict(data);
  return data;
}

// Risk flags with stated thresholds, computed only from fetched numbers.
function riskFlags(d) {
  const flags = [];
  const liq = d.onchain?.totalReserveUsd;
  if (liq !== null && liq !== undefined) {
    if (liq < 100_000) flags.push(`THIN LIQUIDITY: total DEX reserve ${usd(liq)} < $100k threshold — exit slippage risk is severe.`);
    else if (liq < 1_000_000) flags.push(`MODERATE LIQUIDITY: total DEX reserve ${usd(liq)} < $1M threshold.`);
  }
  const mcap = d.market?.marketCapUsd ?? d.onchain?.marketCapUsd;
  const fdv = d.market?.fdvUsd ?? d.onchain?.fdvUsd;
  if (mcap && fdv) {
    const ratio = fdv / mcap;
    if (ratio > 3) flags.push(`HIGH FDV/MCAP: ${ratio.toFixed(2)}× > 3× threshold — most supply is not yet circulating (future dilution).`);
    else if (ratio > 1.5) flags.push(`ELEVATED FDV/MCAP: ${ratio.toFixed(2)}× > 1.5× threshold.`);
  }
  if (liq && fdv) {
    const lr = fdv / liq;
    if (lr > 100) flags.push(`FDV/LIQUIDITY STRETCH: FDV is ${lr.toFixed(0)}× total DEX reserve (> 100× threshold).`);
  }
  const ch24 = d.market?.change24h;
  if (ch24 !== null && ch24 !== undefined && Math.abs(ch24) > 20)
    flags.push(`EXTREME 24H VOLATILITY: ${pct(ch24)} move exceeds the ±20% threshold.`);
  const athPct = d.market?.athChangePct;
  if (athPct !== null && athPct !== undefined && athPct < -90)
    flags.push(`DEEP DRAWDOWN: ${pct(athPct)} from ATH (beyond the −90% threshold) — recovery needs a >10× move.`);
  const holders = d.tokenInfo?.holders;
  if (holders?.distribution) {
    const top10 = holders.distribution.top_10;
    if (typeof top10 === "number" && top10 > 50)
      flags.push(`HOLDER CONCENTRATION: top 10 holders own ${top10}% (> 50% threshold).`);
  }
  if (d.tokenInfo?.security) {
    const s = d.tokenInfo.security;
    // CoinGecko returns "no" when the authority is renounced; an address means it is live.
    const live = (v) => v && v !== "no";
    if (live(s.mint_authority)) flags.push(`MINT AUTHORITY LIVE: ${s.mint_authority} can still mint new supply.`);
    if (live(s.freeze_authority)) flags.push(`FREEZE AUTHORITY LIVE: ${s.freeze_authority} can freeze token accounts.`);
    if (s.is_honeypot === true) flags.push(`HONEYPOT FLAG: CoinGecko marks this token as a honeypot.`);
  }
  return flags;
}

function verdict(d) {
  const n = d.risk.length;
  const severe = d.risk.filter((f) => /THIN|MINT AUTHORITY|FREEZE AUTHORITY|CONCENTRATION/.test(f)).length;
  let line;
  if (severe > 0) line = "HIGH RISK — severe flags present; do not size up without resolving them.";
  else if (n >= 2) line = "ELEVATED RISK — multiple flags; only small, loss-tolerant positions.";
  else if (n === 1) line = "MODERATE RISK — one flag to monitor.";
  else line = "NO FLAGS from available data — still verify holders/security once the Analyst key is active.";
  const change = d.pools === null || d.tokenInfo === null
    ? "Holder/security data (Analyst key) or a liquidity break below $100k would change this verdict."
    : "A liquidity break below $100k, a live mint/freeze authority, or top-10 concentration above 50% would change this verdict.";
  return { line, change };
}

function memo(d) {
  const i = d.identity, o = d.onchain, m = d.market || {};
  const L = [];
  L.push(`# Due-Diligence Memo — ${i.name} (${i.symbol})`);
  L.push(`Generated ${new Date().toISOString()} by the Solana Token Due-Diligence Agent. Every figure below is from a CoinGecko API response; endpoints are cited per section. Data by CoinGecko.`);
  L.push("");
  L.push(`## Token identity`);
  L.push(`- Name / symbol: **${i.name} (${i.symbol})**`);
  L.push(`- Solana mint: \`${i.mint}\``);
  L.push(`- Decimals: ${i.decimals} · Total supply: ${i.totalSupply?.toLocaleString("en-US") ?? "n/a"}`);
  L.push(`- Source: \`GET /onchain/networks/solana/tokens/{mint}\``);
  L.push("");
  L.push(`## Price & market`);
  L.push(`- Price: **${usd(m.priceUsd ?? o.priceUsd)}** · Market cap: ${usd(m.marketCapUsd ?? o.marketCapUsd)} · FDV: ${usd(m.fdvUsd ?? o.fdvUsd)}`);
  L.push(`- Change: 24h ${pct(m.change24h)} · 7d ${pct(m.change7d)} · 30d ${pct(m.change30d)}`);
  L.push(`- ATH: ${usd(m.athUsd)} (${pct(m.athChangePct)} from ATH) · 24h volume: ${usd(m.volume24hUsd ?? o.volume24hUsd)}`);
  L.push(`- Source: \`GET /coins/{id}\` + onchain token record`);
  L.push("");
  L.push(`## Liquidity (Solana DEX)`);
  L.push(`- Total DEX reserve: **${usd(o.totalReserveUsd)}**${o.fdvUsd && o.totalReserveUsd ? ` · FDV/liquidity ratio: ${(o.fdvUsd / o.totalReserveUsd).toFixed(1)}×` : ""}`);
  if (d.pools) {
    for (const p of d.pools) L.push(`- Pool ${p.name} (${p.dex || "dex n/a"}): liquidity ${usd(p.liquidityUsd)}, 24h volume ${usd(p.volume24hUsd)}`);
  } else {
    L.push(`- Per-pool breakdown: **requires Analyst key** (endpoint returned 401 without a key). Top pool ids from the token record: ${o.topPoolIds.join(", ") || "none"}`);
  }
  L.push(`- Source: \`GET /onchain/networks/solana/tokens/{mint}\` (+ \`/pools\` with key)`);
  L.push("");
  L.push(`## Holders & security`);
  if (d.tokenInfo) {
    const h = d.tokenInfo.holders, s = d.tokenInfo.security;
    if (h) {
      L.push(`- Holders: ${h.count?.toLocaleString("en-US") ?? "n/a"}${h.distribution ? ` · top 10 hold ${h.distribution.top_10}% · 11–20: ${h.distribution["11_20"]}% · 21–40: ${h.distribution["21_40"]}% · rest: ${h.distribution.rest}%` : ""}`);
    }
    if (s) {
      const auth = (v) => (v && v !== "no" ? `LIVE (${v})` : "renounced");
      L.push(`- Mint authority: ${auth(s.mint_authority)} · Freeze authority: ${auth(s.freeze_authority)} · Honeypot: ${s.is_honeypot ?? "n/a"} · GT score: ${s.gt_score ?? "n/a"}`);
    }
  } else {
    L.push(`- Holder concentration and mint/freeze-authority flags: **requires Analyst key** — not exposed on the keyless demo API. No values invented.`);
  }
  L.push(`- Source: \`GET /onchain/networks/solana/tokens/{mint}/info\``);
  L.push("");
  if (d.comparables) {
    L.push(`## Category comparables (${d.comparables.category})`);
    L.push(`| Symbol | Name | Market cap | Price | 24h |`);
    L.push(`|---|---|---|---|---|`);
    for (const r of d.comparables.rows) L.push(`| ${r.symbol} | ${r.name} | ${usd(r.marketCapUsd)} | ${usd(r.priceUsd)} | ${pct(r.change24h)} |`);
    L.push(`- Source: \`GET /coins/markets?category=…\``);
    L.push("");
  }
  L.push(`## Risk flags (thresholds stated)`);
  if (d.risk.length) for (const f of d.risk) L.push(`- ⚠️ ${f}`);
  else L.push(`- None triggered by the fetched numbers (liquidity ≥ $1M, FDV/mcap ≤ 1.5×, |24h| ≤ 20%, ATH drawdown > −90%).`);
  L.push("");
  L.push(`## Verdict`);
  L.push(`**${d.verdict.line}**`);
  L.push(`What would change this: ${d.verdict.change}`);
  L.push("");
  L.push(`---`);
  L.push(`Endpoints used: ${d.sources.map((s) => "`" + s + "`").join(", ")}`);
  if (d.unavailable.length) L.push(`Unavailable without the Analyst key: ${d.unavailable.join("; ")}`);
  L.push(`Data by [CoinGecko](https://www.coingecko.com/en/api). This memo is research tooling, not financial advice.`);
  return L.join("\n");
}

const args = process.argv.slice(2);
const jsonMode = args.includes("--json");
const input = args.find((x) => !x.startsWith("--"));
if (!input) {
  console.error("Usage: node agent.mjs <solana-mint-or-ticker> [--json]");
  process.exit(1);
}
try {
  const data = await collect(input);
  console.log(jsonMode ? JSON.stringify(data, null, 2) : memo(data));
} catch (e) {
  console.error("Error:", e.message);
  process.exit(1);
}
