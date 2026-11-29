(() => {
  const N = (v) => (v === null || v === undefined || v === '' ? 0 : +v);
  const ctype = window.rvCtype;
  dash.calc('checks', {
    title: '数据核对清单', description: '比对内容日历中的 EDM 条目与 Klaviyo 后台实际群发记录，列出状态不一致、未登记的群发、日历缺失项，以及 Convbox 中未登记来源的流量高峰。',
    inputs: ['content_calendar', 'edm_emails', 'daily_channels'],
    fn: (content_calendar, edm_emails, daily_channels) => {
      const klaviyo_campaigns = edm_emails.filter((e) => e.date);
      const end = daily_channels.reduce((a, r) => (r.date > a ? r.date : a), '');
      const out = [];
      const kd = new Map(); for (const c of klaviyo_campaigns) { if (!kd.has(c.date)) kd.set(c.date, []); kd.get(c.date).push(c); }
      for (const c of content_calendar.filter((x) => x.channel === 'EDM-SMS' && x.date <= end)) {
        const sent = kd.get(c.date) || [];
        if (c.status !== '按时' && sent.length) out.push({ topic: c.date.slice(5) + ' EDM 状态不一致', detail: '日历标为“' + c.status + '”（' + c.name + '），但 Klaviyo 后台当天已群发 ' + sent.length + ' 封：' + sent.map((s) => s.name + '（收件人 ' + d3.format(',')(N(s.recipients)) + '）').join('；') + '。以后台为准，建议更新日历状态。' });
        if (!sent.length) out.push({ topic: c.date.slice(5) + ' EDM 未发送', detail: '日历登记了“' + c.name + '”，但 Klaviyo 后台当天没有发送记录。' });
      }
      const calDates = new Set(content_calendar.filter((x) => x.channel === 'EDM-SMS').map((x) => x.date));
      const miss = klaviyo_campaigns.filter((c) => c.date <= end && !calDates.has(c.date));
      if (miss.length) out.push({ topic: '已群发但未登记在日历的 EDM', detail: '共 ' + miss.length + ' 个：' + miss.map((c) => c.date.slice(5) + ' ' + c.name).join('；') + '。' });
      const nodate = content_calendar.filter((c) => c.channel !== 'EDM-SMS' && /缺预计发布日期|源表缺日期/.test(c.note || ''));
      if (nodate.length) out.push({ topic: '日历缺少日期', detail: nodate.map((c) => c.name).join('、') + ' 在源表中缺少预计或实际发布日期，已按日历日期处理。' });
      const late = content_calendar.filter((c) => c.channel !== 'EDM-SMS' && c.status === '逾期未发' && !N(c.published));
      if (late.length) out.push({ topic: '逾期未发', detail: late.map((c) => c.date.slice(5) + ' ' + c.name + '（' + c.account + '）').join('；') + '。' });
      const aff = new Map(); for (const r of daily_channels) if (r.channel_group === 'Affiliate') aff.set(r.date, (aff.get(r.date) || 0) + N(r.sessions));
      const vals = [...aff.values()].sort((a, b) => a - b); const med = vals.length ? vals[Math.floor(vals.length / 2)] : 0;
      const calKol = new Set(content_calendar.filter((c) => ctype(c) === '达人').map((c) => c.date));
      for (const [d, v] of aff) if (v >= Math.max(30, med * 5) && !calKol.has(d)) out.push({ topic: d.slice(5) + ' 联盟流量高峰未登记', detail: '联盟渠道当天带来 ' + Math.round(v) + ' 个系列会话（平日中位数 ' + Math.round(med) + ' 个），内容日历当天没有达人或联盟内容，建议补登对应的合作方与内容。' });
      return out;
    },
  });

  const md = (d) => d.slice(5).replace('-', '/');
  const state = window.rvState;
  const LABEL = { sessions: '系列会话', atc: '加购事件', orders: '订单', net: '净销售额', cvr: '转化率', cvr7: '近 7 日转化率' };
  const VFMT = (k) => (k === 'net' ? (v) => d3.format('$,.0f')(v) : k === 'cvr' || k === 'cvr7' ? (v) => d3.format('.2%')(v) : d3.format(',.0f'));

  dash.draw('timeline', (el) => {
    const dr = dash.data('daily'), er = dash.data('events');
    if (dr.status === 'loading' || er.status === 'loading') return;
    el.classList.remove('dash-skeleton'); el.replaceChildren();
    if (dr.status !== 'ok' || er.status !== 'ok' || !dr.data.length) { const p = document.createElement('p'); p.className = 'rv-muted'; p.textContent = '时间线数据加载失败。'; el.append(p); return; }
    const data = dr.data, evs = er.data, types = window.rvTypes, metric = state.metric;
    const W = el.clientWidth || 640, laneH = 18, H = 240 + types.length * laneH + 20;
    const m = { t: 10, r: 12, b: 24, l: 10 };
    const plotB = 230;
    const y = d3.scaleLinear().domain([0, d3.max(data, (d) => (metric === 'cvr' ? Math.max(d.cvr || 0, d.cvr7 || 0) : d[metric])) || 1]).nice().range([plotB - 24, m.t]);
    const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', '无氧系列每日' + LABEL[metric] + '与内容释放时间线');
    const gy = svg.append('g').call(d3.axisLeft(y).ticks(4).tickSize(0).tickFormat(metric === 'net' ? (v) => (v >= 1000 ? '$' + d3.format(',.0f')(v / 1000) + 'K' : d3.format('$,.0f')(v)) : metric === 'cvr' ? d3.format('.1%') : d3.format(',.0f')));
    const wy = d3.max(gy.selectAll('text').nodes(), (t) => t.getComputedTextLength()) || 0;
    m.l = Math.max(wy + 10, 104);
    gy.attr('transform', `translate(${m.l - 4},0)`); gy.select('.domain').remove();
    const x = d3.scalePoint().domain(data.map((d) => d.date)).range([m.l + 6, W - m.r - 6]);
    svg.insert('g', ':first-child').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).style('stroke', 'var(--cds-chart-grid)');
    const step = Math.ceil(data.length / Math.max(2, Math.floor((W - m.l) / 52)));
    svg.append('g').attr('transform', `translate(0,${plotB - 20})`).call(d3.axisBottom(x).tickValues(data.map((d) => d.date).filter((d, i) => (data.length - 1 - i) % step === 0)).tickSize(0).tickPadding(6).tickFormat(md)).select('.domain').style('stroke', 'var(--cds-chart-axis)');
    if (metric === 'orders') {
      svg.append('g').selectAll('rect').data(data).join('rect').attr('x', (d) => x(d.date) - 3).attr('width', 6).attr('y', (d) => y(d.orders)).attr('height', (d) => y(0) - y(d.orders)).style('fill', dash.colors[0]);
    } else if (metric === 'cvr') {
      svg.append('path').attr('d', d3.line().defined((d) => d.cvr !== null).x((d) => x(d.date)).y((d) => y(d.cvr))(data)).attr('fill', 'none').style('stroke', dash.colors[0]).style('opacity', 0.35).attr('stroke-width', 1.2);
      svg.append('path').attr('d', d3.line().defined((d) => d.cvr7 !== null).x((d) => x(d.date)).y((d) => y(d.cvr7))(data)).attr('fill', 'none').style('stroke', dash.colors[0]).attr('stroke-width', 2.5);
      const lg = svg.append('g').attr('transform', `translate(${m.l + 8},${m.t + 4})`);
      lg.append('line').attr('x1', 0).attr('x2', 18).attr('y1', 0).attr('y2', 0).style('stroke', dash.colors[0]).attr('stroke-width', 2.5);
      lg.append('text').attr('x', 24).attr('y', 4).text('近 7 日滚动');
      lg.append('line').attr('x1', 100).attr('x2', 118).attr('y1', 0).attr('y2', 0).style('stroke', dash.colors[0]).style('opacity', 0.35).attr('stroke-width', 1.2);
      lg.append('text').attr('x', 124).attr('y', 4).text('每日');
    } else {
      svg.append('path').attr('d', d3.line().x((d) => x(d.date)).y((d) => y(d[metric]))(data)).attr('fill', 'none').style('stroke', dash.colors[0]).attr('stroke-width', 2);
    }
    const laneY = (t) => plotB + 8 + types.indexOf(t) * laneH;
    svg.append('g').selectAll('text').data(types).join('text').attr('x', m.l - 6).attr('y', (t) => laneY(t) + 4).attr('text-anchor', 'end').text((t) => t);
    svg.append('g').selectAll('line').data(types).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', laneY).attr('y2', laneY).style('stroke', 'var(--cds-chart-grid)');
    const groups = d3.rollups(evs.filter((e) => x(e.date) !== undefined), (v) => v, (e) => e.date + '|' + e.type).map(([k, v]) => ({ key: k, date: v[0].date, type: v[0].type, items: v }));
    const tip = d3.select(el).append('div').attr('class', 'rv-tip').attr('hidden', '');
    const showTip = (ev, d, extra) => {
      tip.attr('hidden', null).html('');
      const r = data.find((z) => z.date === d.date) || {};
      tip.append('div').append('b').text(d.date);
      for (const k of ['sessions', 'atc', 'orders', 'net', 'cvr', 'cvr7']) { const row = tip.append('div').attr('class', 'row'); row.append('span').text(LABEL[k]); row.append('span').text(VFMT(k)(r[k] || 0)); }
      const todays = groups.filter((g) => g.date === d.date);
      for (const g of todays) tip.append('div').attr('class', 'ev').text(g.type + ' ' + g.items.length + ' 条' + (extra ? '' : ''));
      const [px, py] = d3.pointer(ev, el); const tw = tip.node().offsetWidth;
      tip.style('left', Math.max(0, Math.min(px + 12, el.clientWidth - tw - 4)) + 'px').style('top', Math.max(0, py - 60) + 'px');
    };
    svg.append('g').selectAll('rect').data(data).join('rect').attr('x', (d) => x(d.date) - x.step() / 2).attr('width', x.step()).attr('y', m.t).attr('height', plotB - 20 - m.t).attr('fill', 'transparent')
      .on('pointerenter pointermove', (ev, d) => showTip(ev, d)).on('pointerleave', () => tip.attr('hidden', ''));
    svg.append('g').selectAll('circle').data(groups).join('circle')
      .attr('cx', (g) => x(g.date)).attr('cy', (g) => laneY(g.type)).attr('r', (g) => Math.min(7, 3.5 + g.items.length)).style('fill', (g) => window.rvColor(g.type))
      .style('stroke', (g) => (state.sel === g.key ? 'var(--color-fg)' : 'none')).attr('stroke-width', 2).style('cursor', 'pointer').attr('tabindex', 0).attr('role', 'button')
      .attr('aria-label', (g) => g.date + ' ' + g.type + ' ' + g.items.length + ' 条')
      .on('click keydown', (ev, g) => { if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return; state.sel = g.key; dash.draw('timeline'); dash.draw('event-detail'); })
      .on('pointerenter', (ev, g) => showTip(ev, g)).on('pointerleave', () => tip.attr('hidden', ''));
  });

  dash.draw('event-detail', (el) => {
    const w = dash.data('event_windows'), e = dash.data('events');
    el.replaceChildren();
    if (!state.sel || w.status !== 'ok' || e.status !== 'ok') { const p = document.createElement('p'); p.className = 'rv-muted'; p.style.margin = '0'; p.textContent = '点上方任一圆点查看内容明细。'; el.append(p); return; }
    const k = w.data.find((r) => r.key === state.sel); const items = e.data.filter((r) => r.date + '|' + r.type === state.sel);
    if (!k) { el.textContent = '—'; return; }
    const h = document.createElement('h3'); h.textContent = k.date + ' · ' + k.type + ' · ' + k.n + ' 条'; el.append(h);
    const win = document.createElement('div'); win.className = 'rv-win';
    const box = (label, pre, post, field) => {
      const d = document.createElement('div'); const s = document.createElement('span'); s.className = 'rv-muted'; s.textContent = label;
      const b = document.createElement('b'); b.dataset.source = 'event_windows'; b.dataset.field = field; b.dataset.where = 'key=' + encodeURIComponent(k.key);
      b.textContent = post === null ? '—' : d3.format(',.1f')(post);
      const c = document.createElement('span'); c.className = 'rv-muted';
      const ch = pre ? (post - pre) / pre : null;
      c.textContent = '前 3 天 ' + (pre === null ? '—' : d3.format(',.1f')(pre)) + (ch === null ? '' : '，' + (ch >= 0 ? '+' : '') + d3.format('.0%')(ch));
      if (ch !== null) c.classList.add(ch >= 0 ? 'rv-up' : 'rv-down');
      d.append(s, b, c); win.append(d);
    };
    box('系列会话（日均）', k.pre_sessions, k.post_sessions, 'post_sessions');
    box('系列加购事件（日均）', k.pre_atc, k.post_atc, 'post_atc');
    box('相关渠道会话（日均）', k.pre_rel, k.post_rel, 'post_rel');
    el.append(win);
    if (k.post_days < 3) { const p = document.createElement('p'); p.className = 'rv-muted'; p.style.margin = '0'; p.textContent = '释放后不足 3 天，按已有 ' + k.post_days + ' 天计算。'; el.append(p); }
    for (const it of items) {
      const d = document.createElement('div'); d.className = 'rv-ev';
      const n = document.createElement('span');
      if (/^https?:\/\//.test(it.url || '')) { const a = document.createElement('a'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = it.name; n.append(a); } else n.textContent = it.name;
      const s = document.createElement('span'); s.className = 'rv-muted'; s.textContent = it.sub;
      d.append(n, s); el.append(d);
    }
  });
})();
