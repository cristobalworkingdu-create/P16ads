-- Google P16 专投素材（视频 / 图片），按 Campaign × 素材汇总；结束日期随看板刷新调整
WITH c AS (SELECT DISTINCT campaign_id, campaign_name FROM `merach-452802.google_ads_sync.ad_insights` WHERE campaign_name LIKE '%P16%' AND date>='2026-10-20'),
v AS (SELECT * FROM `merach-452802.google_ads_sync.ad_group_ad_asset_view` WHERE date BETWEEN '2026-10-20' AND '2026-12-20' AND field_type IN ('YOUTUBE_VIDEO','MARKETING_IMAGE','SQUARE_MARKETING_IMAGE','PORTRAIT_MARKETING_IMAGE','TALL_PORTRAIT_MARKETING_IMAGE')
  AND campaign_id IN (SELECT campaign_id FROM c)
  QUALIFY ROW_NUMBER() OVER (PARTITION BY date, resource_name ORDER BY updated_at DESC)=1)
SELECT c.campaign_name, v.field_type, REGEXP_EXTRACT(v.asset, r'assets/(\d+)') asset_id, ANY_VALUE(m.youtube_video_id) yt,
 ROUND(SUM(cost_micros)/1e6,2) cost, SUM(impressions) imp, SUM(clicks) clk, ROUND(SUM(conversions),2) conv, ROUND(SUM(conversions_value),2) val, SUM(video_trueview_views) views
FROM v JOIN c USING(campaign_id) LEFT JOIN `merach-452802.google_ads.asset_video_map` m ON CAST(m.asset_id AS STRING)=REGEXP_EXTRACT(v.asset, r'assets/(\d+)')
GROUP BY 1,2,3 HAVING cost>0 ORDER BY 1, cost DESC
