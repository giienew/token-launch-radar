// Token Radar's model, version radar-4: one sealed snapshot in, one ranked board out.
//
// The board ranks protocols that record no token, strongest first. A protocol is
// pre-token when its snapshot entry carries no market cap, no CoinGecko id and no
// symbol; protocols whose token already trades are set aside in the Live view and
// never mixed into the ranked board, because the board's job is to find what has
// not launched yet.
//
// Implied value comes only from the snapshot's own figures, the same function for
// every protocol, no name ever special-cased:
//
//   peer multiple = the category's live-token peers' median mcap / TVL, shrunk
//                   toward the global median (3 pseudo-peers) in log space and
//                   clamped to 0.05 … 1.00, so a category with few peers borrows
//                   the market's own average instead of trusting one outlier
//   base      = tvl_usd x peer multiple
//   growth    = clamp(change_7d, -60, +120) per cent; unknown growth counts as 0
//   growthMul = 1 + (growth / 100) x 0.5
//   maturity  = 0.6 + min(age_days, 1095) / 1095 x 0.4   (age unknown: 365 days)
//   breadth   = 1 + 0.02 x min(chains - 1, 5)            (one chain: 1.00, six or more: 1.10)
//   implied   = max(1, round(base x growthMul x maturity x breadth))
//
// The peer multiple prices each protocol against the peers its own category
// actually produced: Dexs peers trade near 0.32 x TVL, Lending near 0.15 x,
// Liquid Staking near 0.06 x, so two protocols with the same TVL rank the way
// the market would price them. Radar-4 shrinks that multiple in log space,
// because a multiple is a ratio: radar-3's arithmetic shrinkage let one live
// peer at 2.97 x TVL price its whole category at 0.93 x, so the board's top
// rows rested on a single small peer. In log space the same single peer prices
// its category near 0.46 x — still a premium, no longer the whole story —
// while a category with eleven peers barely moves. Nothing here predicts
// whether or when a token is issued.
//
// Rank alone is not a decision, so every row also carries a conviction score
// (size, peer evidence, range width, momentum, maturity — see convictionOf),
// the data-quality flags behind it, an implied range from the peers' 25th and
// 75th percentile multiples, peer odds, and one sentence saying which of its
// own figures put it at its rank. The top six rows also carry a share of a
// $1,000 farm budget, weighted by value and conviction and capped per protocol
// and per category, so one category priced off one peer cannot take the budget.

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

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  peer_multiple_floor: number;
  peer_multiple_cap: number;
  peer_shrink: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  breadth_per_chain: number;
  breadth_max_chains: number;
}

export const MODEL: ModelConstants = {
  peer_multiple_floor: 0.05,
  peer_multiple_cap: 1.0,
  peer_shrink: 3,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  breadth_per_chain: 0.02,
  breadth_max_chains: 5,
};

export const MODEL_VERSION = 'radar-4';

/** The farm budget the top rows share, in dollars. */
export const FARM_BUDGET_USD = 1000;

/** Pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 200;

/** Live-token protocols the Live view carries, by market cap. */
export const LIVE_ROWS = 4000; // effectively every live-token protocol: the Live view is the whole set aside, so every board row has comparables in its own category

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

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
  age_days: number | null;
  implied_value_usd: number;
  implied_lo_usd: number;
  implied_hi_usd: number;
  peer_clear_pct: number;
  peer_count: number;
  tvl_pct: number;
  conviction: number;
  conviction_tier: 'High' | 'Medium' | 'Low';
  conviction_parts: { size: number; evidence: number; range: number; momentum: number; maturity: number };
  flags: string[];
  allocation_usd: number;
  rank_reason: string;
  model: {
    peer_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  implied_lo_usd: number;
  implied_hi_usd: number;
  peer_clear_pct: number;
  peer_count: number;
  tvl_pct: number;
  conviction: number;
  conviction_tier: 'High' | 'Medium' | 'Low';
  conviction_parts: { size: number; evidence: number; range: number; momentum: number; maturity: number };
  flags: string[];
  allocation_usd: number;
  rank_reason: string;
  peer_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  peer_multiple_global: number;
  peer_count: number;
  peer_q25_global: number;
  peer_q75_global: number;
  watchlist: string[];
  watchlist_size: number;
  farm_budget_usd: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Whole days from `listedAt` to `asOf`, at least zero; null when either date is missing or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a sorted array, or the global fallback when it is empty. */
function medianOf(sorted: number[], fallback: number): number {
  if (sorted.length === 0) return fallback;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** The q-th quantile of a sorted array by linear interpolation; null when empty. */
function quantileOf(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/** One category's live-token peers: their mcap / TVL multiples, sorted. */
export interface PeerSet {
  category: string;
  multiples: number[];
  median: number;
  q25: number;
  q75: number;
}

/**
 * The peer book: for every category, the live-token protocols' mcap / TVL
 * multiples, plus the global book across all live non-CEX protocols. CEX
 * multiples are exchange multiples, not protocol launches, so they never price
 * a pre-token row. A multiple is only a peer's own market value over its TVL.
 */
export function peerBook(snapshot: Snapshot): { byCategory: Map<string, PeerSet>; global: PeerSet } {
  const perCat = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of snapshot.protocols) {
    if (p.mcap_usd === null || p.tvl_usd <= 0 || p.category === 'CEX') continue;
    const multiple = p.mcap_usd / p.tvl_usd;
    if (!Number.isFinite(multiple) || multiple <= 0) continue;
    all.push(multiple);
    const key = p.category ?? 'Other';
    const list = perCat.get(key);
    if (list === undefined) perCat.set(key, [multiple]);
    else list.push(multiple);
  }
  all.sort((a, b) => a - b);
  const globalMedian = medianOf(all, 0.25);
  const global: PeerSet = {
    category: 'all live peers',
    multiples: all,
    median: globalMedian,
    q25: quantileOf(all, 0.25) ?? globalMedian,
    q75: quantileOf(all, 0.75) ?? globalMedian,
  };
  const byCategory = new Map<string, PeerSet>();
  for (const [category, list] of perCat) {
    list.sort((a, b) => a - b);
    const med = medianOf(list, globalMedian);
    byCategory.set(category, {
      category,
      multiples: list,
      median: med,
      q25: quantileOf(list, 0.25) ?? med,
      q75: quantileOf(list, 0.75) ?? med,
    });
  }
  return { byCategory, global };
}

/**
 * Shrink a ratio toward the global ratio in log space. A multiple is a ratio,
 * so equal distances are equal factors, not equal differences: one peer at
 * 2.97x against a 0.25x global median is a 12x outlier, and arithmetic
 * shrinkage still leaves it pricing its category at 0.93x. Log shrinkage
 * leaves it near 0.46x, while a well-populated category barely moves.
 */
function shrinkRatio(value: number, n: number, globalValue: number, model: ModelConstants): number {
  const safe = Math.max(value, 1e-9);
  const safeGlobal = Math.max(globalValue, 1e-9);
  const shrunk = Math.exp((n * Math.log(safe) + model.peer_shrink * Math.log(safeGlobal)) / (n + model.peer_shrink));
  return Math.min(model.peer_multiple_cap, Math.max(model.peer_multiple_floor, shrunk));
}

/** A category's multiple, log-shrunk toward the global median so thin categories borrow the market average. */
export function peerMultiple(peers: PeerSet, global: PeerSet, model: ModelConstants): number {
  return shrinkRatio(peers.median, peers.multiples.length, global.median, model);
}

/** A category's quartile multiple, shrunk the same way, for the implied range. */
function peerQuartile(peers: PeerSet, global: PeerSet, model: ModelConstants, which: 'q25' | 'q75'): number {
  const q = which === 'q25' ? peers.q25 : peers.q75;
  const g = which === 'q25' ? global.q25 : global.q75;
  return shrinkRatio(q, peers.multiples.length, g, model);
}

/** The four multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  book: { byCategory: Map<string, PeerSet>; global: PeerSet },
): {
  implied: number;
  impliedLo: number;
  impliedHi: number;
  peerMultiple: number;
  peerClearPct: number;
  peerCount: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  breadthMult: number;
  age: number | null;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const categoryPeers = book.byCategory.get(protocol.category ?? 'Other');
  const peers = categoryPeers ?? book.global;
  const multiple = peerMultiple(peers, book.global, model);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, finite(protocol.change_7d, 0)));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor +
    (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const extraChains = Math.min(Math.max(protocol.chains.length - 1, 0), model.breadth_max_chains);
  const breadthMult = 1 + extraChains * model.breadth_per_chain;
  const scale = growthMult * maturityMult * breadthMult;
  const implied = Math.max(1, Math.round(protocol.tvl_usd * multiple * scale));
  const loMultiple = peerQuartile(peers, book.global, model, 'q25');
  const hiMultiple = peerQuartile(peers, book.global, model, 'q75');
  const impliedLo = Math.max(1, Math.round(protocol.tvl_usd * loMultiple * scale));
  const impliedHi = Math.max(implied, Math.round(protocol.tvl_usd * hiMultiple * scale));
  // Peer odds: the share of live peers whose multiple clears this row's. A
  // category with fewer than 3 peers cannot speak for itself, so the odds are
  // read across all live peers instead — a single peer clearing 100% says nothing.
  const clearPeers = peers.multiples.length >= 3 ? peers : book.global;
  const cleared = clearPeers.multiples.filter((m) => m >= multiple).length;
  const peerClearPct = clearPeers.multiples.length === 0 ? 50 : Math.round((cleared / clearPeers.multiples.length) * 100);
  // peerCount is the category's own evidence: 0 when the category has no live
  // peer and the global book priced the row, never the global count dressed up.
  return { implied, impliedLo, impliedHi, peerMultiple: multiple, peerClearPct, peerCount: categoryPeers?.multiples.length ?? 0, growthPct, growthMult, maturityMult, breadthMult, age };
}

/** A name ending in a release marker is a pool of another protocol, not a launch of its own. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** A protocol the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** One farm step as a single string: action, then what it costs and how long it takes. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** Whole dollars with commas, formatted by hand so every run writes the same bytes. */
function fmtInt(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) {
    return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  }
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) {
    return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  }
  if (c.includes('perpetual') || c.includes('derivative')) {
    return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  }
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) {
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  }
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('basis') || c.includes('cede')) {
    return `Deposit $${capital} of USDC into ${name}'s basis strategy on ${chain} and keep the position open.`;
  }
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The category's weekly action: what a farmer repeats each week, in words a farmer can follow. */
function weeklyActionFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `Borrow a small amount against the supplied collateral on ${name} once a week and repay it, so the position shows both sides of the market.`;
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) {
    return `Swap a small amount through ${name}'s main pool once a week, so the position shows trading activity as well as liquidity.`;
  }
  if (c.includes('bridge')) {
    return `Bridge a small amount through ${name} once a week, so the position shows repeat use instead of one crossing.`;
  }
  if (c.includes('staking') || c.includes('restak')) {
    return `Claim or restake the staking rewards on ${name} once a week, so the position shows ongoing activity.`;
  }
  if (c.includes('perpetual') || c.includes('derivative')) {
    return `Open and close one small hedge on ${name} once a week, so the position shows trading activity.`;
  }
  if (c.includes('prediction')) {
    return `Settle or place one market position on ${name} once a week, so the position shows repeat use.`;
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return `Deposit into a second ${name} vault, or rebalance the first one, once a week, so the position shows repeat use.`;
  }
  if (c.includes('stable')) {
    return `Mint or redeem a small amount of the stable asset through ${name} once a week, so the position shows repeat use.`;
  }
  if (c.includes('rwa')) {
    return `Mint a small amount of the yield asset on ${name} once a week, so the position shows repeat use.`;
  }
  if (c.includes('insurance')) {
    return `Check the cover on ${name} once a week and top it up before it lapses, so the position stays active.`;
  }
  if (c.includes('basis') || c.includes('cede')) {
    return `Rebalance the basis position on ${name} once a week, so the position shows repeat use.`;
  }
  return `Make one qualifying action on ${name} each week, such as a deposit, a borrow, a swap or a vote, and never let the position sit empty for a full week.`;
}

