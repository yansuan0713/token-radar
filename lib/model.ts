// The token radar's model: one sealed snapshot in, one ranked board out.
//
// What this model claims, and what it does not. The board asks: if a protocol that records no token
// issued one today, at the valuation the market already gives its closest trading peers, what would
// that launch be worth? It never predicts that a launch happens, or when. Every figure on the board
// is derived from the snapshot's own ten fields by the functions below; no protocol name is ever
// special-cased, and the same code scores every row.
//
// The model, in five steps (see impliedValue and peerStats):
//
//   1. Peer evidence. Every protocol whose token already trades gives one observation of what the
//      market pays for a dollar of TVL in its line of work: ratio = mcap_usd / tvl_usd. Wild prints
//      (a ratio under 0.02 or over 4) are winsorised to the band, so one broken record cannot set a
//      category's price.
//   2. Category multiple. A category's multiple is the median of its peers' ratios, shrunk toward
//      the snapshot-wide median with weight K = 4 phantom peers, blended in log space because
//      ratios multiply rather than add: a category with many trading peers is priced by its own
//      market; a category with one or none falls back toward the global figure instead of
//      inheriting a single peer's accident (one peer at 3.0 against a 0.21 global median moves the
//      multiple to 0.36, not 0.77). A category with no peers uses the global median outright.
//   3. Momentum. Seven-day TVL growth moves the value by up to +40% or -20%:
//      growthMult = 1 + clamp(change_7d, -50, 100) / 100 x 0.4. Unreported growth is neutral (1.0).
//   4. Maturity. A protocol that has run longer with no token is a larger, more proven launch:
//      maturityMult = 0.7 + 0.3 x min(age_days, 1460) / 1460. An unreported listing date uses the
//      snapshot's own median age as the prior, computed from the file, never a magic constant.
//   5. Breadth. Each extra chain a protocol's TVL already spans adds 3%, to +12% at five chains:
//      distribution a launch would inherit on day one.
//
//   implied = round(tvl_usd x category_multiple x growthMult x maturityMult x breadthMult)
//
// Who is on the board. The watchlist is a floor, never a ceiling, so the board applies the
// watchlist's own test at every size, not only above its $50M floor: a protocol is a launch
// candidate when it records no token and is not a wrapped, staked or bridged product of a token that
// already trades (the house's category and name rules), not an exchange product and not a versioned
// pool of another protocol. Every candidate in the snapshot is ranked; the board's size is the
// snapshot's own count of candidates, not a cap chosen here. Protocols whose token already trades
// are never ranked: they are set aside and shown at the market's own market cap.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the detail view recomputes with. */
export interface ModelConstants {
  /** Ratios are winsorised into [ratio_band_lo, ratio_band_hi] before any median is taken. */
  ratio_band_lo: number;
  ratio_band_hi: number;
  /** Phantom peers of the global median blended into every category median. */
  shrink_peers: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  breadth_per_chain: number;
  breadth_max_chains: number;
}

export const MODEL: ModelConstants = {
  ratio_band_lo: 0.02,
  ratio_band_hi: 4,
  shrink_peers: 4,
  growth_weight: 0.4,
  growth_floor: -50,
  growth_cap: 100,
  maturity_floor: 0.7,
  maturity_range: 0.3,
  maturity_days: 1460,
  breadth_per_chain: 0.03,
  breadth_max_chains: 4,
};

/** The model's version label: the dashboard names it and the detail view quotes it. */
export const MODEL_VERSION = 'peer-multiple-2';

/** How many live-token protocols the dashboard's Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** The peer evidence the snapshot itself carries, computed once per run. */
export interface PeerStats {
  /** Median winsorised mcap/TVL across every trading protocol in the snapshot. */
  global_multiple: number;
  /** How many trading protocols gave a usable ratio. */
  peer_count: number;
  /** Per-category evidence: the raw median, the peer count and the shrunk multiple in force. */
  by_category: Map<string, { median: number | null; peers: number; multiple: number }>;
  /** The snapshot's median listing age in days: the prior for a protocol with no listed_at. */
  median_age_days: number;
}

/** One row of board.json: the ranked board's row, with the model's working shown. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    peer_multiple: number;
    peer_count: number;
    category_median: number | null;
    global_multiple: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
    age_is_prior: boolean;
  };
  farm_steps: string[];
}

/** The dashboard's view of one row: the board row's figures, its model's working and its farm plan. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  watchlist: boolean;
  age_days: number | null;
  implied_value_usd: number;
  peer_multiple: number;
  peer_count: number;
  category_median: number | null;
  global_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  age_is_prior: boolean;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  global_multiple: number;
  peer_count: number;
  median_age_days: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Clamp `n` into [lo, hi]. */
