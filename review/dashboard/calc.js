(() => {
  const N = (v) => (v === null || v === undefined || v === '' ? 0 : +v);
  const shift = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  window.rvShift = shift;
  window.rvTypes = ['EDM', '达人', '社媒', 'PR'];
  window.rvColor = (t) => { const i = window.rvTypes.indexOf(t); return dash.colors[i >= 0 ? i : 0]; };
  const REL = {
    'EDM': (r) => r.channel_group === 'Email & SMS',
    '达人': (r) => ['KOL', 'Influncer-YouTube', 'Yotube Shopping', 'Instagram Social', 'YouTube Social', 'TikTok Social'].includes(r.channel),
    '社媒': (r) => r.channel_group === 'Organic Social' && !['Influncer-YouTube', 'Yotube Shopping', 'Instagram Social', 'YouTube Social', 'TikTok Social'].includes(r.channel),
    'PR': (r) => r.channel === 'PR',
    'Reddit': (r) => r.channel === 'Reddit Social',
  };
  window.rvREL = REL;
  const REL_LABEL = { 'EDM': '邮件与短信', '达人': 'KOL、YouTube、Instagram 等达人来源', '社媒': '社媒自然流量（含 Reddit，不含已计入达人的 Instagram、YouTube）', 'PR': 'PR 来源' };
  const ctype = (c) => (c.channel === '达人' ? '达人' : c.channel === 'PR' ? 'PR' : c.channel === '官媒社媒' ? '社媒' : null);
  window.rvCtype = ctype;
  const num = (v) => (v === null || v === undefined || v === '' ? null : +v);
  const views = (c) => num(c.views);
  const er = (c) => { const v = num(c.views), l = num(c.likes); return v && l !== null ? +((l + N(c.comments) + N(c.shares)) / v).toFixed(4) : null; };
  const endOf = (daily_channels) => daily_channels.reduce((a, r) => (r.date > a ? r.date : a), '');
  const inPeriod = (e, end) => !e.date || e.date <= end;

  dash.calc('daily', {
    title: '系列每日指标', description: '按美西日期汇总无氧系列（全部商品）的会话、加购事件、邮件与短信会话、订单与净销售额。会话为各商品会话之和。转化率 = 订单 ÷ 系列会话，另计近 7 日滚动转化率（7 日订单合计 ÷ 7 日会话合计）。',
    inputs: ['daily_channels', 'orders'],
    fn: (daily_channels, orders) => {
      const m = new Map();
      const get = (d) => { if (!m.has(d)) m.set(d, { date: d, sessions: 0, atc: 0, email: 0, email_atc: 0, orders: 0, net: 0 }); return m.get(d); };
      for (const r of daily_channels) { const o = get(r.date); o.sessions += N(r.sessions); o.atc += N(r.atc_events); if (r.channel_group === 'Email & SMS') { o.email += N(r.sessions); o.email_atc += N(r.atc_events); } }
      for (const r of orders) { const o = get(r.date); o.orders += 1; o.net += N(r.net); }
      const rows = [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).map((o) => ({ ...o, sessions: Math.round(o.sessions), atc: +o.atc.toFixed(1), email: Math.round(o.email), email_atc: +o.email_atc.toFixed(1), net: +o.net.toFixed(2) }));
      rows.forEach((o, i) => {
        o.cvr = o.sessions ? +(o.orders / o.sessions).toFixed(4) : null;
        const w = rows.slice(Math.max(0, i - 6), i + 1), s = w.reduce((a, r) => a + r.sessions, 0);
        o.cvr7 = s ? +(w.reduce((a, r) => a + r.orders, 0) / s).toFixed(4) : null;
      });
      return rows;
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

  dash.calc('touch_detail', {
    title: '订单触点细分', description: '把触点类型再细分：付费广告按平台与广告类型（无氧专投、品牌词搜索、其他产品广告、大促 / 通用、未匹配到名称，与广告看板一致），EDM 按自动流程与群发，联盟按合作方，其他按来源；每行再细到具体 Campaign、素材或邮件。统计经过该触点的订单数与净销售额，以及作为最后一次触点的订单数与净销售额。',
    inputs: ['touches', 'orders'],
    fn: (touches, orders) => {
      const on = new Map(orders.map((o) => [o.order_id, o]));
      const PLAT = { 'Facebook Ads': 'Meta', 'Google Ads': 'Google', 'Bing Ads': 'Bing' };
      const sub = (t) => {
        const c = (t.campaign_name || '').trim();
        if (t.touch_type === '付费广告') {
          let typ;
          if (!c || /[{}]/.test(c)) typ = '未匹配到名称';
          else if (/P1[5-8]/.test(c)) typ = '无氧专投';
          else if (/brand/i.test(c)) typ = '品牌词搜索';
          else if (/(^|[^A-Za-z0-9])(P14|[RSTW]\d{2}|\d{4})(?![0-9])|rower|bike|cycling|treadmill|vibration|stepper|elliptical/i.test(c.replace(/[+&]/g, '_'))) typ = '其他产品广告';
          else typ = '大促 / 通用';
          return (PLAT[t.channel] || t.channel) + ' · ' + typ;
        }
        if (t.touch_type === 'EDM') return c ? (/flow|welcome|abandon|browse|post.?purchase|checkout|cart|win.?back|thank/i.test(c) ? '自动流程（欢迎、弃购、购后等）' : '群发 Campaign') : t.channel;
        if (t.touch_type === '联盟') return t.channel + (c ? '：' + c : '');
        return t.channel;
      };
      const detail = (t) => (t.touch_type === '付费广告' ? (t.campaign_name || '未记录 Campaign') + (t.ad_name ? ' · ' + t.ad_name : '') : (t.campaign_name || t.channel));
      const by = new Map();
      for (const t of touches) { if (!by.has(t.order_id)) by.set(t.order_id, []); by.get(t.order_id).push(t); }
      const g = new Map();
      for (const [oid, steps] of by) {
        steps.sort((a, b) => N(a.step) - N(b.step));
        const last = steps[steps.length - 1];
        for (const t of steps) {
          const s = sub(t), d = detail(t), k = t.touch_type + '|' + s + '|' + d;
          if (!g.has(k)) g.set(k, { key: k, touch_type: t.touch_type, sub: s, detail: d, any: new Set(), last: new Set() });
          const o = g.get(k); o.any.add(oid); if (t === last) o.last.add(oid);
        }
      }
      const net = (ids) => +[...ids].reduce((a, i) => a + N((on.get(i) || {}).net), 0).toFixed(2);
      const names = (ids) => [...ids].map((i) => (on.get(i) || {}).order_name || i).sort().join('、');
      return [...g.values()].map((o) => ({ key: o.key, touch_type: o.touch_type, sub: o.sub, detail: o.detail,
        orders_any: o.any.size, net_any: net(o.any), orders_any_list: names(o.any), orders_last: o.last.size, net_last: net(o.last), orders_last_list: names(o.last) }));
    },
  });

  dash.calc('kol_posts', {
    title: '达人内容逐条表现', description: '内容日历中已发布的每条达人内容及其播放与互动：TikTok 取 TikTok 后台数据（截至 11-26），Instagram、YouTube 为 11-30、12-08、12-24 或 12-31 网页抓取，Facebook 播放取达人合作管理表、互动为网页抓取，12 月新增的 Facebook 帖子无法抓取。图文帖无播放，互动率留空；YouTube 无公开转发数，按赞与评计。互动率 =（赞 + 评 + 转）÷ 播放。',
    inputs: ['content_calendar'],
    fn: (content_calendar) => content_calendar.filter((c) => c.channel === '达人' && N(c.published)).map((c) => ({
      track_id: c.track_id, date: c.date, creator: c.account, platform: c.platform, level: c.level && c.level !== '未评级' ? c.level : '', url: c.url,
      views: views(c), likes: num(c.likes), comments: num(c.comments), shares: num(c.shares), er: er(c), source: c.metric_source || '暂无数据',
    })).sort((a, b) => (a.date < b.date ? -1 : 1)),
  });

  dash.calc('kol_scores', {
    title: '达人内容评分', description: '内容日历中市场团队给出的达人内容评分：人群、卖点、品牌场景各 1–5 分，合计为评分量级；附该条内容的播放、点赞、是否适合投放与评语。',
    inputs: ['content_calendar', 'kol_posts'],
    fn: (content_calendar, kol_posts) => {
      const kp = new Map(kol_posts.map((r) => [r.track_id, r]));
      return content_calendar.filter((c) => num(c.score_total) !== null).map((c) => {
        const p = kp.get(c.track_id) || {};
        const note = [c.aud_note && '人群：' + c.aud_note, c.sp_note && '卖点：' + c.sp_note, c.brand_note && '品牌场景：' + c.brand_note].filter(Boolean).join('；');
        return { track_id: c.track_id, date: c.date, creator: c.account, platform: c.platform, url: c.url, aud: num(c.aud_score), sp: num(c.sp_score), brand: num(c.brand_score), total: num(c.score_total), ad_ok: c.ad_ok || '', views: p.views ?? null, likes: p.likes ?? null, note };
      }).sort((a, b) => b.total - a.total || (a.date < b.date ? -1 : 1));
    },
  });

  dash.calc('kol_summary', {
    title: '达人账号汇总', description: '每位达人的发布条数、平台、级别、合计播放，并合并其内容投成 Meta 广告后的花费、加购与归因订单。',
    inputs: ['kol_posts', 'kol_ads'],
    fn: (kol_posts, kol_ads) => {
      const m = new Map();
      const get = (a) => { if (!m.has(a)) m.set(a, { creator: a, platforms: new Set(), level: '', posts: 0, views: null, ad_spend: 0, ad_atc: 0, ad_orders: 0 }); return m.get(a); };
      for (const c of kol_posts) {
        const o = get(c.creator); o.platforms.add(c.platform); o.posts += 1; if (c.level) o.level = c.level;
        if (c.views !== null) o.views = (o.views || 0) + c.views;
      }
      for (const a of kol_ads) { const o = get(a.creator); o.ad_spend += N(a.spend); o.ad_atc += N(a.atc); o.ad_orders += N(a.orders_attr); }
      return [...m.values()].map((o) => ({ ...o, platforms: [...o.platforms].join('、') || '日历未登记', ad_spend: +o.ad_spend.toFixed(2), ad_cpa: o.ad_atc ? +(o.ad_spend / o.ad_atc).toFixed(1) : null, ad_orders: +o.ad_orders.toFixed(2) })).sort((a, b) => b.ad_spend - a.ad_spend || b.posts - a.posts);
    },
  });

  dash.calc('content_rows', {
    title: '社媒与 PR 内容明细', description: '内容日历中已发布的社媒（官号与 Reddit）与 PR 内容，附浏览或播放、互动数据，以及发布前后 3 天相关渠道的系列日均会话。',
    inputs: ['content_calendar', 'event_windows'],
    fn: (content_calendar, event_windows) => {
      const w = new Map(event_windows.map((r) => [r.key, r]));
      return content_calendar.filter((c) => ['社媒', 'PR'].includes(ctype(c)) && N(c.published)).map((c) => {
        const t = ctype(c), k = w.get(c.date + '|' + t);
        return { track_id: c.track_id, date: c.date, type: t === '社媒' ? '社媒 · ' + (c.platform === 'Reddit' ? 'Reddit' : '官号') : t, name: c.name, account: c.account, url: c.url, views: views(c), likes: num(c.likes), comments: num(c.comments), shares: num(c.shares), er: er(c), source: c.metric_source || '暂无数据', post_rel: k ? k.post_rel : null, pre_rel: k ? k.pre_rel : null };
      }).sort((a, b) => (a.date < b.date ? -1 : 1));
    },
  });

  dash.calc('social_rows', {
    title: '社媒内容明细', description: '内容日历中已发布的社媒内容（官号与 Reddit），附浏览或播放与互动（Reddit 取内容日历登记，官号为 11-30 网页抓取），以及发布前后 3 天社媒自然流量的系列日均会话。',
    inputs: ['content_rows'],
    fn: (content_rows) => content_rows.filter((r) => r.type.startsWith('社媒')),
  });

  dash.calc('pr_rows', {
    title: 'PR 报道明细', description: '内容日历中已发布的 PR 报道，附内容日历登记的浏览量，以及发布前后 3 天 PR 来源的系列日均会话。',
    inputs: ['content_rows'],
    fn: (content_rows) => content_rows.filter((r) => r.type === 'PR'),
  });

  dash.calc('search_weekly', {
    title: '品牌搜索按周汇总', description: 'Search Console（美国）按周汇总的日均曝光：全部含 merach 的品牌词、无氧系列品牌词（merach 加 p15–p18、smith、bench、bumper、floor 等，不含 vibration）、无氧品类非品牌词（smith machine、weight bench、bumper plate、gym floor 等）；另附 Convbox 自然搜索带到系列商品的日均会话，以及当周各类内容的发布数。周从周一开始，首尾两周不满 7 天，按实际天数取日均。',
    inputs: ['brand_search', 'daily_channels', 'events'],
    fn: (brand_search, daily_channels, events) => {
      const wk = (d) => { const t = new Date(d + 'T00:00:00Z'); const k = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - k); return t.toISOString().slice(0, 10); };
      const g = new Map();
      const get = (w) => { if (!g.has(w)) g.set(w, { week: w, sdays: new Set(), odays: new Set(), brand_impr: 0, series_brand_impr: 0, series_brand_clicks: 0, category_impr: 0, organic: 0, n_edm: 0, n_kol: 0, n_social: 0, n_pr: 0 }); return g.get(w); };
      for (const r of brand_search) { const o = get(wk(r.date)); o.sdays.add(r.date); o.brand_impr += N(r.brand_impr); o.series_brand_impr += N(r.series_brand_impr); o.series_brand_clicks += N(r.series_brand_clicks); o.category_impr += N(r.category_impr); }
      for (const r of daily_channels) if (r.channel_group === 'Organic Search') { const o = get(wk(r.date)); o.odays.add(r.date); o.organic += N(r.sessions); }
      for (const e of events) { const o = get(wk(e.date)); if (e.type === 'EDM') o.n_edm += 1; else if (e.type === '达人') o.n_kol += 1; else if (e.type === '社媒') o.n_social += 1; else if (e.type === 'PR') o.n_pr += 1; }
      const avg = (v, n) => (n ? +(v / n).toFixed(1) : null);
      return [...g.values()].sort((a, b) => (a.week < b.week ? -1 : 1)).map((o) => {
        const end = shift(o.week, 6);
        return { week: o.week, label: o.week.slice(5).replace('-', '/') + '–' + end.slice(5).replace('-', '/'), days: o.sdays.size,
          brand_impr: avg(o.brand_impr, o.sdays.size), series_brand_impr: avg(o.series_brand_impr, o.sdays.size), series_brand_clicks: o.series_brand_clicks,
          category_impr: avg(o.category_impr, o.sdays.size), organic: avg(o.organic, o.odays.size), n_edm: o.n_edm, n_kol: o.n_kol, n_social: o.n_social, n_pr: o.n_pr };
      });
    },
  });

  dash.calc('overview', {
    title: '内容类型概览', description: '每类内容本期的发布数、相关渠道在全周期带来的系列商品会话（按商品累加）与加购事件、出现该类触点的系列订单数；EDM 另列 Klaviyo 后台记录的无氧系列页面点击人次（群发与自动邮件合计，已剔除机器人点击）。',
    inputs: ['events', 'daily_channels', 'touches', 'edm_rows'],
    fn: (events, daily_channels, touches, edm_rows) => {
      const touchMap = { 'EDM': ['EDM'], '达人': ['达人'], '社媒': ['社媒自然流量'], 'PR': ['PR'] };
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

  dash.calc('content_touch', {
    title: '成交路径中的具体内容', description: '把每单系列订单下单前的触点细化到具体内容：Meta 广告按素材，Google 与 Bing 广告按广告系列，EDM 按邮件，联盟按合作方，其他按来源。Meta 素材附投放帖预览链接，达人 TikTok 素材另附原视频链接。统计每条内容出现在多少单的路径中、作为最后触点的单数，以及这些订单的净销售额合计（同一订单会计入其经过的每条内容）。',
    inputs: ['touches', 'orders', 'ad_links'],
    fn: (touches, orders, ad_links) => {
      const net = new Map(orders.map((o) => [o.order_id, N(o.net)]));
      const lk = new Map(ad_links.map((r) => [r.ad_name, r]));
      const PLAT = { 'Facebook Ads': 'Meta', 'Google Ads': 'Google', 'Bing Ads': 'Bing', 'Other Ads': '其他' };
      const keyOf = (s) => {
        const camp = (s.campaign_name || '').trim(), ad = (s.ad_name || '').trim();
        if (s.touch_type === '付费广告') return s.channel === 'Facebook Ads' ? { name: ad || camp || '未记录素材', via: 'Meta 广告 · ' + (camp || '—') } : { name: camp || ad || '未记录系列', via: (PLAT[s.channel] || s.channel) + ' 广告' };
        if (s.touch_type === 'EDM') return { name: camp || s.channel, via: 'Klaviyo' };
        if (s.touch_type === '联盟') return { name: camp || s.channel, via: s.channel };
        return { name: s.channel + (camp ? '：' + camp : ''), via: s.channel };
      };
      const by = new Map();
      for (const t of touches) { if (!by.has(t.order_id)) by.set(t.order_id, []); by.get(t.order_id).push(t); }
      const g = new Map();
      for (const [oid, steps] of by) {
        steps.sort((a, b) => N(a.step) - N(b.step));
        const last = steps[steps.length - 1];
        for (const s of steps) {
          const k = keyOf(s), id = s.touch_type + '|' + k.name;
          if (!g.has(id)) { const l = s.channel === 'Facebook Ads' ? lk.get(k.name) : null; g.set(id, { key: id, type: s.touch_type, name: k.name, via: k.via, url: l ? l.preview_url : '', kind: l ? l.preview_kind : '', tk: l ? l.tiktok_url : '', ids: new Set(), last: new Set() }); }
          const o = g.get(id); o.ids.add(oid); if (s === last) o.last.add(oid);
        }
      }
      return [...g.values()].map((o) => ({ key: o.key, type: o.type, name: o.name, via: o.via, url: o.url, kind: o.kind, tk: o.tk, orders: o.ids.size, last: o.last.size, net: +[...o.ids].reduce((a, i) => a + (net.get(i) || 0), 0).toFixed(2) }))
        .sort((a, b) => b.orders - a.orders || b.last - a.last || b.net - a.net);
    },
  });

  dash.calc('facts', {
    title: '复盘要点数字', description: '各板块摘要、概览与结论中引用的数字，均由其余数据集计算得出。',
    inputs: ['daily', 'edm_themes', 'edm_rows', 'edm_orders', 'events', 'touch_summary', 'kol_summary', 'daily_channels', 'content_calendar', 'search_weekly', 'kol_posts', 'content_rows', 'content_touch', 'touches'],
    fn: (daily, edm_themes, edm_rows, edm_orders, events, touch_summary, kol_summary, daily_channels, content_calendar, search_weekly, kol_posts, content_rows, content_touch, touches) => {
      const sw = search_weekly.filter((r) => r.days > 0), sb = sw.map((r) => r.series_brand_impr);
      const ow = search_weekly.filter((r) => r.organic !== null);
      const th = (k) => edm_themes.find((r) => r.theme === k) || {};
      const ts = (t) => (touch_summary.find((r) => r.touch_type === t) || {}).orders_any || 0;
      const chSum = (pick) => Math.round(daily_channels.filter(pick).reduce((a, r) => a + N(r.sessions), 0));
      const aff = new Map(); for (const r of daily_channels) if (r.channel_group === 'Affiliate') aff.set(r.date, (aff.get(r.date) || 0) + N(r.sessions));
      const affPeak = [...aff.entries()].sort((a, b) => b[1] - a[1])[0] || ['', 0];
      const cpas = kol_summary.filter((r) => r.ad_cpa !== null && r.ad_spend >= 100).map((r) => r.ad_cpa);
      const sumViews = (t) => content_calendar.filter((c) => (t === 'Reddit' ? ctype(c) === '社媒' && c.platform === 'Reddit' : ctype(c) === t) && N(c.published)).reduce((a, c) => a + (views(c) || 0), 0);
      const rec = edm_rows.reduce((a, r) => a + r.recipients, 0), clk = edm_rows.reduce((a, r) => a + r.series_clicks, 0);
      const wy = th('无氧主题'), pm = th('黑五与大促');
      const kv = kol_posts.filter((r) => r.views !== null), ke = kol_posts.filter((r) => r.er !== null);
      const kolViews = kv.reduce((a, r) => a + r.views, 0), keViews = ke.reduce((a, r) => a + r.views, 0), keInt = ke.reduce((a, r) => a + N(r.likes) + N(r.comments) + N(r.shares), 0);
      const top2 = [...kol_summary].filter((r) => r.views).sort((a, b) => b.views - a.views).slice(0, 2);
      const soc = content_rows.filter((r) => r.type.startsWith('社媒')), off = soc.filter((r) => r.type === '社媒 · 官号'), prs = content_rows.filter((r) => r.type === 'PR');
      const topPost = [...kv].sort((a, b) => b.views - a.views)[0] || {};
      const ks = new Map(kol_summary.map((r) => [r.creator, r]));
      const cheap = kol_summary.filter((r) => r.ad_cpa !== null && r.ad_spend >= 100 && r.posts > 0).sort((a, b) => a.ad_cpa - b.ad_cpa)[0] || {};
      const cheapMax = Math.max(0, ...kv.filter((r) => r.creator === cheap.creator).map((r) => r.views));
      const mx = (rows) => (rows.length ? Math.max(...rows.map((r) => r.views)) : null), mn = (rows) => (rows.length ? Math.min(...rows.map((r) => r.views)) : null);
      const spread = [...new Set(kv.map((r) => r.creator + '|' + r.platform))].map((k) => { const [cr, pf] = k.split('|'); const v = kv.filter((r) => r.creator === cr && r.platform === pf && r.views > 0).map((r) => r.views); return v.length > 1 ? { cr, pf, ratio: Math.max(...v) / Math.min(...v) } : null; }).filter(Boolean).sort((a, b) => b.ratio - a.ratio)[0] || {};
      const offV = off.filter((r) => r.views !== null).sort((a, b) => b.views - a.views), offImg = off.filter((r) => r.views === null);
      const rd = soc.filter((r) => r.type === '社媒 · Reddit' && r.views).sort((a, b) => b.views - a.views);
      const ct = content_touch;
      const ordSet = (pick) => { const s = new Set(), l = new Set(); const by = new Map(); for (const t of touches) { if (!by.has(t.order_id)) by.set(t.order_id, []); by.get(t.order_id).push(t); } for (const [oid, st] of by) { st.sort((a, b) => N(a.step) - N(b.step)); if (st.some(pick)) s.add(oid); if (pick(st[st.length - 1])) l.add(oid); } return { any: s.size, last: l.size }; };
      const camp = (re) => (t) => t.touch_type === '付费广告' && re.test(t.campaign_name || '');
      const brandPaid = ordSet((t) => t.touch_type === '付费广告' && t.channel !== 'Facebook Ads' && /brand/i.test(t.campaign_name || ''));
      const gOrg = ordSet((t) => t.touch_type === '自然搜索');
      const metaTop = ct.filter((r) => r.type === '付费广告' && r.via.startsWith('Meta'))[0] || {};
      const metaP16 = ct.filter((r) => r.type === '付费广告' && r.via.startsWith('Meta') && /P16/.test(r.name))[0] || {};
      const selfMade = ordSet(camp(/自制/)), retarget = ordSet(camp(/Retargeting/i));
      const kolAd = ordSet((t) => t.touch_type === '付费广告' && t.channel === 'Facebook Ads' && /(_TK_|TK_|_INS_|reviews|TKvideo)/i.test(t.ad_name || ''));
      const edmRow = (re) => ct.find((r) => r.type === 'EDM' && re.test(r.name)) || {};
      const welcome = edmRow(/^LR \| Welcome Flow Email #1/), story = edmRow(/Brand Storytelling/);
      const abandon = ordSet((t) => t.touch_type === 'EDM' && /Abandon/i.test(t.campaign_name || '') && /OFF/i.test(t.campaign_name || ''));
      const affP = ordSet((t) => t.touch_type === '联盟');
      const withPath = new Set(touches.map((t) => t.order_id)).size;
      return [{
        end: daily.length ? daily[daily.length - 1].date : '', orders_total: daily.reduce((a, r) => a + r.orders, 0), net_total: +daily.reduce((a, r) => a + r.net, 0).toFixed(2),
        edm_sends: events.filter((e) => e.type === 'EDM').length, edm_clicks: clk, edm_per_k: rec ? +(clk / rec * 1000).toFixed(2) : null,
        edm_wy_clicks: wy.series_clicks, edm_wy_share: clk ? +(wy.series_clicks / clk).toFixed(3) : null, edm_wy_per_k: wy.per_k, edm_promo_per_k: pm.per_k, edm_promo_recipients: pm.recipients, edm_promo_clicks: pm.series_clicks,
        edm_ratio: wy.per_k && pm.per_k ? Math.round(wy.per_k / pm.per_k) : null,
        edm_orders: edm_orders.length, edm_last: edm_orders.filter((r) => r.edm_last === '是').length,
        kol_n: events.filter((e) => e.type === '达人').length,
        orders_affiliate: ts('联盟'),
        kol_sessions: chSum(REL['达人']), pr_sessions: chSum(REL['PR']), reddit_sessions: chSum(REL['Reddit']), social_sessions: chSum(REL['社媒']),
        kol_cpa_best: cpas.length ? Math.min(...cpas) : null, kol_cpa_worst: cpas.length ? Math.max(...cpas) : null,
        aff_peak: Math.round(affPeak[1]), aff_peak_date: affPeak[0], pr_views: sumViews('PR'), reddit_views: sumViews('Reddit'),
        sb_min: sb.length ? Math.min(...sb) : null, sb_max: sb.length ? Math.max(...sb) : null,
        brand_first: sw.length ? sw[0].brand_impr : null, brand_last: sw.length ? sw[sw.length - 1].brand_impr : null,
        org_first: ow.length ? ow[0].organic : null, org_last: ow.length ? ow[ow.length - 1].organic : null,
        kol_views: kolViews, kol_er: keViews ? +(keInt / keViews).toFixed(4) : null, kol_top2: top2.map((r) => r.creator).join(' 与 '), kol_top2_share: kolViews ? +(top2.reduce((a, r) => a + r.views, 0) / kolViews).toFixed(3) : null,
        social_n: soc.length, official_n: off.length, official_views: off.reduce((a, r) => a + (r.views || 0), 0),
        pr_n: prs.length, pr_views_n: prs.filter((r) => r.views).length,
        touch_ads: ts('付费广告'), touch_social: ts('社媒自然流量'), touch_kol: ts('达人'), touch_pr: ts('PR'),
        exposure_total: kolViews + off.reduce((a, r) => a + (r.views || 0), 0) + sumViews('Reddit') + sumViews('PR'),
        kol_per10k: kolViews ? +(chSum(REL['达人']) / kolViews * 10000).toFixed(1) : null,
        top_post_creator: topPost.creator || '', top_post_views: topPost.views ?? null, top_post_er: topPost.er ?? null, top_post_cpa: (ks.get(topPost.creator) || {}).ad_cpa ?? null,
        cheap_creator: cheap.creator || '', cheap_cpa: cheap.ad_cpa ?? null, cheap_max_views: cheapMax || null,
        tiktok_max: mx(kv.filter((r) => r.platform === 'TikTok')), igyt_max: mx(kv.filter((r) => ['Instagram', 'YouTube'].includes(r.platform))), tiktok_n: kol_posts.filter((r) => r.platform === 'TikTok').length,
        s_min: mn(kv.filter((r) => r.level === 'S')), b_max: mx(kv.filter((r) => r.level === 'B')),
        spread_creator: spread.cr || '', spread_ratio: spread.ratio ? Math.round(spread.ratio) : null,
        off_top_name: offV[0] ? offV[0].name : '', off_top_views: offV[0] ? offV[0].views : null, off_top_likes: offV[0] ? offV[0].likes : null, off_next_views: offV[1] ? offV[1].views : null, off_img_likes_max: offImg.length ? Math.max(...offImg.map((r) => N(r.likes))) : null,
        path_orders: withPath, orgp_any: gOrg.any, orgp_last: gOrg.last, brand_paid_last: brandPaid.last,
        meta_top_name: metaTop.name || '', meta_top_orders: metaTop.orders ?? null, meta_top_net: metaTop.net ?? null, meta_top_last: metaTop.last ?? null,
        meta_p16_name: metaP16.name || '', meta_p16_orders: metaP16.orders ?? null, meta_p16_net: metaP16.net ?? null,
        self_any: selfMade.any, self_last: selfMade.last, ret_any: retarget.any, ret_last: retarget.last, kol_ad_orders: kolAd.any,
        welcome_orders: welcome.orders ?? null, story_orders: story.orders ?? null, story_net: story.net ?? null, abandon_any: abandon.any, abandon_last: abandon.last,
        aff_any: affP.any, aff_last: affP.last,
        rd1_views: rd[0] ? rd[0].views : null, rd1_comments: rd[0] ? rd[0].comments : null, rd1_likes: rd[0] ? rd[0].likes : null, rd2_views: rd[1] ? rd[1].views : null, rd2_comments: rd[1] ? rd[1].comments : null,
      }];
    },
  });
})();