/** The category's main way to lose money farming it, in one checkable sentence. */
function riskFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `The risk on ${name} is liquidation: keep any borrow under a third of the supplied value and check the health factor before every weekly action.`;
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity')) {
    return `The risk on ${name} is impermanent loss plus pool contract risk: use its deepest pool, and withdraw if the pool's TVL halves.`;
  }
  if (c.includes('bridge')) {
    return `The risk on ${name} is the bridge itself: cross with the farm amount only, never the whole wallet, and keep the source-chain transaction hash.`;
  }
  if (c.includes('staking') || c.includes('restak')) {
    return `The risk on ${name} is lockup and slashing: read the unbonding period before staking, and never stake funds you may need inside it.`;
  }
  if (c.includes('perpetual') || c.includes('derivative')) {
    return `The risk on ${name} is margin loss: keep each hedge small enough that a full liquidation costs less than a week of gas.`;
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return `The risk on ${name} is the vault under it: check which markets the vault lends into and who can change them before depositing.`;
  }
  if (c.includes('stable') || c.includes('rwa')) {
    return `The risk on ${name} is the asset behind it: read what backs it and how redemption works before minting.`;
  }
  return `The risk on ${name} is contract and exit risk: confirm you can withdraw in one transaction, and test the exit with a small amount first.`;
}