function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** The median of a non-empty list, computed on a sorted copy so the input order never matters. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A whole word wrapped, staked or staking in a name marks a product of another protocol's asset. */
const PRODUCT_WORD = /\b(wrapped|staked|staking)\b/i;

/** Categories that are products of another protocol's asset, per the watchlist's own rule. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Names that begin with an exchange's name are that exchange's own product, per the same rule. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/**
 * Whether a protocol is a launch candidate: it records no token, and it is not a wrapped, staked or
 * bridged product of a token that already trades. This is the watchlist's test, applied at every
 * TVL rather than only above the watchlist's floor.
 */
export function isLaunchCandidate(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name) || PRODUCT_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x))) return false;
  return true;
}

/** The category key a protocol's peers are gathered under; an unnamed category is its own group. */
function categoryKey(p: SnapshotProtocol): string {
  return p.category ?? '(uncategorised)';
}

/**
 * The snapshot's peer evidence: every trading protocol's winsorised mcap/TVL ratio, the global
 * median, and each category's median shrunk toward it. Deterministic: medians and counts only.
 */
export function peerStats(snapshot: Snapshot, model: ModelConstants = MODEL): PeerStats {
  const ratiosByCategory = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of snapshot.protocols) {
    if (isPreToken(p) || p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0) continue;
    const ratio = clamp(p.mcap_usd / p.tvl_usd, model.ratio_band_lo, model.ratio_band_hi);
    all.push(ratio);
    const key = categoryKey(p);
    const list = ratiosByCategory.get(key);
    if (list === undefined) ratiosByCategory.set(key, [ratio]);
    else list.push(ratio);
  }
  const globalMultiple = all.length > 0 ? median(all) : 0;
  const byCategory = new Map<string, { median: number | null; peers: number; multiple: number }>();
  for (const [key, ratios] of ratiosByCategory) {
    const med = median(ratios);
    // Shrinkage in log space: a multiple is a ratio, so the blend is a weighted geometric mean of
    // the category median and the global median, weighted by the peer count against K phantom peers.
    const multiple =
      globalMultiple > 0
        ? Math.exp((ratios.length * Math.log(med) + model.shrink_peers * Math.log(globalMultiple)) / (ratios.length + model.shrink_peers))
        : med;
    byCategory.set(key, { median: med, peers: ratios.length, multiple });
  }
  const ages: number[] = [];
  for (const p of snapshot.protocols) {
    const age = ageDays(snapshot.as_of, p.listed_at);
    if (age !== null) ages.push(age);
  }
  return {
    global_multiple: globalMultiple,
    peer_count: all.length,
    by_category: byCategory,
    median_age_days: ages.length > 0 ? Math.round(median(ages)) : 365,
  };
}

/** The category multiple in force for one protocol, and the evidence behind it. */
function multipleFor(p: SnapshotProtocol, stats: PeerStats): { multiple: number; peers: number; categoryMedian: number | null } {
  const entry = stats.by_category.get(categoryKey(p));
  if (entry === undefined) return { multiple: stats.global_multiple, peers: 0, categoryMedian: null };
  return { multiple: entry.multiple, peers: entry.peers, categoryMedian: entry.median };
}

