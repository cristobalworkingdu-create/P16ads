(() => {
  const N = (v) => (v === null || v === undefined || v === '' ? 0 : +v);
  const shift = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  window.rvShift = shift;
  window.rvTypes = ['EDM', '达人', 'PR', 'Reddit', '官号社媒'];
  window.rvColor = (t) => { const i = window.rvTypes.indexOf(t); return dash.colors[i >= 0 ? i : 0]; };
  const REL = {
    'EDM': (r) => r.channel_group === 'Email & SMS',
    '达人': (r) => ['KOL', 'Influncer-YouTube', 'Yotube Shopping', 'Instagram Social', 'YouTube Social', 'TikTok Social'].includes(r.channel),
    'PR': (r) => r.channel === 'PR',
    'Reddit': (r) => r.channel === 'Reddit Social',
    '官号社媒': (r) => r.channel_group === 'Organic Social',
  };
  window.rvREL = REL;
  const REL_LABEL = { 'EDM': '邮件与短信', '达人': 'KOL、YouTube、Instagram 等达人来源', 'PR': 'PR 来源', 'Reddit': 'Reddit 来源', '官号社媒': '社媒自然流量' };
  const ctype = (c) => (c.channel === '达人' ? '达人' : c.channel === 'PR' ? 'PR' : c.channel === '官媒社媒' ? (c.platform === 'Reddit' ? 'Reddit' : '官号社媒') : null);
  window.rvCtype = ctype;
  const views = (note) => { const m = /浏览(?:量)?(\d+)/.exec(note || ''); return m ? +m[1] : null; };
  const plays = (note) => { const m = /播放(\d+)/.exec(note || ''); return m ? +m[1] : null; };
  const endOf = (daily_channels) => daily_channels.reduce((a, r) => (r.date > a ? r.date : a), '');
  const inPeriod = (e, end) => !e.date || e.date <= end;

  dash.calc('daily', {
    title: '系列每日指标', description: '按美西日期汇总无氧系列（全部商品）的会话、加购事件、邮件与短信会话、订单与净销售额。会话为各商品会话之和。',
    inputs: ['daily_channels', 'orders'],
    fn: (daily_channels, orders) => {
      const m = new Map();
      const get = (d) => { if (!m.has(d)) m.set(d, { date: d, sessions: 0, atc: 0, email: 0, email_atc: 0, orders: 0, net: 0 }); return m.get(d); };
      for (const r of daily_channels) { const o = get(r.date); o.sessions += N(r.sessions); o.atc += N(r.atc_events); if (r.channel_group === 'Email & SMS') { o.email += N(r.sessions); o.email_atc += N(r.atc_events); } }
      for (const r of orders) { const o = get(r.date); o.orders += 1; o.net += N(r.net); }
      return [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).map((o) => ({ ...o, sessions: Math.round(o.sessions), atc: +o.atc.toFixed(1), email: Math.round(o.email), email_atc: +o.email_atc.toFixed(1), net: +o.net.toFixed(2) }));
    },
  });

  dash.calc('events', {
    title: '内容释放事件', description: 'EDM 取自 Klaviyo 后台的群发记录（自动邮件每天都在发送，不作为释放事件）；达人、PR、Reddit、官号内容取自内容日历中已发布的条目。只保留数据截止日之前的事件。',
    inputs: ['edm_emails', 'content_calendar', 'daily_channels'],
    fn: (edm_emails, content_calendar, daily_channels) => {
      const end = endOf(daily_channels);
      const out = [];
      for (const c of edm_emails) if (c.date && c.date <= end) out.push({ id: 'k-' + c.email_id, date: c.date, type: 'EDM', name: c.name, sub: c.theme + ' · ' + (c.channel === 'sms' ? '短信' : '邮件'), url: '' });
      for (const c of content_calendar) { const t = ctype(c); if (t && N(c.published) && c.date && c.date <= end) out.push({ id: 'c-' + c.track_id, date: c.date, type: t, name: c.name, sub: [c.platform, c.account].filter(Boolean).join(' · '), url: c.url || '' }); }
      return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    },
  });

  dash.calc('event_windows', {
    title: '释放前后 3 天对比', description: '对每个“日期 × 内容类型”，比较释放前 3 天与释放当天起 3 天的系列会话、加购事件和相关渠道会话的日均值。',
    inputs: ['events', 'daily_channels'],
    fn: (events, daily_channels) => {
      const day = new Map();
      for (const r of daily_channels) { if (!day.has(r.date)) day.set(r.date, []); day.get(r.date).push(r); }
      const sum = (d, f, pick) => (day.get(d) || []).filter(pick || (() => true)).reduce((a, r) => a + N(r[f]), 0);
      const avg = (dates, f, pick) => { const ok = dates.filter((d) => day.has(d)); return ok.length ? ok.reduce((a, d) => a + sum(d, f, pick), 0) / ok.length : null; };
      const keys = new Map();
      for (const e of events) { const k = e.date + '|' + e.type; if (!keys.has(k)) keys.set(k, { key: k, date: e.date, type: e.type, n: 0 }); keys.get(k).n += 1; }
      return [...keys.values()].map((k) => {
        const pre = [1, 2, 3].map((i) => shift(k.date, -i)), post = [0, 1, 2].map((i) => shift(k.date, i));
        const r1 = (v) => (v === null ? null : +v.toFixed(1));
        return { ...k, pre_sessions: r1(avg(pre, 'sessions')), post_sessions: r1(avg(post, 'sessions')), pre_atc: r1(avg(pre, 'atc_events')), post_atc: r1(avg(post, 'atc_events')), pre_rel: r1(avg(pre, 'sessions', REL[k.type])), post_rel: r1(avg(post, 'sessions', REL[k.type])), post_days: post.filter((d) => day.has(d)).length };
      });
    },
  });

  dash.calc('edm_rows', {
    title: 'EDM 逐封表现', description: 'Klaviyo 后台每封 EDM（群发与自动邮件）的发送量和落到无氧系列页面的点击人次（已剔除机器人点击），以及每千封发送带来的无氧点击；群发邮件另附发送当天 Convbox 记录的系列邮件与短信会话。',
    inputs: ['edm_emails', 'daily', 'daily_channels'],
    fn: (edm_emails, daily, daily_channels) => {
      const end = endOf(daily_channels);
      const d = new Map(daily.map((r) => [r.date, r]));
      return edm_emails.filter((e) => inPeriod(e, end)).map((e) => ({
        email_id: e.email_id, date: e.date || '', name: e.name, theme: e.theme, channel: e.channel === 'sms' ? '短信' : '邮件',
        recipients: N(e.recipients), series_clicks: N(e.series_clicks), per_k: N(e.recipients) ? +(N(e.series_clicks) / N(e.recipients) * 1000).toFixed(2) : null,
        day_sessions: e.date ? d.get(e.date)?.email ?? null : null, in_calendar: e.in_calendar || '',
      })).sort((a, b) => b.series_clicks - a.series_clicks || b.recipients - a.recipients);
    },
  });

  dash.calc('edm_themes', {
    title: 'EDM 按内容主题汇总', description: '按邮件内容主题汇总 Klaviyo 后台的发送量与无氧系列页面点击人次，计算每千封发送带来的无氧点击。',
    inputs: ['edm_rows'],
    fn: (edm_rows) => {
      const order = ['无氧主题', '通用自动邮件', '其他产品', '黑五与大促'];
      const g = new Map(order.map((t) => [t, { theme: t, emails: 0, recipients: 0, series_clicks: 0 }]));
      for (const r of edm_rows) { const o = g.get(r.theme); if (!o) continue; o.emails += 1; o.recipients += r.recipients; o.series_clicks += r.series_clicks; }
      return [...g.values()].map((o) => ({ ...o, per_k: o.recipients ? +(o.series_clicks / o.recipients * 1000).toFixed(2) : null }));
    },
  });

  dash.calc('edm_orders', {
    title: '经过 EDM 的系列订单', description: 'Convbox 成交路径中出现过 EDM 触点的系列订单，列出经过的邮件，以及最后一次触点是否为 EDM。',
    inputs: ['orders', 'touches'],
    fn: (orders, touches) => {
      const by = new Map();
      for (const t of touches) { if (!by.has(t.order_id)) by.set(t.order_id, []); by.get(t.order_id).push(t); }
      const out = [];
      for (const o of orders) {
        const steps = (by.get(o.order_id) || []).sort((a, b) => N(a.step) - N(b.step));
        const edm = steps.filter((s) => s.touch_type === 'EDM');
        if (!edm.length) continue;
        const last = steps[steps.length - 1];
        out.push({ order_id: o.order_id, order_name: o.order_name, date: o.date, items: o.items, net: N(o.net), emails: [...new Set(edm.map((s) => s.campaign_name))].join('；'), edm_last: last && last.touch_type === 'EDM' ? '是' : '否' });
      }
      return out.sort((a, b) => (a.date < b.date ? -1 : 1));
    },
  });

  dash.calc('touch_summary', {
    title: '订单触点汇总', description: '每类触点出现在多少单系列订单的成交路径中，以及各类触点作为最后一次触点的订单数。',
    inputs: ['touches', 'orders'],
    fn: (touches, orders) => {
      const any = new Map(), last = new Map();
      for (const r of touches) {
        if (!any.has(r.touch_type)) any.set(r.touch_type, new Set());
        any.get(r.touch_type).add(r.order_id);
        if (r.step === r.steps) last.set(r.order_id, r.touch_type);
      }
      const lastCount = new Map(); for (const t of last.values()) lastCount.set(t, (lastCount.get(t) || 0) + 1);
      return [...any.keys()].map((t) => ({ touch_type: t, orders_any: any.get(t).size, orders_last: lastCount.get(t) || 0, orders_total: orders.length })).sort((a, b) => b.orders_any - a.orders_any);
    },
  });

  dash.calc('kol_summary', {
    title: '达人账号汇总', description: '内容日历中每位达人的发布条数、平台、级别、TikTok 播放与预算，并合并其内容投成 Meta 广告后的花费、加购与归因订单。',
    inputs: ['content_calendar', 'kol_ads'],
    fn: (content_calendar, kol_ads) => {
      const m = new Map();
      const get = (a) => { if (!m.has(a)) m.set(a, { creator: a, platforms: new Set(), level: '', posts: 0, plays: null, budget: 0, ad_spend: 0, ad_atc: 0, ad_orders: 0 }); return m.get(a); };
      for (const c of content_calendar) if (c.channel === '达人' && N(c.published)) {
        const o = get(c.account); o.platforms.add(c.platform); o.posts += 1; if (c.level && c.level !== '未评级') o.level = c.level; o.budget += N(c.budget);
        const p = plays(c.note); if (p !== null) o.plays = (o.plays || 0) + p;
      }
      for (const a of kol_ads) { const o = get(a.creator); o.ad_spend += N(a.spend); o.ad_atc += N(a.atc); o.ad_orders += N(a.orders_attr); }
      return [...m.values()].map((o) => ({ ...o, platforms: [...o.platforms].join('、') || '日历未登记', budget: o.budget || null, ad_spend: +o.ad_spend.toFixed(2), ad_cpa: o.ad_atc ? +(o.ad_spend / o.ad_atc).toFixed(1) : null, ad_orders: +o.ad_orders.toFixed(2) })).sort((a, b) => b.ad_spend - a.ad_spend || b.posts - a.posts);
    },
  });

  dash.calc('content_rows', {
    title: 'PR、Reddit 与官号内容明细', description: '内容日历中已发布的 PR、Reddit 与官号内容，附登记的浏览量，以及发布前后 3 天相关渠道的系列日均会话。',
    inputs: ['content_calendar', 'event_windows'],
    fn: (content_calendar, event_windows) => {
      const w = new Map(event_windows.map((r) => [r.key, r]));
      return content_calendar.filter((c) => ['PR', 'Reddit', '官号社媒'].includes(ctype(c)) && N(c.published)).map((c) => {
        const t = ctype(c), k = w.get(c.date + '|' + t);
        return { track_id: c.track_id, date: c.date, type: t, name: c.name, account: c.account, url: c.url, views: views(c.note), budget: N(c.budget) || null, post_rel: k ? k.post_rel : null, pre_rel: k ? k.pre_rel : null };
      }).sort((a, b) => (a.date < b.date ? -1 : 1));
    },
  });

  dash.calc('overview', {
    title: '内容类型概览', description: '每类内容本期的发布数、相关渠道在全周期带来的系列商品会话（按商品累加）与加购事件、出现该类触点的系列订单数；EDM 另列 Klaviyo 后台记录的无氧系列页面点击人次（群发与自动邮件合计，已剔除机器人点击）。',
    inputs: ['events', 'daily_channels', 'touches', 'edm_rows'],
    fn: (events, daily_channels, touches, edm_rows) => {
      const touchMap = { 'EDM': ['EDM'], '达人': ['达人'], 'PR': ['PR'], 'Reddit': [], '官号社媒': ['社媒自然流量'] };
      const rows = window.rvTypes.map((t) => {
        const rel = daily_channels.filter(REL[t]);
        const ids = new Set(touches.filter((r) => touchMap[t].includes(r.touch_type)).map((r) => r.order_id));
        return { type: t, released: events.filter((e) => e.type === t).length, channels: REL_LABEL[t], sessions: Math.round(rel.reduce((a, r) => a + N(r.sessions), 0)), klaviyo_clicks: t === 'EDM' ? edm_rows.reduce((a, r) => a + r.series_clicks, 0) : null, atc: +rel.reduce((a, r) => a + N(r.atc_events), 0).toFixed(1), orders_touch: ids.size };
      });
      const fl = daily_channels.filter((r) => r.channel_group === 'Affiliate');
      rows.push({ type: '联盟（未登记）', released: null, channels: '联盟渠道（bixgrow 等）', sessions: Math.round(fl.reduce((a, r) => a + N(r.sessions), 0)), klaviyo_clicks: null, atc: +fl.reduce((a, r) => a + N(r.atc_events), 0).toFixed(1), orders_touch: new Set(touches.filter((r) => r.touch_type === '联盟').map((r) => r.order_id)).size });
      return rows;
    },
  });

  dash.calc('facts', {
    title: '复盘要点数字', description: '概览、结论中引用的数字，均由其余数据集计算得出。',
    inputs: ['daily', 'edm_themes', 'edm_rows', 'edm_orders', 'events', 'touch_summary', 'kol_summary', 'daily_channels', 'content_calendar'],
    fn: (daily, edm_themes, edm_rows, edm_orders, events, touch_summary, kol_summary, daily_channels, content_calendar) => {
      const th = (k) => edm_themes.find((r) => r.theme === k) || {};
      const ts = (t) => (touch_summary.find((r) => r.touch_type === t) || {}).orders_any || 0;
      const chSum = (pick) => Math.round(daily_channels.filter(pick).reduce((a, r) => a + N(r.sessions), 0));
      const aff = new Map(); for (const r of daily_channels) if (r.channel_group === 'Affiliate') aff.set(r.date, (aff.get(r.date) || 0) + N(r.sessions));
      const affPeak = [...aff.entries()].sort((a, b) => b[1] - a[1])[0] || ['', 0];
      const cpas = kol_summary.filter((r) => r.ad_cpa !== null && r.ad_spend >= 100).map((r) => r.ad_cpa);
      const sumViews = (t) => content_calendar.filter((c) => ctype(c) === t && N(c.published)).reduce((a, c) => a + (views(c.note) || 0), 0);
      const rec = edm_rows.reduce((a, r) => a + r.recipients, 0), clk = edm_rows.reduce((a, r) => a + r.series_clicks, 0);
      const wy = th('无氧主题'), pm = th('黑五与大促');
      return [{
        end: daily.length ? daily[daily.length - 1].date : '', orders_total: daily.reduce((a, r) => a + r.orders, 0), net_total: +daily.reduce((a, r) => a + r.net, 0).toFixed(2),
        edm_sends: events.filter((e) => e.type === 'EDM').length, edm_clicks: clk, edm_per_k: rec ? +(clk / rec * 1000).toFixed(2) : null,
        edm_wy_clicks: wy.series_clicks, edm_wy_share: clk ? +(wy.series_clicks / clk).toFixed(3) : null, edm_wy_per_k: wy.per_k, edm_promo_per_k: pm.per_k, edm_promo_recipients: pm.recipients, edm_promo_clicks: pm.series_clicks,
        edm_ratio: wy.per_k && pm.per_k ? Math.round(wy.per_k / pm.per_k) : null,
        edm_orders: edm_orders.length, edm_last: edm_orders.filter((r) => r.edm_last === '是').length,
        kol_n: events.filter((e) => e.type === '达人').length, pr_n: events.filter((e) => e.type === 'PR').length, reddit_n: events.filter((e) => e.type === 'Reddit').length, social_n: events.filter((e) => e.type === '官号社媒').length,
        orders_affiliate: ts('联盟'),
        kol_sessions: chSum(REL['达人']), pr_sessions: chSum(REL['PR']), reddit_sessions: chSum(REL['Reddit']),
        kol_cpa_best: cpas.length ? Math.min(...cpas) : null, kol_cpa_worst: cpas.length ? Math.max(...cpas) : null,
        aff_peak: Math.round(affPeak[1]), aff_peak_date: affPeak[0], pr_views: sumViews('PR'), reddit_views: sumViews('Reddit'),
      }];
    },
  });
})();
