(() => {
  const N = (v) => (v === null || v === undefined || v === '' ? 0 : +v);
  const shift = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  window.rvShift = shift;
  window.rvTypes = ['EDM Campaign', '达人', 'PR', 'Reddit', '官号社媒'];
  window.rvColor = (t) => { const i = window.rvTypes.indexOf(t); return dash.colors[i >= 0 ? i : 0]; };
  const REL = {
    'EDM Campaign': (r) => r.channel_group === 'Email & SMS',
    '达人': (r) => ['KOL', 'Influncer-YouTube', 'Yotube Shopping', 'Instagram Social', 'YouTube Social', 'TikTok Social'].includes(r.channel),
    'PR': (r) => r.channel === 'PR',
    'Reddit': (r) => r.channel === 'Reddit Social',
    '官号社媒': (r) => r.channel_group === 'Organic Social',
  };
  window.rvREL = REL;
  const REL_LABEL = { 'EDM Campaign': '邮件与短信', '达人': 'KOL、YouTube、Instagram 等达人来源', 'PR': 'PR 来源', 'Reddit': 'Reddit 来源', '官号社媒': '社媒自然流量' };
  const ctype = (c) => (c.channel === '达人' ? '达人' : c.channel === 'PR' ? 'PR' : c.channel === '官媒社媒' ? (c.platform === 'Reddit' ? 'Reddit' : '官号社媒') : null);
  const views = (note) => { const m = /浏览(?:量)?(\d+)/.exec(note || ''); return m ? +m[1] : null; };
  const plays = (note) => { const m = /播放(\d+)/.exec(note || ''); return m ? +m[1] : null; };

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
    title: '内容释放事件', description: 'EDM Campaign 取自 Klaviyo 后台的实际发送；达人、PR、Reddit、官号内容取自内容日历中已发布的条目。只保留数据截止日之前的事件。',
    inputs: ['klaviyo_campaigns', 'content_calendar', 'daily_channels'],
    fn: (klaviyo_campaigns, content_calendar, daily_channels) => {
      const end = daily_channels.reduce((a, r) => (r.date > a ? r.date : a), '');
      const out = [];
      for (const c of klaviyo_campaigns) if (c.date <= end) out.push({ id: 'k-' + c.campaign_id, date: c.date, type: 'EDM Campaign', name: c.name, sub: c.topic + ' · ' + (c.channel === 'sms' ? '短信' : '邮件'), url: '' });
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

  dash.calc('campaign_rows', {
    title: 'EDM Campaign 明细', description: 'Klaviyo 后台每个 Campaign 的发送与全站转化，Klaviyo 记录的无氧系列页面点击人次（已剔除机器人点击），以及发送当天与次日 Convbox 记录的系列“邮件与短信”会话和加购事件（同一天多封时共用当天数据）。',
    inputs: ['klaviyo_campaigns', 'daily'],
    fn: (klaviyo_campaigns, daily) => {
      const d = new Map(daily.map((r) => [r.date, r]));
      const end = daily.length ? daily[daily.length - 1].date : '';
      return klaviyo_campaigns.filter((c) => c.date <= end).map((c) => ({
        campaign_id: c.campaign_id, date: c.date, name: c.name, topic: c.topic, channel: c.channel === 'sms' ? '短信' : '邮件',
        recipients: N(c.recipients), open_rate: c.channel === 'sms' ? null : N(c.open_rate), click_rate: N(c.click_rate),
        day_sessions: d.get(c.date)?.email ?? null, next_sessions: d.get(shift(c.date, 1))?.email ?? null, day_atc: d.get(c.date)?.email_atc ?? null,
        series_clicks: N(c.series_clicks), orders_all: N(c.orders_all), revenue_all: N(c.revenue_all), in_calendar: c.in_calendar,
      }));
    },
  });

  dash.calc('campaign_groups', {
    title: 'Campaign 发送日分组对比', description: '把每一天按当天发送的 Campaign 主题分组（有无氧主题的算无氧主题日，其次黑五/大促，其次其他产品），比较系列邮件与短信会话、加购事件的日均值。',
    inputs: ['klaviyo_campaigns', 'daily'],
    fn: (klaviyo_campaigns, daily) => {
      const t = new Map();
      for (const c of klaviyo_campaigns) { if (!t.has(c.date)) t.set(c.date, new Set()); t.get(c.date).add(c.topic); }
      const dm = new Map(daily.map((r) => [r.date, r]));
      const g = { '无氧主题 Campaign 日': [], '黑五/大促 Campaign 日': [], '其他产品 Campaign 日': [], '未发 Campaign 的日子': [] };
      for (const r of daily) {
        const s = t.get(r.date);
        const k = !s ? '未发 Campaign 的日子' : s.has('无氧') ? '无氧主题 Campaign 日' : s.has('黑五/大促') ? '黑五/大促 Campaign 日' : '其他产品 Campaign 日';
        g[k].push(r);
      }
      const mean = (a, f) => (a.length ? +(a.reduce((x, r) => x + N(r[f]), 0) / a.length).toFixed(1) : null);
      return Object.entries(g).map(([group, a]) => ({ group, days: a.length, email_sessions: mean(a, 'email'), email_atc: mean(a, 'email_atc'), next_sessions: mean(a.map((r) => dm.get(shift(r.date, 1))).filter(Boolean), 'email') }));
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
      const types = [...any.keys()];
      const lastCount = new Map(); for (const t of last.values()) lastCount.set(t, (lastCount.get(t) || 0) + 1);
      return types.map((t) => ({ touch_type: t, orders_any: any.get(t).size, orders_last: lastCount.get(t) || 0, orders_total: orders.length })).sort((a, b) => b.orders_any - a.orders_any);
    },
  });

  dash.calc('flow_types', {
    title: 'Flow 类型汇总', description: 'Klaviyo 各 Flow 按类型汇总的发送、点击和全站转化，以及 Convbox 中经过该类 Flow 的系列订单数（按触点名称识别类型）。',
    inputs: ['klaviyo_flows', 'touches'],
    fn: (klaviyo_flows, touches) => {
      const typeOf = (n) => (/welcome/i.test(n) ? '欢迎' : /checkout/i.test(n) ? '弃单' : /cart/i.test(n) ? '弃购' : /browse|浏览/i.test(n) ? '浏览未购' : /post/i.test(n) ? '购后' : '其他');
      const g = new Map();
      const get = (t) => { if (!g.has(t)) g.set(t, { flow_type: t, flows: 0, recipients: 0, clicks_unique: 0, orders_all: 0, revenue_all: 0, ids: new Set() }); return g.get(t); };
      for (const f of klaviyo_flows) { const o = get(f.flow_type); o.flows += 1; o.recipients += N(f.recipients); o.clicks_unique += N(f.clicks_unique); o.orders_all += N(f.orders_all); o.revenue_all += N(f.revenue_all); }
      for (const t of touches) if (t.touch_type === 'EDM Flow') get(typeOf(t.campaign_name)).ids.add(t.order_id);
      return [...g.values()].map(({ ids, ...o }) => ({ ...o, revenue_all: +o.revenue_all.toFixed(2), series_orders: ids.size })).sort((a, b) => b.revenue_all - a.revenue_all);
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
    title: '内容类型概览', description: '每类内容本期的发布数、相关渠道在全周期带来的系列商品会话（按商品累加）与加购事件，以及出现该类触点的系列订单数。EDM 的 Campaign 与 Flow 另列 Klaviyo 后台记录的无氧系列页面点击人次（已剔除机器人点击）。',
    inputs: ['events', 'daily_channels', 'touches', 'klaviyo_flows', 'klaviyo_campaigns'],
    fn: (events, daily_channels, touches, klaviyo_flows, klaviyo_campaigns) => {
      const end = daily_channels.reduce((a, r) => (r.date > a ? r.date : a), '');
      const campClicks = klaviyo_campaigns.filter((c) => c.date <= end).reduce((a, c) => a + N(c.series_clicks), 0);
      const flowClicks = klaviyo_flows.reduce((a, f) => a + N(f.series_clicks), 0);
      const touchMap = { 'EDM Campaign': ['EDM Campaign'], '达人': ['达人'], 'PR': ['PR'], 'Reddit': [], '官号社媒': ['社媒自然流量'] };
      const rows = window.rvTypes.map((t) => {
        const rel = daily_channels.filter(REL[t]);
        const ids = new Set(touches.filter((r) => touchMap[t].includes(r.touch_type)).map((r) => r.order_id));
        return { type: t, released: events.filter((e) => e.type === t).length, channels: REL_LABEL[t], sessions: Math.round(rel.reduce((a, r) => a + N(r.sessions), 0)), klaviyo_clicks: t === 'EDM Campaign' ? campClicks : null, atc: +rel.reduce((a, r) => a + N(r.atc_events), 0).toFixed(1), orders_touch: ids.size };
      });
      const fl = daily_channels.filter((r) => r.channel_group === 'Affiliate');
      rows.push({ type: '联盟（未登记）', released: null, klaviyo_clicks: null, channels: '联盟渠道（bixgrow 等）', sessions: Math.round(fl.reduce((a, r) => a + N(r.sessions), 0)), atc: +fl.reduce((a, r) => a + N(r.atc_events), 0).toFixed(1), orders_touch: new Set(touches.filter((r) => r.touch_type === '联盟').map((r) => r.order_id)).size });
      rows.push({ type: 'EDM Flow', released: klaviyo_flows.length, klaviyo_clicks: flowClicks, channels: '与 Campaign 共用邮件与短信渠道', sessions: null, atc: null, orders_touch: new Set(touches.filter((r) => r.touch_type === 'EDM Flow').map((r) => r.order_id)).size });
      return rows;
    },
  });

  dash.calc('facts', {
    title: '复盘要点数字', description: '概览、结论中引用的数字，均由其余数据集计算得出。',
    inputs: ['daily', 'campaign_groups', 'events', 'touch_summary', 'kol_summary', 'daily_channels', 'content_calendar', 'klaviyo_campaigns'],
    fn: (daily, campaign_groups, events, touch_summary, kol_summary, daily_channels, content_calendar, klaviyo_campaigns) => {
      const g = (k) => campaign_groups.find((r) => r.group.startsWith(k)) || {};
      const ts = (t) => (touch_summary.find((r) => r.touch_type === t) || {}).orders_any || 0;
      const chSum = (pick) => Math.round(daily_channels.filter(pick).reduce((a, r) => a + N(r.sessions), 0));
      const aff = new Map(); for (const r of daily_channels) if (r.channel_group === 'Affiliate') aff.set(r.date, (aff.get(r.date) || 0) + N(r.sessions));
      const affPeak = [...aff.entries()].sort((a, b) => b[1] - a[1])[0] || ['', 0];
      const cpas = kol_summary.filter((r) => r.ad_cpa !== null && r.ad_spend >= 100).map((r) => r.ad_cpa);
      const sumViews = (t) => content_calendar.filter((c) => ctype(c) === t && N(c.published)).reduce((a, c) => a + (views(c.note) || 0), 0);
      const end = daily.length ? daily[daily.length - 1].date : '';
      const camps = klaviyo_campaigns.filter((c) => c.date <= end);
      return [{
        end, orders_total: daily.reduce((a, r) => a + r.orders, 0), net_total: +daily.reduce((a, r) => a + r.net, 0).toFixed(2),
        camp_n: camps.length, camp_wy: camps.filter((c) => c.topic === '无氧').length,
        kol_n: events.filter((e) => e.type === '达人').length, pr_n: events.filter((e) => e.type === 'PR').length, reddit_n: events.filter((e) => e.type === 'Reddit').length, social_n: events.filter((e) => e.type === '官号社媒').length,
        orders_flow: ts('EDM Flow'), orders_campaign: ts('EDM Campaign'), orders_affiliate: ts('联盟'), orders_paid: ts('付费广告'),
        email_wy: g('无氧').email_sessions, email_promo: g('黑五').email_sessions, email_none: g('未发').email_sessions, atc_wy: g('无氧').email_atc, atc_promo: g('黑五').email_atc,
        kol_sessions: chSum(REL['达人']), pr_sessions: chSum(REL['PR']), reddit_sessions: chSum(REL['Reddit']),
        kol_cpa_best: cpas.length ? Math.min(...cpas) : null, kol_cpa_worst: cpas.length ? Math.max(...cpas) : null,
        aff_peak: Math.round(affPeak[1]), aff_peak_date: affPeak[0], pr_views: sumViews('PR'), reddit_views: sumViews('Reddit'),
      }];
    },
  });
})();
