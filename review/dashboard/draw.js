(() => {
  const N = (v) => (v === null || v === undefined || v === '' ? 0 : +v);
  const fInt = d3.format(',.0f'), f1 = d3.format(',.1f'), usd = d3.format('$,.0f'), usd1 = d3.format('$,.1f'), pct = d3.format('.1%');
  const dash0 = (el) => { el.textContent = '—'; };
  const state = window.rvState = window.rvState || { metric: 'sessions', sel: null };
  const md = (d) => d.slice(5).replace('-', '/');

  document.querySelectorAll('#metric-seg button').forEach((b) => b.addEventListener('click', () => {
    state.metric = b.dataset.metric;
    document.querySelectorAll('#metric-seg button').forEach((x) => x.classList.toggle('is-on', x === b));
    dash.draw('timeline');
  }));
  document.querySelectorAll('#type-legend i[data-t]').forEach((i) => { i.style.background = window.rvColor(i.dataset.t); });

  const FMT = {
    orders_total: fInt, net_total: usd, camp_n: fInt, camp_wy: fInt, kol_n: fInt, pr_n: fInt, reddit_n: fInt, social_n: fInt,
    orders_flow: fInt, orders_campaign: fInt, orders_affiliate: fInt, email_wy: f1, email_promo: f1, email_none: f1, atc_wy: f1, atc_promo: f1,
    kol_sessions: fInt, pr_sessions: fInt, reddit_sessions: fInt, kol_cpa_best: usd1, kol_cpa_worst: usd1, aff_peak: fInt, aff_peak_date: (d) => md(d),
    pr_views: fInt, reddit_views: fInt,
  };
  dash.draw('fact', (el) => {
    const r = dash.data('facts');
    if (r.status === 'loading') return;
    el.classList.remove('dash-skeleton');
    if (r.status !== 'ok' || !r.data[0]) return dash0(el);
    const v = r.data[0][el.dataset.k];
    el.textContent = v === null || v === undefined ? '—' : (FMT[el.dataset.k] || String)(v);
  });
  dash.draw('asof', (el) => { const r = dash.data('facts'); el.textContent = r.status === 'ok' && r.data[0] ? r.data[0].end : '—'; });

  dash.draw('lede', (el) => {
    const r = dash.data('facts');
    if (r.status === 'loading') return;
    el.classList.remove('dash-skeleton');
    if (r.status !== 'ok' || !r.data[0]) return dash0(el);
    const f = r.data[0];
    el.replaceChildren();
    const add = (t, k, fmt) => { if (t) el.append(t); if (k) { const b = document.createElement('b'); b.dataset.source = 'facts'; b.dataset.field = k; b.dataset.row = '0'; b.textContent = fmt(f[k]); el.append(b); } };
    add('本期无氧系列成交 ', 'orders_total', fInt);
    add(' 单。无氧主题的 EDM Campaign 发送当天，系列邮件会话日均 ', 'email_wy', f1);
    add(' 个，是平日（', 'email_none', f1);
    add(' 个）的数倍；成交路径中经过 Flow 的订单（', 'orders_flow', fInt);
    add(' 单）多于经过 Campaign 的（', 'orders_campaign', fInt);
    add(' 单）。达人、PR 与 Reddit 内容几乎没有可追踪的直接流量。');
  });

  const cell = (tr, text, cls) => { const td = tr.insertCell(); td.textContent = text; if (cls) td.className = cls; return td; };
  const failRow = (tb, n, msg) => { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = n; td.className = 'l rv-muted'; td.textContent = msg; };
  const tableDraw = (name, src, ncol, rowFn) => dash.draw(name, (tb) => {
    const r = dash.data(src);
    tb.replaceChildren();
    if (r.status === 'loading') return;
    if (r.status !== 'ok') return failRow(tb, ncol, r.status === 'error' ? '数据加载失败。' : '暂无数据。');
    if (!r.data.length) return failRow(tb, ncol, '暂无数据。');
    for (const row of r.data) rowFn(tb.insertRow(), row);
  });
  const nz = (v, f) => (v === null || v === undefined ? '—' : f(v));

  tableDraw('overview-body', 'overview', 7, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.type);
    cell(tr, r.type, 'l'); cell(tr, nz(r.released, fInt)); cell(tr, r.channels, 'l wrap'); cell(tr, nz(r.sessions, fInt)); cell(tr, nz(r.klaviyo_clicks, fInt)); cell(tr, nz(r.atc, f1)); cell(tr, fInt(r.orders_touch));
  });

  tableDraw('edm-groups-body', 'campaign_groups', 5, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.group);
    cell(tr, r.group, 'l'); cell(tr, fInt(r.days)); cell(tr, nz(r.email_sessions, f1)); cell(tr, nz(r.email_atc, f1)); cell(tr, nz(r.next_sessions, f1));
  });

  tableDraw('edm-body', 'campaign_rows', 14, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.campaign_id);
    cell(tr, md(r.date), 'l'); cell(tr, r.name, 'l wrap');
    const t = cell(tr, '', 'l'); const s = document.createElement('span'); s.className = 'rv-tag'; s.textContent = r.topic; t.append(s);
    cell(tr, r.channel, 'l'); cell(tr, fInt(r.recipients)); cell(tr, nz(r.open_rate, pct)); cell(tr, pct(r.click_rate)); cell(tr, fInt(r.series_clicks));
    cell(tr, nz(r.day_sessions, fInt)); cell(tr, nz(r.next_sessions, fInt)); cell(tr, nz(r.day_atc, f1)); cell(tr, fInt(r.orders_all)); cell(tr, usd(r.revenue_all)); cell(tr, r.in_calendar, 'l');
  });

  tableDraw('flow-types-body', 'flow_types', 7, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.flow_type);
    cell(tr, r.flow_type, 'l'); cell(tr, fInt(r.flows)); cell(tr, fInt(r.recipients)); cell(tr, fInt(r.clicks_unique)); cell(tr, fInt(r.orders_all)); cell(tr, usd(r.revenue_all)); cell(tr, fInt(r.series_orders));
  });
  tableDraw('flow-body', 'klaviyo_flows', 6, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.flow_id);
    cell(tr, r.name, 'l wrap'); cell(tr, r.flow_type, 'l'); cell(tr, fInt(N(r.recipients))); cell(tr, fInt(N(r.series_clicks))); cell(tr, fInt(N(r.orders_all))); cell(tr, usd(N(r.revenue_all)));
  });

  tableDraw('kol-body', 'kol_summary', 10, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.creator);
    cell(tr, r.creator, 'l'); cell(tr, r.platforms, 'l'); cell(tr, r.level || '—', 'l'); cell(tr, fInt(r.posts)); cell(tr, nz(r.plays, fInt)); cell(tr, nz(r.budget, usd));
    cell(tr, r.ad_spend ? usd(r.ad_spend) : '—'); cell(tr, r.ad_spend ? fInt(r.ad_atc) : '—'); cell(tr, nz(r.ad_cpa, usd1)); cell(tr, r.ad_spend ? f1(r.ad_orders) : '—');
  });

  tableDraw('content-body', 'content_rows', 8, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.track_id);
    cell(tr, md(r.date), 'l'); cell(tr, r.type, 'l');
    const td = cell(tr, '', 'l wrap');
    if (/^https?:\/\//.test(r.url || '')) { const a = document.createElement('a'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.name; td.append(a); } else td.textContent = r.name;
    cell(tr, r.account || '—', 'l'); cell(tr, nz(r.views, fInt)); cell(tr, nz(r.budget, usd)); cell(tr, nz(r.post_rel, f1)); cell(tr, nz(r.pre_rel, f1));
  });

  const hbars = (field) => (el) => {
    const r = dash.data('touch_summary');
    if (r.status === 'loading') return;
    el.classList.remove('dash-skeleton'); el.replaceChildren();
    const h = document.createElement('p'); h.className = 'rv-muted'; h.style.margin = '0 0 4px';
    h.textContent = field === 'orders_any' ? '经过该类触点的订单数' : '最后一次触点的类型';
    el.append(h);
    if (r.status !== 'ok' || !r.data.length) { const p = document.createElement('p'); p.textContent = '暂无数据。'; el.append(p); return; }
    const rows = [...r.data].filter((x) => x[field] > 0).sort((a, b) => b[field] - a[field]);
    const max = d3.max(rows, (x) => x[field]) || 1, tot = rows[0]?.orders_total || 1;
    for (const x of rows) {
      const row = document.createElement('div'); row.className = 'rv-hrow';
      const l = document.createElement('span'); l.textContent = x.touch_type;
      const tr = document.createElement('div'); tr.className = 'rv-htrack';
      const fl = document.createElement('div'); fl.className = 'rv-hfill'; fl.style.width = (x[field] / max * 100) + '%'; fl.style.background = /EDM/.test(x.touch_type) ? dash.colors[0] : 'var(--cds-chart-muted)';
      tr.append(fl);
      const v = document.createElement('span'); v.style.textAlign = 'right'; v.dataset.source = 'touch_summary'; v.dataset.field = field; v.dataset.where = 'touch_type=' + encodeURIComponent(x.touch_type);
      v.textContent = fInt(x[field]) + ' 单';
      row.append(l, tr, v); el.append(row);
    }
    const n = document.createElement('p'); n.className = 'rv-muted'; n.style.margin = '6px 0 0'; n.textContent = '共 ' + fInt(tot) + ' 单系列订单。'; el.append(n);
  };
  dash.draw('touch-any', hbars('orders_any'));
  dash.draw('touch-last', hbars('orders_last'));

  const TCOL = { 'EDM Campaign': () => dash.colors[0], 'EDM Flow': () => dash.colors[1], '付费广告': () => 'var(--cds-chart-muted)', '联盟': () => dash.colors[2], '达人': () => dash.colors[3] };
  dash.draw('order-list', (el) => {
    const o = dash.data('orders'), t = dash.data('touches');
    el.replaceChildren();
    if (o.status !== 'ok' || t.status !== 'ok') { if (o.status !== 'loading' && t.status !== 'loading') el.textContent = '暂无数据。'; return; }
    const by = d3.group(t.data, (r) => r.order_id);
    for (const r of [...o.data].sort((a, b) => (a.date < b.date ? -1 : 1))) {
      const row = document.createElement('div'); row.className = 'rv-order';
      const b = document.createElement('b'); b.textContent = r.order_name; const d = document.createElement('span'); d.className = 'rv-muted'; d.textContent = md(r.date);
      const it = document.createElement('span'); it.textContent = r.items + ' · ' + usd(N(r.net));
      row.append(b, d, it);
      const steps = (by.get(r.order_id) || []).sort((a, c) => N(a.step) - N(c.step));
      if (!steps.length) { const s = document.createElement('span'); s.className = 'rv-muted'; s.textContent = '无触点记录'; row.append(s); }
      for (const s of steps) {
        const c = document.createElement('span'); c.className = 'rv-chip';
        const i = document.createElement('i'); i.style.background = (TCOL[s.touch_type] || (() => 'var(--color-border-line)'))();
        const tx = document.createElement('span'); tx.textContent = s.touch_type + (s.campaign_name && /EDM|联盟|达人/.test(s.touch_type) ? '：' + s.campaign_name.slice(0, 48) : '');
        c.title = s.time + ' ' + (s.campaign_name || s.channel);
        c.append(i, tx); row.append(c);
      }
      el.append(row);
    }
  });

  dash.draw('checks', (ol) => {
    const r = dash.data('checks');
    ol.replaceChildren();
    if (r.status === 'loading') return;
    if (r.status !== 'ok' || !r.data.length) { const li = document.createElement('li'); li.textContent = r.status === 'ok' ? '没有发现不一致。' : '数据加载失败。'; ol.append(li); return; }
    for (const x of r.data) { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = x.topic + '：'; li.append(b, document.createTextNode(x.detail)); ol.append(li); }
  });
})();