/** The model's working for one protocol: its multiple, its three adjustments and its implied value. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  stats: PeerStats,
  model: ModelConstants = MODEL,
): {
  implied: number;
  multiple: number;
  peers: number;
  categoryMedian: number | null;
  growthMult: number;
  maturityMult: number;
  breadthMult: number;
  age: number | null;
  ageIsPrior: boolean;
} {
  const { multiple: rawMultiple, peers, categoryMedian } = multipleFor(protocol, stats);
  const growthPct = clamp(finite(protocol.change_7d, 0), model.growth_floor, model.growth_cap);
  const age = ageDays(asOf, protocol.listed_at);
  const ageIsPrior = age === null;
  const ageForModel = age ?? stats.median_age_days;
  // Every factor is rounded to 4 decimals before the product is taken, and the board carries those
  // same rounded factors: the dashboard recomputes a row from its printed factors and lands on the
  // board's exact figure, so the page and board.json are the same arithmetic, visibly.
  const multiple = round4(rawMultiple);
  const growthMult = round4(1 + (growthPct / 100) * model.growth_weight);
  const maturityMult = round4(model.maturity_floor + (Math.min(ageForModel, model.maturity_days) / model.maturity_days) * model.maturity_range);
  const breadthMult = round4(1 + model.breadth_per_chain * Math.min(Math.max(protocol.chains.length - 1, 0), model.breadth_max_chains));
  const implied = Math.max(1, Math.round(protocol.tvl_usd * multiple * growthMult * maturityMult * breadthMult));
  return { implied, multiple, peers, categoryMedian, growthMult, maturityMult, breadthMult, age, ageIsPrior };
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const stats = peerStats(snapshot, model);
  const watch = new Set(snapshot.watchlist);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug is on the board even if the candidate test would skip it.
  const index = bySlug(snapshot.protocols);
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // Then every other launch candidate in the snapshot, at any size: the early rows the radar exists
  // to find. No cap: the board's size is the snapshot's own count of candidates.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isLaunchCandidate(p)) chosen.set(p.slug, p);
  }
  const scored = [...chosen.values()].map((p) => ({ p, v: impliedValue(p, snapshot.as_of, stats, model) }));
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    watchlist: watch.has(s.p.slug),
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    model: {
      peer_multiple: round4(s.v.multiple),
      peer_count: s.v.peers,
      category_median: s.v.categoryMedian === null ? null : round4(s.v.categoryMedian),
      global_multiple: round4(stats.global_multiple),
      growth_multiplier: round4(s.v.growthMult),
      maturity_multiplier: round4(s.v.maturityMult),
      breadth_multiplier: round4(s.v.breadthMult),
      age_days: s.v.age,
      age_is_prior: s.v.ageIsPrior,
    },
    farm_steps: farmSteps(s.p, s.v.age),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: { text: string; cost: string; time: string }): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** What one on-chain action costs in gas on a chain: Ethereum mainnet is dear, most networks are not. */
function gasFor(chain: string): { usd: number; label: string } {
  if (chain === 'Ethereum') return { usd: 8, label: 'about $8 of Ethereum gas' };
  if (chain === 'Solana') return { usd: 0.1, label: 'under $0.10 of Solana fees' };
  if (chain === 'Bitcoin') return { usd: 1.5, label: 'about $1.50 of Bitcoin fees' };
  return { usd: 0.3, label: 'about $0.30 of gas' };
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 500;
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 250_000_000) return 150;
  if (p.tvl_usd >= 50_000_000) return 100;
  return 50;
}

/** How many weekly actions a qualifying run takes, from the protocol's age. */
function weeksFor(age: number | null): number {
  if (age === null) return 6;
  if (age < 180) return 8;
  if (age < 365) return 6;
  if (age < 730) return 5;
  return 4;
}

