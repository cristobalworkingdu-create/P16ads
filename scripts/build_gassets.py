import pandas as pd
d=pd.read_csv('raw/g_assets_1229.csv',dtype={'asset_id':str,'yt':str})
YTF={'451297741780':'1LeQupafgj0','451369312020':'7E7emt2UHoE','451369305417':'v27z3TPCGQA'}
d['yt']=d.apply(lambda r: r.yt if isinstance(r.yt,str) else YTF.get(r.asset_id),axis=1)
T={'v27z3TPCGQA':'ScienceBasedFitness 测评剪辑（61 秒）','7E7emt2UHoE':'P16 TVC 主片（All-In-One Angled Smith）','_IZ0EZalFv8':'Shorts：HomeGymWithMe','vFDryBVqj1I':'Shorts：HomeGymBuild（Why did I wait…）',
'3J640R_LFuY':'Gary Walker：Ultimate Home Gym After 50','QUw8m-tpIT4':'frank_medrano：One Pull Changes Everything（测评）','MyEBZ1TfxOk':'starboy_camair：#pushday Shorts',
'1LeQupafgj0':'TVC Safety 15s','oX8Y5mOsYaM':'Beyond Bodyweight. Keep Expanding.','CY4P-nEQbYU':'自动生成：First 300 Get Extra $150','kahtoa90nuQ':'自动生成：First 300 Get Extra $150（2）',
'fubgFrE3iJ0':'自动生成：First 300 Get Extra $150（3）','e-DdfaSoZIA':'自动生成：Home Gym Deal Ends 11/30','dyppKRtXNs0':'自动生成：Home Gym Deal Ends 11/30（2）','Q6M30udEdug':'自动生成：Cozy Christmas Deals',
'TvuG1TNh8dw':'自动生成：Up to $200 Off','PSUYXqS-cOM':'自动生成：All-in-One Angled Smith','ANyeGSe6Zvs':'自动生成：All-in-One Angled Smith（2）','80AcRY68kx8':'自动生成：MERACH Official P16'}
SP={'v27z3TPCGQA':'KOL 测评','7E7emt2UHoE':'家庭 / 亲子 / 居家','_IZ0EZalFv8':'家庭 / 亲子 / 居家','vFDryBVqj1I':'家庭 / 亲子 / 居家','3J640R_LFuY':'KOL 测评','QUw8m-tpIT4':'KOL 测评','MyEBZ1TfxOk':'动作展示（KOL）',
'1LeQupafgj0':'安全 / 独练','CY4P-nEQbYU':'节日 / 大促 / 价格','kahtoa90nuQ':'节日 / 大促 / 价格','fubgFrE3iJ0':'节日 / 大促 / 价格','e-DdfaSoZIA':'节日 / 大促 / 价格','dyppKRtXNs0':'节日 / 大促 / 价格',
'Q6M30udEdug':'节日 / 大促 / 价格','TvuG1TNh8dw':'节日 / 大促 / 价格','PSUYXqS-cOM':'一机多站','ANyeGSe6Zvs':'一机多站','80AcRY68kx8':'纯产品展示'}
STAR={'sYkGcAlsoKs','uIaXxZqGH6M','pdqjgKRM1v4','e9zi2T0Im8E','BZuBR6wrP24'}
IMG={'440848064491':'p16_whitestudio_1x1','440848037767':'p16_whitestudio_1.91x1','440848061677':'p16_hero_overlay_1.91x1','440848063726':'p16_hero_overlay_1x1','440745808754':'p16_hero_overlay_4x5',
'440923279890':'p16_studio_banner_1x1','440923280772':'p16_studio_banner_1.91x1','440745806795':'p16_studio_banner_4x5','444791204988':'Frame 2147237567','444791276085':'Frame 2121237301','444791207136':'Frame 2121237314'}
FT={'SQUARE_MARKETING_IMAGE':'1:1','MARKETING_IMAGE':'1.91:1','PORTRAIT_MARKETING_IMAGE':'4:5','TALL_PORTRAIT_MARKETING_IMAGE':'9:16'}
def camp(n):
    for k,v in [('PV_Guide','PV_Guide'),('Partnership Ads_frank','Partnership·frank_medrano'),('Partnership Ads_starboy','Partnership·starboy_camair'),('Partnership Ads_Walker','Partnership·WalkerFitMuscle'),('_TVC_','DemandGen TVC'),('_Image_','DemandGen 图片')]:
        if k in n: return v
    return n
d['camp']=d.campaign_name.map(camp)
d['key']=d.apply(lambda r: 'yt:'+r.yt if r.field_type=='YOUTUBE_VIDEO' and isinstance(r.yt,str) else 'as:'+r.asset_id,axis=1)
out=[]
for k,g in d.groupby('key'):
    r=g.iloc[0]
    if k.startswith('yt:'):
        y=r.yt; kind='视频'; url='https://www.youtube.com/watch?v='+y
        name=T.get(y) or ('starboy_camair 合作视频 '+y if y in STAR else 'YouTube '+y)
        sp=SP.get(y) or ('动作展示（KOL）' if y in STAR else '未标注')
    elif r.field_type=='YOUTUBE_VIDEO':
        a=r.asset_id; kind='视频'; url=''; name='视频素材 …'+a[-4:]+'（Google 侧未同步视频信息）'; sp='未标注'
    else:
        a=r.asset_id; kind='图片'; url=''
        name=(IMG.get(a) or '名称未同步 …'+a[-4:])+'（'+FT.get(r.field_type,'')+'）'
        sp='一机多站' if 'DemandGen 图片' in set(g.camp) else '未标注'
    cs=' / '.join(sorted(set(g.camp)))
    out.append(dict(kind=kind,asset=name,asset_id=r.asset_id if (kind=='图片' or not isinstance(r.yt,str)) else r.yt,url=url,campaigns=cs,selling_point=sp,
      spend=round(g.cost.sum(),2),impressions=int(g.imp.sum()),clicks=int(g.clk.sum()),views=int(g.views.sum()),conv=round(g.conv.sum(),2),conv_value=round(g.val.sum(),2)))
o=pd.DataFrame(out).sort_values('spend',ascending=False)
o.to_csv('google_assets.csv',index=False); print(o.to_string(index=False)); print(o.spend.sum())
print(o.groupby('selling_point')[['spend','impressions','clicks','views','conv']].sum())
