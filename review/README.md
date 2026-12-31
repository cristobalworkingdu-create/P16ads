# 无氧系列营销复盘

- 独立网页：https://cristobalworkingdu-create.github.io/P16ads/review/
- Claude 看板：https://claude.ai/artifact/KQasdBz1mnJYQ566XeWvdY

复盘无氧系列（P15、P16、P17、P18、地垫套装合计，不分单品）在各类内容释放后的营销表现。

- 数据范围：2026-10-20 至 2026-12-29（美西时间；达人内容的广告表现为广告看板 12-29 快照）
- 刷新方式：按需刷新，由 Claude 重新导出数据并更新页面

## 内容

| 部分 | 说明 |
|---|---|
| 概览 | 各类内容的发布数、相关渠道会话与加购、订单触点 |
| 时间线 | 系列每日指标叠加内容释放事件，可查看释放前后 3 天对比 |
| EDM | Klaviyo 后台记录，群发与自动邮件合并，按内容主题看拉动，按成交路径看转化 |
| 达人 | 逐条内容的播放与互动，按达人汇总并合并投放表现 |
| 社媒 | 官号与 Reddit 内容的播放、互动及发布前后相关渠道会话 |
| PR | 报道浏览量及发布前后 PR 来源会话 |
| 品牌搜索 | Search Console 品牌词曝光与自然搜索会话 |
| 成交路径 | 系列订单下单前的触点类型；每一单的触点细化到具体广告素材、邮件与合作方 |
| 成交路径中的有效内容 | 按具体内容统计出现单数、最后触点单数与涉及金额 |
| 内容分析 | 基于本期数据的内容表现分析与数据局限 |
| 数据核对 | 内容日历与 Klaviyo、Convbox 之间的不一致 |
| 结论与建议 | 每次刷新时更新 |

各复盘板块开头附一段要点说明，数字随数据自动计算。

## 数据来源

| 文件 | 来源 |
|---|---|
| `data/daily_channels.csv` | Convbox 商品报表（U 型归因），系列每日分渠道流量 |
| `data/orders.csv` | Shopify 订单（已排除取消单） |
| `data/touches.csv` | Convbox 订单触点，Klaviyo 触点统一归为 EDM |
| `data/edm_emails.csv` | Klaviyo 后台逐封 EDM 记录与无氧系列页面点击（EDM 以此为准） |
| `data/content_calendar.csv` | 市场团队提供的内容释放日历（12-31 新版，含内容评分），附播放与互动（TikTok 后台截至 11-26，其余为 11-30、12-08、12-24 或 12-31 网页抓取；Reddit、PR 为日历登记） |
| `data/brand_search.csv` | Google Search Console（美国）品牌词与品类词每日曝光、点击 |
| `data/kol_ads.csv` | 使用达人内容的 Meta P16 专投广告表现 |
| `data/ad_links.csv` | 成交路径中 Meta 广告素材的投放帖预览链接与达人 TikTok 原视频链接 |

`index.html` 为可直接打开的独立页面；`dashboard/` 为 Claude 看板中的页面文件。

© Cristobal Du Peiming (杜沛明) — All Rights Reserved / 知识产权所有
