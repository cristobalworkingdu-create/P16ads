(() => {
  const N = (v) => (v === null || v === undefined || v === '' ? 0 : +v);
  const fInt = d3.format(',.0f'), f1 = d3.format(',.1f'), f2 = d3.format(',.2f'), usd = d3.format('$,.0f'), usd1 = d3.format('$,.1f'), pct = d3.format('.0%');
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
    orders_total: fInt, net_total: usd, edm_sends: fInt, edm_clicks: fInt, edm_per_k: f2, edm_wy_clicks: fInt, edm_wy_share: pct, edm_wy_per_k: f2, edm_promo_per_k: f2,
    edm_promo_recipients: fInt, edm_promo_clicks: fInt, edm_ratio: fInt, edm_orders: fInt, edm_last: fInt,
    kol_n: fInt, orders_affiliate: fInt, social_sessions: fInt,
    kol_sessions: fInt, pr_sessions: fInt, reddit_sessions: fInt, kol_cpa_best: usd1, kol_cpa_worst: usd1, aff_peak: fInt, aff_peak_date: (d) => md(d),
    pr_views: fInt, reddit_views: fInt, sb_min: f1, sb_max: f1, brand_first: fInt, brand_last: fInt, org_first: f1, org_last: f1,
    kol_views: fInt, kol_er: (v) => d3.format('.1%')(v), kol_top2: String, kol_top2_share: pct, social_n: fInt, official_n: fInt, official_views: fInt, pr_n: fInt, pr_views_n: fInt, touch_ads: fInt, touch_social: fInt, touch_kol: fInt, touch_pr: fInt,
    path_orders: fInt, orgp_any: fInt, orgp_last: fInt, brand_paid_last: fInt, meta_top_name: String, meta_top_orders: fInt, meta_top_net: usd, meta_top_last: fInt, meta_p16_name: String, meta_p16_orders: fInt, meta_p16_net: usd, self_any: fInt, self_last: fInt, ret_any: fInt, ret_last: fInt, kol_ad_orders: fInt, welcome_orders: fInt, story_orders: fInt, story_net: usd, abandon_any: fInt, abandon_last: fInt, aff_any: fInt, aff_last: fInt,
    exposure_total: fInt, kol_per10k: f1, top_post_creator: String, top_post_views: fInt, top_post_er: (v) => d3.format('.1%')(v), top_post_cpa: usd1, cheap_creator: String, cheap_cpa: usd1, cheap_max_views: fInt, tiktok_max: fInt, igyt_max: fInt, tiktok_n: fInt, s_min: fInt, b_max: fInt, spread_creator: String, spread_ratio: fInt, off_top_name: String, off_top_views: fInt, off_top_likes: fInt, off_next_views: fInt, off_img_likes_max: fInt, rd1_views: fInt, rd1_comments: fInt, rd1_likes: fInt, rd2_views: fInt, rd2_comments: fInt,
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
    add('下文按 EDM、达人、社媒、PR 四类内容，以同一口径并列复盘。');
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
  const linkCell = (tr, r) => {
    const td = cell(tr, '', 'l wrap');
    if (/^https?:\/\//.test(r.url || '')) { const a = document.createElement('a'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.name; td.append(a); } else td.textContent = r.name;
  };
  const tag = (td, text) => { const s = document.createElement('span'); s.className = 'rv-tag'; s.textContent = text; td.append(s); };

  dash.draw('kpi', (el) => {
    const r = dash.data('overview');
    if (r.status === 'loading') return;
    el.classList.remove('dash-skeleton');
    const row = r.status === 'ok' ? r.data.find((x) => x.type === el.dataset.t) : null;
    const v = row ? row[el.dataset.f] : null;
    el.textContent = v === null || v === undefined ? '—' : (el.dataset.f === 'atc' ? f1 : fInt)(v);
  });

  tableDraw('overview-body', 'overview', 7, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.type);
    cell(tr, r.type, 'l'); cell(tr, nz(r.released, fInt)); cell(tr, r.channels, 'l wrap'); cell(tr, nz(r.sessions, fInt)); cell(tr, nz(r.klaviyo_clicks, fInt)); cell(tr, nz(r.atc, f1)); cell(tr, fInt(r.orders_touch));
  });

  tableDraw('edm-themes-body', 'edm_themes', 5, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.theme);
    cell(tr, r.theme, 'l'); cell(tr, fInt(r.emails)); cell(tr, fInt(r.recipients)); cell(tr, fInt(r.series_clicks)); cell(tr, nz(r.per_k, f2));
  });

  tableDraw('edm-body', 'edm_rows', 8, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.email_id);
    cell(tr, r.date ? md(r.date) : '自动', 'l'); cell(tr, r.name, 'l wrap');
    tag(cell(tr, '', 'l'), r.theme);
    cell(tr, fInt(r.recipients)); cell(tr, fInt(r.series_clicks)); cell(tr, nz(r.per_k, f2)); cell(tr, nz(r.day_sessions, fInt)); cell(tr, r.in_calendar || '—', 'l');
  });

  tableDraw('edm-orders-body', 'edm_orders', 5, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.order_id);
    cell(tr, md(r.date), 'l'); cell(tr, r.order_name + ' · ' + r.items, 'l wrap'); cell(tr, usd(r.net)); cell(tr, r.emails, 'l wrap'); cell(tr, r.edm_last, 'l');
  });

  const pct1 = d3.format('.1%');
  dash.draw('kol-sum', (el) => {
    const r = dash.data('kol_posts');
    if (r.status === 'loading') return;
    el.classList.remove('dash-skeleton');
    if (r.status !== 'ok') { el.textContent = '—'; return; }
    const has = r.data.filter((x) => x.views !== null), tk = r.data.filter((x) => x.er !== null);
    const tv = d3.sum(has, (x) => x.views), te = d3.sum(tk, (x) => N(x.likes) + N(x.comments) + N(x.shares)), tkv = d3.sum(tk, (x) => x.views);
    el.textContent = '本期 ' + fInt(r.data.length) + ' 条达人内容中，' + fInt(has.length) + ' 条有播放数据，合计播放 ' + fInt(tv) + '；其中播放与点赞齐全的 ' + fInt(tk.length) + ' 条合计播放 ' + fInt(tkv) + '，互动率 ' + (tkv ? pct1(te / tkv) : '—') + '。';
  });
  tableDraw('kol-posts-body', 'kol_posts', 10, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.track_id);
    cell(tr, md(r.date), 'l'); linkCell(tr, { url: r.url, name: r.creator }); cell(tr, r.platform, 'l'); cell(tr, r.level || '—', 'l');
    cell(tr, nz(r.views, fInt)); cell(tr, nz(r.likes, fInt)); cell(tr, nz(r.comments, fInt)); cell(tr, nz(r.shares, fInt)); cell(tr, nz(r.er, pct1)); cell(tr, r.source, 'l');
  });
  tableDraw('kol-scores-body', 'kol_scores', 11, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.track_id);
    cell(tr, md(r.date), 'l'); linkCell(tr, { url: r.url, name: r.creator }); cell(tr, r.platform, 'l');
    cell(tr, nz(r.aud, fInt)); cell(tr, nz(r.sp, fInt)); cell(tr, nz(r.brand, fInt)); cell(tr, nz(r.total, fInt)); cell(tr, r.ad_ok || '—', 'l');
    cell(tr, nz(r.views, fInt)); cell(tr, nz(r.likes, fInt)); cell(tr, r.note || '—', 'l wrap');
  });
  tableDraw('kol-body', 'kol_summary', 9, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.creator);
    cell(tr, r.creator, 'l'); cell(tr, r.platforms, 'l'); cell(tr, r.level || '—', 'l'); cell(tr, fInt(r.posts)); cell(tr, nz(r.views, fInt));
    cell(tr, r.ad_spend ? usd(r.ad_spend) : '—'); cell(tr, r.ad_spend ? fInt(r.ad_atc) : '—'); cell(tr, nz(r.ad_cpa, usd1)); cell(tr, r.ad_spend ? f1(r.ad_orders) : '—');
  });

  tableDraw('social-body', 'social_rows', 11, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.track_id);
    cell(tr, md(r.date), 'l'); cell(tr, r.type.replace('社媒 · ', ''), 'l'); linkCell(tr, r);
    cell(tr, r.account || '—', 'l'); cell(tr, nz(r.views, fInt)); cell(tr, nz(r.likes, fInt)); cell(tr, nz(r.comments, fInt)); cell(tr, nz(r.shares, fInt)); cell(tr, nz(r.er, d3.format('.1%'))); cell(tr, nz(r.post_rel, f1)); cell(tr, nz(r.pre_rel, f1));
  });
  tableDraw('pr-body', 'pr_rows', 6, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.track_id);
    cell(tr, md(r.date), 'l'); linkCell(tr, r);
    cell(tr, r.account || '—', 'l'); cell(tr, nz(r.views, fInt)); cell(tr, nz(r.post_rel, f1)); cell(tr, nz(r.pre_rel, f1));
  });

  const SPANELS = [['brand_impr', '全部品牌词曝光（日均）'], ['series_brand_impr', '无氧系列品牌词曝光（日均）'], ['category_impr', '无氧品类非品牌词曝光（日均）'], ['organic', '自然搜索系列商品会话（日均）']];
  dash.draw('search-chart', (el) => {
    const r = dash.data('search_weekly');
    if (r.status === 'loading') return;
    el.classList.remove('dash-skeleton'); el.replaceChildren();
    if (r.status !== 'ok' || !r.data.length) { const p = document.createElement('p'); p.className = 'rv-muted'; p.textContent = r.status === 'error' ? '品牌搜索数据加载失败。' : '暂无数据。'; el.append(p); return; }
    const rows = r.data;
    const boxes = SPANELS.map(([k, title]) => {
      const box = document.createElement('div'); box.className = 'rv-panel';
      const h = document.createElement('div'); h.className = 'rv-panel-title'; h.textContent = title; box.append(h);
      el.append(box); return [k, title, box];
    });
    for (const [k, title, box] of boxes) {
      const W = box.clientWidth || 280, H = 150, m = { t: 16, r: 4, b: 22, l: 4 };
      const x = d3.scaleBand().domain(rows.map((d) => d.week)).range([m.l, W - m.r]).padding(0.25);
      const y = d3.scaleLinear().domain([0, d3.max(rows, (d) => d[k] || 0) || 1]).nice().range([H - m.b, m.t]);
      const svg = d3.select(box).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', title + '按周');
      svg.append('g').selectAll('rect').data(rows.filter((d) => d[k] !== null)).join('rect').attr('x', (d) => x(d.week)).attr('width', x.bandwidth()).attr('y', (d) => y(d[k])).attr('height', (d) => y(0) - y(d[k])).style('fill', dash.colors[0]);
      svg.append('g').selectAll('text').data(rows.filter((d) => d[k] !== null)).join('text').attr('x', (d) => x(d.week) + x.bandwidth() / 2).attr('y', (d) => y(d[k]) - 3).attr('text-anchor', 'middle').text((d) => (d[k] >= 100 ? fInt(d[k]) : f1(d[k])));
      svg.append('g').selectAll('text').data(rows).join('text').attr('x', (d) => x(d.week) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => d.week.slice(5).replace('-', '/'));
    }
  });
  tableDraw('search-body', 'search_weekly', 10, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.week);
    cell(tr, r.label, 'l'); cell(tr, nz(r.brand_impr, fInt)); cell(tr, nz(r.series_brand_impr, f1)); cell(tr, fInt(r.series_brand_clicks)); cell(tr, nz(r.category_impr, f1)); cell(tr, nz(r.organic, f1));
    cell(tr, fInt(r.n_edm)); cell(tr, fInt(r.n_kol)); cell(tr, fInt(r.n_social)); cell(tr, fInt(r.n_pr));
  });

  const hbars = (field) => (el) => {
    const r = dash.data('touch_summary'), dt = dash.data('touch_detail');
    if (r.status === 'loading' || dt.status === 'loading') return;
    el.classList.remove('dash-skeleton'); el.replaceChildren();
    const h = document.createElement('p'); h.className = 'rv-muted'; h.style.margin = '0 0 4px';
    h.textContent = field === 'orders_any' ? '经过该类触点的订单数（一单可经过多类触点）' : '最后一次触点（一单只计一次）';
    el.append(h);
    if (r.status !== 'ok' || !r.data.length) { const p = document.createElement('p'); p.textContent = '暂无数据。'; el.append(p); return; }
    const netF = field === 'orders_any' ? 'net_any' : 'net_last', listF = field === 'orders_any' ? 'orders_any_list' : 'orders_last_list';
    const det = dt.status === 'ok' ? dt.data.filter((x) => x[field] > 0) : [];
    const rows = [...r.data].filter((x) => x[field] > 0).sort((a, b) => b[field] - a[field]);
    const max = d3.max(rows, (x) => x[field]) || 1, tot = rows[0]?.orders_total || 1;
    for (const x of rows) {
      const mine = det.filter((d) => d.touch_type === x.touch_type);
      const ids = new Set(); for (const d of mine) for (const nm of d[listF].split('、')) if (nm) ids.add(nm);
      const row = document.createElement('div'); row.className = 'rv-hrow rv-hrow-main';
      const l = document.createElement('span'); l.textContent = x.touch_type;
      const tr = document.createElement('div'); tr.className = 'rv-htrack';
      const fl = document.createElement('div'); fl.className = 'rv-hfill'; fl.style.width = (x[field] / max * 100) + '%'; fl.style.background = tcol(x.touch_type);
      tr.append(fl);
      const v = document.createElement('span'); v.style.textAlign = 'right'; v.dataset.source = 'touch_summary'; v.dataset.field = field; v.dataset.where = 'touch_type=' + encodeURIComponent(x.touch_type);
      v.textContent = fInt(x[field]) + ' 单' + (field === 'orders_last' ? ' · ' + usd(d3.sum(mine, (d) => d.net_last)) : '');
      row.append(l, tr, v); el.append(row);
      const subs = d3.rollups(mine, (v2) => ({ items: v2, ids: new Set(v2.flatMap((d) => d[listF].split('、').filter(Boolean))) }), (d) => d.sub)
        .map(([s, o]) => ({ s, items: o.items, n: o.ids.size, net: field === 'orders_last' ? d3.sum(o.items, (d) => d[netF]) : null }))
        .sort((a, b) => b.n - a.n || (b.net || 0) - (a.net || 0));
      for (const s of subs) {
        const dd = document.createElement('details'); dd.className = 'rv-hsub';
        const sm = document.createElement('summary');
        const sl = document.createElement('span'); sl.textContent = s.s;
        const st = document.createElement('div'); st.className = 'rv-htrack';
        const sf = document.createElement('div'); sf.className = 'rv-hfill'; sf.style.width = (s.n / max * 100) + '%'; sf.style.background = tcol(x.touch_type); sf.style.opacity = '0.5'; st.append(sf);
        const sv = document.createElement('span'); sv.className = 'rv-muted'; sv.style.textAlign = 'right'; sv.textContent = fInt(s.n) + ' 单' + (s.net != null ? ' · ' + usd(s.net) : '');
        sm.append(sl, st, sv); dd.append(sm);
        const ul = document.createElement('ul');
        for (const it of [...s.items].sort((a, b) => b[field] - a[field])) {
          const li = document.createElement('li'); li.textContent = it.detail + '（' + it[field] + ' 单：' + it[listF] + '）'; ul.append(li);
        }
        dd.append(ul); el.append(dd);
      }
    }
    const n = document.createElement('p'); n.className = 'rv-muted'; n.style.margin = '6px 0 0'; n.textContent = '共 ' + fInt(tot) + ' 单系列订单。付费广告按平台与广告类型细分，EDM 按自动流程与群发，联盟按合作方；点开细分可看到具体 Campaign、素材或邮件及对应订单。'; el.append(n);
  };
  dash.draw('touch-any', hbars('orders_any'));
  dash.draw('touch-last', hbars('orders_last'));

  const pal = (i) => dash.colors[i % dash.colors.length];
  const TORDER = ['EDM', '达人', '社媒自然流量', 'PR', '联盟', '自然搜索', '直接访问', '付费广告', 'AI 助手', '其他'];
  const TCOL = { 'EDM': () => '#4e79a7', '达人': () => '#f28e2b', '社媒自然流量': () => '#59a14f', 'PR': () => '#b07aa1', '联盟': () => '#9c755f', '自然搜索': () => '#17becf', '直接访问': () => '#bab0ac', '付费广告': () => '#e15759', 'AI 助手': () => '#edc948', '其他': () => '#7f7f7f' };
  const tcol = (t) => (TCOL[t] || (() => '#7f7f7f'))();
  const PLAT = { 'Facebook Ads': 'Meta 广告', 'Google Ads': 'Google 广告', 'Bing Ads': 'Bing 广告', 'Other Ads': '其他广告' };
  const cut = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');
  const addLinks = (el, url, tk) => {
    if (!url && !tk) return;
    const w = document.createElement('div'); w.className = 'rv-links';
    const mk = (href, t) => { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = t; return a; };
    if (url) w.append(mk(url, '预览素材'));
    if (tk) w.append(mk(tk, 'TikTok 原视频'));
    el.append(w);
  };
  const touchText = (s) => {
    const camp = (s.campaign_name || '').trim(), ad = (s.ad_name || '').trim();
    if (s.touch_type === '付费广告') return [(PLAT[s.channel] || s.channel) + (camp ? '：' + camp : ''), ad ? '素材：' + ad : ''];
    if (s.touch_type === 'EDM') return [camp || s.channel, ''];
    if (s.touch_type === '联盟') return [s.channel + (camp ? '：' + camp : ''), ''];
    return [s.channel + (camp ? '：' + camp : ''), ''];
  };
  dash.draw('order-list', (el) => {
    const o = dash.data('orders'), t = dash.data('touches'), al = dash.data('ad_links');
    el.replaceChildren();
    if (o.status !== 'ok' || t.status !== 'ok') { if (o.status !== 'loading' && t.status !== 'loading') el.textContent = '暂无数据。'; return; }
    const lk = new Map((al.status === 'ok' ? al.data : []).map((x) => [x.ad_name, x]));
    const by = d3.group(t.data, (r) => r.order_id);
    const present = new Set(t.data.map((r) => r.touch_type));
    const lg = document.createElement('div'); lg.className = 'rv-legend rv-order-legend';
    for (const k of TORDER.filter((k) => present.has(k))) {
      const s = document.createElement('span'); const i = document.createElement('i'); i.style.background = tcol(k);
      s.append(i, document.createTextNode(k)); lg.append(s);
    }
    el.append(lg);
    for (const r of [...o.data].sort((a, b) => (a.date < b.date ? -1 : 1))) {
      const steps = (by.get(r.order_id) || []).sort((a, c) => N(a.step) - N(c.step));
      const row = document.createElement('div'); row.className = 'rv-order';
      const hd = document.createElement('div'); hd.className = 'rv-order-hd';
      const b = document.createElement('b'); b.textContent = r.order_name;
      const m = document.createElement('span'); m.className = 'rv-muted'; m.textContent = md(r.date) + ' · ' + r.items + ' · ' + usd(N(r.net)) + ' · ' + (steps.length ? '共 ' + steps.length + ' 个触点' : '无触点记录');
      hd.append(b, m); row.append(hd);
      const fl = document.createElement('div'); fl.className = 'rv-flow';
      steps.forEach((s, k) => {
        if (k) { const a = document.createElement('span'); a.className = 'rv-arrow'; a.textContent = '→'; fl.append(a); }
        const col = tcol(s.touch_type), [main, sub] = touchText(s);
        const c = document.createElement('div'); c.className = 'rv-step' + (k === steps.length - 1 ? ' rv-step-last' : '');
        c.style.borderLeftColor = col; c.style.background = 'color-mix(in srgb, ' + col + ' 13%, transparent)';
        c.title = s.time + '\n' + s.touch_type + '\n' + main + (sub ? '\n' + sub : '');
        const top = document.createElement('div'); top.className = 'rv-step-top';
        const ty = document.createElement('b'); ty.textContent = s.touch_type;
        const tm = document.createElement('span'); tm.className = 'rv-muted'; tm.textContent = (s.time || '').slice(5, 10).replace('-', '/') + (k === steps.length - 1 ? ' · 最后触点' : '');
        top.append(ty, tm); c.append(top);
        const l1 = document.createElement('div'); l1.textContent = cut(main, 60); c.append(l1);
        if (sub) { const l2 = document.createElement('div'); l2.className = 'rv-muted'; l2.textContent = cut(sub, 60); c.append(l2); }
        const ln = s.channel === 'Facebook Ads' ? lk.get((s.ad_name || '').trim()) : null;
        if (ln) addLinks(c, ln.preview_url, ln.tiktok_url);
        fl.append(c);
      });
      if (steps.length) row.append(fl);
      el.append(row);
    }
  });

  tableDraw('ct-body', 'content_touch', 6, (tr, r) => {
    tr.dataset.key = encodeURIComponent(r.key);
    const td = cell(tr, '', 'l'); const i = document.createElement('i'); i.className = 'rv-dot'; i.style.background = tcol(r.type); td.append(i, document.createTextNode(r.type));
    const nm = cell(tr, '', 'l wrap'); nm.append(document.createTextNode(r.name)); addLinks(nm, r.url, r.tk);
    cell(tr, r.via, 'l wrap'); cell(tr, fInt(r.orders)); cell(tr, r.last ? fInt(r.last) : '—'); cell(tr, usd(r.net));
  });

  dash.draw('checks', (ol) => {
    const r = dash.data('checks');
    ol.replaceChildren();
    if (r.status === 'loading') return;
    if (r.status !== 'ok' || !r.data.length) { const li = document.createElement('li'); li.textContent = r.status === 'ok' ? '没有发现不一致。' : '数据加载失败。'; ol.append(li); return; }
    for (const x of r.data) { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = x.topic + '：'; li.append(b, document.createTextNode(x.detail)); ol.append(li); }
  });
})();