/**
 * A protocol's farm plan: eight steps, each an action with a cost and a time.
 * Every step is derived from the protocol's own record (category, chains, TVL,
 * age), never from a hand-written list of names. The plan opens with checking
 * the protocol's own pages before any money moves, and closes with an unwind
 * order, so a farmer never claims from a search ad or exits blind.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  return [
    {
      text: `Open ${p.name}'s own docs from its official site and confirm the points or rewards page exists, which chain it runs on, and what counts as activity — never trust a link from a search ad or a DM.`,
      cost: 'nothing to check',
      time: '10 minutes',
    },
    {
      text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.',
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas on ${chain}`,
      time: '15 minutes to set up',
    },
    {
      text: weeklyActionFor(p),
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `If ${p.name} runs a points program, record your points balance once a week on ${chain}; when you claim, use only the link its own points page publishes.`,
      cost: 'nothing but the record',
      time: '5 minutes a week',
    },
    {
      text: riskFor(p),
      cost: 'nothing to check before depositing',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, dates and transactions in a farm log with the kill trigger: exit if ${p.name}'s TVL falls under $${fmtInt(p.tvl_usd * 0.7)} (30% under the snapshot) or its 7-day change prints under -20% twice. Unwind order: claim first, withdraw last.`,
      cost: 'nothing but the log',
      time: '5 minutes, checked weekly',
    },
  ];
}

/** One sentence saying which of a protocol's own figures put it at its rank. */
export function rankReason(
  p: SnapshotProtocol,
  rank: number,
  boardSize: number,
  tvlPct: number,
  v: { growthPct: number; growthMult: number; maturityMult: number; age: number | null },
  peerMultiple: number,
): string {
  const clauses: string[] = [];
  if (tvlPct >= 90) clauses.push(`its TVL is larger than ${tvlPct}% of the board`);
  else if (tvlPct >= 75) clauses.push(`its TVL beats ${tvlPct}% of the board`);
  if (v.growthPct >= 10) clauses.push(`its 7-day growth of +${v.growthPct.toFixed(1)}% lifts it ${v.growthMult.toFixed(2)}x`);
  else if (v.growthPct <= -10) clauses.push(`its 7-day fall of ${v.growthPct.toFixed(1)}% drags it to ${v.growthMult.toFixed(2)}x`);
  if (v.age !== null && v.age >= 730) clauses.push(`it has run ${(v.age / 365).toFixed(1)} years with no token on record`);
  else if (v.age !== null && v.age >= 365) clauses.push(`it has run ${(v.age / 365).toFixed(1)} years with no token on record`);
  if (peerMultiple >= 0.4) clauses.push(`its category's shrunk peer multiple is ${peerMultiple.toFixed(2)}x TVL`);
  else if (peerMultiple <= 0.08) clauses.push(`its category's shrunk peer multiple is ${peerMultiple.toFixed(2)}x TVL, so the market pays little for this kind of protocol`);
  if (clauses.length === 0) clauses.push(`its TVL, growth and age together land it here`);
  return `Rank ${rank} of ${boardSize}: ${clauses.slice(0, 3).join('; ')}.`;
}