/** The category's core position and its second qualifying action, in words a farmer can follow. */
function playbook(p: SnapshotProtocol, capital: number, chain: string): { open: string; second: string } {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return {
      open: `Supply $${capital} of USDC as collateral to ${name} on ${chain} and leave the position open.`,
      second: `Borrow about 30% of the supplied value against the position on ${name} and repay it a week later, so the account shows both sides of the market.`,
    };
  }
  if (c.includes('dex') || c.includes('liquidity')) {
    return {
      open: `Provide $${capital} split evenly across both assets of ${name}'s busiest pool on ${chain}.`,
      second: `Make two small swaps through ${name}'s own interface each week, so the wallet records trading volume as well as liquidity.`,
    };
  }
  if (c.includes('bridge')) {
    return {
      open: `Bridge $${capital} of USDC from Ethereum to ${chain} through ${name} and spend the bridged funds in one app on the far side.`,
      second: `Bridge a smaller amount back a week later, so the wallet shows round trips in both directions rather than a one-way exit.`,
    };
  }
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('options') || c.includes('interest rate')) {
    return {
      open: `Deposit $${capital} of USDC as margin on ${name} and open one small hedged position, long and short the same asset in equal size.`,
      second: `Roll the hedge once a week: close both legs and reopen them, keeping the account active without taking a directional bet.`,
    };
  }
  if (c.includes('prediction')) {
    return {
      open: `Fund $${capital} on ${name} and take one position in its most liquid market.`,
      second: `Take a second position in a different market each week, and settle or sell every position before it expires.`,
    };
  }
  if (c.includes('restak') || c.includes('staking')) {
    return {
      open: `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token in the same wallet.`,
      second: `Claim any staking rewards the receipt accrues each week and restake them, so the position compounds on the record.`,
    };
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('index')) {
    return {
      open: `Deposit $${capital} into one ${name} vault on ${chain} and keep the vault shares unmoved.`,
      second: `Add a small top-up of about 10% of the first deposit each fortnight, so the account shows a saver building a position, not a one-off visit.`,
    };
  }
  if (c.includes('rwa') || c.includes('stable') || c.includes('basis')) {
    return {
      open: `Mint or deposit $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it in the farming wallet.`,
      second: `Claim the yield the position pays each week and re-deposit it, so the balance grows on the record week by week.`,
    };
  }
  if (c.includes('insurance')) {
    return {
      open: `Buy $${capital} of cover from ${name} on ${chain} for the longest term it offers and keep the policy active.`,
      second: `Renew or extend the cover when it lapses, so the wallet shows a continuing customer rather than a single purchase.`,
    };
  }
  if (c.includes('chain')) {
    return {
      open: `Bridge $${capital} of USDC onto ${chain} and hold it in the farming wallet as the chain's native activity begins.`,
      second: `Make one small transfer or swap on ${chain} each week, so the wallet is an early, regular user of the network itself.`,
    };
  }
  if (c.includes('yield') || c.includes('farm')) {
    return {
      open: `Deposit $${capital} of USDC into ${name}'s main vault on ${chain} and keep the shares unmoved.`,
      second: `Harvest the vault's rewards each week and re-deposit them into the same vault, so the position compounds on the record.`,
    };
  }
  if (c.includes('privacy') || c.includes('payment') || c.includes('card')) {
    return {
      open: `Fund $${capital} on ${name} through ${chain} and make one ordinary payment or transfer with it.`,
      second: `Repeat one small payment each week, so the account reads as a regular user of the product, not a visitor.`,
    };
  }
  return {
    open: `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`,
    second: `Repeat a small deposit of about 10% of the first each fortnight, so the account shows continuing use rather than a single visit.`,
  };
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time, all derived from the
 * protocol's own record (category, first chain, TVL, age, chain count). No name is special-cased:
 * two protocols with the same record shape get the same plan shape, with their own figures in it.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): string[] {
  const chain = chainOf(p);
  const gas = gasFor(chain);
  const capital = capitalFor(p);
  const weeks = weeksFor(age);
  const play = playbook(p, capital, chain);
  const steps: { text: string; cost: string; time: string }[] = [
    {
      text: `Set up one fresh wallet for ${p.name} alone, fund it from an exchange withdrawal, and keep its seed phrase written down offline.`,
      cost: `${gas.label} for the first funding transaction`,
      time: '10 minutes',
    },
    {
      text: play.open,
      cost: `$${capital} of capital and ${gas.label}`,
      time: '20 minutes to set up',
    },
    {
      text: play.second,
      cost: `${gas.label} each time it is done`,
      time: '10 minutes each time',
    },
    {
      text: `Keep one qualifying action a week for ${weeks} weeks: a deposit, a swap, a claim or a vote through ${p.name}'s own interface, never a third-party bot.`,
      cost: `about $${(gas.usd * weeks).toFixed(gas.usd < 1 ? 2 : 0)} of gas across the ${weeks} weeks`,
      time: `10 minutes a week for ${weeks} weeks`,
    },
  ];
  if (p.chains.length >= 2) {
    steps.push({
      text: `Repeat the core position on ${p.chains[1]}, the second chain ${p.name} counts TVL on, at half size, so the farm is not riding on one network's snapshot.`,
      cost: `about $${Math.round(capital / 2)} of extra capital and ${gasFor(p.chains[1]!).label}`,
      time: '20 minutes',
    });
  } else {
    steps.push({
      text: `Deepen the same position once, midway through the ${weeks} weeks, by about 25% of the first deposit, so the record shows a farmer adding to a position that is working.`,
      cost: `about $${Math.round(capital / 4)} of extra capital and ${gas.label}`,
      time: '10 minutes',
    });
  }
  steps.push(
    {
      text: `Open ${p.name}'s own points or rewards page before withdrawing anything, and claim only from a link that page itself publishes.`,
      cost: 'nothing to check, and never pay a fee to claim',
      time: '10 minutes',
    },
    {
      text: `Log the wallet, the dates and every transaction hash in a farm log, and re-check this board after each snapshot: unwind the position if ${p.name} records a token or its TVL falls by half.`,
      cost: 'nothing but the log itself',
      time: '5 minutes to start, 10 minutes a month to review',
    },
  );
  return steps.map(stepText);
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's form for data.js: everything the dashboard renders, farm plan included. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    watchlist: row.watchlist,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    peer_multiple: row.model.peer_multiple,
    peer_count: row.model.peer_count,
    category_median: row.model.category_median,
    global_multiple: row.model.global_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
    age_is_prior: row.model.age_is_prior,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const stats = peerStats(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !r.watchlist).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    global_multiple: round4(stats.global_multiple),
    peer_count: stats.peer_count,
    median_age_days: stats.median_age_days,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) {
      const trimmed = s.trim();
      if (trimmed.length < 20 || trimmed.length > 600) return `${r.slug} has a farm step of ${trimmed.length} characters`;
    }
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
