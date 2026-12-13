(() => {
  'use strict';

  // ---------- config ----------
  const SAMPLE = new URLSearchParams(location.search).get('data') === 'sample';
  const BASE = SAMPLE ? 'sample/' : '';
  const HOURS = { 1: 0.75, 2: 1.5, 3: 4, 4: 8, 5: 12 };           // effort per weight, see docs/SCHEMA.md
  const COLOR = { done: '#A3C1AD', learning: '#D2C295', todo: '#8A8B8C', skip: '#44546A', module: '#7FA6DE', unlocked: '#C41230' };
  const LABEL = { done: 'Done', learning: 'Learning', todo: 'To do', skip: 'Skipped' };
  const STATES = ['done', 'learning', 'todo', 'skip'];
  const TXT = '#cfd8e6', LINE = '#1c3a66';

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
  const base = { backgroundColor: 'transparent', textStyle: { color: TXT } };
  const tip = { backgroundColor: '#0b2444', borderColor: LINE, textStyle: { color: '#e8eef7' } };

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
      ...base, tooltip: { ...tip, trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: TXT } },
      series: [{
        type: 'pie', radius: ['42%', '62%'], center: ['50%', '45%'], avoidLabelOverlap: true,
        label: { color: TXT, formatter: '{b}: {c}', overflow: 'none' }, itemStyle: { borderColor: '#0b2444', borderWidth: 2 },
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
      [['Fast pace', f.dates[0], '#7FA6DE'], ['Slow pace', f.dates[2], '#C41230']].forEach(([name, date, color]) =>
        series.push({ name, type: 'line', data: [[dayKey(st.today), st.doneH], [dayKey(date), st.totalH]], showSymbol: false, lineStyle: { type: 'dashed', color }, itemStyle: { color } }));
    }
    chartOf('chart-forecast').setOption({
      ...base, tooltip: { ...tip, trigger: 'axis' }, legend: { bottom: 0, textStyle: { color: TXT } },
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
      sel.innerHTML = '<option value="">All areas</option>' + Object.values(m.areas).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
      sel.onchange = () => renderGraph(m, st);
    }
    const area = sel.value;
    const inArea = n => !area || m.areaOf(n).id === area;
    const ids = new Set(m.nodes.filter(inArea).map(n => n.id));
    const edges = [];
    m.nodes.forEach(n => (n.requires || []).forEach(r => {
      if (m.byId[r] && (ids.has(n.id) || ids.has(r))) { ids.add(n.id); ids.add(r); edges.push({ source: r, target: n.id, kind: 'req' }); }
    }));
    m.topics.filter(t => ids.has(t.id)).forEach(t => { ids.add(t.parent); });
    m.nodes.filter(n => ids.has(n.id) && n.kind === 'topic').forEach(t => edges.push({ source: t.parent, target: t.id, kind: 'parent' }));

    const chart = chartOf('chart-graph');
    const w = chart.getWidth(), h = chart.getHeight();
    const areaList = Object.keys(m.areas);
    const gnodes = m.nodes.filter(n => ids.has(n.id)).map(n => {
      const a = m.areaOf(n), ai = areaList.indexOf(a.id), ang = 2 * Math.PI * ai / areaList.length;
      const isMod = n.kind === 'module', s = isMod ? null : m.state(n), un = !isMod && m.isUnlocked(n);
      return {
        id: n.id, name: n.name, category: isMod ? 4 : STATES.indexOf(s),
        x: w / 2 + Math.cos(ang) * Math.min(w, h) * .3 + Math.random() * 40, y: h / 2 + Math.sin(ang) * Math.min(w, h) * .3 + Math.random() * 40,
        symbolSize: isMod ? 20 : 7 + (n.weight || 1) * 3,
        itemStyle: isMod ? { color: a.color, borderColor: '#fff', borderWidth: 1 } : un ? { borderColor: COLOR.unlocked, borderWidth: 3 } : undefined,
        label: { show: isMod, color: TXT, fontSize: 11, position: 'right' },
        tip: { n, a, s, un, isMod }
      };
    });
    chart.setOption({
      ...base,
      tooltip: {
        ...tip, formatter: p => {
          if (p.dataType === 'edge') return `${esc(m.byId[p.data.source].name)} → ${esc(m.byId[p.data.target].name)}`;
          const { n, a, s, un, isMod } = p.data.tip;
          return `<b>${esc(n.name)}</b><br><span style="color:${a.color}">${esc(a.name)}</span>` +
            (isMod ? '<br>module' : `<br>${LABEL[s]}${un ? ' · unlocked' : ''} · ~${HOURS[n.weight] || '?'} h<br>${esc(n.summary || '')}`);
        }
      },
      legend: { bottom: 0, textStyle: { color: TXT }, data: [...STATES.map(s => LABEL[s]), 'Module'] },
      series: [{
        type: 'graph', layout: 'force', roam: true, draggable: true, data: gnodes, top: 10, bottom: 45, left: 10, right: 10, zoom: .9,
        categories: [...STATES.map(s => ({ name: LABEL[s], itemStyle: { color: COLOR[s] } })), { name: 'Module', itemStyle: { color: COLOR.module } }],
        links: edges.map(e => e.kind === 'req'
          ? { source: e.source, target: e.target, value: 1, lineStyle: { color: '#7FA6DE', opacity: .55, curveness: .1, width: 1.2 } }
          : { source: e.source, target: e.target, value: 8, lineStyle: { color: '#2a4a7a', opacity: .8, width: 1 }, symbol: ['none', 'none'] }),
        edgeSymbol: ['none', 'arrow'], edgeSymbolSize: 6, labelLayout: { hideOverlap: true },
        force: { repulsion: 45, gravity: .1, edgeLength: [15, 70], friction: .2 },
        emphasis: { focus: 'adjacency', lineStyle: { width: 2 } }
      }]
    }, true);
  }

  function renderAreas(m) {
    const tree = Object.values(m.areas).map(a => ({
      name: a.name, itemStyle: { color: a.color },
      children: m.modules.filter(md => md.parent === a.id).map(md => ({
        name: md.name, itemStyle: { color: a.color, opacity: .7 },
        children: (m.kids[md.id] || []).map(t => ({ name: t.name, value: Math.max(m.hours(t), .1), itemStyle: { color: COLOR[m.state(t)], opacity: 1 } }))
      }))
    }));
    chartOf('chart-sunburst').setOption({
      ...base, tooltip: { ...tip, formatter: p => `${esc(p.name)}<br>${fmtH(p.value)}` },
      series: [{
        type: 'sunburst', data: tree, radius: ['8%', '95%'], sort: undefined, emphasis: { focus: 'ancestor' },
        itemStyle: { borderColor: '#06182e', borderWidth: 1 }, label: { color: '#06182e', fontSize: 10, minAngle: 8 },
        levels: [{}, { r0: '8%', r: '30%', label: { rotate: 'tangential', color: '#06182e', fontWeight: 600 } }, { r0: '30%', r: '58%' }, { r0: '58%', r: '95%', label: { show: false } }]
      }]
    }, true);

    const list = Object.values(m.areas);
    const sumH = (a, s) => sum(m.topics.filter(t => m.areaOf(t).id === a.id && m.state(t) === s), m.hours);
    chartOf('chart-bars').setOption({
      ...base, tooltip: { ...tip, trigger: 'axis', axisPointer: { type: 'shadow' } },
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
      ...base, tooltip: { ...tip, formatter: p => `${p.value[0]}: ${fmtH(p.value[1])}` },
      visualMap: { min: 0, max: Math.max(2, ...data.map(d => d[1])), show: false, inRange: { color: ['#12305c', '#A3C1AD'] } },
      calendar: { range: [dayKey(start), dayKey(today)], cellSize: ['auto', 22], top: 30, left: 40, right: 10, itemStyle: { color: '#0d2547', borderColor: '#06182e', borderWidth: 2 },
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
      ...base, tooltip: { ...tip, trigger: 'axis' }, grid: { left: 45, right: 15, top: 20, bottom: 30 },
      xAxis: { type: 'category', data: weeks.map(w => `${pad(w.getDate())}.${pad(w.getMonth() + 1)}`), axisLine: { lineStyle: { color: LINE } } },
      yAxis: { type: 'value', axisLabel: { formatter: '{value} h' }, splitLine: { lineStyle: { color: LINE } } },
      series: [{ type: 'bar', data: weekH, itemStyle: { color: '#7FA6DE' } }]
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
          ${m.state(t) === 'learning' ? '<span class="badge ms-2" style="background:' + COLOR.learning + ';color:#06182e">learning</span>' : ''}</div>
          <div class="small text-body-secondary">${esc(a.name)} · ${esc(m.moduleOf(t).name)}</div>
          <div class="small">${esc(t.summary || '')}</div></div>
        <span class="badge text-bg-secondary">~${HOURS[t.weight] || '?'} h</span></div>`;
    }).join('') : '<p class="text-body-secondary mb-0">Nothing unlocked yet. Everything that is left waits for a prerequisite.</p>';
  }

  // ---------- boot ----------
  async function main() {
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

    const views = { 'tab-overview': () => renderOverview(m, st), 'tab-graph': () => renderGraph(m, st), 'tab-areas': () => renderAreas(m), 'tab-time': () => renderTime(m, st), 'tab-next': () => renderNext(m, st) };
    const done = new Set();
    const show = id => { if (!done.has(id)) { done.add(id); views[id](); } else Object.values(charts).forEach(c => c.resize()); };
    document.querySelectorAll('[data-bs-toggle="tab"]').forEach(b =>
      b.addEventListener('shown.bs.tab', e => show(e.target.dataset.bsTarget.slice(1))));
    window.addEventListener('resize', () => Object.values(charts).forEach(c => c.resize()));
    show('tab-overview');
  }
  main();
})();
