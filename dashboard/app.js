// Launch Radar v5 — the dashboard. Reads window.RADAR (z-data.js, written by
// main.ts from the same board as board.json) and renders the ranked board, a
// filterable table, a per-protocol detail view with its peer table and farm
// plan, the live-token comps, and the model's own validation. No network:
// every byte it shows is in z-data.js.
//
// The board opens on the Launch filter: the 198 launch candidates, strongest
// first. The other 560 rows are one click away. The first screen is the money
// view — never the full 758-row list, where the top rows are all SKIP.
//
// Row: [rank, slug, name, category, chains, tvl, 7d, age, value, lo, hi,
// rankLo, rankHi, verdict, verdictReason, cost, holdDays, peers, steps,
// status, mcap, tiers, gas7, odds, oddsPeers, lane]
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;

  var C = { rank: 0, slug: 1, name: 2, cat: 3, chains: 4, tvl: 5, chg: 6, age: 7, value: 8, lo: 9, hi: 10, rlo: 11, rhi: 12, verdict: 13, reason: 14, cost: 15, hold: 16, peers: 17, steps: 18, status: 19, mcap: 20, tiers: 21, gas7: 22, odds: 23, oddsPeers: 24, lane: 25 };
  var root = document.getElementById('board');
  var onWatchlist = {};
  (DATA.watchlist || []).forEach(function (s) { onWatchlist[s] = true; });
  var compBySlug = {};
  (DATA.comps || []).forEach(function (c) { compBySlug[c.slug] = c; });

  // The board opens on the launch candidates. Everything else is one click away.
  var view = { q: '', category: 'all', verdict: 'all', status: 'LAUNCH', wl: false, tab: 'board', sort: 'rank', dir: 1, selected: null };
  var detailFirst = false;

  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function usd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return money.format(n);
  }
  function pct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function ageText(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function mult(n) {
    if (n === null || n === undefined || !isFinite(n) || n <= 0) return 'n/a';
    return n >= 10 ? n.toFixed(1) + 'x' : n.toFixed(2) + 'x';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function oddsText(r) {
    if (r[C.status] !== 'LAUNCH') return '—';
    if (r[C.odds] <= 0) return '0 in ' + r[C.oddsPeers];
    if (r[C.odds] >= 1) return 'all';
    return '1 in ' + (1 / r[C.odds]).toFixed(1);
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var p = new URLSearchParams(hash);
    if (p.get('q')) view.q = p.get('q');
    if (p.get('category')) view.category = p.get('category');
    if (p.get('verdict')) view.verdict = p.get('verdict');
    if (p.get('status')) view.status = p.get('status');
    if (p.get('wl')) view.wl = p.get('wl') === '1';
    if (p.get('tab')) view.tab = p.get('tab');
    if (p.get('p')) { view.selected = p.get('p'); detailFirst = true; }
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (view.q) p.set('q', view.q);
    if (view.category !== 'all') p.set('category', view.category);
    if (view.verdict !== 'all') p.set('verdict', view.verdict);
    if (view.status !== 'LAUNCH') p.set('status', view.status);
    if (view.wl) p.set('wl', '1');
    if (view.tab !== 'board') p.set('tab', view.tab);
    if (view.selected) p.set('p', view.selected);
    var next = p.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function visibleRows() {
    var q = view.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (view.status !== 'all' && r[C.status] !== view.status) return false;
      if (view.category !== 'all' && (r[C.cat] || 'Other') !== view.category) return false;
      if (view.verdict !== 'all' && r[C.verdict] !== view.verdict) return false;
      if (view.wl && !onWatchlist[r[C.slug]]) return false;
      if (!q) return true;
      var hay = [r[C.name], r[C.slug], r[C.cat], (r[C.chains] || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function orderedRows(list) {
    var key = view.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a[C.name].toLowerCase(); bv = b[C.name].toLowerCase(); }
      else if (key === 'tvl') { av = a[C.tvl]; bv = b[C.tvl]; }
      else if (key === 'chg') { av = a[C.chg] === null ? -Infinity : a[C.chg]; bv = b[C.chg] === null ? -Infinity : b[C.chg]; }
      else if (key === 'age') { av = a[C.age] === null ? Infinity : a[C.age]; bv = b[C.age] === null ? Infinity : b[C.age]; }
      else if (key === 'cost') { av = a[C.cost]; bv = b[C.cost]; }
      else if (key === 'verdict') { av = a[C.verdict]; bv = b[C.verdict]; }
      else if (key === 'value') { av = a[C.value]; bv = b[C.value]; }
      else if (key === 'odds') { av = a[C.odds]; bv = b[C.odds]; }
      else { av = a[C.rank]; bv = b[C.rank]; }
      if (av < bv) return -view.dir;
      if (av > bv) return view.dir;
      return a[C.slug] < b[C.slug] ? -1 : a[C.slug] > b[C.slug] ? 1 : 0;
    });
  }

  // ---------------------------------------------------------- small builders

  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function el(tag, cls, kids) {
    var n = h(tag, cls);
    (kids || []).forEach(function (k) {
      if (k === null || k === undefined) return;
      if (typeof k === 'string') n.appendChild(document.createTextNode(k));
      else n.appendChild(k);
    });
    return n;
  }
  function linkButton(label, onClick, pressed) {
    var b = h('button', null, label);
    b.type = 'button';
    if (pressed !== undefined) b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    b.addEventListener('click', onClick);
    return b;
  }

  // ---------------------------------------------------------- header + KPIs

  function headerBar() {
    var top = el('header', 'top');
    var brand = el('div', 'brand');
    brand.appendChild(h('span', 'mark'));
    brand.appendChild(h('span', 'brand-name', 'LAUNCH RADAR'));
    brand.appendChild(h('span', 'brand-tag', 'every rank shows its peers'));
    top.appendChild(brand);
    var meta = el('div', 'top-meta');
    meta.innerHTML = 'Snapshot <b>' + esc(DATA.as_of) + '</b><span>Model <b>' + esc(DATA.model_version) + '</b></span><span>Source <b>DefiLlama protocol index</b></span>';
    top.appendChild(meta);
    return top;
  }

  function kpiStrip() {
    var v = DATA.validation;
    var a = DATA.accounting;
    var launch = DATA.rows.filter(function (r) { return r[C.status] === 'LAUNCH'; });
    var verdicts = { FARM: 0, THIN: 0, SKIP: 0 };
    launch.forEach(function (r) { verdicts[r[C.verdict]]++; });
    var topLaunch = launch[0];
    var totalLaunch = launch.reduce(function (s, r) { return s + r[C.value]; }, 0);
    function kpi(label, value, sub, hot) {
      var d = el('div', 'kpi' + (hot ? ' hot' : ''));
      d.appendChild(h('span', null, label));
      d.appendChild(h('b', null, value));
      d.appendChild(h('small', null, sub));
      return d;
    }
    return el('div', 'kpis', [
      kpi('Protocols scanned', String(a.total), a.ranked + ' launch · ' + a.tokenizedWithMcap + ' trading · ' + a.tokenRecordedNoMcap + ' recorded · ' + a.excludedNoToken + ' products'),
      kpi('Launch candidates', String(launch.length), DATA.counts.watchlist + ' watchlist + ' + (launch.length - DATA.counts.watchlist) + ' below the $50M floor'),
      kpi('Top launch implied', topLaunch ? usd(topLaunch[C.value]) : 'n/a', topLaunch ? topLaunch[C.name] + ' · #1 launch · rank #' + topLaunch[C.rank] + ' overall' : ''),
      kpi('All launch implied', usd(totalLaunch), 'sum of the ' + launch.length + ' candidates\u2019 fitted values'),
      kpi('Out-of-sample factor', '×' + v.walkForwards[0].factorMiss.toFixed(2) + ' / ×' + v.walkForwards[1].factorMiss.toFixed(2), 'walk-forward factor miss, first two cutoffs · LOOCV ×' + v.loocvFactorMiss.toFixed(2) + ' · blind error ' + v.chosenLoocvPct + '%', true),
      kpi('Token odds, base rate', (v.oddsBaseRate * 100).toFixed(1) + '%', 'of all ' + v.oddsBaseN + ' protocols have a token on record · held-out split-sample ' + (v.oddsCalibration.predicted * 100).toFixed(0) + '% predicted vs ' + (v.oddsCalibration.actual * 100).toFixed(0) + '% actual · Brier ' + v.oddsCalibration.brier.toFixed(3) + ' vs base ' + v.oddsCalibration.brierBase.toFixed(3), true),
      kpi('Farm verdicts', verdicts.FARM + ' FARM', verdicts.THIN + ' thin · ' + verdicts.SKIP + ' skip · launch rows only')
    ]);
  }

  function integrityStrip() {
    var strip = el('div', 'strip');
    (DATA.integrity || []).forEach(function (it) {
      var cell = el('div', 'strip-cell');
      cell.appendChild(h('span', null, it.label));
      cell.appendChild(h('b', null, it.value));
      strip.appendChild(cell);
    });
    return strip;
  }

  function laneCards() {
    var wrap = el('div', 'lanes');
    (DATA.lanes || []).forEach(function (ln) {
      var card = el('div', 'lane' + (view.status === ln.status ? ' on' : ''));
      card.appendChild(h('b', null, ln.name));
      card.appendChild(h('span', null, ln.count + ' protocols · ' + (ln.farmable > 0 ? ln.farmable + ' farmable' : 'no farm plan')));
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      var go = function () { view.status = ln.status; view.selected = null; writeHash(); render(); };
      card.addEventListener('click', go);
      card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      wrap.appendChild(card);
    });
    return wrap;
  }

  // ---------------------------------------------------------- controls

  function controlsBar() {
    var wrap = el('div', 'controls');
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r[C.cat] || 'Other'; }))).sort();

    var searchField = el('div', 'field');
    searchField.appendChild(h('label', null, 'Search'));
    var search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Search name, category or chain';
    search.value = view.q;
    search.setAttribute('aria-label', 'Search the board');
    search.addEventListener('input', function () { view.q = search.value; writeHash(); render(); });
    searchField.appendChild(search);
    wrap.appendChild(searchField);

    function selectField(label, options, current, onChange) {
      var f = el('div', 'field');
      f.appendChild(h('label', null, label));
      var s = document.createElement('select');
      options.forEach(function (o) {
        var op = document.createElement('option');
        op.value = o[0];
        op.textContent = o[1];
        if (o[0] === current) op.selected = true;
        s.appendChild(op);
      });
      s.addEventListener('change', function () { onChange(s.value); writeHash(); render(); });
      f.appendChild(s);
      return f;
    }
    wrap.appendChild(selectField('Status', [
      ['LAUNCH', 'Launch candidates'],
      ['all', 'All 758 protocols'],
      ['TRADING', 'Already trading'],
      ['RECORDED', 'Token recorded, no market cap'],
      ['PRODUCT', 'Wrapped / staked / bridge products']
    ], view.status, function (v) { view.status = v; }));
    wrap.appendChild(selectField('Category', [['all', 'All categories']].concat(categories.map(function (c) { return [c, c]; })), view.category, function (v) { view.category = v; }));
    wrap.appendChild(selectField('Verdict', [['all', 'All verdicts'], ['FARM', 'FARM'], ['THIN', 'THIN'], ['SKIP', 'SKIP']], view.verdict, function (v) { view.verdict = v; }));

    var wl = el('label', 'check');
    var wlBox = document.createElement('input');
    wlBox.type = 'checkbox';
    wlBox.checked = view.wl;
    wlBox.addEventListener('click', function (e) { view.wl = e.target.checked; writeHash(); render(); });
    wl.appendChild(wlBox);
    wl.appendChild(h('span', null, 'Watchlist only'));
    wrap.appendChild(wl);

    var tabs = el('div', 'tabs');
    [['board', 'Board'], ['live', 'Live comps'], ['accounted', 'Accounted for']].forEach(function (t) {
      tabs.appendChild(linkButton(t[1], function () { view.tab = t[0]; view.selected = null; writeHash(); render(); }, view.tab === t[0]));
    });
    wrap.appendChild(tabs);

    var countText = view.tab === 'board'
      ? visibleRows().length + ' of ' + DATA.rows.length + ' rows shown'
      : view.tab === 'live' ? DATA.live.length + ' live-token comps' : DATA.accounting.total + ' protocols accounted for';
    wrap.appendChild(h('span', 'count', countText));
    return wrap;
  }

  // ---------------------------------------------------------- board table

  function sortHead(key, label) {
    var natural = { rank: 1, name: 1, tvl: -1, chg: -1, age: 1, value: -1, cost: 1, verdict: 1, odds: -1 };
    var th = document.createElement('th');
    th.scope = 'col';
    var b = linkButton(label + (view.sort === key ? (view.dir < 0 ? ' v' : ' ^') : ''), function () {
      if (view.sort === key) view.dir = -view.dir;
      else { view.sort = key; view.dir = natural[key] || 1; }
      render();
    });
    th.appendChild(b);
    return th;
  }

  function boardTable() {
    var list = orderedRows(visibleRows());
    var panel = el('div', 'panel');
    if (list.length === 0) {
      var empty = el('div', 'empty');
      empty.appendChild(h('h2', null, 'No protocol matches that filter'));
      empty.appendChild(h('p', null, 'Clear the search or pick another category to see the board again.'));
      empty.appendChild(linkButton('Clear filters', function () {
        view.q = ''; view.category = 'all'; view.verdict = 'all'; view.status = 'all'; view.wl = false; writeHash(); render();
      }));
      empty.lastChild.className = 'button primary';
      panel.appendChild(empty);
      return panel;
    }
    var max = list.reduce(function (a, r) { return Math.max(a, r[C.value]); }, 1);
    var rowsHtml = list.map(function (r) {
      var growth = r[C.chg] === null ? 'n/a' : pct(r[C.chg]);
      var growthClass = r[C.chg] === null ? '' : r[C.chg] >= 0 ? 'pos' : 'neg';
      var statusLabel = r[C.status] === 'LAUNCH' ? 'LAUNCH' : r[C.status] === 'TRADING' ? 'TRADING' : r[C.status] === 'RECORDED' ? 'RECORDED' : 'PRODUCT';
      var barPct = Math.max(3, Math.round((r[C.value] / max) * 100));
      var range = r[C.status] === 'TRADING' ? 'exact — market cap' : usd(r[C.lo]) + ' – ' + usd(r[C.hi]);
      var rankRange = r[C.rlo] === r[C.rhi] ? String(r[C.rlo]) : r[C.rlo] + '–' + r[C.rhi];
      var verdictCell = r[C.status] === 'LAUNCH'
        ? '<span class="verdict ' + r[C.verdict] + '">' + r[C.verdict] + '</span>'
        : '<span class="dim">—</span>';
      var costCell = r[C.status] === 'LAUNCH' ? '$' + r[C.cost] : '—';
      return '<tr data-slug="' + esc(r[C.slug]) + '" data-selected="' + (view.selected === r[C.slug]) + '" tabindex="0">'
        + '<td class="num">' + r[C.rank] + '</td>'
        + '<td><div class="name"><span><b>' + esc(r[C.name]) + '</b>' + (onWatchlist[r[C.slug]] ? '<span class="watch">WATCHLIST</span>' : '') + '</span>'
        + '<span class="sub">' + esc(r[C.cat] || 'Other') + ' on ' + esc(r[C.chains] && r[C.chains].length ? r[C.chains].slice(0, 2).join(', ') : 'an unnamed chain') + '</span></div></td>'
        + '<td><span class="status ' + r[C.status] + '">' + statusLabel + '</span></td>'
        + '<td class="num">' + usd(r[C.tvl]) + '</td>'
        + '<td class="num ' + growthClass + '">' + growth + '</td>'
        + '<td class="num">' + ageText(r[C.age]) + '</td>'
        + '<td><div class="implied"><div class="bar" aria-hidden="true"><i style="width:' + barPct + '%"></i></div>'
        + '<span class="num">' + usd(r[C.value]) + '</span>' + (r[C.status] === 'TRADING' ? '<span class="watch">LIVE</span>' : '') + '</div></td>'
        + '<td class="num sub">' + range + '</td>'
        + '<td class="num">' + rankRange + '</td>'
        + '<td class="num">' + oddsText(r) + '</td>'
        + '<td>' + verdictCell + '</td>'
        + '<td class="num">' + costCell + '</td></tr>';
    }).join('');
    var table = document.createElement('table');
    table.className = 'board';
    table.innerHTML = '<caption class="sub">All 758 protocols, strongest value first. Launch candidates carry a fitted implied value; trading tokens carry their recorded market cap; the other two slices carry a fitted value flagged as not a launch price. Select a row for its peers and farm plan. The range is the P25–P75 predictive range from 200 bootstrap refits plus one resampled residual each; the rank range is the P5–P95 of the refits. The odds column is the share of same-age-band same-category peers with a token on record.</caption>';
    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    headRow.appendChild(sortHead('rank', 'Rank'));
    headRow.appendChild(sortHead('name', 'Protocol'));
    var thStatus = document.createElement('th'); thStatus.scope = 'col'; thStatus.textContent = 'Status'; headRow.appendChild(thStatus);
    headRow.appendChild(sortHead('tvl', 'TVL'));
    headRow.appendChild(sortHead('chg', '7d'));
    headRow.appendChild(sortHead('age', 'Age'));
    headRow.appendChild(sortHead('value', 'Implied value'));
    var thRange = document.createElement('th'); thRange.scope = 'col'; thRange.textContent = 'P25–P75 range'; headRow.appendChild(thRange);
    var thRr = document.createElement('th'); thRr.scope = 'col'; thRr.textContent = 'Rank range'; headRow.appendChild(thRr);
    headRow.appendChild(sortHead('odds', 'Token odds'));
    headRow.appendChild(sortHead('verdict', 'Verdict'));
    headRow.appendChild(sortHead('cost', 'Farm cost'));
    thead.appendChild(headRow);
    table.appendChild(thead);
    var tbody = document.createElement('tbody');
    tbody.innerHTML = rowsHtml;
    tbody.addEventListener('click', function (e) {
      var tr = e.target.closest('tr');
      if (tr) openDetail(tr.getAttribute('data-slug'));
    });
    tbody.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var tr = e.target.closest('tr');
      if (tr) { e.preventDefault(); openDetail(tr.getAttribute('data-slug')); }
    });
    table.appendChild(tbody);
    var wrap = el('div', 'table-wrap');
    wrap.appendChild(table);
    panel.appendChild(wrap);
    return panel;
  }

  // ---------------------------------------------------------- live + accounted

  function liveTable() {
    var rowsHtml = DATA.live.map(function (r) {
      return '<tr><td class="num">live</td>'
        + '<td><div class="name"><b>' + esc(r.name) + '</b><span class="sub">' + esc(r.category || 'Other') + ' on ' + esc(r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') + '</span></div></td>'
        + '<td class="num">' + usd(r.tvl_usd) + '</td>'
        + '<td class="num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</td>'
        + '<td class="num">' + usd(r.mcap_usd) + '</td>'
        + '<td class="num">' + mult(r.mcap_usd && r.tvl_usd ? r.mcap_usd / r.tvl_usd : null) + '</td></tr>';
    }).join('');
    var table = document.createElement('table');
    table.className = 'board';
    table.innerHTML = '<caption class="sub">The comps that fit the curve: the 24 largest tokenized protocols by market cap. Their values are the market\u2019s own, not a model\u2019s — and the curve is fitted on all ' + DATA.counts.comps + ' of them.</caption>'
      + '<thead><tr><th scope="col">Status</th><th scope="col">Protocol</th><th scope="col">TVL</th><th scope="col">7d</th><th scope="col">Market cap</th><th scope="col">mcap / TVL</th></tr></thead>'
      + '<tbody>' + rowsHtml + '</tbody>';
    var panel = el('div', 'panel');
    var wrap = el('div', 'table-wrap');
    wrap.appendChild(table);
    panel.appendChild(wrap);
    return panel;
  }

  function accountedPanel() {
    var a = DATA.accounting;
    function row(label, n, note) {
      return '<tr><td>' + esc(label) + '</td><td class="num">' + n + '</td><td>' + esc(note) + '</td></tr>';
    }
    var panel = el('div', 'panel');
    panel.appendChild(h('h2', null, 'All ' + a.total + ' protocols, accounted for'));
    panel.appendChild(h('p', 'sub', 'The watchlist is a floor, never a ceiling — and the board ranks every protocol the snapshot holds, each at its own kind of value.'));
    var table = document.createElement('table');
    table.className = 'mini';
    table.innerHTML = '<thead><tr><th>Slice</th><th>Count</th><th>What happens to it</th></tr></thead><tbody>'
      + row('Launch candidates', a.ranked, 'Ranked by fitted implied value, with a farm plan each: ' + a.watchlist + ' on the watchlist and ' + a.watchlistBelowFloor + ' below its $50M floor. The radar\u2019s subject.')
      + row('Already trading', a.tokenizedWithMcap, 'Ranked at their recorded market cap. Their values are the market\u2019s own, not a model\u2019s — and they are the comps that fit the curve.')
      + row('Token recorded, no market cap', a.tokenRecordedNoMcap, 'Ranked at a fitted value, flagged: a token id or symbol is on record but no market cap, so the launch is already on record. Sixteen record a market cap of $0 or less, which counts as none.')
      + row('No token recorded, excluded', a.excludedNoToken, 'Ranked at a fitted value, flagged: CEX, bridges, liquid staking and restaking, wrapped or staked products, versioned pools and exchange-named protocols. Not a launch of their own.')
      + '</tbody>';
    panel.appendChild(table);
    panel.appendChild(h('p', 'sub', 'A protocol is called pre-token only because its record shows no token. The snapshot is DefiLlama\u2019s record, not proof: a listed protocol may still have a token its record does not carry.'));
    return panel;
  }

  // ---------------------------------------------------------- scatter + method

  function scatterChart() {
    var m = DATA.model;
    var pts = (DATA.comps || []).filter(function (c) { return c.tvl_usd > 0 && c.mcap_usd > 0; });
    if (pts.length < 10) return null;
    var xs = pts.map(function (c) { return Math.log10(c.tvl_usd); });
    var ys = pts.map(function (c) { return Math.log10(c.mcap_usd); });
    var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
    var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    var W = 660, H = 360, L = 58, R = 14, T = 12, B = 36;
    function X(v) { return L + ((v - x0) / (x1 - x0)) * (W - L - R); }
    function Y(v) { return T + (1 - (v - y0) / (y1 - y0)) * (H - T - B); }
    var parts = [];
    for (var gx = x0; gx <= x1; gx++) {
      parts.push('<line class="grid" x1="' + X(gx) + '" y1="' + T + '" x2="' + X(gx) + '" y2="' + (H - B) + '"/>');
      parts.push('<text class="axis" x="' + (gx === x1 ? W - 4 : X(gx)) + '" y="' + (H - 14) + '" text-anchor="' + (gx === x1 ? 'end' : 'middle') + '">' + esc(usd(Math.pow(10, gx))) + '</text>');
    }
    for (var gy = y0; gy <= y1; gy++) {
      parts.push('<line class="grid" x1="' + L + '" y1="' + Y(gy) + '" x2="' + (W - R) + '" y2="' + Y(gy) + '"/>');
      parts.push('<text class="axis" x="' + (L - 8) + '" y="' + (Y(gy) + 4) + '" text-anchor="end">' + esc(usd(Math.pow(10, gy))) + '</text>');
    }
    pts.forEach(function (c) {
      parts.push('<circle class="dot" cx="' + X(Math.log10(c.tvl_usd)).toFixed(1) + '" cy="' + Y(Math.log10(c.mcap_usd)).toFixed(1) + '" r="2.6"/>');
    });
    parts.push('<line class="fit" x1="' + X(x0) + '" y1="' + Y(m.intercept + m.slope * x0) + '" x2="' + X(x1) + '" y2="' + Y(m.intercept + m.slope * x1) + '"/>');
    parts.push('<text class="axis" x="' + L + '" y="' + (H - 2) + '">TVL (log scale) →</text>');
    var fig = document.createElement('figure');
    fig.className = 'scatter-wrap';
    fig.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="scatter" role="img" aria-label="Scatter of the ' + pts.length + ' comps: log TVL against log market cap, with the fitted curve">' + parts.join('') + '</svg>'
      + '<figcaption class="sub">The ' + pts.length + ' comps: log TVL against log market cap, with the fitted curve. The scatter is the story — multiples span 0.00025× to 400×, so no 10-field model prices these precisely. The range, not the point, is the honest claim.</figcaption>';
    return fig;
  }

  function methodPanel() {
    var v = DATA.validation;
    var m = DATA.model;
    var offsets = Object.keys(m.offsets).map(function (c) { return [c, m.offsets[c]]; })
      .sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); }).slice(0, 8);
    var panel = el('section', 'panel');
    panel.id = 'method';
    panel.appendChild(h('h2', null, 'How a rank is earned — and how it was tested'));
    panel.appendChild(h('p', 'sub', 'One fitted curve scores every protocol. No name is special-cased, and no row is hand-picked. The same snapshot that feeds the board also grades the model, blind.'));
    var formula = el('div', 'formula');
    formula.textContent = 'implied = 10 ^ (' + m.intercept + ' + ' + m.slope + ' x log10(TVL) + category offset)';
    panel.appendChild(formula);
    panel.appendChild(h('p', null, 'Fitted by least squares on ' + v.comps + ' tokenized protocols that record a market cap. The category offset is the mean log-residual of that category\u2019s comps, shrunk n / (n + ' + m.shrink + '). Largest offsets: ' + offsets.map(function (o) { return o[0] + ' ' + (o[1] >= 0 ? '+' : '') + o[1].toFixed(2) + ' dex'; }).join(', ') + '.'));
    var sc = scatterChart();
    if (sc) panel.appendChild(sc);
    panel.appendChild(h('h3', null, 'The holdout story, in factors — not just per cents'));
    panel.appendChild(h('p', null, 'Walk-forward checks, fitted before each cutoff and tested on the protocols listed after: ' + v.walkForwards.map(function (w) { return 'before ' + w.cutoff + ' (' + w.train + ' comps), ' + w.test + ' after, median factor miss \u00d7' + w.factorMiss.toFixed(2) + ' (median error ' + w.medianErrPct + '%)'; }).join('; ') + '. Leave-one-out, the median factor miss is \u00d7' + v.loocvFactorMiss.toFixed(2) + ' on a median error of ' + v.chosenLoocvPct + '%. The flat median multiple — value a protocol at the median mcap/TVL of its peers — scores ' + v.flatMultipleLoocvPct + '% on the same blind test, worse than the fitted ' + v.chosenLoocvPct + '%.'));
    panel.appendChild(h('p', null, 'Every rank carries a P25\u2013P75 predictive range from ' + v.bootstrapRefits + ' bootstrap refits, each prediction plus one resampled in-sample residual: on the leave-one-out protocol, ' + v.predictiveHold2575Pct + '% of held-out actuals fall inside the printed range (median width \u00d7' + v.predictiveWidth2575Factor + '). The honest 90% predictive interval covers ' + v.predictiveHold90Pct + '% but is \u00d7' + v.predictiveWidth90Factor + ' wide, so it is not printed per row. The old parameter-only interval covered only 32% at its nominal 90% level, which is why v3 replaced it. The fit explains R\u00b2 ' + v.r2 + ' of log value with its category offsets (TVL alone explains 0.19); a peer\u2019s actual value typically lands within \u00d7' + v.residFactor + ' of the fit (residual SD ' + v.residSdDex + ' dex).'));
    panel.appendChild(h('h3', null, 'Token odds, from the peers\u2019 record'));
    panel.appendChild(h('p', null, 'For each launch candidate, the odds are the share of protocols in the same age band and category that have a token on record (age bands: under a year, then whole years to four-plus). The token rate rises steeply with age — 33% under a year, 80% at four years — so the peers must be age-matched, or a young protocol\u2019s odds would be overstated. Base rate: ' + (v.oddsBaseRate * 100).toFixed(1) + '% of all ' + v.oddsBaseN + ' protocols. Held-out test, split-sample: the protocols were shuffled with a fixed seed, the peer rates fitted on one half, and the other half predicted — ' + (v.oddsCalibration.predicted * 100).toFixed(1) + '% predicted vs ' + (v.oddsCalibration.actual * 100).toFixed(1) + '% actual on ' + v.oddsCalibration.n + ' protocols, Brier ' + v.oddsCalibration.brier.toFixed(3) + ' against ' + v.oddsCalibration.brierBase.toFixed(3) + ' for guessing the base rate for everyone. Odds are a base rate, not a promise: nothing here predicts whether or when a token is issued, and a candidate\u2019s odds never change its fitted value — the two are shown side by side so the reader can weigh them.'));
    panel.appendChild(h('h3', null, 'The blind test: ' + v.candidates.length + ' models, one winner'));
    var candRows = v.candidates.map(function (c) {
      return '<tr class="' + (c.chosen ? 'chosen' : 'rejected') + '"><td>' + esc(c.name) + '</td><td class="num">' + c.loocvMedianErrPct + '%</td><td>' + (c.chosen ? 'KEPT — the fitted model' : 'rejected by the blind test') + '</td></tr>';
    }).join('');
    var candTable = document.createElement('table');
    candTable.className = 'mini';
    candTable.innerHTML = '<thead><tr><th>Candidate model</th><th>Leave-one-out median error</th><th>Verdict</th></tr></thead><tbody>' + candRows + '</tbody>';
    panel.appendChild(candTable);
    var note = el('div', 'note');
    note.appendChild(h('b', null, 'Read this before trusting a rank: '));
    note.appendChild(document.createTextNode('TVL explains only about a fifth of a token\u2019s value on its own. The model was retested against ' + v.candidates.length + ' candidates in the build and about 86 more in a research round (104 total) — growth, age, chains, interactions, kernels — and none honestly beat the kept fit\u2019s ' + v.chosenLoocvPct + '%, so the fit stands and v3\u2019s gains come from the interval fix and the validation story instead. A rank without its range is a guess dressed as a price.'));
    panel.appendChild(note);
    panel.appendChild(h('h3', null, 'Farm costs, stated as estimates'));
    panel.appendChild(h('p', null, 'Gas per transaction, November 2026 estimates: Ethereum $2.50, Arbitrum $0.15, Optimism $0.10, Base $0.05, Solana $0.01, BSC $0.25, Polygon $0.05, Avalanche $0.30, Tron $0.50, Bitcoin $1.00, other chains $0.50. One farm runs 7 transactions (approve, deposit, four weekly actions, claim). Every plan is costed at three deposit sizes — $100, $500 and $1,000 — each netted to the dollar (deposit plus gas); the recommended tier is $1,000 on $1B+ of TVL, $500 on $100M+, $100 below. Hold: 60 days if listed under 180 days, 45 under a year, 30 otherwise. The deposit is locked capital, not spent money, so the verdict turns on the sunk gas cost: FARM when gas is at most 10% of the recommended deposit on at least $100M of TVL, implied value at least $10M, and 7-day growth no worse than -10%; SKIP when the implied value is under $3M, TVL under $10M, or 7-day growth under -30%; THIN in between.'));
    return panel;
  }

  // ---------------------------------------------------------- detail

  function detailPanel() {
    if (!view.selected) return null;
    var row = DATA.rows.filter(function (r) { return r[C.slug] === view.selected; })[0];
    if (!row) return null;
    var isLaunch = row[C.status] === 'LAUNCH';
    var statusNote = row[C.status] === 'LAUNCH'
      ? 'No token recorded: a launch candidate, valued by the fitted model.'
      : row[C.status] === 'TRADING'
        ? 'Token already trades: valued at its recorded market cap, not a model.'
        : row[C.status] === 'RECORDED'
          ? 'Token recorded but no market cap: the launch is already on record, so the fitted value is an estimate, not a launch price.'
          : 'Wrapped, staked, bridged or exchange product of a token that trades: not a launch of its own.';
    var m = DATA.model;
    var curve = Math.pow(10, m.intercept + m.slope * Math.log10(row[C.tvl]));
    var offset = m.offsets[row[C.cat] || 'Other'] || 0;
    var factor = Math.pow(10, offset);
    var peers = row[C.peers].map(function (s) { return compBySlug[s]; }).filter(Boolean);
    var peerMults = peers.map(function (c) { return c.mcap_usd / c.tvl_usd; }).sort(function (a, b) { return a - b; });
    var peerMedian = peerMults.length ? peerMults[Math.floor(peerMults.length / 2)] : null;
    var peerImplied = peerMedian === null ? null : Math.round(peerMedian * row[C.tvl]);

    var section = el('section', 'panel detail');
    section.id = 'detail';
    var head = el('div', 'detail-head');
    var headLeft = el('div');
    headLeft.appendChild(h('span', 'sub', 'Rank ' + row[C.rank] + ' of ' + DATA.rows.length + (onWatchlist[row[C.slug]] ? ' · on the watchlist' : ' · below the watchlist floor') + ' · ' + row[C.status] + ' · ' + row[C.lane]));
    headLeft.appendChild(h('h2', null, row[C.name]));
    headLeft.appendChild(h('p', 'sub', (row[C.cat] || 'Other') + ' on ' + (row[C.chains] && row[C.chains].length ? row[C.chains].join(', ') : 'an unnamed chain') + ' · TVL ' + usd(row[C.tvl]) + ' · 7d ' + pct(row[C.chg]) + ' · listed ' + ageText(row[C.age]) + ' ago'));
    head.appendChild(headLeft);
    head.appendChild(linkButton('Close', function () { view.selected = null; writeHash(); render(); }));
    section.appendChild(head);
    var note = el('div', 'note');
    note.appendChild(h('b', null, row[C.status] + ': '));
    note.appendChild(document.createTextNode(statusNote));
    section.appendChild(note);

    var grid = el('div', 'detail-grid');
    var left = el('div');
    left.appendChild(h('h3', null, 'Where the value comes from'));
    var eq = el('div', 'equation');
    function eqRow(label, value) {
      var d = el('div');
      d.appendChild(h('span', null, label));
      d.appendChild(h('b', null, value));
      return d;
    }
    eq.appendChild(eqRow('TVL', usd(row[C.tvl])));
    if (row[C.status] === 'TRADING') {
      eq.appendChild(eqRow('Market cap (recorded)', usd(row[C.mcap])));
      eq.appendChild(eqRow('mcap / TVL', mult(row[C.mcap] && row[C.tvl] ? row[C.mcap] / row[C.tvl] : null)));
      eq.appendChild(eqRow('Value on the board', usd(row[C.value])));
      eq.appendChild(eqRow('P25–P75 range', 'exact — the market\u2019s own value'));
    } else {
      eq.appendChild(eqRow('Curve value (TVL only)', usd(curve)));
      eq.appendChild(eqRow('Category factor (' + (row[C.cat] || 'Other') + ')', 'x' + factor.toFixed(2)));
      eq.appendChild(eqRow('Implied value', usd(row[C.value])));
      eq.appendChild(eqRow('P25–P75 predictive range', usd(row[C.lo]) + ' – ' + usd(row[C.hi])));
    }
    eq.appendChild(eqRow('Rank range (200 refits)', row[C.rlo] + ' – ' + row[C.rhi]));
    if (isLaunch) eq.appendChild(eqRow('Token odds (peers)', oddsText(row) + ' · ' + row[C.oddsPeers] + ' peers checked'));
    left.appendChild(eq);
    left.appendChild(h('p', 'sub', row[C.status] === 'TRADING'
      ? 'The value is the market\u2019s own, not a model\u2019s. Its rank range still moves with the fitted rows around it.'
      : 'The curve is the comps fit; the factor is this category\u2019s shrunk offset. The range is the fit\u2019s honest uncertainty — ' + DATA.validation.predictiveHold2575Pct + '% of held-out actuals land inside it — not a promise.'));
    grid.appendChild(left);

    var right = el('div');
    right.appendChild(h('h3', null, 'Its five nearest peers — show your work'));
    var peerRows = peers.map(function (c) {
      return '<tr><td>' + esc(c.name) + '</td><td class="num">' + usd(c.tvl_usd) + '</td><td class="num">' + usd(c.mcap_usd) + '</td><td class="num">' + mult(c.mcap_usd / c.tvl_usd) + '</td></tr>';
    }).join('');
    var peerTable = document.createElement('table');
    peerTable.className = 'mini peers';
    peerTable.innerHTML = '<thead><tr><th>Peer (same category first)</th><th>TVL</th><th>Market cap</th><th>mcap / TVL</th></tr></thead><tbody>' + peerRows + '</tbody>';
    right.appendChild(peerTable);
    right.appendChild(h('p', 'sub', peerMedian === null
      ? 'No peer with a market cap was near enough to show.'
      : 'Peer median multiple ' + mult(peerMedian) + ' implies ' + usd(peerImplied) + ' by peers alone, against the ' + (row[C.status] === 'TRADING' ? 'recorded ' : 'fitted ') + usd(row[C.value]) + '.'));
    grid.appendChild(right);
    section.appendChild(grid);

    var grid2 = el('div', 'detail-grid');
    var planCol = el('div');
    planCol.appendChild(h('h3', null, isLaunch ? 'Farm plan — costed, dated' : 'Why there is no farm plan'));
    var ol = document.createElement('ol');
    ol.className = 'steps';
    ol.innerHTML = row[C.steps].map(function (s) {
      var at = s.indexOf(' Cost: ');
      var action = at >= 0 ? s.slice(0, at) : s;
      var tail = at >= 0 ? s.slice(at + 1) : '';
      return '<li><b>' + esc(action) + '</b><span class="cost">' + esc(tail) + '</span></li>';
    }).join('');
    planCol.appendChild(ol);
    grid2.appendChild(planCol);

    var farmCol = el('div');
    farmCol.appendChild(h('h3', null, 'Is it worth farming?'));
    var feq = el('div', 'equation');
    if (isLaunch) {
      feq.appendChild(eqRow('Deposit tiers, all-in', '$100 → $' + row[C.tiers][0] + ' · $500 → $' + row[C.tiers][1] + ' · $1,000 → $' + row[C.tiers][2]));
      feq.appendChild(eqRow('Gas for the whole farm (7 txs)', '$' + row[C.gas7]));
      feq.appendChild(eqRow('Total farm cost (recommended tier)', '$' + row[C.cost]));
      feq.appendChild(eqRow('Hold', row[C.hold] + ' days'));
      var costPct = (row[C.cost] / row[C.value]) * 100;
      feq.appendChild(eqRow('Cost as share of implied value', (costPct < 0.01 ? '<0.01' : costPct.toFixed(2)) + '%'));
      feq.appendChild(eqRow('Token odds', oddsText(row)));
    }
    var verdictRow = el('div');
    verdictRow.appendChild(h('span', null, 'Verdict'));
    var vb = h('b', null, null);
    var vspan = h('span', 'verdict ' + row[C.verdict], row[C.verdict]);
    vb.appendChild(vspan);
    verdictRow.appendChild(vb);
    feq.appendChild(verdictRow);
    farmCol.appendChild(feq);
    farmCol.appendChild(h('p', null, row[C.reason]));
    grid2.appendChild(farmCol);
    section.appendChild(grid2);
    return section;
  }

  // ---------------------------------------------------------- render

  function render() {
    root.textContent = '';
    var shell = el('div', 'shell');
    shell.appendChild(headerBar());
    shell.appendChild(kpiStrip());
    shell.appendChild(integrityStrip());
    shell.appendChild(laneCards());
    shell.appendChild(controlsBar());
    var detail = view.tab === 'board' ? detailPanel() : null;
    // A deep link to a protocol leads with its detail: the headless screenshot reads the page
    // at scroll 0, and a scroll on load does not paint there, so the detail goes first instead
    // of being scrolled to.
    if (detail && detailFirst) shell.appendChild(detail);
    if (view.tab === 'board') {
      shell.appendChild(boardTable());
    } else if (view.tab === 'live') {
      shell.appendChild(liveTable());
    } else {
      shell.appendChild(accountedPanel());
    }
    if (detail && !detailFirst) shell.appendChild(detail);
    shell.appendChild(methodPanel());
    root.appendChild(shell);
    root.setAttribute('aria-busy', 'false');
  }

  function openDetail(slug) {
    view.selected = slug;
    detailFirst = false;
    writeHash();
    render();
    var d = document.getElementById('detail');
    if (d) d.scrollIntoView({ block: 'start' });
  }

  readHash();
  render();
})();