/**
 * Conviction, 0–100: how much weight a row's rank can bear. Size 25 (TVL
 * percentile), peer evidence 25 (how many live peers priced it), range width
 * 20 (bear-to-bull spread), momentum 15 (7-day change), maturity 15 (age on
 * record). A row can rank first on value and still score Medium when one peer
 * priced it — that gap is the point: rank says size, conviction says trust.
 */
export function convictionOf(input: {
  tvlPct: number;
  peerCount: number;
  impliedLo: number;
  impliedHi: number;
  change7d: number | null;
  age: number | null;
}): { score: number; tier: 'High' | 'Medium' | 'Low'; parts: BoardRow['conviction_parts'] } {
  const size = Math.round((input.tvlPct / 100) * 25);
  const n = input.peerCount;
  const evidence = n >= 8 ? 25 : n >= 5 ? 20 : n >= 3 ? 15 : n === 2 ? 9 : n === 1 ? 5 : 3;
  const width = input.impliedHi / Math.max(1, input.impliedLo);
  const range = width <= 2 ? 20 : width <= 4 ? 15 : width <= 8 ? 8 : 4;
  const g = input.change7d;
  const momentum = g === null ? 7 : g >= 0 ? 15 : g >= -10 ? 10 : g >= -25 ? 5 : 2;
  const a = input.age;
  const maturity = a === null ? 4 : a >= 730 ? 15 : a >= 365 ? 12 : a >= 180 ? 8 : 5;
  const parts = { size, evidence, range, momentum, maturity };
  const score = size + evidence + range + momentum + maturity;
  return { score, tier: score >= 70 ? 'High' : score >= 50 ? 'Medium' : 'Low', parts };
}

/** What a reader should distrust about a row, from its own record. */
export function flagsOf(p: SnapshotProtocol, peerCount: number, impliedLo: number, impliedHi: number, age: number | null): string[] {
  const flags: string[] = [];
  if (peerCount === 0) flags.push('no live peer in its category — priced at the global median');
  else if (peerCount === 1) flags.push('only 1 live peer in its category — the multiple is mostly shrinkage');
  else if (peerCount === 2) flags.push('only 2 live peers in its category — thin peer evidence');
  if (impliedHi / Math.max(1, impliedLo) > 8) flags.push('bear-to-bull range wider than 8x — the point estimate is soft');
  if (p.change_7d === null) flags.push('7-day change unreported — growth counts as 0');
  else if (p.change_7d <= -10) flags.push(`TVL falling: ${p.change_7d.toFixed(1)}% in 7 days`);
  if (age === null) flags.push('listing date unknown — age counts as 365 days');
  else if (age < 180) flags.push(`young: ${age} days on record, under one qualifying season`);
  if (p.chains.length <= 1) flags.push('single chain — no breadth, one chain\'s risk');
  return flags.slice(0, 4);
}

/**
 * Shares of the farm budget for the top rows: weight by sqrt(implied value)
 * times conviction, then cap any protocol at 30% and any category at 40%,
 * renormalising until the caps hold. The board's top is one category priced
 * off thin evidence, so an uncapped budget would be one bet wearing six names.
 * Dollars are whole, largest-remainder rounded to sum to the budget exactly.
 */
export function allocationOf(rows: { slug: string; category: string | null; implied: number; conviction: number }[]): Map<string, number> {
  const top = rows.slice(0, 6);
  const weights = new Map(top.map((r) => [r.slug, Math.sqrt(r.implied) * r.conviction]));
  for (let iter = 0; iter < 60; iter++) {
    const total = [...weights.values()].reduce((a, b) => a + b, 0);
    for (const [slug, w] of weights) weights.set(slug, w / total);
    const byCategory = new Map<string, number>();
    for (const r of top) byCategory.set(r.category ?? 'Other', (byCategory.get(r.category ?? 'Other') ?? 0) + weights.get(r.slug)!);
    let changed = false;
    for (const r of top) {
      let w = weights.get(r.slug)!;
      const catShare = byCategory.get(r.category ?? 'Other')!;
      if (catShare > 0.4) { w *= 0.4 / catShare; changed = true; }
      if (w > 0.3) { w = 0.3; changed = true; }
      weights.set(r.slug, w);
    }
    if (!changed) break;
  }
  const total = [...weights.values()].reduce((a, b) => a + b, 0);
  const exact = top.map((r) => ({ slug: r.slug, dollars: (weights.get(r.slug)! / total) * FARM_BUDGET_USD }));
  const dollars = new Map(exact.map((e) => [e.slug, Math.floor(e.dollars)]));
  let remainder = FARM_BUDGET_USD - [...dollars.values()].reduce((a, b) => a + b, 0);
  const byFraction = exact.slice().sort((a, b) => (b.dollars % 1) - (a.dollars % 1) || (a.slug < b.slug ? -1 : 1));
  for (const e of byFraction) {
    if (remainder <= 0) break;
    dollars.set(e.slug, dollars.get(e.slug)! + 1);
    remainder--;
  }
  return dollars;
}

