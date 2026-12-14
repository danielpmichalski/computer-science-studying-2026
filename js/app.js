(() => {
  'use strict';

  // ---------- config ----------
  const SAMPLE = new URLSearchParams(location.search).get('data') === 'sample';
  const BASE = SAMPLE ? 'sample/' : '';
  const HOURS = { 1: 0.75, 2: 1.5, 3: 4, 4: 8, 5: 12 };           // effort per weight, see docs/SCHEMA.md
  // Two themes. 'unlocked' (ready to study) is a bright blue on purpose: red reads as an error.
  const PALETTES = {
    dark: {
      bg: '#0b1220', card: '#111a2c', card2: '#0e1626', border: '#223049', text: '#d7dfec', muted: '#8b9bb4', link: '#7fb0ff', ink: '#0b1220',
      done: '#7fc59a', learning: '#e3b95c', todo: '#66758d', skip: '#3a4863', module: '#6ea8fe', unlocked: '#38bdf8',
      laneA: '#0e1626', laneB: '#111b2f', availFill: '#0c2a45', lockedFill: '#0c1424', lockedText: '#6b7d99', lockedStroke: '#34455f',
      edge: '#4a6a9e', arrow: '#5f86bd', nodeLine: '#2d4770', heatLo: '#16243d', navbar: 'rgba(11,18,32,.85)', pill: '#1c2c4a'
    },
    light: {
      bg: '#f4f6fb', card: '#ffffff', card2: '#f7f9fd', border: '#dbe2ee', text: '#1d2a40', muted: '#5d6b82', link: '#1f5fbf', ink: '#10223d',
      done: '#6fbf8b', learning: '#e0b04a', todo: '#a3aec0', skip: '#cdd5e1', module: '#2f6fd0', unlocked: '#0284c7',
      laneA: '#f7f9fd', laneB: '#eef2f9', availFill: '#dff1fc', lockedFill: '#eceff5', lockedText: '#8592a8', lockedStroke: '#b4bfd0',
      edge: '#8aa2c8', arrow: '#6f8cc0', nodeLine: '#b6c4dc', heatLo: '#e6ecf6', navbar: 'rgba(244,246,251,.85)', pill: '#e3eaf6'
    }
  };
  let P = PALETTES.dark, COLOR = {}, TXT = '', LINE = '';
  let themeName = 'dark';
  function setTheme(name) {
    themeName = name; P = PALETTES[name];
    COLOR = { done: P.done, learning: P.learning, todo: P.todo, skip: P.skip, module: P.module, unlocked: P.unlocked };
    TXT = P.text; LINE = P.border;
    const r = document.documentElement;
    r.setAttribute('data-bs-theme', name);
    ['bg', 'card', 'card2', 'border', 'text', 'muted', 'link', 'unlocked', 'done', 'learning', 'availFill', 'lockedFill', 'lockedStroke', 'navbar', 'pill']
      .forEach(k => r.style.setProperty('--c-' + k, P[k]));
  }
  const LABEL = { done: 'Done', learning: 'Learning', todo: 'To do', skip: 'Skipped' };
  const STATES = ['done', 'learning', 'todo', 'skip'];
  const KIND = { done: 'Done', progress: 'In progress', available: 'Available now', locked: 'Locked' };

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const pad = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const fmtMonth = d => d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  const fmtH = h => h >= 10 ? Math.round(h) + ' h' : (Math.round(h * 10) / 10) + ' h';
  const getJson = async p => {
    const r = await fetch(p, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
    return r.json();
  };

  // ---------- model ----------
  function buildModel(cur, prog) {
    const areas = Object.fromEntries(cur.areas.map(a => [a.id, a]));
    const nodes = cur.topics.filter(t => !t.deprecated);
    const byId = Object.fromEntries(nodes.map(t => [t.id, t]));
    const kids = {};
    nodes.forEach(t => (kids[t.parent] ||= []).push(t));
    const topics = nodes.filter(t => t.kind === 'topic');
    const modules = nodes.filter(t => t.kind === 'module');
    const entry = id => prog.topics[id] || {};
    const state = t => entry(t.id).depth === 'skip' ? 'skip' : (entry(t.id).status || 'todo');
    const finished = s => s === 'done' || s === 'skip';
    const satisfied = id => {
      const t = byId[id];
      if (!t) return true;
      return t.kind === 'module' ? (kids[id] || []).every(c => finished(state(c))) : finished(state(t));
    };
    const reqs = t => [...(t.requires || []), ...(t.kind === 'topic' ? (byId[t.parent]?.requires || []) : [])];
    const isUnlocked = t => t.kind === 'topic' && !finished(state(t)) && reqs(t).every(satisfied);
    const moduleOf = t => byId[t.parent];
    const areaOf = t => areas[t.kind === 'module' ? t.parent : moduleOf(t).parent];
    const hours = t => HOURS[t.weight] || 0;
    const sessions = [...(prog.sessions || [])].sort((a, b) => a.date.localeCompare(b.date));
    return { areas, nodes, byId, kids, topics, modules, entry, state, isUnlocked, moduleOf, areaOf, hours, sessions, reqs };
  }

  function computeStats(m) {
    const active = m.topics.filter(t => m.state(t) !== 'skip');
    const done = active.filter(t => m.state(t) === 'done');
    const totalH = sum(active, m.hours), doneH = sum(done, m.hours);
    const remainingH = totalH - doneH;
    const unlocked = m.topics.filter(m.isUnlocked);
    const counts = Object.fromEntries(STATES.map(s => [s, m.topics.filter(t => m.state(t) === s).length]));

    const byDay = {};
    m.sessions.forEach(s => { byDay[s.date] = (byDay[s.date] || 0) + s.minutes / 60; });
    const studiedH = sum(m.sessions, s => s.minutes) / 60;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let streak = 0, d = byDay[dayKey(today)] ? today : addDays(today, -1);
    while (byDay[dayKey(d)]) { streak++; d = addDays(d, -1); }

    // Forecast: remaining effort / study pace; pace measured over 4 weeks, 12 weeks and all history.
    const firstDay = m.sessions.length ? parseDay(m.sessions[0].date) : today;
    const spanDays = Math.max(7, Math.round((today - firstDay) / 864e5) + 1);
    const paceOver = days => {
      const from = addDays(today, -days + 1);
      const h = sum(m.sessions.filter(s => parseDay(s.date) >= from), s => s.minutes) / 60;
      return h / (Math.min(days, spanDays) / 7);
    };
    const paces = [paceOver(28), paceOver(84), paceOver(3650)].filter(p => p > 0).sort((a, b) => a - b);
    let forecast = null;
    if (remainingH <= 0) forecast = { complete: true };
    else if (paces.length) {
      const weeks = [remainingH / paces[paces.length - 1], remainingH / paces[Math.floor(paces.length / 2)], remainingH / paces[0]];
      forecast = { weeks, dates: weeks.map(w => addDays(today, Math.round(w * 7))), lowConfidence: spanDays < 21 || m.sessions.length < 5, pace: paces[Math.floor(paces.length / 2)] };
    }
    return { totalH, doneH, remainingH, unlocked, counts, byDay, studiedH, streak, forecast, today, active, done };
  }

  // ---------- shared chart helpers ----------
  const charts = {};
  const chartOf = id => {
    if (!charts[id]) charts[id] = echarts.init($(id), null, { renderer: 'canvas' });
    return charts[id];
  };
  const base = () => ({ backgroundColor: 'transparent', textStyle: { color: TXT } });
  const tip = () => ({ backgroundColor: P.card, borderColor: LINE, textStyle: { color: P.text } });

  const mix = (hex, into, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + parseInt(into.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

  // Module status: done / progress / available (a topic is unlocked) / locked.
  function moduleInfo(m, md) {
    const ts = m.kids[md.id] || [], act = ts.filter(t => m.state(t) !== 'skip');
    const done = act.filter(t => m.state(t) === 'done').length;
    const started = act.some(t => ['done', 'learning'].includes(m.state(t)));
    return { done, total: act.length, kind: !act.length || done === act.length ? 'done' : started ? 'progress' : ts.some(m.isUnlocked) ? 'available' : 'locked' };
  }

  // ---------- views ----------
  function renderOverview(m, st) {
    const pct = st.totalH ? Math.round(100 * st.doneH / st.totalH) : 0;
    const f = st.forecast;
    const fText = !f ? 'No sessions yet' : f.complete ? 'Complete' : `${fmtMonth(f.dates[0])} – ${fmtMonth(f.dates[2])}`;
    const kpi = (label, value, sub = '') => `<div class="col-6 col-md-4 col-xl-2"><div class="card kpi h-100"><div class="card-body">
      <div class="label">${label}</div><div class="value">${value}</div><div class="small text-body-secondary">${sub}</div></div></div></div>`;
    $('kpis').innerHTML =
      kpi('Progress', pct + '%', `${fmtH(st.doneH)} of ${fmtH(st.totalH)} effort`) +
      kpi('Topics done', `${st.counts.done} / ${st.counts.done + st.counts.learning + st.counts.todo}`, `${st.counts.skip} skipped`) +
      kpi('Time studied', fmtH(st.studiedH), `${m.sessions.length} sessions`) +
      kpi('Streak', st.streak + ' d', 'consecutive days') +
      kpi('Unlocked', st.unlocked.length, 'ready to study') +
      kpi('Forecast', `<span style="font-size:1.15rem">${fText}</span>`, f && !f.complete ? `~${Math.round(f.pace * 10) / 10} h/week pace` : '');

    chartOf('chart-status').setOption({
      ...base(), tooltip: { ...tip(), trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: TXT } },
      series: [{
        type: 'pie', radius: ['42%', '62%'], center: ['50%', '45%'], avoidLabelOverlap: true,
        label: { color: TXT, formatter: '{b}: {c}', overflow: 'none' }, itemStyle: { borderColor: P.card, borderWidth: 2 },
        data: STATES.map(s => ({ name: LABEL[s], value: st.counts[s], itemStyle: { color: COLOR[s] } }))
      }]
    });

    // cumulative effort of finished topics + projected lines
    const pts = st.done.map(t => ({ d: m.entry(t.id).finished, h: m.hours(t) })).filter(p => p.d)
      .sort((a, b) => a.d.localeCompare(b.d));
    let c = 0;
    const actual = pts.map(p => [p.d, (c += p.h)]);
    actual.push([dayKey(st.today), st.doneH]);
    const series = [{ name: 'Done', type: 'line', step: 'end', data: actual, showSymbol: false, areaStyle: { opacity: .25 }, lineStyle: { color: COLOR.done }, itemStyle: { color: COLOR.done } }];
    if (f && !f.complete) {
      [['Fast pace', f.dates[0], P.module], ['Slow pace', f.dates[2], P.learning]].forEach(([name, date, color]) =>
        series.push({ name, type: 'line', data: [[dayKey(st.today), st.doneH], [dayKey(date), st.totalH]], showSymbol: false, lineStyle: { type: 'dashed', color }, itemStyle: { color } }));
    }
    chartOf('chart-forecast').setOption({
      ...base(), tooltip: { ...tip(), trigger: 'axis' }, legend: { bottom: 0, textStyle: { color: TXT } },
      grid: { left: 50, right: 20, top: 35, bottom: 50 },
      xAxis: { type: 'time', axisLine: { lineStyle: { color: LINE } } },
      yAxis: { type: 'value', name: 'effort (h)', splitLine: { lineStyle: { color: LINE } } },
      series
    }, true);
    $('forecast-note').textContent = !f ? 'Log study sessions to get a forecast.'
      : f.complete ? 'Everything that is not skipped is done.'
        : `Remaining effort ${fmtH(st.remainingH)}. Range from the fastest to the slowest pace measured over the last 4 weeks, 12 weeks and all history` +
          (f.lowConfidence ? ' (little data so far, so treat it as rough).' : '.');
  }

  function renderGraph(m, st) {
    const sel = $('graph-area');
    if (!sel.options.length) {
      sel.innerHTML = Object.values(m.areas).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
      sel.onchange = () => renderGraph(m, st);
    }
    const area = sel.value;
    const own = m.topics.filter(t => m.areaOf(t).id === area);
    const ids = new Set(own.map(t => t.id));
    const ghosts = new Set();                          // prerequisites from other areas (shown faded)
    own.forEach(t => (t.requires || []).forEach(r => { if (m.byId[r] && !ids.has(r)) ghosts.add(r); }));
    ghosts.forEach(g => ids.add(g));
    const order = [...own, ...[...ghosts].map(g => m.byId[g])];
    const reqs = {};                                   // requires among shown nodes only
    order.forEach(t => { reqs[t.id] = (t.requires || []).filter(r => ids.has(r)); });

    // layer = longest prerequisite chain (cycles cut), columns left to right
    const lvl = {}, busy = new Set();
    const L = id => {
      if (id in lvl) return lvl[id];
      if (busy.has(id)) return 0;
      busy.add(id); const d = Math.max(-1, ...reqs[id].map(L)) + 1; busy.delete(id); return (lvl[id] = d);
    };
    order.forEach(t => L(t.id));
    const cols = [];
    order.forEach(t => (cols[lvl[t.id]] = cols[lvl[t.id]] || []).push(t.id));
    // reduce crossings: sweep columns by the average row of neighbours
    const succ = {}; order.forEach(t => reqs[t.id].forEach(r => (succ[r] = succ[r] || []).push(t.id)));
    const row = {}; const setRows = () => cols.forEach(c => c.forEach((id, i) => { row[id] = i; }));
    setRows();
    const bary = (id, nb) => { const n = (nb[id] || []).filter(x => x in row); return n.length ? sum(n, x => row[x]) / n.length : row[id]; };
    for (let pass = 0; pass < 6; pass++) {
      const idx = pass % 2 ? [...cols.keys()].reverse() : [...cols.keys()];
      idx.forEach(ci => {
        const nb = pass % 2 ? succ : reqs;
        const key = Object.fromEntries(cols[ci].map(id => [id, bary(id, nb)]));
        cols[ci].sort((x, y) => key[x] - key[y]);
        cols[ci].forEach((id, i) => { row[id] = i; });
      });
    }
    // top-down: one band per layer, wide layers wrap into several sub-rows
    const COLW = 170, PER = 7, SUBH = 60, GAP = 50, pos = {};
    let yy = 0;
    cols.forEach(c => {
      const nsr = Math.ceil(c.length / PER);
      c.forEach((id, i) => {
        const sr = Math.floor(i / PER), k = i % PER, cnt = Math.min(PER, c.length - sr * PER);
        pos[id] = { x: (k - (cnt - 1) / 2) * COLW + (sr % 2 ? COLW / 3 : 0), y: yy + sr * SUBH };
      });
      yy += nsr * SUBH + GAP;
    });
    const chart = chartOf('chart-graph');
    chart.resize();
    const gnodes = order.map(n => {
      const a = m.areaOf(n), s = m.state(n), un = m.isUnlocked(n), ghost = ghosts.has(n.id), c = lvl[n.id];
      return {
        id: n.id, name: n.name, x: pos[n.id].x, y: pos[n.id].y, fixed: true, symbolSize: 9 + (n.weight || 1) * 2,
        itemStyle: { color: COLOR[s], opacity: ghost ? .5 : 1, borderColor: un ? COLOR.unlocked : ghost ? a.color : P.card, borderWidth: un ? 3 : ghost ? 2 : 1 },
        label: { show: true, position: 'bottom', color: ghost ? P.muted : TXT, fontSize: 11, width: COLW - 14, overflow: 'break', lineHeight: 13 },
        tip: { n, a, s, un, ghost }
      };
    });
    const links = [];
    order.forEach(t => reqs[t.id].forEach(r => links.push({ source: r, target: t.id, lineStyle: { color: P.edge, opacity: .55, width: 1.1, curveness: .12 } })));
    chart.setOption({
      ...base(),
      tooltip: {
        ...tip(), confine: true, formatter: p => {
          if (p.dataType === 'edge') return `${esc(m.byId[p.data.source].name)} → ${esc(m.byId[p.data.target].name)}`;
          const { n, a, s, un, ghost } = p.data.tip;
          return `<b>${esc(n.name)}</b><br><span style="color:${a.color}">${esc(a.name)}</span> · ${esc(m.moduleOf(n).name)}` +
            `<br>${LABEL[s]}${un ? ' · unlocked' : ''}${ghost ? ' · prerequisite from another area' : ''} · ~${HOURS[n.weight] || '?'} h<br>${esc(n.summary || '')}`;
        }
      },
      series: [{
        type: 'graph', layout: 'none', roam: true,  labelLayout: { hideOverlap: true }, scaleLimit: { min: .4, max: 6 }, data: gnodes, links, symbol: 'circle',
        edgeSymbol: ['none', 'arrow'], edgeSymbolSize: 5,
        emphasis: { focus: 'adjacency', lineStyle: { width: 2, opacity: 1, color: COLOR.module } }
      }]
    }, true);
  }

  function renderRoadmap(m) {
    const modOf = id => { const t = m.byId[id]; return !t ? null : t.kind === 'module' ? t.id : t.parent; };
    const deps = {};
    m.modules.forEach(md => {
      const set = new Set(), add = r => { const x = modOf(r); if (x && x !== md.id) set.add(x); };
      (md.requires || []).forEach(add);
      (m.kids[md.id] || []).forEach(t => (t.requires || []).forEach(add));
      deps[md.id] = [...set];
    });
    const depth = {}, busy = new Set();      // longest prerequisite chain = column; cycles are cut
    const col = id => {
      if (id in depth) return depth[id];
      if (busy.has(id)) return 0;
      busy.add(id);
      const d = Math.max(0, ...deps[id].map(p => col(p) + 1));
      busy.delete(id); return (depth[id] = d);
    };
    m.modules.forEach(md => col(md.id));

    const info = Object.fromEntries(m.modules.map(md => [md.id, moduleInfo(m, md)]));
    const missing = id => deps[id].filter(p => info[p].kind !== 'done');

    const CW = 240, RH = 68, BW = 206, BH = 50, LX = 150, PAD = 14;
    const pos = {}; let y = 0; const lanes = [];
    Object.values(m.areas).forEach(a => {
      const ms = m.modules.filter(md => md.parent === a.id); if (!ms.length) return;
      const rows = {}; ms.forEach(md => { const d = depth[md.id]; pos[md.id] = { x: LX + d * CW, y: y + PAD + (rows[d] = (rows[d] || 0) + 1) * RH - RH }; });
      const h = Math.max(...Object.values(rows)) * RH + 2 * PAD;
      lanes.push({ a, y, h }); y += h;
    });
    const W = LX + (Math.max(...Object.values(depth)) + 1) * CW + 10, H = y;

    const FILL = { done: [COLOR.done, P.ink, null], progress: [COLOR.learning, P.ink, null], available: [P.availFill, P.text, COLOR.unlocked], locked: [P.lockedFill, P.lockedText, P.lockedStroke] };
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="inherit"><defs>
      <marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${P.arrow}"/></marker></defs>`;
    lanes.forEach((l, i) => {
      svg += `<rect x="0" y="${l.y}" width="${W}" height="${l.h}" fill="${i % 2 ? P.laneB : P.laneA}"/><rect x="0" y="${l.y}" width="5" height="${l.h}" fill="${l.a.color}"/>`;
      const words = l.a.name.split(' '), lines = []; let cur = '';
      words.forEach(w => { if ((cur + ' ' + w).trim().length > 17) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); lines.push(cur);
      lines.forEach((t, k) => { svg += `<text x="14" y="${l.y + l.h / 2 + (k - (lines.length - 1) / 2) * 16 + 4}" fill="${l.a.color}" font-size="13" font-weight="600">${esc(t)}</text>`; });
    });
    m.modules.forEach(md => deps[md.id].forEach(p => {
      const a = pos[p], b = pos[md.id], x1 = a.x + BW, y1 = a.y + BH / 2, x2 = b.x, y2 = b.y + BH / 2, c = Math.max(30, Math.abs(x2 - x1) / 2);
      svg += `<path class="rm-edge" data-from="${esc(p)}" data-to="${esc(md.id)}" d="M${x1} ${y1}C${x1 + c} ${y1},${x2 - c} ${y2},${x2} ${y2}" fill="none" stroke="${P.edge}" stroke-opacity=".55" stroke-width="1.3" marker-end="url(#arr)"/>`;
    }));
    m.modules.forEach(md => {
      const p = pos[md.id], i = info[md.id], [fill, txt, stroke] = FILL[i.kind], light = i.kind === 'done' || i.kind === 'progress';
      const name = md.name.length > 23 ? md.name.slice(0, 22) + '…' : md.name, frac = i.total ? i.done / i.total : 1;
      const need = missing(md.id).map(id => m.byId[id].name);
      svg += `<g class="rm-box" data-id="${esc(md.id)}"><title>${esc(md.name)}${need.length && i.kind !== 'done' ? '\nNeeds first: ' + esc(need.join(', ')) : ''}</title>
        <rect class="bx" x="${p.x}" y="${p.y}" width="${BW}" height="${BH}" rx="8" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${i.kind === 'available' ? 2.5 : 1.2}"` : ''}${i.kind === 'locked' ? ' stroke-dasharray="4 3"' : ''}/>
        <text x="${p.x + 10}" y="${p.y + 20}" fill="${txt}" font-size="12.5" font-weight="600">${esc(name)}</text>
        <text x="${p.x + BW - 10}" y="${p.y + 20}" fill="${txt}" font-size="11" text-anchor="end" opacity=".85">${i.done}/${i.total}</text>
        <rect x="${p.x + 10}" y="${p.y + 33}" width="${BW - 20}" height="5" rx="2.5" fill="${light ? '#00000026' : P.border}"/>
        <rect x="${p.x + 10}" y="${p.y + 33}" width="${(BW - 20) * frac}" height="5" rx="2.5" fill="${light ? P.ink : COLOR.done}"/></g>`;
    });
    $('roadmap').innerHTML = svg + '</svg>';

    const hist = [];                                   // visited modules, for the Back button
    const link = id => `<a href="#" class="rm-link" data-nav="${esc(id)}">${esc(m.byId[id].name)}</a>`;
    const links = ids => ids.length ? ids.map(link).join(', ') : '–';
    const topicDetail = tid => {
      const t = m.byId[tid], un = m.isUnlocked(t), rq = (t.requires || []).filter(r => m.byId[r]);
      return `<div class="rm-topic mt-2 p-2 rounded"><b>${esc(t.name)}</b>
        <span class="badge ms-2" style="background:${COLOR[m.state(t)]};color:${P.ink}">${LABEL[m.state(t)]}</span>${un ? '<span class="badge ms-1 text-bg-info">unlocked</span>' : ''}
        <span class="text-body-secondary ms-2">~${HOURS[t.weight] || '?'} h</span>
        <div>${esc(t.summary || '')}</div>
        <div class="text-body-secondary">Needs: ${rq.length ? rq.map(r => `${esc(m.byId[r].name)} (${link(m.byId[r].kind === 'module' ? r : m.byId[r].parent)})`).join(', ') : 'nothing'}</div></div>`;
    };
    const select = (id, push = true, topic = null) => {
      if (push && hist[hist.length - 1] !== id) hist.push(id);
      document.querySelectorAll('.rm-edge').forEach(e => {
        const into = e.dataset.to === id, out = e.dataset.from === id;
        e.setAttribute('stroke', into ? P.module : out ? COLOR.learning : P.edge);
        e.setAttribute('stroke-opacity', into || out ? 1 : .25); e.setAttribute('stroke-width', into || out ? 2.4 : 1.3);
      });
      document.querySelectorAll('.rm-box').forEach(g => g.classList.toggle('sel', g.dataset.id === id));
      const box = document.querySelector(`.rm-box[data-id="${CSS.escape(id)}"]`);
      if (box && push) box.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      const md = m.byId[id], need = missing(id), opens = m.modules.filter(o => deps[o.id].includes(id));
      $('roadmap-detail').innerHTML = `<div class="border rounded p-3">
        <div class="d-flex align-items-center gap-2 mb-1">
          ${hist.length > 1 ? '<button class="btn btn-sm btn-outline-secondary rm-back" type="button">← Back</button>' : ''}
          <div class="h6 mb-0">${esc(md.name)}</div><span class="badge text-bg-secondary">${KIND[info[id].kind]}</span></div>
        <div class="small text-body-secondary mb-2">Area: ${esc(m.areas[md.parent].name)} · ${info[id].done}/${info[id].total} topics in this module done${info[id].kind === 'available' || info[id].kind === 'progress' ? ` · ${(m.kids[id] || []).filter(m.isUnlocked).length} ready to start now, the rest wait for their own prerequisites` : ''}</div>
        <div class="small mb-1"><b>Needs first:</b> ${need.length ? links(need) : 'nothing, all prerequisites are done'}</div>
        <div class="small mb-2"><b>Opens up:</b> ${links(opens.map(o => o.id))}</div>
        <div class="small">${(m.kids[id] || []).map(t => `<button type="button" class="rm-t btn btn-link btn-sm p-0 me-3 text-decoration-none${t.id === topic ? ' fw-bold' : ''}" data-topic="${esc(t.id)}"><span class="dot" style="background:${COLOR[m.state(t)]}${m.isUnlocked(t) ? ';outline:2px solid ' + COLOR.unlocked : ''}"></span>${esc(t.name)}</button>`).join('')}</div>
        <div class="small">${topic ? topicDetail(topic) : ''}</div></div>`;
    };
    $('roadmap').onclick = e => { const g = e.target.closest('.rm-box'); if (g) select(g.dataset.id); };
    $('roadmap-detail').onclick = e => {
      const nav = e.target.closest('[data-nav]'), tp = e.target.closest('[data-topic]');
      if (e.target.closest('.rm-back')) { hist.pop(); select(hist[hist.length - 1], false); e.preventDefault(); return; }
      if (nav) { e.preventDefault(); select(nav.dataset.nav); } else if (tp) select(hist[hist.length - 1], false, tp.dataset.topic);
    };
  }

  // Metro map: every area is a coloured line, modules are stations, cross-area prerequisites are interchange links.
  function renderMetro(m) {
    const modOf = id => { const t = m.byId[id]; return !t ? null : t.kind === 'module' ? t.id : t.parent; };
    const deps = {};
    m.modules.forEach(md => {
      const set = new Set(), add = r => { const x = modOf(r); if (x && x !== md.id) set.add(x); };
      (md.requires || []).forEach(add);
      (m.kids[md.id] || []).forEach(t => (t.requires || []).forEach(add));
      deps[md.id] = [...set];
    });
    const depth = {}, busy = new Set();
    const col = id => {
      if (id in depth) return depth[id];
      if (busy.has(id)) return 0;
      busy.add(id); const d = Math.max(0, ...deps[id].map(p => col(p) + 1)); busy.delete(id); return (depth[id] = d);
    };
    m.modules.forEach(md => col(md.id));
    const info = Object.fromEntries(m.modules.map(md => [md.id, moduleInfo(m, md)]));

    const CW = 150, LH = 84, LX = 190;
    const pos = {}, lanes = []; let y = 0, maxN = 0;
    Object.values(m.areas).forEach(a => {
      const ms = m.modules.filter(md => md.parent === a.id).sort((p, q) => depth[p.id] - depth[q.id]); if (!ms.length) return;
      ms.forEach((md, k) => { pos[md.id] = { x: LX + k * CW, y: y + 34 }; });
      lanes.push({ a, y, h: LH, ms }); y += LH; maxN = Math.max(maxN, ms.length);
    });
    const W = LX + maxN * CW + 20, H = y + 10;
    const FILLK = { done: COLOR.done, progress: COLOR.learning, available: P.card, locked: P.lockedFill };
    let svg = `<svg id="metro-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="inherit">`;
    lanes.forEach((l, i) => {
      svg += `<rect x="0" y="${l.y}" width="${W}" height="${l.h}" fill="${i % 2 ? P.laneB : P.laneA}"/>`;
      const words = l.a.name.split(' '), lines = []; let cur = '';
      words.forEach(w => { if ((cur + ' ' + w).trim().length > 20) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); lines.push(cur);
      lines.forEach((t, k) => { svg += `<text x="14" y="${l.y + l.h / 2 + (k - (lines.length - 1) / 2) * 15 + 4}" fill="${l.a.color}" font-size="12.5" font-weight="650">${esc(t)}</text>`; });
    });
    // interchange links first (under the lines)
    m.modules.forEach(md => deps[md.id].forEach(p => {
      if (m.byId[p].parent === md.parent) return;
      const a = pos[p], b = pos[md.id], c = Math.max(40, Math.abs(b.x - a.x) / 2);
      svg += `<path class="mt-link" data-from="${esc(p)}" data-to="${esc(md.id)}" d="M${a.x} ${a.y}C${a.x + c} ${a.y},${b.x - c} ${b.y},${b.x} ${b.y}" fill="none" stroke="${P.edge}" stroke-opacity=".08" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    }));
    // the lines
    lanes.forEach(l => {
      const f = pos[l.ms[0].id], e = pos[l.ms[l.ms.length - 1].id];
      svg += `<path d="M${f.x} ${f.y}L${e.x} ${e.y}" fill="none" stroke="${l.a.color}" stroke-width="7" stroke-linecap="round"/>`;
    });
    m.modules.forEach(md => {
      const q = pos[md.id], i = info[md.id], a = m.areas[md.parent], hub = deps[md.id].some(p => m.byId[p].parent !== md.parent) || m.modules.some(o => o.parent !== md.parent && deps[o.id].includes(md.id));
      const name = md.name.length > 21 ? md.name.slice(0, 20) + '…' : md.name;
      const r = hub ? 10 : 8, st = i.kind;
      const stroke = st === 'available' ? COLOR.unlocked : st === 'locked' ? P.lockedStroke : P.bg;
      svg += `<g class="mt-st" data-id="${esc(md.id)}" style="cursor:pointer"><title>${esc(md.name)} · ${KIND[st]} · ${i.done}/${i.total}</title>
        ${st === 'available' ? `<circle cx="${q.x}" cy="${q.y}" r="${r + 7}" fill="${COLOR.unlocked}" opacity=".22"/>` : ''}
        <circle cx="${q.x}" cy="${q.y}" r="${r}" fill="${FILLK[st]}" stroke="${stroke}" stroke-width="${st === 'available' ? 4 : 3}"${st === 'locked' ? ' stroke-dasharray="3 2"' : ''}/>
        ${st === 'done' ? `<path d="M${q.x - 4} ${q.y}l3 3.5l5-6.5" fill="none" stroke="${P.ink}" stroke-width="2" stroke-linecap="round"/>` : ''}
        ${st === 'progress' ? `<path d="M${q.x} ${q.y - r + 1}a${r - 1} ${r - 1} 0 0 1 0 ${2 * (r - 1)}z" fill="${P.ink}" opacity=".55"/>` : ''}
        <text x="${q.x}" y="${q.y + 26}" text-anchor="middle" font-size="10.5" ${st === 'locked' ? `opacity=".7"` : 'font-weight="600"'} fill="${st === 'locked' ? P.lockedText : P.text}">${esc(name)}</text></g>`;
    });
    $('metro').innerHTML = svg + '</svg>';

    const link = id => `<a href="#" class="rm-link" data-nav="${esc(id)}">${esc(m.byId[id].name)}</a>`;
    let current = null;
    const clear = () => {
      current = null;
      document.querySelectorAll('.mt-link').forEach(e => { e.setAttribute('stroke', P.edge); e.setAttribute('stroke-opacity', .08); e.setAttribute('stroke-width', 1.2); });
      document.querySelectorAll('.mt-st').forEach(g => g.classList.remove('sel'));
      $('metro-detail').innerHTML = '';
    };
    const select = id => {
      current = id;
      document.querySelectorAll('.mt-st').forEach(g => g.classList.toggle('sel', g.dataset.id === id));
      document.querySelectorAll('.mt-link').forEach(e => {
        const into = e.dataset.to === id, out = e.dataset.from === id;
        e.setAttribute('stroke', into ? P.module : out ? COLOR.learning : P.edge);
        e.setAttribute('stroke-opacity', into || out ? .95 : .08); e.setAttribute('stroke-width', into || out ? 2.4 : 1.2);
      });
      const md = m.byId[id], need = deps[id].filter(p => info[p].kind !== 'done'), opens = m.modules.filter(o => deps[o.id].includes(id));
      const L = ids => ids.length ? ids.map(link).join(', ') : '–';
      $('metro-detail').innerHTML = `<div class="border rounded p-3"><div class="d-flex align-items-center mb-1"><div class="h6 mb-0">${esc(md.name)}</div><span class="badge text-bg-secondary ms-2">${KIND[info[id].kind]}</span>
          <button type="button" class="btn-close ms-auto mt-close" aria-label="Deselect"></button></div>
        <div class="small text-body-secondary mb-2">Line: ${esc(m.areas[md.parent].name)} · ${info[id].done}/${info[id].total} topics done</div>
        <div class="small mb-1"><b>Needs first:</b> ${need.length ? L(need) : 'nothing, all prerequisites are done'}</div>
        <div class="small"><b>Opens up:</b> ${L(opens.map(o => o.id))}</div></div>`;
      const g = document.querySelector(`.mt-st[data-id="${CSS.escape(id)}"]`); if (g) g.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    };
    $('metro').onclick = e => { const g = e.target.closest('.mt-st'); if (!g || g.dataset.id === current) clear(); else select(g.dataset.id); };
    $('metro-detail').onclick = e => { if (e.target.closest('.mt-close')) { clear(); return; } const n = e.target.closest('[data-nav]'); if (n) { e.preventDefault(); select(n.dataset.nav); } };
  }

  // Goal path: pick a topic or module, see everything that has to be learned first, in order, and the hours left.
  function renderGoal(m) {
    const labelOf = n => n.kind === 'module' ? `Module: ${n.name}` : `${n.name} — ${m.moduleOf(n).name}`;
    const items = [...m.modules, ...m.topics], byLabel = {};
    items.forEach(n => { byLabel[labelOf(n)] = n; });
    const inp = $('goal-input');
    if (!$('goal-list').children.length) $('goal-list').innerHTML = Object.keys(byLabel).map(l => `<option value="${esc(l)}"></option>`).join('');
    const draw = () => {
      const t = byLabel[inp.value.trim()], out = $('goal-out');
      if (!t) { out.innerHTML = '<p class="text-body-secondary mb-0">Choose a topic or a module above to see what you need to learn first.</p>'; return; }
      const topicsOf = n => n.kind === 'module' ? (m.kids[n.id] || []) : [n];
      const set = new Set(), todo = [...topicsOf(t)];
      while (todo.length) {
        const x = todo.pop(); if (set.has(x.id)) continue; set.add(x.id);
        m.reqs(x).forEach(r => { const n = m.byId[r]; if (n) topicsOf(n).forEach(y => todo.push(y)); });
      }
      const nodes = [...set].map(id => m.byId[id]);
      const fin = n => ['done', 'skip'].includes(m.state(n));
      const lvl = {}, busy = new Set();
      const L = n => {
        if (n.id in lvl) return lvl[n.id];
        if (busy.has(n.id)) return 0;
        busy.add(n.id);
        const d = Math.max(-1, ...m.reqs(n).flatMap(r => m.byId[r] ? topicsOf(m.byId[r]) : []).filter(y => set.has(y.id)).map(L)) + 1;
        busy.delete(n.id); return (lvl[n.id] = d);
      };
      nodes.forEach(L);
      const cols = [];
      nodes.forEach(n => (cols[lvl[n.id]] = cols[lvl[n.id]] || []).push(n));
      const left = nodes.filter(n => !fin(n)), hLeft = sum(left, m.hours), hAll = sum(nodes, m.hours);
      const goalTopics = new Set(topicsOf(t).map(x => x.id));
      const chip = n => `<div class="goal-chip${goalTopics.has(n.id) ? ' goal' : ''}${m.isUnlocked(n) ? ' ready' : ''}" title="${esc(n.summary || '')}">
        <span class="dot" style="background:${COLOR[m.state(n)]}"></span>${esc(n.name)}<div class="small text-body-secondary">${esc(m.moduleOf(n).name)} · ~${HOURS[n.weight] || '?'} h</div></div>`;
      out.innerHTML = `<div class="mb-3"><b>${esc(t.name)}</b>: ${nodes.length} topics on the way, <b>${left.length}</b> still to do, about <b>${fmtH(hLeft)}</b> of ${fmtH(hAll)} effort.
        ${left.length ? '' : '<span class="badge text-bg-success ms-2">everything on the path is done</span>'}</div>
        <div class="small text-body-secondary mb-2">Step 1 is what you can start with; each next step needs the previous ones. Blue ring = ready now, outlined = the goal itself.</div>
        <div class="goal-cols">${cols.map((c, i) => `<div class="goal-col"><div class="small text-uppercase text-body-secondary mb-1">Step ${i + 1}</div>${c.map(chip).join('')}</div>`).join('')}</div>`;
    };
    inp.oninput = draw; inp.onchange = draw; draw();
  }

  // Curriculum map: areas + modules by default; click to drill down (area -> modules + topics -> topics).
  let sbRoot = null;                                   // null | { type: 'area' | 'module', id }
  function renderSunburst(m) {
    const hrs = ts => sum(ts, m.hours);
    const topicNode = t => {
      const un = m.isUnlocked(t);
      return { id: t.id, kind: 'topic', name: t.name, value: Math.max(m.hours(t), .1),
        itemStyle: { color: COLOR[m.state(t)], borderColor: un ? COLOR.unlocked : P.card, borderWidth: un ? 2 : 1 },
        tip: `${LABEL[m.state(t)]}${un ? ' · unlocked' : ''} · ~${fmtH(m.hours(t))}<br>${esc(t.summary || '')}` };
    };
    const moduleNode = (md, withTopics) => {
      const a = m.areas[md.parent], i = moduleInfo(m, md), ts = m.kids[md.id] || [];
      const node = { id: md.id, kind: 'module', name: md.name,
        itemStyle: { color: i.kind === 'done' ? COLOR.done : i.kind === 'progress' ? COLOR.learning : i.kind === 'locked' ? mix(a.color, P.bg, .6) : a.color },
        tip: `${KIND[i.kind]} · ${i.done}/${i.total} topics done · ${fmtH(hrs(ts))}` };
      if (withTopics) node.children = ts.map(topicNode); else node.value = Math.max(hrs(ts), .1);
      return node;
    };
    const lab = { color: '#f2f6fc', textBorderColor: 'rgba(8,14,26,.85)', textBorderWidth: 2, fontSize: 10 };
    let data, levels, path = 'All areas';
    if (!sbRoot) {
      data = Object.values(m.areas).map(a => {
        const mods = m.modules.filter(md => md.parent === a.id), ts = mods.flatMap(md => m.kids[md.id] || []), done = ts.filter(t => m.state(t) === 'done');
        return { id: a.id, kind: 'area', name: a.name, itemStyle: { color: a.color }, children: mods.map(md => moduleNode(md, false)),
          tip: `${mods.length} modules · ${ts.length} topics · ${fmtH(hrs(ts))} · ${done.length} done` };
      });
      levels = [{}, { r0: '22%', r: '66%', label: { ...lab, fontSize: 12, fontWeight: 600, rotate: 'radial', minAngle: 5 } }, { r0: '66%', r: '94%', label: { show: false } }];
    } else if (sbRoot.type === 'area') {
      const a = m.areas[sbRoot.id]; path = a.name;
      data = m.modules.filter(md => md.parent === a.id).map(md => moduleNode(md, true));
      levels = [{}, { r0: '18%', r: '56%', label: { ...lab, fontWeight: 600, rotate: 'radial', minAngle: 4 } }, { r0: '56%', r: '94%', label: { ...lab, rotate: 'radial', minAngle: 5 } }];
    } else {
      const md = m.byId[sbRoot.id]; path = `${m.areas[md.parent].name} / ${md.name}`;
      data = (m.kids[md.id] || []).map(topicNode);
      levels = [{}, { r0: '10%', r: '94%', label: { ...lab, fontSize: 11, minAngle: 4 } }];
    }
    $('sb-path').textContent = path;
    $('sb-back').classList.toggle('d-none', !sbRoot);
    const chart = chartOf('chart-sunburst');
    chart.setOption({
      ...base(), tooltip: { ...tip(), formatter: p => `<b>${esc(p.name)}</b><br>${p.data.tip || ''}` },
      series: [{ type: 'sunburst', data, radius: ['6%', '95%'], sort: undefined, nodeClick: false, emphasis: { focus: 'ancestor' },
        itemStyle: { borderColor: P.card, borderWidth: 1 }, levels }]
    }, true);
    chart.off('click');
    chart.on('click', p => {
      const d = p.data;
      if (d.kind === 'area') sbRoot = { type: 'area', id: d.id };
      else if (d.kind === 'module') sbRoot = { type: 'module', id: d.id };
      else return;
      renderSunburst(m);
    });
    $('sb-back').onclick = () => { sbRoot = sbRoot.type === 'module' ? { type: 'area', id: m.byId[sbRoot.id].parent } : null; renderSunburst(m); };
  }

  function renderAreas(m) {
    renderSunburst(m);

    const list = Object.values(m.areas);
    const sumH = (a, s) => sum(m.topics.filter(t => m.areaOf(t).id === a.id && m.state(t) === s), m.hours);
    chartOf('chart-bars').setOption({
      ...base(), tooltip: { ...tip(), trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, textStyle: { color: TXT } }, grid: { left: 200, right: 20, top: 20, bottom: 50 },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: LINE } } },
      yAxis: { type: 'category', inverse: true, data: list.map(a => a.name), axisLabel: { color: TXT, width: 185, overflow: 'truncate' } },
      series: STATES.map(s => ({ name: LABEL[s], type: 'bar', stack: 'h', itemStyle: { color: COLOR[s] }, data: list.map(a => Math.round(sumH(a, s) * 10) / 10) }))
    }, true);
  }

  function renderTime(m, st) {
    const today = st.today, firstDay = m.sessions.length ? parseDay(m.sessions[0].date) : today;
    const start = new Date(Math.max(addDays(today, -7 * 26 + 1), addDays(firstDay, -((firstDay.getDay() + 6) % 7) - 14)));
    const data = Object.entries(st.byDay).filter(([d]) => parseDay(d) >= start).map(([d, h]) => [d, Math.round(h * 100) / 100]);
    chartOf('chart-calendar').setOption({
      ...base(), tooltip: { ...tip(), formatter: p => `${p.value[0]}: ${fmtH(p.value[1])}` },
      visualMap: { min: 0, max: Math.max(2, ...data.map(d => d[1])), show: false, inRange: { color: [P.heatLo, COLOR.done] } },
      calendar: { range: [dayKey(start), dayKey(today)], cellSize: ['auto', 22], top: 30, left: 40, right: 10, itemStyle: { color: P.heatLo, borderColor: P.card, borderWidth: 2 },
        splitLine: { show: false }, yearLabel: { show: false }, dayLabel: { color: TXT, firstDay: 1 }, monthLabel: { color: TXT } },
      series: [{ type: 'heatmap', coordinateSystem: 'calendar', data }]
    }, true);

    const monday = d => addDays(d, -((d.getDay() + 6) % 7));
    const weeks = Array.from({ length: 12 }, (_, i) => addDays(monday(today), -7 * (11 - i)));
    const weekH = weeks.map(w => {
      const e = addDays(w, 7);
      return Math.round(sum(m.sessions.filter(s => { const d = parseDay(s.date); return d >= w && d < e; }), s => s.minutes) / 60 * 10) / 10;
    });
    chartOf('chart-weekly').setOption({
      ...base(), tooltip: { ...tip(), trigger: 'axis' }, grid: { left: 45, right: 15, top: 20, bottom: 30 },
      xAxis: { type: 'category', data: weeks.map(w => `${pad(w.getDate())}.${pad(w.getMonth() + 1)}`), axisLine: { lineStyle: { color: LINE } } },
      yAxis: { type: 'value', axisLabel: { formatter: '{value} h' }, splitLine: { lineStyle: { color: LINE } } },
      series: [{ type: 'bar', data: weekH, itemStyle: { color: P.module, borderRadius: [4, 4, 0, 0] } }]
    }, true);

    const rows = m.sessions.slice(-10).reverse().map(s =>
      `<tr><td>${esc(s.date)}</td><td>${s.minutes} min</td><td>${esc((s.topics || []).map(id => m.byId[id]?.name || id).join(', '))}</td></tr>`).join('');
    $('sessions').innerHTML = rows ? `<table class="table table-sm align-middle mb-0"><thead><tr><th>Date</th><th>Time</th><th>Topics</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<p class="text-body-secondary mb-0">No sessions yet.</p>';
  }

  function renderNext(m, st) {
    const list = [...st.unlocked].sort((a, b) => (m.state(b) === 'learning') - (m.state(a) === 'learning') || a.level - b.level || m.areaOf(a).name.localeCompare(m.areaOf(b).name) || a.weight - b.weight);
    $('next').innerHTML = list.length ? list.map(t => {
      const a = m.areaOf(t);
      return `<div class="list-group-item d-flex justify-content-between align-items-start">
        <div><div><span class="dot" style="background:${a.color}"></span><b>${esc(t.name)}</b>
          ${m.state(t) === 'learning' ? '<span class="badge ms-2" style="background:' + COLOR.learning + ';color:' + P.ink + '">learning</span>' : ''}</div>
          <div class="small text-body-secondary">${esc(a.name)} · ${esc(m.moduleOf(t).name)}</div>
          <div class="small">${esc(t.summary || '')}</div></div>
        <span class="badge text-bg-secondary">~${HOURS[t.weight] || '?'} h</span></div>`;
    }).join('') : '<p class="text-body-secondary mb-0">Nothing unlocked yet. Everything that is left waits for a prerequisite.</p>';
  }

  // ---------- boot ----------
  const LIGHT_MQ = matchMedia('(prefers-color-scheme: light)');
  function storedTheme() {
    let t = null;
    try { t = localStorage.getItem('theme'); } catch (e) { /* storage unavailable */ }
    return t === 'light' || t === 'dark' ? t : null;
  }
  function initialTheme() { return storedTheme() || (LIGHT_MQ.matches ? 'light' : 'dark'); }
  async function main() {
    setTheme(initialTheme());
    let cur, prog;
    try { [cur, prog] = await Promise.all([getJson(BASE + 'curriculum.json'), getJson(BASE + 'progress.json')]); }
    catch (e) { $('notice').innerHTML = `<div class="alert alert-danger">Could not load the data: ${esc(e.message)}</div>`; return; }

    if (!cur.topics.length) {
      $('notice').innerHTML = `<div class="alert alert-info">The curriculum has not been generated yet. See a preview with sample data:
        <a href="?data=sample">?data=sample</a>.</div>`;
      return;
    }
    if (SAMPLE) $('notice').innerHTML = '<div class="alert alert-warning">Showing <b>sample data</b> (not my real progress). <a href="./">Back to real data</a></div>';

    const m = buildModel(cur, prog), st = computeStats(m);
    $('app').classList.remove('d-none');
    const last = m.sessions.length ? m.sessions[m.sessions.length - 1].date : null;
    $('updated').textContent = last ? 'Last session: ' + last : '';

    const views = { 'tab-overview': () => renderOverview(m, st), 'tab-graph': () => renderGraph(m, st), 'tab-roadmap': () => renderRoadmap(m), 'tab-metro': () => renderMetro(m), 'tab-goal': () => renderGoal(m), 'tab-areas': () => renderAreas(m), 'tab-time': () => renderTime(m, st), 'tab-next': () => renderNext(m, st) };
    const done = new Set();
    const show = id => { if (!done.has(id)) { done.add(id); views[id](); } else Object.values(charts).forEach(c => c.resize()); };
    document.querySelectorAll('[data-bs-toggle="tab"]').forEach(b =>
      b.addEventListener('shown.bs.tab', e => show(e.target.dataset.bsTarget.slice(1))));
    window.addEventListener('resize', () => Object.values(charts).forEach(c => c.resize()));
    show('tab-overview');

    const toggle = $('theme-toggle');
    const label = () => { toggle.textContent = themeName === 'dark' ? '☀ Light' : '☾ Dark'; };
    label();
    const applyTheme = name => {
      setTheme(name); label();
      Object.keys(charts).forEach(k => { charts[k].dispose(); delete charts[k]; });
      done.clear();
      const active = document.querySelector('.tab-pane.active');
      show(active.id);
    };
    toggle.onclick = () => {
      const next = themeName === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
      applyTheme(next);
    };
    // Follow the system theme live, unless the owner picked a theme with the toggle.
    LIGHT_MQ.addEventListener('change', e => {
      if (storedTheme()) return;
      const next = e.matches ? 'light' : 'dark';
      if (next !== themeName) applyTheme(next);
    });
  }
  main();
})();
