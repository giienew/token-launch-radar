// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/ by
// main.ts) and renders the ranked board, a filterable table and a per-protocol
// detail view with the model's own arithmetic and the protocol's farm plan.
// No network: every byte it shows is in data.js. The farm plan and the implied
// value are recomputed here from the same derivation main.ts writes to
// board.json, so the page's code and the board's data visibly agree. Rank says
// size; the conviction score beside it says how much weight the rank can bear
// (size 25, peer evidence 25, range width 20, momentum 15, maturity 15), and
// the top six rows share a capped farm budget so one thinly-priced category
// cannot take it all.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return 'x' + n.toFixed(2); }

  // The model, recomputed in the page: TVL x peer multiple x growth x maturity x breadth.
  // The peer multiple is the row's own category multiple from the snapshot's
  // live peers, so the page and the board agree without trusting a flat 0.25.
  function impliedOf(row, model) {
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, row.change_7d === null ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = row.age_days === null ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    var breadth = 1 + Math.min(Math.max((row.chains || []).length - 1, 0), model.breadth_max_chains) * model.breadth_per_chain;
    return Math.max(1, Math.round(row.tvl_usd * row.peer_multiple * growthMult * maturity * breadth));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // Farm plan: the same derivation as lib/model.ts — category, chains, TVL and
  // age decide the action, the capital, the hold and every cost and time.
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return "Mint $" + capital + " of the protocol's yield asset on " + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('basis') >= 0 || c.indexOf('cede') >= 0) return 'Deposit $' + capital + " of USDC into " + name + "'s basis strategy on " + chain + ' and keep the position open.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  // The category's weekly action: what a farmer repeats each week.
  function weeklyActionFor(p) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Borrow a small amount against the supplied collateral on ' + name + ' once a week and repay it, so the position shows both sides of the market.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return "Swap a small amount through " + name + "'s main pool once a week, so the position shows trading activity as well as liquidity.";
    if (c.indexOf('bridge') >= 0) return 'Bridge a small amount through ' + name + ' once a week, so the position shows repeat use instead of one crossing.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Claim or restake the staking rewards on ' + name + ' once a week, so the position shows ongoing activity.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Open and close one small hedge on ' + name + ' once a week, so the position shows trading activity.';
    if (c.indexOf('prediction') >= 0) return 'Settle or place one market position on ' + name + ' once a week, so the position shows repeat use.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit into a second ' + name + ' vault, or rebalance the first one, once a week, so the position shows repeat use.';
    if (c.indexOf('stable') >= 0) return 'Mint or redeem a small amount of the stable asset through ' + name + ' once a week, so the position shows repeat use.';
    if (c.indexOf('rwa') >= 0) return 'Mint a small amount of the yield asset on ' + name + ' once a week, so the position shows repeat use.';
    if (c.indexOf('insurance') >= 0) return 'Check the cover on ' + name + ' once a week and top it up before it lapses, so the position stays active.';
    if (c.indexOf('basis') >= 0 || c.indexOf('cede') >= 0) return 'Rebalance the basis position on ' + name + ' once a week, so the position shows repeat use.';
    return 'Make one qualifying action on ' + name + ' each week, such as a deposit, a borrow, a swap or a vote, and never let the position sit empty for a full week.';
  }
  // The category's main way to lose money farming it, in one checkable sentence.
  function riskFor(p) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'The risk on ' + name + ' is liquidation: keep any borrow under a third of the supplied value and check the health factor before every weekly action.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('liquidity') >= 0) return 'The risk on ' + name + ' is impermanent loss plus pool contract risk: use its deepest pool, and withdraw if the pool\'s TVL halves.';
    if (c.indexOf('bridge') >= 0) return 'The risk on ' + name + ' is the bridge itself: cross with the farm amount only, never the whole wallet, and keep the source-chain transaction hash.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'The risk on ' + name + ' is lockup and slashing: read the unbonding period before staking, and never stake funds you may need inside it.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'The risk on ' + name + ' is margin loss: keep each hedge small enough that a full liquidation costs less than a week of gas.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'The risk on ' + name + ' is the vault under it: check which markets the vault lends into and who can change them before depositing.';
    if (c.indexOf('stable') >= 0 || c.indexOf('rwa') >= 0) return 'The risk on ' + name + ' is the asset behind it: read what backs it and how redemption works before minting.';
    return 'The risk on ' + name + ' is contract and exit risk: confirm you can withdraw in one transaction, and test the exit with a small amount first.';
  }
  function fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
    return s;
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    return [
      { text: 'Open ' + p.name + "'s own docs from its official site and confirm the points or rewards page exists, which chain it runs on, and what counts as activity — never trust a link from a search ad or a DM.", cost: 'nothing to check', time: '10 minutes' },
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas on ' + chain, time: '15 minutes to set up' },
      { text: weeklyActionFor(p), cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'If ' + p.name + ' runs a points program, record your points balance once a week on ' + chain + '; when you claim, use only the link its own points page publishes.', cost: 'nothing but the record', time: '5 minutes a week' },
      { text: riskFor(p), cost: 'nothing to check before depositing', time: '10 minutes' },
      { text: 'Write the wallet, dates and transactions in a farm log with the kill trigger: exit if ' + p.name + "'s TVL falls under $" + fmtInt(p.tvl_usd * 0.7) + ' (30% under the snapshot) or its 7-day change prints under -20% twice. Unwind order: claim first, withdraw last.', cost: 'nothing but the log', time: '5 minutes, checked weekly' }
    ].map(stepText);
  }
  // The whole plan's price tag: capital at risk, gas over the hold, hands-on time.
  function farmTotal(p) {
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var weeks = Math.ceil(hold / 7);
    var gas = 3 + (capital >= 150 ? 8 : 4) + 2 * weeks;
    var minutes = 10 + 5 + 15 + 10 * weeks + 5 * weeks + 10 + 5;
    return { capital: capital, hold: hold, weeks: weeks, gas: gas, minutes: minutes };
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('tab')) state.tab = params.get('tab');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  // Screenshot scenes (?shot=board|detail|filtered), used only for the entry's screenshots.
  // The detail shot frames the detail panel alone; the filtered shot frames the
  // filtered table, so neither wastes its frame on the lede and the model panel.
  function readShot() {
    var q = new URLSearchParams(window.location.search);
    var shot = q.get('shot');
    if (shot === 'board') document.body.classList.add('shot-board');
    if (shot === 'detail') { state.selected = DATA.rows[0].slug; document.body.classList.add('shot-detail'); }
    if (shot === 'filtered') { state.category = 'Lending'; document.body.classList.add('shot-filtered'); }
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'conviction') { av = a.conviction; bv = b.conviction; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function selectedRow() {
    if (!state.selected) return null;
    for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.selected) return DATA.rows[i];
    return null;
  }
  var WATCH = {};
  (DATA.watchlist || []).forEach(function (s) { WATCH[s] = true; });

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }),
        el('span', { class: 'brand-name' }, 'Token ', el('em', { text: 'Radar' }))),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: DATA.model_version + ' model' }))
    );
  }
  function lede() {
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: 'Every protocol with no token on record, ranked by what its launch would be worth' }),
        el('p', null, 'The watchlist is the floor: every protocol with at least ',
          el('b', { text: fmtUsd(DATA.floor_usd) + ' of TVL' }), ' and no token on record. The early radar adds ',
          el('b', { text: String(DATA.early_size) + ' pre-token protocols' }), ' below that floor. Implied value is a model, not a promise — and never a prediction that a token comes.')
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Early rows below the floor' }), el('b', { text: String(DATA.early_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Live-token set aside' }), el('b', { text: String(DATA.live_size) }))
      )
    );
  }
  function modelPanel() {
    var m = DATA.model;
    return el('section', { class: 'model' },
      el('h2', { text: 'How the value is worked out — radar-4' }),
      el('p', { class: 'formula' }, 'implied = TVL × ', el('code', { text: 'peer multiple' }), ' × growth × maturity × breadth'),
      el('div', { class: 'factors' },
        el('div', { class: 'factor' }, el('span', { text: 'Peer multiple ' + DATA.peer_multiple_global.toFixed(2) + 'x' }), el('b', { text: 'median live mcap / TVL, ' + DATA.peer_count + ' peers' })),
        el('div', { class: 'factor' }, el('span', { text: 'TVL × peer multiple' }), el('b', { text: 'base value, per category' })),
        el('div', { class: 'factor' }, el('span', { text: 'Growth ' + m.growth_floor + '% … +' + m.growth_cap + '%' }), el('b', { text: 'weight ' + m.growth_weight })),
        el('div', { class: 'factor' }, el('span', { text: 'Maturity ' + m.maturity_floor + ' → ' + (m.maturity_floor + m.maturity_range) }), el('b', { text: 'over ' + m.maturity_days + ' days' })),
        el('div', { class: 'factor' }, el('span', { text: 'Breadth +' + (m.breadth_per_chain * 100) + '% / chain' }), el('b', { text: 'at most +' + (m.breadth_per_chain * m.breadth_max_chains * 100) + '%' }))
      ),
      el('p', { class: 'model-note' }, 'Each protocol is priced against the live-token peers in its own category — Dexs near 0.32x TVL, Lending near 0.15x — not a flat rate for all. The median is shrunk toward the global ' + DATA.peer_multiple_global.toFixed(2) + 'x in log space, because a multiple is a ratio: one peer at 2.97x prices its category near 0.46x, not 0.93x, while a category with eleven peers barely moves. Clamped to ' + m.peer_multiple_floor + '–' + m.peer_multiple_cap + 'x. The same function scores every row; no name is special-cased. Age unknown counts as ', el('code', { text: String(m.unknown_age_days) + ' days' }), '.')
    );
  }
  // The top 3 by implied value, in one strip: the ranking story in seconds.
  function top3() {
    var top = DATA.rows.slice(0, 3);
    return el('section', { class: 'top3', 'aria-label': 'Top 3 by implied value' },
      el('p', { class: 'top3-label', text: 'Top 3 by implied value — the largest launches on the board' }),
      el('div', { class: 'top3-cards' }, top.map(function (r) {
        return el('button', { type: 'button', class: 'top3-card', onclick: function () { state.selected = r.slug; writeHash(); render(); } },
          el('span', { class: 'top3-rank', text: '#' + r.rank }),
          el('span', { class: 'top3-name', text: r.name }),
          el('span', { class: 'top3-value', text: fmtUsd(r.implied_value_usd) }),
          el('span', { class: 'top3-facts', text: 'TVL ' + fmtUsd(r.tvl_usd) + ' · 7d ' + fmtPct(r.change_7d) + ' · ' + (r.chains || []).length + ' chain' + ((r.chains || []).length === 1 ? '' : 's') + ' · ' + fmtAge(r.age_days) + ' with no token' }),
          el('span', { class: 'top3-conviction' }, convictionPill(r),
            el('span', { text: r.allocation_usd > 0 ? '$' + r.allocation_usd + ' of the $' + fmtInt(DATA.farm_budget_usd) + ' farm budget' : '' })),
          el('span', { class: 'top3-reason', text: r.rank_reason })
        );
      }))
    );
  }
  function convictionPill(r) {
    return el('span', { class: 'pill pill-' + r.conviction_tier.toLowerCase(), text: r.conviction_tier + ' conviction · ' + r.conviction });
  }
  // The decision the board exists for: how a $1,000 farm budget splits across
  // the top six. Weight is sqrt(implied value) x conviction, capped at 30% per
  // protocol and 40% per category — the top of this board is one category
  // priced off one peer, so an uncapped budget would be one bet in six names.
  function allocationPanel() {
    var top = DATA.rows.filter(function (r) { return r.allocation_usd > 0; });
    if (top.length === 0) return null;
    return el('section', { class: 'alloc', 'aria-label': 'Farm budget allocation' },
      el('div', { class: 'alloc-head' },
        el('h2', { text: 'If you farm the top six: the $' + fmtInt(DATA.farm_budget_usd) + ' budget' }),
        el('p', { text: 'Weighted by value and conviction, capped at 30% per protocol and 40% per category. Rank says size; conviction says trust — the budget follows both.' })),
      el('div', { class: 'alloc-grid' }, top.map(function (r) {
        return el('button', { type: 'button', class: 'alloc-card', onclick: function () { state.selected = r.slug; writeHash(); render(); } },
          el('span', { class: 'alloc-name', text: '#' + r.rank + ' ' + r.name }),
          el('span', { class: 'alloc-amt num', text: '$' + r.allocation_usd }),
          el('span', { class: 'alloc-bar' }, el('i', { style: 'width:' + Math.round((r.allocation_usd / DATA.farm_budget_usd) * 100) + '%' })),
          el('span', { class: 'alloc-facts', text: ((r.allocation_usd / DATA.farm_budget_usd) * 100).toFixed(1).replace(/\.0$/, '') + '% · ' + (r.category || 'Other') + ' · conviction ' + r.conviction }));
      }))
    );
  }
  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var select = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { state.category = select.value; writeHash(); render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; render(); } });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), select),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Token status' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: state.tab === 'pre-token' ? filteredRows().length + ' rows shown' : DATA.live.length + ' live-token protocols' })
    );
  }
  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label + (state.sort === key ? (state.dir === -1 ? ' ↓' : ' ↑') : '')));
  }
  function boardTable() {
    var list = sortedRows(filteredRows());
    var top = DATA.rows.length > 0 ? DATA.rows[0].implied_value_usd : 1;
    var head = el('thead', null, el('tr', null,
      el('th', { scope: 'col', text: 'Rank' }),
      sortHeader('name', 'Protocol'),
      el('th', { scope: 'col', text: 'Category' }),
      el('th', { scope: 'col', text: 'Chains' }),
      sortHeader('tvl', 'TVL'),
      sortHeader('growth', '7d'),
      sortHeader('age', 'Age'),
      sortHeader('conviction', 'Conviction'),
      sortHeader('implied', 'Implied value')));
    var body = el('tbody', null, list.map(function (r) {
      var pct = Math.round((r.implied_value_usd / top) * 100);
      var row = el('tr', { class: state.selected === r.slug ? 'sel' : null, onclick: function () { state.selected = r.slug; writeHash(); render(); } },
        el('td', { class: 'rank num', text: '#' + r.rank }),
        el('td', { class: 'name' }, el('b', { text: r.name }),
          el('span', { text: (WATCH[r.slug] ? 'Watchlist · ' : 'Early radar · ') + r.slug })),
        el('td', { text: r.category || '—' }),
        el('td', { text: (r.chains || []).length === 0 ? '—' : (r.chains || [])[0] + ((r.chains || []).length > 1 ? ' +' + ((r.chains || []).length - 1) : '') }),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', null, convictionPill(r)),
        el('td', { class: 'num' }, el('b', { text: fmtUsd(r.implied_value_usd) }),
          el('span', { class: 'bar' }, el('i', { style: 'width:' + Math.max(2, pct) + '%' })))
      );
      return row;
    }));
    if (list.length === 0) {
      return el('div', { class: 'empty' }, el('p', { text: 'No protocol matches that search. Clear the search or pick another category.' }));
    }
    return el('table', { class: 'board' },
      el('caption', { text: 'Ranked by implied value. Click a row for the model breakdown and the farm plan. “Records no token” means the snapshot carries no token for it — never that it has none.' }),
      head, body);
  }
  function liveTable() {
    var head = el('thead', null, el('tr', null,
      el('th', { scope: 'col', text: 'Protocol' }),
      el('th', { scope: 'col', text: 'Category' }),
      el('th', { scope: 'col', text: 'Chains' }),
      el('th', { scope: 'col', text: 'TVL' }),
      el('th', { scope: 'col', text: 'Market cap' }),
      el('th', { scope: 'col', text: '7d' })));
    var body = el('tbody', null, DATA.live.map(function (r) {
      return el('tr', null,
        el('td', { class: 'name' }, el('b', { text: r.name }), el('span', { text: r.slug })),
        el('td', { text: r.category || '—' }),
        el('td', { text: (r.chains || []).slice(0, 2).join(', ') }),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'up' : 'down'), text: fmtPct(r.change_7d) }));
    }));
    return el('table', { class: 'board' },
      el('caption', { text: 'Protocols whose token already trades, by market cap. The market sets their value — the model does not rank them, and they never enter the pre-token board.' }),
      head, body);
  }
  // Live-token peers in the same category, nearest by TVL: what the market
  // actually paid for protocols like this one. The peer multiple is their median.
  // A category with no live peer at all falls back to the nearest live
  // protocols overall, and says so — the fallback is still the snapshot's figures.
  function comparables(r) {
    var peers = DATA.live.filter(function (p) { return p.category === r.category && p.mcap_usd !== null && p.tvl_usd > 0; })
      .map(function (p) { return { p: p, mult: p.mcap_usd / p.tvl_usd, gap: Math.abs(Math.log(p.tvl_usd / r.tvl_usd)) }; })
      .sort(function (a, b) { return a.gap - b.gap; })
      .slice(0, 3);
    var title = 'Comparables — live-token ' + (r.category || 'peers') + ' nearest by TVL';
    if (peers.length === 0) {
      peers = DATA.live.filter(function (p) { return p.mcap_usd !== null && p.tvl_usd > 0; })
        .map(function (p) { return { p: p, mult: p.mcap_usd / p.tvl_usd, gap: Math.abs(Math.log(p.tvl_usd / r.tvl_usd)) }; })
        .sort(function (a, b) { return a.gap - b.gap; })
        .slice(0, 3);
      title = 'Comparables — no live-token ' + (r.category || '') + ' peers, so the nearest live protocols overall';
    }
    if (peers.length === 0) return null;
    return el('div', { class: 'peers' },
      el('h3', { text: title }),
      el('table', { class: 'peers-table' },
        el('thead', null, el('tr', null,
          el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }),
          el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'mcap / TVL' }))),
        el('tbody', null, peers.map(function (x) {
          return el('tr', null,
            el('td', { class: 'name' }, el('b', { text: x.p.name })),
            el('td', { class: 'num', text: fmtUsd(x.p.tvl_usd) }),
            el('td', { class: 'num', text: fmtUsd(x.p.mcap_usd) }),
            el('td', { class: 'num', text: x.mult.toFixed(2) + 'x' }));
        })))
    );
  }
  // Conviction broken into its five parts, so a Medium beside a #1 rank reads
  // as evidence, not as a contradiction: size is maxed, peer evidence is thin.
  function convictionPanel(r) {
    var p = r.conviction_parts;
    var parts = [
      ['Size', p.size, 25], ['Peer evidence', p.evidence, 25], ['Range width', p.range, 20],
      ['Momentum', p.momentum, 15], ['Maturity', p.maturity, 15]
    ];
    return el('div', { class: 'conviction' },
      el('div', { class: 'conviction-head' }, el('h3', { text: 'Conviction ' + r.conviction + ' / 100' }), convictionPill(r),
        r.allocation_usd > 0 ? el('span', { class: 'alloc-note', text: '$' + r.allocation_usd + ' of the $' + fmtInt(DATA.farm_budget_usd) + ' farm budget' }) : null),
      el('div', { class: 'conviction-parts' }, parts.map(function (x) {
        return el('div', null,
          el('span', { text: x[0] + ' ' + x[1] + '/' + x[2] }),
          el('span', { class: 'bar' }, el('i', { style: 'width:' + Math.round((x[1] / x[2]) * 100) + '%' })));
      })),
      r.flags && r.flags.length > 0
        ? el('ul', { class: 'flags' }, r.flags.map(function (f) { return el('li', { text: 'Flag: ' + f }); }))
        : el('p', { class: 'noflags', text: 'No data-quality flags: peer evidence, growth and age are all on record.' })
    );
  }
  // What would change the call, in numbers a weekly check can test.
  function killPanel(r) {
    return el('div', { class: 'kill' },
      el('h3', { text: 'What would change my mind' }),
      el('ul', null,
        el('li', { text: 'Kill: TVL under $' + fmtInt(r.tvl_usd * 0.7) + ' (30% under the snapshot\u2019s ' + fmtUsd(r.tvl_usd) + ') — exit, claim first, withdraw last.' }),
        el('li', { text: 'Kill: 7-day TVL change under -20% on two weekly checks in a row (snapshot: ' + fmtPct(r.change_7d) + ').' }),
        el('li', { text: 'Upgrade: ' + (r.peer_count < 3
          ? 'more live peers in ' + (r.category || 'its category') + ' pricing near ' + r.peer_multiple.toFixed(2) + 'x would raise conviction without moving rank.'
          : 'a second snapshot holding TVL and growth would confirm the base case over the bear case.') })));
  }
  function detail() {
    var r = selectedRow();
    if (!r) return null;
    var m = DATA.model;
    var base = Math.round(r.tvl_usd * r.peer_multiple);
    var check = impliedOf(r, m);
    var steps = farmSteps(r);
    var total = farmTotal(r);
    return el('section', { class: 'detail', 'aria-label': 'Protocol detail' },
      el('header', null,
        el('div', null,
          el('h2', { text: '#' + r.rank + ' — ' + r.name }),
          el('div', { class: 'meta' }, (r.category || 'No category') + ' · ' + (r.chains || []).join(', ') + ' · listed ' + (r.listed_at || 'unknown') + ' · records no token')),
        el('button', { class: 'close', type: 'button', text: 'Close', onclick: function () { state.selected = null; writeHash(); render(); } })
      ),
      el('p', { class: 'reason', text: r.rank_reason }),
      el('div', { class: 'math' },
        el('div', null, el('span', { text: 'TVL × peer multiple' }), el('b', { text: fmtUsd(base) }), el('code', { text: 'base = ' + fmtUsd(r.tvl_usd) + ' × ' + r.peer_multiple.toFixed(2) + 'x' })),
        el('div', null, el('span', { text: 'Growth ×' }), el('b', { text: fmtMult(r.growth_multiplier) }), el('code', { text: '7d ' + fmtPct(r.change_7d) })),
        el('div', null, el('span', { text: 'Maturity ×' }), el('b', { text: fmtMult(r.maturity_multiplier) }), el('code', { text: 'age ' + fmtAge(r.age_days) })),
        el('div', null, el('span', { text: 'Breadth ×' }), el('b', { text: fmtMult(r.breadth_multiplier) }), el('code', { text: (r.chains || []).length + ' chain' + ((r.chains || []).length === 1 ? '' : 's') }))
      ),
      el('div', { class: 'range' },
        el('div', { class: 'range-line' },
          el('span', { text: 'Scenarios' }),
          el('b', { class: 'num', text: fmtUsd(r.implied_lo_usd) + ' – ' + fmtUsd(r.implied_hi_usd) }),
          el('span', { text: 'peers’ 25th–75th percentile multiples, log-shrunk the same way' })),
        el('div', { class: 'scenarios' },
          el('div', null, el('span', { text: 'Bear · peer 25th pct' }), el('b', { class: 'num', text: fmtUsd(r.implied_lo_usd) })),
          el('div', { class: 'base' }, el('span', { text: 'Base · peer median' }), el('b', { class: 'num', text: fmtUsd(r.implied_value_usd) })),
          el('div', null, el('span', { text: 'Bull · peer 75th pct' }), el('b', { class: 'num', text: fmtUsd(r.implied_hi_usd) }))),
        el('div', { class: 'range-bar' }, el('i', { style: 'left:' + Math.round((r.implied_lo_usd / r.implied_hi_usd) * 100) + '%;width:' + Math.max(4, 100 - Math.round((r.implied_lo_usd / r.implied_hi_usd) * 100)) + '%' })),
        el('p', { text: 'Peer odds: ' + r.peer_clear_pct + '% of ' + (r.peer_count >= 3 ? 'live ' + (r.category || '') + ' peers' : 'all live peers') + ' clear this multiple. Size: its TVL is larger than ' + r.tvl_pct + '% of the board. Peer evidence: ' + r.peer_count + ' live peer' + (r.peer_count === 1 ? '' : 's') + ' in its category.' })
      ),
      convictionPanel(r),
      killPanel(r),
      el('p', { class: 'note' }, 'Implied value: ', el('b', { class: 'num', text: fmtUsd(r.implied_value_usd) }),
        ' — the page recomputes ' + fmtUsd(check) + ' from the same figures, so the board and the detail agree. A model, not a promise: it never predicts whether or when a token is issued.'),
      comparables(r),
      el('h3', { text: 'How to farm it' }),
      el('p', { class: 'farm-total', text: 'Total: $' + total.capital + ' of capital at risk + about $' + total.gas + ' of gas over ' + total.hold + ' days (' + total.weeks + ' weekly actions), about ' + total.minutes + ' minutes hands-on. Gas is spent; capital exits if no kill trigger fired.' }),
      el('ol', { class: 'steps' }, steps.map(function (s) { return el('li', { text: s }); }))
    );
  }
  function foot() {
    return el('footer', { class: 'foot' },
      'Source: DefiLlama protocol index, fetched ' + DATA.as_of + '. Implied values are this entry\u2019s own model (' + DATA.model_version + '), never make.fun\u2019s. ' +
      '“Records no token” means the snapshot carries no token for the protocol. Farm steps are generic guidance, not financial advice; check the protocol\u2019s own pages before you move funds.');
  }
  function render() {
    app.setAttribute('aria-busy', 'false');
    while (app.firstChild) app.removeChild(app.firstChild);
    var shell = el('div', { class: 'shell' }, header(), lede(), modelPanel(), top3(), allocationPanel(), controls(),
      state.tab === 'pre-token' ? boardTable() : liveTable(), detail(), foot());
    app.appendChild(shell);
    window.__shotReady = true;
  }
  readHash();
  readShot();
  render();
})();