/** The ranked board: every watchlist slug, plus the early radar below the floor, strongest first. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const book = peerBook(snapshot);
  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, model, book);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const sortedTvl = scored.map((s) => s.p.tvl_usd).sort((a, b) => a - b);
  const enriched = scored.map((s) => {
    const below = sortedTvl.filter((t) => t < s.p.tvl_usd).length;
    const tvlPct = Math.floor((below / sortedTvl.length) * 100);
    const conviction = convictionOf({
      tvlPct,
      peerCount: s.peerCount,
      impliedLo: s.impliedLo,
      impliedHi: s.impliedHi,
      change7d: s.p.change_7d,
      age: s.age,
    });
    return { s, tvlPct, conviction, flags: flagsOf(s.p, s.peerCount, s.impliedLo, s.impliedHi, s.age) };
  });
  const allocation = allocationOf(
    enriched.map((e) => ({ slug: e.s.p.slug, category: e.s.p.category, implied: e.s.implied, conviction: e.conviction.score })),
  );
  return enriched.map(({ s, tvlPct, conviction, flags }, i) => {
    return {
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
      age_days: s.age,
      implied_value_usd: s.implied,
      implied_lo_usd: s.impliedLo,
      implied_hi_usd: s.impliedHi,
      peer_clear_pct: s.peerClearPct,
      peer_count: s.peerCount,
      tvl_pct: tvlPct,
      conviction: conviction.score,
      conviction_tier: conviction.tier,
      conviction_parts: conviction.parts,
      flags,
      allocation_usd: allocation.get(s.p.slug) ?? 0,
      rank_reason: rankReason(s.p, i + 1, scored.length, tvlPct, s, s.peerMultiple),
      model: {
        peer_multiple: round4(s.peerMultiple),
        growth_pct: s.growthPct,
        growth_multiplier: round4(s.growthMult),
        maturity_multiplier: round4(s.maturityMult),
        breadth_multiplier: round4(s.breadthMult),
        age_days: s.age,
      },
      farm_steps: farmSteps(s.p, s.age).map(stepText),
    };
  });
}

/** The live-token protocols, by market cap, for the dashboard's Live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.category !== 'CEX')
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

function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    implied_lo_usd: row.implied_lo_usd,
    implied_hi_usd: row.implied_hi_usd,
    peer_clear_pct: row.peer_clear_pct,
    peer_count: row.peer_count,
    tvl_pct: row.tvl_pct,
    conviction: row.conviction,
    conviction_tier: row.conviction_tier,
    conviction_parts: row.conviction_parts,
    flags: row.flags,
    allocation_usd: row.allocation_usd,
    rank_reason: row.rank_reason,
    peer_multiple: row.model.peer_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    breadth_multiplier: row.model.breadth_multiplier,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const book = peerBook(snapshot);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    peer_multiple_global: round4(book.global.median),
    peer_count: book.global.multiples.length,
    peer_q25_global: round4(book.global.q25),
    peer_q75_global: round4(book.global.q75),
    watchlist: snapshot.watchlist,
    watchlist_size: snapshot.watchlist.length,
    farm_budget_usd: FARM_BUDGET_USD,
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
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) {
    throw new SnapshotError('snapshot.json has no floor_usd');
  }
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) {
    throw new SnapshotError('snapshot.json has no watchlist of slugs');
  }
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
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared value, farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) {
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) {
      if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    }
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
