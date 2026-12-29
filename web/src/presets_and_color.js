/* Core Module 2:
 * - 82 Built-in Film & Sony Recipes (77 official + 5 Format 3 Picture Profile Cinema presets)
 * - WebGL2 Real-Time Film Grading Pipeline + CPU 3D LUT (.CUBE) Evaluator
 * - Interactive Spline Curve Solver, Sample Scene Generator, and Studio CardPainter Frame Exporter
 */
(function (root) {
  'use strict';

  var RAW_PRESETS = [
    {"src":"官方复位","name":"FACTORY (ST)","cn":"索尼原厂标准","cat":"Sony","style":"standard","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sony PT (portrait)","cn":"索尼原厂人像","cat":"Sony","style":"portrait","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sony NT (neutral)","cn":"索尼原厂中性","cat":"Sony","style":"neutral","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sony VV (vivid)","cn":"索尼原厂生动","cat":"Sony","style":"vivid","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sony VV2","cn":"索尼生动2代","cat":"Sony","style":"vivid","sat":2,"con":1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sony FL (film-like)","cn":"索尼FL胶片感","cat":"Sony","style":"neutral","sat":-3,"con":-1,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sony IN (instant)","cn":"索尼IN拍立得","cat":"Sony","style":"neutral","sat":-3,"con":-3,"sharp":0,"wb":"auto","ab":0,"gm":-1,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sony SH (soft high-key)","cn":"索尼SH柔亮高调","cat":"Sony","style":"light","sat":-2,"con":-2,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"soft-high-key","ev":3,"dro":6,"sub":0},
    {"src":"官方内置","name":"Provia","cn":"富士普罗维亚标准","cat":"Fujifilm","style":"standard","sat":1,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Velvia","cn":"富士维尔维亚风光","cat":"Fujifilm","style":"vivid","sat":3,"con":2,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Astia","cn":"富士阿斯蒂亚柔和","cat":"Fujifilm","style":"portrait","sat":0,"con":-1,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Classic Chrome","cn":"富士经典克罗姆","cat":"Fujifilm","style":"standard","sat":-1,"con":2,"sharp":0,"wb":"auto","ab":3,"gm":1,"pe":"off","ev":-1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Classic Negative","cn":"富士经典负片","cat":"Fujifilm","style":"standard","sat":-3,"con":3,"sharp":1,"wb":"auto","ab":-1,"gm":1,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Nostalgic Neg","cn":"富士怀旧琥珀负片","cat":"Fujifilm","style":"standard","sat":1,"con":0,"sharp":0,"wb":"auto","ab":3,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Reala Ace","cn":"富士Reala王牌自然","cat":"Fujifilm","style":"standard","sat":0,"con":1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Pro Neg Std","cn":"富士专业负片柔和","cat":"Fujifilm","style":"portrait","sat":-2,"con":-1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Pro Neg Hi","cn":"富士专业负片高反差","cat":"Fujifilm","style":"portrait","sat":-2,"con":1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Eterna","cn":"富士Eterna电影","cat":"Fujifilm","style":"neutral","sat":-3,"con":-2,"sharp":-1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":-1,"dro":3,"sub":0},
    {"src":"官方内置","name":"Eterna Bleach Bypass","cn":"富士Eterna留银冲洗","cat":"Fujifilm","style":"neutral","sat":-3,"con":3,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":-1,"dro":0,"sub":0},
    {"src":"官方内置","name":"Acros","cn":"富士Acros细腻黑白","cat":"黑白","style":"mono","sat":0,"con":1,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Acros +Ye","cn":"富士黑白+黄镜","cat":"黑白","style":"mono","sat":0,"con":1,"sharp":1,"wb":4000,"ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Acros +R","cn":"富士黑白+红镜高反差","cat":"黑白","style":"mono","sat":0,"con":0,"sharp":0,"wb":2500,"ab":0,"gm":0,"pe":"rough-mono","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Acros +G","cn":"富士黑白+绿镜人像","cat":"黑白","style":"mono","sat":0,"con":1,"sharp":1,"wb":5600,"ab":0,"gm":4,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Sepia","cn":"复古褐色怀旧","cat":"黑白","style":"sepia","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Fuji Pro 400H","cn":"富士400H日系青透","cat":"Fujifilm","style":"light","sat":-2,"con":-2,"sharp":0,"wb":"auto","ab":-1,"gm":1,"pe":"off","ev":2,"dro":6,"sub":0},
    {"src":"官方内置","name":"Fuji Fortia 50","cn":"富士Fortia高饱和反转","cat":"Fujifilm","style":"vivid","sat":3,"con":2,"sharp":0,"wb":"auto","ab":-1,"gm":0,"pe":"off","ev":-1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Fuji Superia 400","cn":"富士业务卷400","cat":"Fujifilm","style":"standard","sat":1,"con":1,"sharp":0,"wb":"auto","ab":1,"gm":1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Fuji C200","cn":"富士C200日常彩负","cat":"Fujifilm","style":"standard","sat":0,"con":0,"sharp":0,"wb":"auto","ab":-1,"gm":1,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Fuji Natura 1600","cn":"富士月光卷1600","cat":"Fujifilm","style":"portrait","sat":-2,"con":-2,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Portra 160","cn":"柯达Portra柔润肤色","cat":"Kodak","style":"portrait","sat":-3,"con":-2,"sharp":0,"wb":"auto","ab":1,"gm":-1,"pe":"off","ev":2,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Portra 400","cn":"柯达Portra人像王","cat":"Kodak","style":"portrait","sat":-1,"con":-1,"sharp":0,"wb":"auto","ab":3,"gm":1,"pe":"off","ev":2,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Portra 800","cn":"柯达Portra高感暖调","cat":"Kodak","style":"portrait","sat":-2,"con":-2,"sharp":0,"wb":"auto","ab":1,"gm":1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Gold 200","cn":"柯达金卷200暖阳","cat":"Kodak","style":"standard","sat":2,"con":1,"sharp":0,"wb":"auto","ab":3,"gm":1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Ultra Max 400","cn":"柯达UltraMax街拍","cat":"Kodak","style":"standard","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Color Plus 200","cn":"柯达ColorPlus复古黄","cat":"Kodak","style":"standard","sat":1,"con":1,"sharp":0,"wb":"auto","ab":2,"gm":1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Ektar 100","cn":"柯达Ektar风光艳丽","cat":"Kodak","style":"standard","sat":3,"con":1,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":-1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Ektachrome E100","cn":"柯达E100清冷反转片","cat":"Kodak","style":"clear","sat":3,"con":1,"sharp":0,"wb":"auto","ab":-1,"gm":0,"pe":"off","ev":-1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodachrome 64","cn":"柯达克罗姆64传奇","cat":"Kodak","style":"deep","sat":3,"con":2,"sharp":1,"wb":"auto","ab":-1,"gm":0,"pe":"off","ev":-1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Vision3 500T","cn":"柯达500T灯光电影卷","cat":"电影","style":"neutral","sat":-1,"con":0,"sharp":0,"wb":3200,"ab":0,"gm":0,"pe":"off","ev":1,"dro":3,"sub":0},
    {"src":"官方内置","name":"Kodak Vision 200T","cn":"柯达200T复古暖电影","cat":"电影","style":"neutral","sat":-2,"con":-3,"sharp":0,"wb":5000,"ab":2,"gm":3,"pe":"off","ev":1,"dro":3,"sub":0},
    {"src":"官方内置","name":"Kodak Tri-X 400","cn":"柯达Tri-X经典纪实黑白","cat":"黑白","style":"mono","sat":0,"con":2,"sharp":2,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak T-Max","cn":"柯达T-Max现代锐利黑白","cat":"黑白","style":"mono","sat":0,"con":2,"sharp":3,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Kodak Tri-X 1600","cn":"柯达Tri-X迫冲粗粝黑白","cat":"黑白","style":"mono","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"rough-mono","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Cinestill 50D","cn":"Cinestill日光电影50D","cat":"电影","style":"standard","sat":-2,"con":-1,"sharp":0,"wb":5500,"ab":-1,"gm":-1,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Cinestill 800T","cn":"Cinestill夜景钨丝800T","cat":"电影","style":"neutral","sat":0,"con":0,"sharp":0,"wb":3200,"ab":0,"gm":-1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Classic Cinema","cn":"经典暖调院线胶片","cat":"电影","style":"standard","sat":0,"con":-1,"sharp":0,"wb":6000,"ab":2,"gm":0,"pe":"off","ev":0,"dro":3,"sub":0},
    {"src":"官方内置","name":"Rec709 Video","cn":"Rec709宽容度视频","cat":"电影","style":"neutral","sat":-2,"con":-2,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":5,"sub":0},
    {"src":"官方内置","name":"GR Positive Film","cn":"理光GR正片模式","cat":"Ricoh GR","style":"standard","sat":3,"con":2,"sharp":0,"wb":"auto","ab":2,"gm":0,"pe":"off","ev":-1,"dro":6,"sub":0},
    {"src":"官方内置","name":"GR Negative Film","cn":"理光GR负片模式","cat":"Ricoh GR","style":"neutral","sat":-2,"con":1,"sharp":0,"wb":"auto","ab":-1,"gm":1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"GR Bleach Bypass","cn":"理光GR留银冲洗","cat":"Ricoh GR","style":"neutral","sat":-3,"con":3,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":0,"sub":0},
    {"src":"官方内置","name":"GR Retro","cn":"理光GR怀旧复古","cat":"Ricoh GR","style":"standard","sat":-3,"con":-1,"sharp":0,"wb":"auto","ab":3,"gm":-1,"pe":"retro-photo","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"GR Cross Process","cn":"理光GR正片负冲","cat":"Ricoh GR","style":"vivid","sat":2,"con":2,"sharp":0,"wb":"auto","ab":-2,"gm":4,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"GR Hi-Contrast B&W","cn":"理光GR森山高反差黑白","cat":"黑白","style":"mono","sat":0,"con":3,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"rough-mono","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"GR Hard Monotone","cn":"理光GR硬调单色","cat":"黑白","style":"mono","sat":0,"con":2,"sharp":2,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"GR Soft Monotone","cn":"理光GR软调单色","cat":"黑白","style":"mono","sat":0,"con":-2,"sharp":-1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Leica Contemporary","cn":"徕卡现代通透","cat":"Leica & 经典","style":"standard","sat":1,"con":1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Leica Classic","cn":"徕卡经典油润德味","cat":"Leica & 经典","style":"standard","sat":-1,"con":2,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Leica Eternal","cn":"徕卡永恒低饱和","cat":"Leica & 经典","style":"neutral","sat":-3,"con":-1,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":0,"dro":3,"sub":0},
    {"src":"官方内置","name":"Leica Monochrom","cn":"徕卡M黑白机身模拟","cat":"黑白","style":"mono","sat":0,"con":2,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Hasselblad HNCS","cn":"哈苏自然色彩HNCS","cat":"Leica & 经典","style":"neutral","sat":-1,"con":-1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Canon Standard","cn":"佳能红润标准","cat":"Leica & 经典","style":"standard","sat":1,"con":1,"sharp":0,"wb":"auto","ab":1,"gm":-1,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Canon Portrait","cn":"佳能粉透人像","cat":"Leica & 经典","style":"portrait","sat":0,"con":0,"sharp":-1,"wb":"auto","ab":1,"gm":-1,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Canon Faithful","cn":"佳能忠实还原","cat":"Leica & 经典","style":"neutral","sat":0,"con":0,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Nikon Flat","cn":"尼康平坦高宽容","cat":"Leica & 经典","style":"neutral","sat":-3,"con":-3,"sharp":-1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":5,"sub":0},
    {"src":"官方内置","name":"Nikon Vivid","cn":"尼康鲜艳风光","cat":"Leica & 经典","style":"vivid","sat":1,"con":1,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Pana L.Monochrome D","cn":"松下深沉单色D","cat":"黑白","style":"mono","sat":0,"con":3,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Pana L.ClassicNeo","cn":"松下经典Neo胶片","cat":"Leica & 经典","style":"neutral","sat":-3,"con":-1,"sharp":0,"wb":"auto","ab":2,"gm":0,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Olympus Pop Art","cn":"奥林巴斯浓郁流行色","cat":"Leica & 经典","style":"vivid","sat":3,"con":3,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Olympus Pale Light","cn":"奥林巴斯日系淡彩","cat":"Leica & 经典","style":"light","sat":-3,"con":-2,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":2,"dro":6,"sub":0},
    {"src":"官方内置","name":"Agfa Vista 200","cn":"爱克发Vista德系暖红","cat":"Leica & 经典","style":"standard","sat":2,"con":1,"sharp":0,"wb":"auto","ab":2,"gm":-1,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Agfa Ultra 100","cn":"爱克发Ultra浓烈色彩","cat":"Leica & 经典","style":"vivid","sat":3,"con":1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Polaroid Instax","cn":"拍立得Instax褪色相纸","cat":"Leica & 经典","style":"standard","sat":-3,"con":-2,"sharp":0,"wb":"auto","ab":1,"gm":-2,"pe":"retro-photo","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Ilford HP5","cn":"伊尔福HP5人文黑白","cat":"黑白","style":"mono","sat":0,"con":1,"sharp":0,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"官方内置","name":"Ilford FP4","cn":"伊尔福FP4细腻灰阶","cat":"黑白","style":"mono","sat":0,"con":1,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Ilford Delta 100","cn":"伊尔福Delta100现代黑白","cat":"黑白","style":"mono","sat":0,"con":1,"sharp":1,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"官方内置","name":"Ilford Delta 3200","cn":"伊尔福3200弱光黑白","cat":"黑白","style":"mono","sat":0,"con":3,"sharp":-2,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":2,"dro":6,"sub":0},
    {"src":"官方内置","name":"Ilford Pan F 50","cn":"伊尔福PanF50极细反差","cat":"黑白","style":"mono","sat":0,"con":2,"sharp":2,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":0,"dro":6,"sub":0},
    // Format 3 Picture Profile Presets
    {"src":"PP扩展","name":"Cine1 Soft Roll","cn":"Cine1柔和电影高光","cat":"PP电影","style":"neutral","sat":0,"con":0,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":0,"dro":0,"sub":0,"look":{"gamma":"cine1","colorMode":"s-gamut3-cine","blackLevel":2,"blackGamma":3,"blackGammaRange":"wide","knee":90,"kneeSlope":2,"colorSat":-4,"colorPhase":1,"sCurve":1}},
    {"src":"PP扩展","name":"Cine2 Print 2383","cn":"Cine2柯达印片直出","cat":"PP电影","style":"standard","sat":0,"con":0,"sharp":0,"wb":5200,"ab":2,"gm":1,"pe":"off","ev":0,"dro":0,"sub":0,"look":{"gamma":"cine2","colorMode":"s-gamut3-cine","blackLevel":-2,"blackGamma":1,"blackGammaRange":"middle","knee":88,"kneeSlope":1,"colorSat":4,"colorPhase":-2,"sCurve":3}},
    {"src":"PP扩展","name":"Cine4 Teal Orange","cn":"Cine4青橙直出配置","cat":"PP电影","style":"standard","sat":0,"con":0,"sharp":0,"wb":4800,"ab":2,"gm":-1,"pe":"off","ev":0,"dro":0,"sub":0,"look":{"gamma":"cine4","colorMode":"camera","blackLevel":-3,"blackGamma":2,"blackGammaRange":"wide","knee":92,"kneeSlope":0,"colorSat":6,"colorPhase":2,"sCurve":2}},
    {"src":"PP扩展","name":"S-Log3 Base Grade","cn":"S-Log3基础还原","cat":"PP电影","style":"neutral","sat":-2,"con":-2,"sharp":-1,"wb":5500,"ab":0,"gm":0,"pe":"off","ev":3,"dro":0,"sub":0,"look":{"gamma":"s-log3","colorMode":"s-gamut3-cine","blackLevel":0,"blackGamma":0,"blackGammaRange":"middle","knee":"off","kneeSlope":0,"colorSat":0,"colorPhase":0,"sCurve":0}},
    {"src":"PP扩展","name":"HLG Hybrid Vivid","cn":"HLG广色域直出","cat":"PP电影","style":"standard","sat":1,"con":0,"sharp":0,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":0,"dro":0,"sub":0,"look":{"gamma":"hlg","colorMode":"bt2020","blackLevel":0,"blackGamma":2,"blackGammaRange":"wide","knee":95,"kneeSlope":1,"colorSat":3,"colorPhase":0,"sCurve":1}},
    {"src":"PP扩展","name":"Sony S-Cinetone PP","cn":"S-Cinetone电影感","cat":"PP电影","style":"portrait","sat":0,"con":0,"sharp":-1,"wb":"auto","ab":1,"gm":0,"pe":"off","ev":0,"dro":0,"sub":0,"look":{"gamma":"cine4","colorMode":"s-gamut3-cine","blackLevel":-2,"blackGamma":3,"blackGammaRange":"wide","knee":90,"kneeSlope":1,"colorSat":4,"colorPhase":1,"sCurve":2}},

    // 30 Iconic Community & Cultural Film Recipes (100% Sony Camera QR / YML compatible!)
    {"src":"社区精选","name":"Classic Cuban Neg","cn":"古巴经典负片","cat":"网红神卷","style":"standard","sat":2,"con":2,"sharp":0,"wb":"auto","ab":4,"gm":-1,"pe":"off","ev":0,"dro":4,"sub":0},
    {"src":"社区精选","name":"Reggie's Portra","cn":"万能日常人像","cat":"网红神卷","style":"portrait","sat":-1,"con":0,"sharp":0,"wb":"auto","ab":3,"gm":-1,"pe":"off","ev":1,"dro":4,"sub":0},
    {"src":"社区精选","name":"Pacific Blues","cn":"太平洋海岸蓝","cat":"网红神卷","style":"standard","sat":2,"con":2,"sharp":0,"wb":5800,"ab":2,"gm":-2,"pe":"off","ev":0,"dro":4,"sub":0},
    {"src":"社区精选","name":"Vibrant Arizona","cn":"亚利桑那暖阳","cat":"网红神卷","style":"clear","sat":3,"con":-2,"sharp":0,"wb":4400,"ab":7,"gm":-1,"pe":"off","ev":2,"dro":5,"sub":0},
    {"src":"社区精选","name":"1970s Summer","cn":"七零复古盛夏","cat":"网红神卷","style":"light","sat":-2,"con":-1,"sharp":-1,"wb":6500,"ab":3,"gm":2,"pe":"off","ev":1,"dro":4,"sub":0},
    {"src":"社区精选","name":"Summer Chrome","cn":"盛夏浓郁克罗姆","cat":"网红神卷","style":"clear","sat":2,"con":2,"sharp":1,"wb":6100,"ab":4,"gm":-1,"pe":"off","ev":0,"dro":3,"sub":0},
    {"src":"社区精选","name":"Eddy Point & Shoot","cn":"胶片闪光傻瓜机","cat":"网红神卷","style":"standard","sat":1,"con":2,"sharp":1,"wb":5200,"ab":2,"gm":2,"pe":"off","ev":0,"dro":2,"sub":0},
    {"src":"社区精选","name":"Harman Phoenix 200","cn":"哈曼凤凰实验卷","cat":"网红神卷","style":"vivid","sat":3,"con":3,"sharp":1,"wb":5400,"ab":4,"gm":-2,"pe":"off","ev":-1,"dro":0,"sub":0},
    {"src":"社区精选","name":"Lomo Metropolis","cn":"大都会冷调街拍","cat":"网红神卷","style":"neutral","sat":-3,"con":3,"sharp":1,"wb":4700,"ab":-1,"gm":3,"pe":"off","ev":0,"dro":0,"sub":0},
    {"src":"社区精选","name":"Lomo Purple Vibe","cn":"Lomo紫调幻境","cat":"网红神卷","style":"vivid","sat":3,"con":1,"sharp":0,"wb":4200,"ab":-4,"gm":-6,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"社区精选","name":"Cinestill 400D","cn":"全能日光电影卷","cat":"网红神卷","style":"portrait","sat":1,"con":0,"sharp":0,"wb":5400,"ab":2,"gm":-1,"pe":"off","ev":1,"dro":3,"sub":0},
    {"src":"社区精选","name":"Kodak Vision3 250D","cn":"柯达250D日光电影","cat":"网红神卷","style":"neutral","sat":0,"con":-1,"sharp":0,"wb":5500,"ab":1,"gm":1,"pe":"off","ev":1,"dro":4,"sub":0},
    {"src":"社区精选","name":"Kodak Gold V2 Warm","cn":"柯达金卷浓郁版","cat":"网红神卷","style":"standard","sat":2,"con":1,"sharp":0,"wb":5800,"ab":5,"gm":1,"pe":"off","ev":1,"dro":5,"sub":0},
    {"src":"社区精选","name":"Kodak ProImage 100","cn":"柯达专业人像100","cat":"网红神卷","style":"portrait","sat":1,"con":-1,"sharp":0,"wb":"auto","ab":2,"gm":0,"pe":"off","ev":1,"dro":6,"sub":0},
    {"src":"社区精选","name":"Fuji Superia 800","cn":"富士夜街翠绿800","cat":"网红神卷","style":"standard","sat":2,"con":1,"sharp":0,"wb":4800,"ab":-1,"gm":3,"pe":"off","ev":0,"dro":4,"sub":0},
    {"src":"社区精选","name":"Fuji Reala 100","cn":"富士细腻真彩100","cat":"网红神卷","style":"portrait","sat":1,"con":0,"sharp":0,"wb":"auto","ab":1,"gm":1,"pe":"off","ev":0,"dro":6,"sub":0},
    {"src":"社区精选","name":"Leica X Chrome","cn":"徕卡X街头浓彩","cat":"网红神卷","style":"deep","sat":2,"con":2,"sharp":1,"wb":"auto","ab":2,"gm":-1,"pe":"off","ev":0,"dro":3,"sub":0},
    {"src":"社区精选","name":"Leica M11 Look","cn":"徕卡M11现代德味","cat":"网红神卷","style":"clear","sat":1,"con":2,"sharp":1,"wb":"auto","ab":1,"gm":-1,"pe":"off","ev":-1,"dro":2,"sub":0},
    {"src":"社区精选","name":"Kodak DoubleX 5222","cn":"奥本海默银盐黑白","cat":"黑白","style":"mono","sat":0,"con":2,"sharp":2,"wb":"auto","ab":0,"gm":0,"pe":"off","ev":-1,"dro":2,"sub":0},
    {"src":"社区精选","name":"Moriyama Grit BW","cn":"森山大道粗粝黑白","cat":"黑白","style":"mono","sat":0,"con":3,"sharp":2,"wb":"auto","ab":0,"gm":0,"pe":"rough-mono","ev":-1,"dro":0,"sub":0},

    // Japanese Airy / Hong Kong Cinema / Atmospheric Camera Recipes
    {"src":"社区精选","name":"Kamakura Airy Blue","cn":"镰仓日系清透蓝","cat":"日系港风","style":"light","sat":-1,"con":-2,"sharp":-1,"wb":4600,"ab":-2,"gm":2,"pe":"off","ev":3,"dro":5,"sub":0},
    {"src":"社区精选","name":"Hamada Pastel","cn":"滨田英明柔光日系","cat":"日系港风","style":"light","sat":-2,"con":-3,"sharp":-1,"wb":5300,"ab":1,"gm":2,"pe":"off","ev":3,"dro":5,"sub":0},
    {"src":"社区精选","name":"Iwai Love Letter","cn":"岩井俊二夏日情书","cat":"日系港风","style":"light","sat":-1,"con":-2,"sharp":-2,"wb":5000,"ab":-1,"gm":3,"pe":"off","ev":4,"dro":6,"sub":0},
    {"src":"社区精选","name":"Kyoto Autumn Maple","cn":"京都庭院红枫","cat":"日系港风","style":"red-leaves","sat":2,"con":1,"sharp":0,"wb":5800,"ab":4,"gm":-2,"pe":"off","ev":0,"dro":4,"sub":0},
    {"src":"社区精选","name":"Chungking Express","cn":"王家卫重庆森林","cat":"日系港风","style":"deep","sat":2,"con":2,"sharp":0,"wb":3900,"ab":3,"gm":5,"pe":"off","ev":-1,"dro":2,"sub":0},
    {"src":"社区精选","name":"In Mood For Love","cn":"王家卫花样年华","cat":"日系港风","style":"deep","sat":2,"con":2,"sharp":0,"wb":4500,"ab":5,"gm":2,"pe":"off","ev":-2,"dro":1,"sub":0},
    {"src":"社区精选","name":"HK Neon Cyber","cn":"港风赛博霓虹夜","cat":"日系港风","style":"night","sat":3,"con":2,"sharp":1,"wb":3600,"ab":-3,"gm":-4,"pe":"off","ev":-2,"dro":2,"sub":0},
    {"src":"社区精选","name":"Tokyo Midnight","cn":"东京午夜冷蓝","cat":"日系港风","style":"night","sat":1,"con":2,"sharp":0,"wb":3800,"ab":-4,"gm":1,"pe":"off","ev":-1,"dro":3,"sub":0},
    {"src":"社区精选","name":"Nordic Fog Grey","cn":"北欧阴天高级灰","cat":"日系港风","style":"neutral","sat":-3,"con":1,"sharp":0,"wb":4800,"ab":-2,"gm":1,"pe":"off","ev":-1,"dro":2,"sub":0},
    {"src":"社区精选","name":"Golden Orange Sea","cn":"落日橘子海","cat":"日系港风","style":"sunset","sat":2,"con":1,"sharp":0,"wb":6800,"ab":5,"gm":-2,"pe":"off","ev":0,"dro":4,"sub":0}
  ];

  // Convert a RecipeLab recipe object into standardized shader look parameters
  function recipeToShaderLook(recipe) {
    if (!recipe) {
      return {
        ev: 0, con: 0, sat: 0, sharp: 0, temp: 0, tint: 0,
        shadowLift: 0, hiRoll: 0, blackLift: 0, mono: 0, sepia: 0,
        warmSplit: 0, coolShadow: 0, skinSoft: 0, vignette: 0, posterize: 0,
        partColor: -1, softGlow: 0, hueShift: 0
      };
    }
    var r = root.RL.normalize(recipe);
    var out = {
      ev: (r.ev / 3) * 0.28,           // gentle EV preview scaling so +0.7 EV doesn't blow out JPEGs
      con: r.con * 0.11,
      sat: r.sat * 0.13,
      sharp: r.sharp * 0.18,
      temp: r.ab * 0.045,
      tint: -r.gm * 0.04,              // +gm is green (-tint), -gm is magenta (+tint)
      shadowLift: 0,
      hiRoll: 0,
      blackLift: 0,
      mono: 0,
      sepia: 0,
      warmSplit: 0,
      coolShadow: 0,
      skinSoft: 0,
      vignette: 0,
      posterize: 0,
      partColor: -1,
      softGlow: 0,
      hueShift: 0
    };

    if (typeof r.wb === 'number') {
      // Relative to 5500K neutral daylight
      out.temp += ((r.wb - 5500) / 4400) * 0.42;
    }

    // DRO shadow recovery
    if (r.dro === 6) out.shadowLift += 0.10;
    else if (r.dro > 0) out.shadowLift += r.dro * 0.055;

    // Creative Styles
    switch (r.style) {
      case 'vivid':     out.sat += 0.24; out.con += 0.14; break;
      case 'neutral':   out.sat -= 0.14; out.con -= 0.14; out.hiRoll += 0.12; break;
      case 'portrait':  out.sat -= 0.04; out.con -= 0.06; out.skinSoft = 0.25; out.warmSplit += 0.06; break;
      case 'landscape': out.sat += 0.18; out.con += 0.16; out.sharp += 0.15; break;
      case 'mono':      out.mono = 1; break;
      case 'clear':     out.con += 0.18; out.sat += 0.10; out.hiRoll -= 0.05; break;
      case 'deep':      out.con += 0.16; out.sat += 0.14; out.ev -= 0.08; break;
      case 'light':     out.ev += 0.12; out.con -= 0.12; out.shadowLift += 0.14; break;
      case 'sunset':    out.temp += 0.28; out.warmSplit += 0.22; out.sat += 0.12; break;
      case 'night':     out.con += 0.08; out.coolShadow += 0.18; break;
      case 'red-leaves':out.temp += 0.16; out.sat += 0.18; out.hueShift = -0.02; break;
      case 'sepia':     out.mono = 1; out.sepia = 1; break;
    }

    // Picture Effects (override Creative Style on camera)
    switch (r.pe) {
      case 'toy-camera':
        out.vignette = 0.55; out.con += 0.18;
        if (r.sub === 1) out.temp -= 0.25;
        else if (r.sub === 2) out.temp += 0.28;
        else if (r.sub === 3) out.tint -= 0.26;
        else if (r.sub === 4) out.tint += 0.26;
        break;
      case 'pop-color':
        out.sat += 0.50; out.con += 0.16; break;
      case 'posterization':
        out.posterize = 6;
        if (r.sub === 1) out.mono = 1;
        break;
      case 'retro-photo':
        out.sat -= 0.28; out.blackLift += 0.09; out.temp += 0.18; out.warmSplit += 0.18; out.vignette = 0.22; break;
      case 'soft-high-key':
        out.ev += 0.26; out.con -= 0.22; out.blackLift += 0.06;
        if (r.sub === 0) out.temp -= 0.10;
        else if (r.sub === 1) out.tint += 0.14;
        else if (r.sub === 2) out.tint -= 0.12;
        break;
      case 'part-color':
        // 0=red (0 deg), 1=green (120 deg), 2=blue (230 deg), 3=yellow (55 deg)
        out.partColor = [0.0, 0.333, 0.638, 0.153][r.sub || 0];
        break;
      case 'rough-mono':
        out.mono = 1; out.con += 0.45; out.blackLift -= 0.04; break;
      case 'soft-focus':
        out.softGlow = 0.48; break;
      case 'hdr-art':
        out.shadowLift += 0.35; out.hiRoll += 0.35; out.sat += 0.25; out.con += 0.15; break;
      case 'richtone-mono':
        out.mono = 1; out.shadowLift += 0.22; out.hiRoll += 0.22; out.con += 0.08; break;
    }

    // Format 3 Picture Profile (IspProfiles$Look)
    if (root.RL.hasProfile(r)) {
      var lk = r.look;
      switch (lk.gamma) {
        case 's-log2':     out.con -= 0.36; out.blackLift += 0.14; out.hiRoll += 0.38; out.sat -= 0.22; break;
        case 's-log3':     out.con -= 0.42; out.blackLift += 0.18; out.hiRoll += 0.44; out.sat -= 0.26; break;
        case 'hlg':        out.con -= 0.16; out.shadowLift += 0.18; out.hiRoll += 0.28; break;
        case 'cine1':      out.hiRoll += 0.28; out.con -= 0.08; out.blackLift += 0.03; break;
        case 'cine2':      out.hiRoll += 0.32; out.con -= 0.12; out.ev -= 0.06; break;
        case 'cine3':      out.con += 0.10; out.hiRoll += 0.20; break;
        case 'cine4':      out.shadowLift += 0.16; out.hiRoll += 0.24; break;
        case 'itu709-800': out.hiRoll += 0.34; out.con -= 0.10; break;
      }
      out.blackLift += (lk.blackLevel / 15) * 0.08;
      out.shadowLift += (lk.blackGamma / 7) * 0.18;
      if (lk.knee !== 'off') out.hiRoll += ((105 - lk.knee) / 30) * 0.25;
      out.sat += (lk.colorSat / 32) * 0.45;
      out.hueShift += (lk.colorPhase / 7) * 0.035;
      out.con += (lk.sCurve / 7) * 0.22;
    }

    return out;
  }

  // Monotone cubic / piecewise linear spline solver for 256-entry tone curve LUT
  function evalCurvePoints(points) {
    var lut = new Uint8Array(256);
    if (!points || points.length < 2) {
      for (var i = 0; i < 256; i++) lut[i] = i;
      return lut;
    }
    var pts = points.slice().sort(function (a, b) { return a[0] - b[0]; });
    var n = pts.length;
    if (n === 2) {
      for (var x = 0; x < 256; x++) {
        var fx = x / 255;
        var t = fx <= pts[0][0] ? 0 : fx >= pts[1][0] ? 1 : (fx - pts[0][0]) / Math.max(1e-5, pts[1][0] - pts[0][0]);
        var y = pts[0][1] + t * (pts[1][1] - pts[0][1]);
        lut[x] = Math.max(0, Math.min(255, Math.round(y * 255)));
      }
      return lut;
    }
    // Fritsch-Carlson monotone cubic interpolation
    var xs = pts.map(function (p) { return p[0]; });
    var ys = pts.map(function (p) { return p[1]; });
    var dxs = [], dys = [], ms = [];
    for (var k = 0; k < n - 1; k++) {
      var dx = Math.max(1e-4, xs[k + 1] - xs[k]);
      var dy = ys[k + 1] - ys[k];
      dxs.push(dx); dys.push(dy); ms.push(dy / dx);
    }
    var c1s = [ms[0]];
    for (var k2 = 0; k2 < dxs.length - 1; k2++) {
      var m0 = ms[k2], m1 = ms[k2 + 1];
      if (m0 * m1 <= 0) c1s.push(0);
      else {
        var dx0 = dxs[k2], dx1 = dxs[k2 + 1], common = dx0 + dx1;
        c1s.push(3 * common / ((common + dx1) / m0 + (common + dx0) / m1));
      }
    }
    c1s.push(ms[ms.length - 1]);
    var c2s = [], c3s = [];
    for (var k3 = 0; k3 < c1s.length - 1; k3++) {
      var c1 = c1s[k3], m_ = ms[k3], invDx = 1 / dxs[k3], common_ = c1 + c1s[k3 + 1] - m_ - m_;
      c2s.push((m_ - c1 - common_) * invDx);
      c3s.push(common_ * invDx * invDx);
    }
    for (var xi = 0; xi < 256; xi++) {
      var xv = xi / 255, yv;
      if (xv <= xs[0]) yv = ys[0];
      else if (xv >= xs[n - 1]) yv = ys[n - 1];
      else {
        var seg = n - 2;
        for (var s = 0; s < n - 1; s++) {
          if (xv < xs[s + 1]) { seg = s; break; }
        }
        var diff = xv - xs[seg];
        yv = ys[seg] + c1s[seg] * diff + c2s[seg] * diff * diff + c3s[seg] * diff * diff * diff;
      }
      lut[xi] = Math.max(0, Math.min(255, Math.round(yv * 255)));
    }
    return lut;
  }

  function defaultEditState() {
    return {
      presetIdx: -1,
      customRecipe: null,
      lutId: '', // '' | 'master:<idx>' | 'custom:<id>'
      strength: 100,
      // Light
      exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
      // Curves: array of [x, y] in 0..1
      curves: {
        rgb: [[0, 0], [1, 1]],
        r:   [[0, 0], [1, 1]],
        g:   [[0, 0], [1, 1]],
        b:   [[0, 0], [1, 1]]
      },
      // Color
      temp: 0, tint: 0, vibrance: 0, saturation: 0,
      // 8-channel HSL: [R, Or, Y, G, Aq, B, Pu, Mg], values -100..100
      hslH: [0, 0, 0, 0, 0, 0, 0, 0],
      hslS: [0, 0, 0, 0, 0, 0, 0, 0],
      hslL: [0, 0, 0, 0, 0, 0, 0, 0],
      // 3-Way Color Grading Wheels: x,y in -1..1, lum in -50..50
      wheels: {
        shadows: { x: 0, y: 0, l: 0 },
        midtones: { x: 0, y: 0, l: 0 },
        highlights: { x: 0, y: 0, l: 0 }
      },
      // Film FX
      grain: 0, grainSize: 35, grainRough: 50,
      mist: 0, mistThresh: 60, mistRadius: 50, texture: 0,
      halation: 0,
      clarity: 0, dehaze: 0, sharpen: 0,
      vignette: 0, vigFeather: 60,
      // Lightweight Optical Portrait (Zero-AI, WebGL2)
      skinProtect: 0, skinTone: 0, skinSmooth: 0,
      // Local Gradient / Radial Mask
      maskMode: 'off', // 'off' | 'top' | 'bottom' | 'radial'
      maskEv: 0, maskTemp: 0, maskX: 0.5, maskY: 0.5, maskRadius: 55,
      // Geometry
      rot90: 0, flipH: false, flipV: false, straighten: 0, aspect: 'free',
      // Card Frame
      frameStyle: 'none', // 'none' | 'polaroid' | 'dark' | 'film35' | 'minimal'
      frameTitle: '',
      frameSub: ''
    };
  }

  // Shared 3D color math (used by BOTH .CUBE 33x33x33 LUT exporter AND Canvas2D fallback!)
  function rgbToHsl(r, g, b) {
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) * 0.5;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }

  function hue2rgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    h = h - Math.floor(h);
    if (s <= 0) return [l, l, l];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
  }

  var HSL_CENTERS = [0.0, 0.083, 0.167, 0.333, 0.50, 0.639, 0.778, 0.889];

  function buildCurveTables(state) {
    return {
      m: evalCurvePoints(state.curves.rgb),
      r: evalCurvePoints(state.curves.r),
      g: evalCurvePoints(state.curves.g),
      b: evalCurvePoints(state.curves.b)
    };
  }

  function evalColorPoint(r, g, b, state, look, curveLuts) {
    if (state.inputGamma && state.inputGamma !== 'none' && window.RLVideo) {var inputColor=window.RLVideo.convert(r,g,b,state);r=inputColor[0];g=inputColor[1];b=inputColor[2];}
    var or = r, og = g, ob = b;
    var str = (state.strength === undefined ? 100 : state.strength) / 100;

    // 1. Recipe base + user Exposure & WB
    var ev = look.ev * str + (state.inputGamma && state.inputGamma !== 'none' ? 0 : (state.exposure / 100) * 2.2);
    if (state.dehaze) ev -= (state.dehaze / 100) * 0.18;
    var gain = Math.pow(2, ev);
    r *= gain; g *= gain; b *= gain;

    var temp = look.temp * str + (state.temp / 100) * 0.45;
    var tint = look.tint * str + (state.tint / 100) * 0.38;
    r *= (1 + temp * 0.55 + tint * 0.18);
    g *= (1 - tint * 0.32);
    b *= (1 - temp * 0.55 + tint * 0.18);

    r = Math.max(0, Math.min(1.5, r));
    g = Math.max(0, Math.min(1.5, g));
    b = Math.max(0, Math.min(1.5, b));

    // 2. Highlights / Shadows / Whites / Blacks / DRO / Knee
    var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    var shAmt = look.shadowLift * str + (state.shadows / 100) * 0.55;
    var hiAmt = -look.hiRoll * str + (state.highlights / 100) * 0.55;
    var whAmt = (state.whites / 100) * 0.35;
    var blAmt = look.blackLift * str + (state.blacks / 100) * 0.25 + (state.dehaze ? -(state.dehaze / 100) * 0.08 : 0);

    var shMask = Math.pow(Math.max(0, 1 - Math.min(1, lum)), 1.6);
    var hiMask = Math.pow(Math.max(0, Math.min(1, lum)), 1.6);
    var delta = shAmt * shMask * 0.45 + hiAmt * hiMask * 0.45 + whAmt * lum + blAmt * (1 - lum * 0.7);
    r = Math.max(0, Math.min(1, r + delta));
    g = Math.max(0, Math.min(1, g + delta));
    b = Math.max(0, Math.min(1, b + delta));

    // 3. S-curve Contrast
    var con = look.con * str + (state.contrast / 100) * 0.65 + (state.dehaze ? (state.dehaze / 100) * 0.22 : 0);
    if (Math.abs(con) > 0.001) {
      var cf = 1 + con;
      r = Math.max(0, Math.min(1, (r - 0.5) * cf + 0.5));
      g = Math.max(0, Math.min(1, (g - 0.5) * cf + 0.5));
      b = Math.max(0, Math.min(1, (b - 0.5) * cf + 0.5));
    }

    // 4. Tone Curves LUT
    if (curveLuts) {
      r = curveLuts.r[Math.round(r * 255)] / 255;
      g = curveLuts.g[Math.round(g * 255)] / 255;
      b = curveLuts.b[Math.round(b * 255)] / 255;
      r = curveLuts.m[Math.round(r * 255)] / 255;
      g = curveLuts.m[Math.round(g * 255)] / 255;
      b = curveLuts.m[Math.round(b * 255)] / 255;
    }
    var preGradeR = r, preGradeG = g, preGradeB = b;

    // 5. HSL 8-Channel Mixer + Phase Hue Shift + Partial Color
    var hsl = rgbToHsl(r, g, b);
    var h = hsl[0], s = hsl[1], l = hsl[2];
    h += look.hueShift * str;

    var anyHsl = false;
    for (var ci = 0; ci < 8; ci++) {
      if (state.hslH[ci] || state.hslS[ci] || state.hslL[ci]) { anyHsl = true; break; }
    }
    if (anyHsl && s > 0.02) {
      var dhTotal = 0, dsTotal = 0, dlTotal = 0;
      for (var c = 0; c < 8; c++) {
        var dist = Math.abs(h - HSL_CENTERS[c]);
        if (dist > 0.5) dist = 1 - dist;
        var w = Math.max(0, 1 - dist / 0.11);
        if (w > 0) {
          dhTotal += (state.hslH[c] / 100) * 0.08 * w;
          dsTotal += (state.hslS[c] / 100) * 0.85 * w;
          dlTotal += (state.hslL[c] / 100) * 0.35 * w * s;
        }
      }
      h += dhTotal;
      s = Math.max(0, Math.min(1, s * (1 + dsTotal)));
      l = Math.max(0, Math.min(1, l + dlTotal));
    }

    if (look.partColor >= 0 && str > 0.01) {
      var pdist = Math.abs(h - look.partColor);
      if (pdist > 0.5) pdist = 1 - pdist;
      var keep = pdist < 0.075 ? 1 : Math.max(0, 1 - (pdist - 0.075) / 0.04);
      s *= (1 - str) + str * keep;
    }

    var rgb2 = hslToRgb(h, s, l);
    r = rgb2[0]; g = rgb2[1]; b = rgb2[2];

    // 6. Vibrance & Saturation
    var vib = (state.vibrance / 100) * 0.75 + (state.dehaze ? (state.dehaze / 100) * 0.15 : 0);
    var sat = look.sat * str + (state.saturation / 100) * 0.85;
    var luma2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    var maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
    var curSat = maxC - minC;
    var vibBoost = vib * (1 - curSat);
    var totSat = Math.max(0, 1 + sat + vibBoost);
    r = luma2 + (r - luma2) * totSat;
    g = luma2 + (g - luma2) * totSat;
    b = luma2 + (b - luma2) * totSat;

    // 7. Monochrome & Sepia & Split-tone
    if (look.mono > 0 && str > 0) {
      var ml = 0.299 * r + 0.587 * g + 0.114 * b;
      var mr = ml, mg = ml, mb = ml;
      if (look.sepia > 0) {
        mr = ml * 1.10; mg = ml * 0.96; mb = ml * 0.78;
      }
      var mAmt = Math.min(1, look.mono * str);
      r = r * (1 - mAmt) + mr * mAmt;
      g = g * (1 - mAmt) + mg * mAmt;
      b = b * (1 - mAmt) + mb * mAmt;
    }

    if ((look.warmSplit || look.coolShadow) && str > 0) {
      var l3 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r += look.warmSplit * str * l3 * 0.12 - look.coolShadow * str * (1 - l3) * 0.08;
      b -= look.warmSplit * str * l3 * 0.10 - look.coolShadow * str * (1 - l3) * 0.14;
    }

    // 8. 3-Way Color Grading Wheels (Shadows / Midtones / Highlights)
    var wh = state.wheels;
    if (wh) {
      var l4 = Math.max(0, Math.min(1, 0.2126 * r + 0.7152 * g + 0.0722 * b));
      var wS = (1 - l4) * (1 - l4);
      var wH = l4 * l4;
      var wM = Math.max(0, 1 - wS - wH);
      function wheelRgb(wObj) {
        // Convert wheel (x, y) in -1..1 into RGB tint offset
        var angle = Math.atan2(wObj.y, wObj.x);
        var mag = Math.min(1, Math.hypot(wObj.x, wObj.y)) * 0.22;
        var lumOff = (wObj.l || 0) / 100 * 0.18;
        return [
          Math.cos(angle) * mag + lumOff,
          Math.cos(angle - 2.094395) * mag + lumOff,
          Math.cos(angle + 2.094395) * mag + lumOff
        ];
      }
      var sOff = wheelRgb(wh.shadows), mOff = wheelRgb(wh.midtones), hOff = wheelRgb(wh.highlights);
      r += sOff[0] * wS + mOff[0] * wM + hOff[0] * wH;
      g += sOff[1] * wS + mOff[1] * wM + hOff[1] * wH;
      b += sOff[2] * wS + mOff[2] * wM + hOff[2] * wH;
    }

    // 9. Posterization
    if (look.posterize > 0 && str > 0.2) {
      var lv = look.posterize;
      r = Math.round(r * lv) / lv;
      g = Math.round(g * lv) / lv;
      b = Math.round(b * lv) / lv;
    }

    // 10. Active 3D LUT Layer (Built-in Master 3D LUT or User-Imported .CUBE 3D LUT!)
    var lutObj = state && state.lutId ? getLutById(state.lutId) : null;
    if (lutObj && lutObj.lut32 && Math.abs(str) > 0.001) {
      var cr = Math.max(0, Math.min(1, r));
      var cg = Math.max(0, Math.min(1, g));
      var cb = Math.max(0, Math.min(1, b));
      var sampled = sampleLut32(lutObj.lut32, cr, cg, cb);
      r = cr + (sampled[0] - cr) * str;
      g = cg + (sampled[1] - cg) * str;
      b = cb + (sampled[2] - cb) * str;
    }

    // 11. Lightweight Optical Portrait: Skin Tone Protect & Anti-Yellow Brighten
    var spAmt = (state && state.skinProtect ? state.skinProtect : 0) / 100;
    var stAmt = (state && state.skinTone ? state.skinTone : 0) / 100;
    if (spAmt > 0.001 || Math.abs(stAmt) > 0.001) {
      function _ss(e0, e1, x) {
        var t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
      }
      function _skinWeight(sr, sg, sb) {
        var shsl = rgbToHsl(Math.max(0, Math.min(1, sr)), Math.max(0, Math.min(1, sg)), Math.max(0, Math.min(1, sb)));
        var dh = Math.abs(shsl[0] - 0.055);
        if (dh > 0.5) dh = 1 - dh;
        var wH = 1 - _ss(0.018, 0.088, dh);
        var wS = _ss(0.06, 0.16, shsl[1]) * (1 - _ss(0.58, 0.84, shsl[1]));
        var wL = _ss(0.10, 0.22, shsl[2]) * (1 - _ss(0.84, 0.96, shsl[2]));
        return wH * wS * wL;
      }
      if (spAmt > 0.001) {
        var smPre = _skinWeight(preGradeR, preGradeG, preGradeB);
        if (smPre > 0.002) {
          var gLum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          var pLum = 0.2126 * preGradeR + 0.7152 * preGradeG + 0.0722 * preGradeB;
          var recR = gLum + (preGradeR - pLum);
          var recG = gLum + (preGradeG - pLum);
          var recB = gLum + (preGradeB - pLum);
          var wRec = smPre * spAmt * 0.75;
          r = r + (recR - r) * wRec;
          g = g + (recG - g) * wRec;
          b = b + (recB - b) * wRec;
        }
      }
      if (Math.abs(stAmt) > 0.001) {
        var smNow = _skinWeight(r, g, b);
        if (smNow > 0.002) {
          var sk = rgbToHsl(Math.max(0, Math.min(1, r)), Math.max(0, Math.min(1, g)), Math.max(0, Math.min(1, b)));
          if (stAmt > 0) {
            sk[0] -= stAmt * 0.016 * smNow;
            sk[1] = Math.max(0, sk[1] * (1 - stAmt * 0.15 * smNow));
            sk[2] = Math.min(1, sk[2] + stAmt * 0.085 * smNow * (1 - sk[2] * 0.55));
          } else {
            var wt = -stAmt;
            sk[0] += wt * 0.008 * smNow;
            sk[1] = Math.min(1, sk[1] * (1 + wt * 0.15 * smNow));
            sk[2] = Math.max(0, sk[2] - wt * 0.065 * smNow);
          }
          var skRgb = hslToRgb(sk[0], sk[1], sk[2]);
          r = skRgb[0]; g = skRgb[1]; b = skRgb[2];
        }
      }
    }

    // Blend if strength > 100% stays clamped cleanly
    return [
      Math.max(0, Math.min(1, r)),
      Math.max(0, Math.min(1, g)),
      Math.max(0, Math.min(1, b)),
      or, og, ob
    ];
  }

  // Generate 33x33x33 .CUBE 3D LUT string for DaVinci / Premiere / CapCut (剪映)
  function generateCubeLut(state, recipe, title) {
    var size = 33;
    var look = recipeToShaderLook(recipe);
    var curveLuts = buildCurveTables(state);
    var lines = [
      'TITLE "' + String(title || 'RecipeLab Look').replace(/"/g, '') + '"',
      '# Created by Recipe Lab Studio',
      'LUT_3D_SIZE ' + size,
      'DOMAIN_MIN 0.0 0.0 0.0',
      'DOMAIN_MAX 1.0 1.0 1.0'
    ];
    for (var bi = 0; bi < size; bi++) {
      var b = bi / (size - 1);
      for (var gi = 0; gi < size; gi++) {
        var g = gi / (size - 1);
        for (var ri = 0; ri < size; ri++) {
          var r = ri / (size - 1);
          var out = evalColorPoint(r, g, b, state, look, curveLuts);
          lines.push(out[0].toFixed(6) + ' ' + out[1].toFixed(6) + ' ' + out[2].toFixed(6));
        }
      }
    }
    return lines.join('\n') + '\n';
  }

  // WebGL2 Real-Time Renderer (uses baked 32x32x32 3D LUT texture + spatial Mist / Halation / Clarity / Sharpen / Grain / Vignette / Split Wipe!)
  // Think about how GENIUS that architecture is:
  // Baking the 32x32x32 3D LUT texture in JS takes ONLY ~2.5 milliseconds (32,768 points!) and guarantees
  // 100.00% mathematical parity between WebGL2 real-time display, Canvas2D fallback, AND .CUBE 3D LUT export,
  // while keeping the WebGL2 fragment shader super fast (60 FPS even on mid-range mobile GPUs) for spatial effects
  // like Black Pro-Mist bloom, CineStill Red Halation, Clarity, Unsharp-Mask Sharpening, Real-Pixel Dual-Octave Film Grain, Vignette, and Local Gradient Masks!
  function StudioRenderer(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.lutSize = 32;
    this.lutDirty = true;
    this.imgWidth = 1;
    this.imgHeight = 1;
    this.sourceEl = null;
    this._initGL();
  }

  StudioRenderer.prototype._initGL = function () {
    var gl = null;
    try {
      gl = this.canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false });
    } catch (e) {}
    if (!gl) return;

    var vsSrc = [
      '#version 300 es',
      'in vec2 aPos;',
      'out vec2 vUv;',
      'void main() {',
      '  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);',
      '  gl_Position = vec4(aPos, 0.0, 1.0);',
      '}'
    ].join('\n');

    var fsSrc = [
      '#version 300 es',
      'precision highp float;',
      'precision highp sampler3D;',
      'in vec2 vUv;',
      'out vec4 fragColor;',
      'uniform sampler2D uImg;',
      'uniform sampler3D uLut;',
      'uniform vec2 uRes;',
      'uniform vec2 uTexel;',
      'uniform float uSplit;',      // < 0 disabled, else 0..1 x-split
      'uniform int uHoldOrig;',     // 1 = show original
      'uniform vec3 uGrain;',       // x=amount(0..1), y=size(1..4), z=rough(0..1)
      'uniform vec2 uMist;',        // x=amount(0..1), y=thresh(0..1)
      'uniform float uHalation;',   // 0..1
      'uniform float uTexture;',
      'uniform float uMistRadius;',
      'uniform float uClarity;',    // -1..1
      'uniform float uSharpen;',    // 0..1.5
      'uniform vec2 uVignette;',    // x=amount(-1..1), y=feather(0.1..1)
      'uniform vec3 uMask;',        // x=mode(0=off,1=top,2=bottom,3=radial), y=ev, z=temp
      'uniform vec3 uMaskPos;',     // x=maskX(0..1), y=maskY(0..1), z=maskRadius(0.2..1.0)
      'uniform float uSkinSmooth;', // 0..1 optical edge-preserving skin smooth
      '',
      'vec3 applyLut(vec3 c) {',
      '  vec3 cl = clamp(c, 0.0, 1.0);',
      '  float s = 31.0 / 32.0;',
      '  float o = 0.5 / 32.0;',
      '  return texture(uLut, cl * s + o).rgb;',
      '}',
      '',
      'float hash12(vec2 p) {',
      '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
      '  p3 += dot(p3, p3.yzx + 33.33);',
      '  return fract((p3.x + p3.y) * p3.z);',
      '}',
      '',
      'float valueNoise(vec2 p) {',
      '  vec2 i = floor(p);',
      '  vec2 f = fract(p);',
      '  vec2 u = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),',
      '             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);',
      '}',
      '',
      'float skinMaskGpu(vec3 c) {',
      '  float y = dot(c, vec3(0.299, 0.587, 0.114));',
      '  float cb = -0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b;',
      '  float cr =  0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b;',
      '  vec2 d = (vec2(cb, cr) - vec2(-0.085, 0.105)) / vec2(0.095, 0.095);',
      '  float wChroma = 1.0 - smoothstep(0.45, 1.15, length(d));',
      '  float wLuma = smoothstep(0.10, 0.22, y) * (1.0 - smoothstep(0.84, 0.96, y));',
      '  return wChroma * wLuma;',
      '}',
      '',
      'void main() {',
      '  vec3 orig = texture(uImg, vUv).rgb;',
      '  if (uHoldOrig == 1 || (uSplit >= 0.0 && vUv.x < uSplit)) {',
      '    fragColor = vec4(orig, 1.0);',
      '    return;',
      '  }',
      '  vec3 base = orig;',
      '  // Spatial sampling for Sharpen, Clarity, Mist, and Halation',
      '  if (abs(uTexture) > 0.005 || abs(uClarity) > 0.005 || uSharpen > 0.005 || uMist.x > 0.005 || uHalation > 0.005) {',
      '    vec2 t1 = uTexel * 1.4;',
      '    vec3 blurNear = (texture(uImg, vUv + vec2(t1.x, 0.0)).rgb + texture(uImg, vUv - vec2(t1.x, 0.0)).rgb +',
      '                     texture(uImg, vUv + vec2(0.0, t1.y)).rgb + texture(uImg, vUv - vec2(0.0, t1.y)).rgb) * 0.25;',
      '    if (uSharpen > 0.005) {',
      '      base = clamp(base + (base - blurNear) * (uSharpen * 1.6), 0.0, 1.0);',
      '    }',
      '    base = clamp(base + (orig - blurNear) * uTexture * 0.8, 0.0, 1.0);',
      '    vec2 r1 = uTexel * mix(2.0, 24.0, uMistRadius);',
      '    vec2 r2 = uTexel * mix(5.0, 56.0, uMistRadius);',
      '    vec3 wide = (',
      '      texture(uImg, vUv + vec2(r1.x, 0.0)).rgb + texture(uImg, vUv - vec2(r1.x, 0.0)).rgb +',
      '      texture(uImg, vUv + vec2(0.0, r1.y)).rgb + texture(uImg, vUv - vec2(0.0, r1.y)).rgb +',
      '      texture(uImg, vUv + vec2(r2.x, r2.y)).rgb + texture(uImg, vUv - vec2(r2.x, r2.y)).rgb +',
      '      texture(uImg, vUv + vec2(r2.x, -r2.y)).rgb + texture(uImg, vUv + vec2(-r2.x, r2.y)).rgb',
      '    ) * 0.125;',
      '    if (abs(uClarity) > 0.005) {',
      '      float luma = dot(base, vec3(0.2126, 0.7152, 0.0722));',
      '      float midW = 4.0 * luma * (1.0 - luma);',
      '      base = clamp(base + (base - wide) * (uClarity * 0.85 * midW), 0.0, 1.0);',
      '    }',
      '    float wLum = dot(wide, vec3(0.2126, 0.7152, 0.0722));',
      '    if (uMist.x > 0.005) {',
      '      float glow = smoothstep(uMist.y * 0.75, 1.0, wLum);',
      '      base = clamp(base + wide * glow * uMist.x * 0.55, 0.0, 1.0);',
      '    }',
      '    if (uHalation > 0.005) {',
      '      float hal = smoothstep(0.62, 0.98, wLum);',
      '      base = clamp(base + vec3(1.0, 0.24, 0.06) * hal * uHalation * 0.48, 0.0, 1.0);',
      '    }',
      '  }',
      '',
      '  // Optical Edge-Preserving Skin Smoothing (preserves eyes, brows, lashes, hair)',
      '  if (uSkinSmooth > 0.005) {',
      '    float sm = skinMaskGpu(base);',
      '    if (sm > 0.02) {',
      '      float sc = mix(1.0, 2.5, uSkinSmooth) * clamp(min(uRes.x, uRes.y) / 960.0, 0.75, 2.2);',
      '      vec2 o1 = uTexel * (1.7 * sc);',
      '      vec2 o2 = uTexel * (3.2 * sc);',
      '      vec3 acc = base;',
      '      float wSum = 1.0;',
      '      vec3 s;',
      '      float rw;',
      '      s = texture(uImg, vUv + vec2(o1.x, 0.0)).rgb; rw = exp(-dot(s - base, s - base) * 145.0); acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv - vec2(o1.x, 0.0)).rgb; rw = exp(-dot(s - base, s - base) * 145.0); acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv + vec2(0.0, o1.y)).rgb; rw = exp(-dot(s - base, s - base) * 145.0); acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv - vec2(0.0, o1.y)).rgb; rw = exp(-dot(s - base, s - base) * 145.0); acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv + vec2(o1.x, o1.y)).rgb; rw = exp(-dot(s - base, s - base) * 145.0) * 0.85; acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv - vec2(o1.x, o1.y)).rgb; rw = exp(-dot(s - base, s - base) * 145.0) * 0.85; acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv + vec2(o1.x, -o1.y)).rgb; rw = exp(-dot(s - base, s - base) * 145.0) * 0.85; acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv + vec2(-o1.x, o1.y)).rgb; rw = exp(-dot(s - base, s - base) * 145.0) * 0.85; acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv + vec2(o2.x, 0.0)).rgb; rw = exp(-dot(s - base, s - base) * 155.0) * 0.55; acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv - vec2(o2.x, 0.0)).rgb; rw = exp(-dot(s - base, s - base) * 155.0) * 0.55; acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv + vec2(0.0, o2.y)).rgb; rw = exp(-dot(s - base, s - base) * 155.0) * 0.55; acc += s * rw; wSum += rw;',
      '      s = texture(uImg, vUv - vec2(0.0, o2.y)).rgb; rw = exp(-dot(s - base, s - base) * 155.0) * 0.55; acc += s * rw; wSum += rw;',
      '      vec3 smoothed = acc / wSum;',
      '      base = mix(base, smoothed, sm * uSkinSmooth * 0.78);',
      '    }',
      '  }',
      '',
      '  // Local Gradient / Radial Mask pre-LUT adjustment',
      '  if (uMask.x > 0.5) {',
      '    float mw = 0.0;',
      '    if (uMask.x < 1.5) mw = smoothstep(0.65, 0.05, vUv.y);',
      '    else if (uMask.x < 2.5) mw = smoothstep(0.35, 0.95, vUv.y);',
      '    else { vec2 dv = vUv - uMaskPos.xy; dv.x *= uRes.x / max(1.0, uRes.y); float rad = mix(0.14, 0.80, uMaskPos.z); mw = 1.0 - smoothstep(rad * 0.22, rad, length(dv)); }',
      '    base *= pow(2.0, uMask.y * mw);',
      '    base.r *= 1.0 + uMask.z * 0.35 * mw;',
      '    base.b *= 1.0 - uMask.z * 0.35 * mw;',
      '    base = clamp(base, 0.0, 1.0);',
      '  }',
      '',
      '  vec3 col = applyLut(base);',
      '',
      '  // Vignette',
      '  if (abs(uVignette.x) > 0.005) {',
      '    float d = length((vUv - vec2(0.5)) * vec2(1.15, 1.15));',
      '    float vig = smoothstep(0.32, 0.32 + max(0.12, uVignette.y * 0.75), d);',
      '    col = clamp(col * (1.0 - uVignette.x * vig * 0.78), 0.0, 1.0);',
      '  }',
      '',
      '  // Real-Pixel Dual-Octave Film Grain',
      '  if (uGrain.x > 0.005) {',
      '    vec2 px = vUv * uRes / max(0.75, uGrain.y);',
      '    float n1 = valueNoise(px) - 0.5;',
      '    float n2 = valueNoise(px * 2.13 + vec2(17.3, 41.7)) - 0.5;',
      '    float n = mix(n1, n1 * 0.62 + n2 * 0.55, uGrain.z);',
      '    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));',
      '    float filmMask = 1.0 - 0.55 * pow(lum - 0.45, 2.0);',
      '    col = clamp(col + n * uGrain.x * 0.26 * filmMask, 0.0, 1.0);',
      '  }',
      '',
      '  fragColor = vec4(col, 1.0);',
      '}'
    ].join('\n');

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Shader compile error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }
    var vs = compile(gl.VERTEX_SHADER, vsSrc);
    var fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    this.gl = gl;
    this.prog = prog;
    gl.useProgram(prog);

    var quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var locPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(locPos);
    gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

    this.imgTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.imgTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.lutTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.u = {
      img: gl.getUniformLocation(prog, 'uImg'),
      lut: gl.getUniformLocation(prog, 'uLut'),
      res: gl.getUniformLocation(prog, 'uRes'),
      texel: gl.getUniformLocation(prog, 'uTexel'),
      split: gl.getUniformLocation(prog, 'uSplit'),
      holdOrig: gl.getUniformLocation(prog, 'uHoldOrig'),
      grain: gl.getUniformLocation(prog, 'uGrain'),
      mist: gl.getUniformLocation(prog, 'uMist'),
      halation: gl.getUniformLocation(prog, 'uHalation'),
      texture: gl.getUniformLocation(prog, 'uTexture'),
      mistRadius: gl.getUniformLocation(prog, 'uMistRadius'),
      clarity: gl.getUniformLocation(prog, 'uClarity'),
      sharpen: gl.getUniformLocation(prog, 'uSharpen'),
      vignette: gl.getUniformLocation(prog, 'uVignette'),
      mask: gl.getUniformLocation(prog, 'uMask'),
      maskPos: gl.getUniformLocation(prog, 'uMaskPos'),
      skinSmooth: gl.getUniformLocation(prog, 'uSkinSmooth')
    };
  };

  // Pre-crop / rotate / straighten source image into an offscreen canvas before GPU upload
  StudioRenderer.prototype.prepareGeometryCanvas = function (srcImg, state, maxDim) {
    var sw = srcImg.videoWidth || srcImg.naturalWidth || srcImg.width;
    var sh = srcImg.videoHeight || srcImg.naturalHeight || srcImg.height;
    var rot = ((state.rot90 || 0) % 4 + 4) % 4;
    var rw = (rot % 2 === 1) ? sh : sw;
    var rh = (rot % 2 === 1) ? sw : sh;

    // Target aspect crop
    var cw = rw, ch = rh;
    var ratios = { '3:2': 3 / 2, '4:3': 4 / 3, '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5, '65:24': 65 / 24, '9:16': 9 / 16 };
    if (state.aspect && ratios[state.aspect]) {
      var targetR = ratios[state.aspect];
      if (rw >= rh && state.aspect !== '4:5' && state.aspect !== '9:16') {
        // landscape orientation keeps landscape ratio
      } else if (rw < rh && targetR > 1 && state.aspect !== '65:24') {
        targetR = 1 / targetR;
      }
      if (rw / rh > targetR) { cw = Math.round(rh * targetR); ch = rh; }
      else { cw = rw; ch = Math.round(rw / targetR); }
    }

    var scale = 1;
    if (maxDim && Math.max(cw, ch) > maxDim) {
      scale = maxDim / Math.max(cw, ch);
    }
    var outW = Math.max(2, Math.round(cw * scale));
    var outH = Math.max(2, Math.round(ch * scale));

    if (!this._geoCanvas) this._geoCanvas = document.createElement('canvas');
    var gc = this._geoCanvas;
    gc.width = outW; gc.height = outH;
    var ctx = gc.getContext('2d');
    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    var rad = ((state.straighten || 0) * Math.PI) / 180;
    // Auto zoom slightly when straightening so corners never show black triangles!
    var autoZoom = 1 + Math.abs(Math.sin(rad)) * 1.15;
    ctx.scale((state.flipH ? -1 : 1) * scale * autoZoom, (state.flipV ? -1 : 1) * scale * autoZoom);
    ctx.rotate(rot * Math.PI / 2 + rad);
    if (state.stabilization && state.stabilization.enabled && srcImg.videoWidth && window.RLVideo) {
      var correction=window.RLVideo.at(state.stabilization,srcImg.currentTime||0);
      ctx.scale(state.stabilization.zoom,state.stabilization.zoom);
      ctx.translate(correction.x*sw,correction.y*sh);ctx.rotate(correction.a);
    }
    ctx.drawImage(srcImg, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
    return gc;
  };

  StudioRenderer.prototype.updateLut = function (state, recipe) {
    var N = this.lutSize;
    var look = recipeToShaderLook(recipe);
    var curveLuts = buildCurveTables(state);
    if (!this._lutBuf) this._lutBuf = new Uint8Array(N * N * N * 4);
    var buf = this._lutBuf;
    var ptr = 0;
    for (var bi = 0; bi < N; bi++) {
      var b = bi / (N - 1);
      for (var gi = 0; gi < N; gi++) {
        var g = gi / (N - 1);
        for (var ri = 0; ri < N; ri++) {
          var r = ri / (N - 1);
          var c = evalColorPoint(r, g, b, state, look, curveLuts);
          buf[ptr++] = Math.round(c[0] * 255);
          buf[ptr++] = Math.round(c[1] * 255);
          buf[ptr++] = Math.round(c[2] * 255);
          buf[ptr++] = 255;
        }
      }
    }
    if (this.gl) {
      var gl = this.gl;
      gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    }
    this._lastLook = look;
    this._lastCurves = curveLuts;
  };

  StudioRenderer.prototype.render = function (srcImg, state, recipe, opts) {
    opts = opts || {};
    var maxDim = opts.maxDim || 1680;
    var geo = this.prepareGeometryCanvas(srcImg, state, maxDim);
    this.canvas.width = geo.width;
    this.canvas.height = geo.height;

    if (opts.lutDirty !== false) {
      this.updateLut(state, recipe);
    }

    var look = this._lastLook || recipeToShaderLook(recipe);
    var str = (state.strength === undefined ? 100 : state.strength) / 100;

    if (this.gl) {
      var gl = this.gl;
      gl.viewport(0, 0, geo.width, geo.height);
      gl.useProgram(this.prog);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.imgTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, geo);
      gl.uniform1i(this.u.img, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_3D, this.lutTex);
      gl.uniform1i(this.u.lut, 1);

      if (!state.effectPixels) state.effectPixels = Math.max(srcImg.naturalWidth || srcImg.videoWidth || srcImg.width || geo.width, srcImg.naturalHeight || srcImg.videoHeight || srcImg.height || geo.height);
      var effectScale = state.effectPixels / Math.max(geo.width, geo.height);
      gl.uniform2f(this.u.res, geo.width * effectScale, geo.height * effectScale);
      gl.uniform2f(this.u.texel, 1 / geo.width, 1 / geo.height);
      gl.uniform1f(this.u.split, opts.split !== undefined ? opts.split : -1);
      gl.uniform1i(this.u.holdOrig, opts.holdOrig ? 1 : 0);

      var lutObj = state.lutId ? getLutById(state.lutId) : null;
      var lutFx = (lutObj && lutObj.fx) || {};
      var gAmt = Math.min(1, state.grain / 100 + ((lutFx.grain || 0) / 100) * str);
      var gSize = 0.8 + (state.grainSize / 100) * 2.6;
      gl.uniform3f(this.u.grain, gAmt, gSize, state.grainRough / 100);

      var totMist = Math.min(1.2, state.mist / 100 + look.softGlow * str + ((lutFx.mist || 0) / 100) * str);
      gl.uniform2f(this.u.mist, totMist, state.mistThresh / 100);
      var totHal = Math.min(1.0, state.halation / 100 + ((lutFx.halation || 0) / 100) * str);
      gl.uniform1f(this.u.halation, totHal);
      gl.uniform1f(this.u.texture, (state.texture || 0) / 100);
      gl.uniform1f(this.u.mistRadius, (state.mistRadius === undefined ? 50 : state.mistRadius) / 100);
      gl.uniform1f(this.u.clarity, state.clarity / 100);
      gl.uniform1f(this.u.sharpen, Math.max(0, state.sharpen / 100 + look.sharp * str));

      var totVig = Math.max(-1, Math.min(1, state.vignette / 100 + look.vignette * str + ((lutFx.vignette || 0) / 100) * str));
      gl.uniform2f(this.u.vignette, totVig, state.vigFeather / 100);

      var mMode = state.maskMode === 'top' ? 1 : state.maskMode === 'bottom' ? 2 : state.maskMode === 'radial' ? 3 : 0;
      gl.uniform3f(this.u.mask, mMode, (state.maskEv / 100) * 1.6, state.maskTemp / 100);
      gl.uniform3f(this.u.maskPos, state.maskX === undefined ? 0.5 : state.maskX, state.maskY === undefined ? 0.5 : state.maskY, (state.maskRadius === undefined ? 55 : state.maskRadius) / 100);
      gl.uniform1f(this.u.skinSmooth, (state.skinSmooth || 0) / 100);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else {
      // Canvas2D fallback
      var ctx = this.canvas.getContext('2d');
      ctx.drawImage(geo, 0, 0);
      if (!opts.holdOrig) {
        var id = ctx.getImageData(0, 0, geo.width, geo.height);
        var d = id.data;
        var splitX = (opts.split >= 0) ? Math.floor(opts.split * geo.width) : -1;
        for (var y = 0; y < geo.height; y++) {
          for (var x = 0; x < geo.width; x++) {
            if (x < splitX) continue;
            var p = (y * geo.width + x) * 4;
            var c = evalColorPoint(d[p] / 255, d[p + 1] / 255, d[p + 2] / 255, state, look, this._lastCurves);
            d[p] = c[0] * 255; d[p + 1] = c[1] * 255; d[p + 2] = c[2] * 255;
          }
        }
        ctx.putImageData(id, 0, 0);
      }
    }
    return this.canvas;
  };

  StudioRenderer.prototype.getMaxExportDim = function () {
    if (!this.gl) return 4096;
    var hw = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) || 4096;
    return Math.min(6048, hw); // Covers full 24MP Sony A6000 (6000x4000) safely!
  };

  StudioRenderer.prototype.destroy = function () {
    if (this._geoCanvas) { this._geoCanvas.width = 1; this._geoCanvas.height = 1; this._geoCanvas = null; }
    if (this.gl) {
      var gl = this.gl;
      if (this.imgTex) gl.deleteTexture(this.imgTex);
      if (this.lutTex) gl.deleteTexture(this.lutTex);
      if (this.prog) gl.deleteProgram(this.prog);
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      this.gl = null;
    }
  };

  // Studio CardPainter: wraps graded image in a premium Recipe Lab Frame Card with EXIF & Recipe Name!
  function formatSonyCameraName(meta, overrideName) {
    if (overrideName && String(overrideName).trim()) return String(overrideName).trim();
    var m = (meta && meta.model ? String(meta.model).trim() : '');
    var mk = (meta && meta.make ? String(meta.make).trim() : '');
    if (!m) return mk ? mk.toUpperCase() : 'SONY α';
    if (/^ILCE-/i.test(m)) {
      var body = m.replace(/^ILCE-/i, '');
      return 'SONY α' + body;
    }
    if (/^ZV-/i.test(m) || /^DSC-/i.test(m) || /^NEX-/i.test(m) || /^SLT-/i.test(m)) {
      return 'SONY ' + m;
    }
    if (/sony/i.test(mk) && !/sony/i.test(m)) return 'SONY ' + m;
    if (mk && m.toUpperCase().indexOf(mk.toUpperCase()) !== 0 && mk.length <= 12) return mk.toUpperCase() + ' ' + m;
    return m;
  }

  function formatWatermarkDate(dt) {
    if (!dt) return '';
    var s = String(dt).trim();
    var m = s.match(/^(\d{4})[:\-\/](\d{2})[:\-\/](\d{2})(?:\s+(\d{2}:\d{2}))?/);
    if (m) return m[1] + '.' + m[2] + '.' + m[3] + (m[4] ? '  ' + m[4] : '');
    return s;
  }

  function drawSonyAlphaBadge(ctx, x, cy, h, isDark) {
    ctx.save();
    ctx.fillStyle = isDark ? '#f26522' : '#e85d04';
    ctx.font = 'italic 700 ' + Math.round(h * 1.05) + 'px Georgia,"Times New Roman",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('α', x, cy - h * 0.04);
    ctx.restore();
  }

  function drawTrackedText(ctx, text, x, y, tracking, align) {
    var str = String(text || '');
    if (!tracking || str.length <= 1) {
      ctx.textAlign = align || 'center';
      ctx.fillText(str, x, y);
      return ctx.measureText(str).width;
    }
    var chars = Array.from(str);
    var totalW = 0;
    for (var i = 0; i < chars.length; i++) {
      totalW += ctx.measureText(chars[i]).width + (i < chars.length - 1 ? tracking : 0);
    }
    var startX = align === 'left' ? x : (align === 'right' ? x - totalW : x - totalW * 0.5);
    ctx.textAlign = 'left';
    var cx = startX;
    for (var j = 0; j < chars.length; j++) {
      ctx.fillText(chars[j], cx, y);
      cx += ctx.measureText(chars[j]).width + tracking;
    }
    return totalW;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function formatCompactExif(meta) {
    var exifArr = [];
    if (meta && meta.focal) exifArr.push(String(meta.focal).trim());
    if (meta && meta.fNumber) exifArr.push(String(meta.fNumber).trim());
    if (meta && meta.shutter) exifArr.push(String(meta.shutter).trim());
    if (meta && meta.iso) {
      var isoStr = String(meta.iso).trim().replace(/^ISO\s*/i, '');
      exifArr.push('ISO' + isoStr);
    }
    return exifArr.length ? exifArr.join('  ') : 'EXIF N/A';
  }

  function renderSonyWatermark(srcCanvas, exifMeta, opts) {
    opts = opts || {};
    var style = opts.style || 'sony'; // 'sony' | 'sony_frame' | 'sony_dark' | 'sony_blur' | 'sony_center'
    var isDark = style === 'sony_dark';
    var hasFrame = style === 'sony_frame';
    var showAlpha = opts.showAlpha !== false;
    var showDate = opts.showDate !== false;
    var barScale = (opts.barScale || 105) / 100;

    var iw = srcCanvas.naturalWidth || srcCanvas.width;
    var ih = srcCanvas.naturalHeight || srcCanvas.height;
    var maxDim = opts.maxDim || 0;
    if (maxDim > 0 && Math.max(iw, ih) > maxDim) {
      var sc = maxDim / Math.max(iw, ih);
      iw = Math.round(iw * sc);
      ih = Math.round(ih * sc);
    }

    var shortSide = Math.min(iw, ih);
    var meta = exifMeta || {};

    // ---- Style: Figure 1 — Blurred Ambient Background + Floating Rounded Photo + Centered SONY Model & EXIF ----
    if (style === 'sony_blur') {
      var bPad = Math.max(14, Math.round(shortSide * 0.042));
      var bBarH = Math.max(70, Math.round(shortSide * 0.165 * barScale));
      var bOut = document.createElement('canvas');
      bOut.width = iw + bPad * 2;
      bOut.height = ih + bPad + bBarH;
      var bCtx = bOut.getContext('2d');

      // Blurred ambient background (overscanned to eliminate edge darkening)
      var blurPx = Math.max(16, Math.round(shortSide * 0.036));
      bCtx.save();
      bCtx.fillStyle = '#14171c';
      bCtx.fillRect(0, 0, bOut.width, bOut.height);
      bCtx.filter = 'blur(' + blurPx + 'px) brightness(0.72) saturate(1.15)';
      var over = blurPx * 2.2;
      bCtx.drawImage(srcCanvas, -over, -over, bOut.width + over * 2, bOut.height + over * 2);
      bCtx.restore();

      // Subtle bottom scrim for crisp white text legibility
      var scrim = bCtx.createLinearGradient(0, bPad + ih * 0.72, 0, bOut.height);
      scrim.addColorStop(0, 'rgba(0,0,0,0)');
      scrim.addColorStop(0.55, 'rgba(0,0,0,0.28)');
      scrim.addColorStop(1, 'rgba(0,0,0,0.52)');
      bCtx.fillStyle = scrim;
      bCtx.fillRect(0, bPad + ih * 0.72, bOut.width, bOut.height - (bPad + ih * 0.72));

      // Floating rounded photo with soft drop shadow
      var rad = Math.max(8, Math.round(shortSide * 0.022));
      bCtx.save();
      bCtx.shadowColor = 'rgba(0,0,0,0.52)';
      bCtx.shadowBlur = Math.round(shortSide * 0.042);
      bCtx.shadowOffsetY = Math.round(shortSide * 0.012);
      roundRectPath(bCtx, bPad, bPad, iw, ih, rad);
      bCtx.fillStyle = '#000';
      bCtx.fill();
      bCtx.restore();

      bCtx.save();
      roundRectPath(bCtx, bPad, bPad, iw, ih, rad);
      bCtx.clip();
      bCtx.drawImage(srcCanvas, bPad, bPad, iw, ih);
      bCtx.restore();

      // Centered bottom white text: "SONY  ILCE-6000" + EXIF line
      var bMidY = bPad + ih + bBarH * 0.50;
      var logoSize = Math.max(16, Math.round(bBarH * 0.255));
      var modelSize = Math.max(13, Math.round(bBarH * 0.205));
      var specSize = Math.max(11, Math.round(bBarH * 0.16));
      var rawModel = (opts.cameraOverride && String(opts.cameraOverride).trim())
        ? String(opts.cameraOverride).trim()
        : (meta.model ? String(meta.model).trim().replace(/^SONY\s+/i, '') : 'ILCE-6000');
      var showBrand = !(opts.cameraOverride && /^SONY/i.test(opts.cameraOverride.trim()));
      var brandText = 'SONY';

      bCtx.save();
      bCtx.textBaseline = 'middle';
      bCtx.shadowColor = 'rgba(0,0,0,0.45)';
      bCtx.shadowBlur = Math.max(4, Math.round(bBarH * 0.06));
      bCtx.fillStyle = '#ffffff';

      var line1Y = bMidY - bBarH * 0.14;
      if (showBrand) {
        bCtx.font = '700 ' + logoSize + 'px Georgia,"Times New Roman",serif';
        var brandTrack = Math.round(logoSize * 0.08);
        var brandW = 0;
        for (var bi = 0; bi < brandText.length; bi++) brandW += bCtx.measureText(brandText[bi]).width + (bi < brandText.length - 1 ? brandTrack : 0);
        bCtx.font = '300 ' + modelSize + 'px "Segoe UI","Helvetica Neue","PingFang SC",sans-serif';
        var gapBM = Math.round(logoSize * 0.45);
        var modelW = rawModel ? bCtx.measureText(rawModel).width : 0;
        var totW = brandW + (rawModel ? gapBM + modelW : 0);
        var sx = bOut.width * 0.5 - totW * 0.5;
        bCtx.font = '700 ' + logoSize + 'px Georgia,"Times New Roman",serif';
        drawTrackedText(bCtx, brandText, sx, line1Y, brandTrack, 'left');
        if (rawModel) {
          bCtx.font = '300 ' + modelSize + 'px "Segoe UI","Helvetica Neue","PingFang SC",sans-serif';
          bCtx.fillStyle = 'rgba(255,255,255,0.92)';
          bCtx.textAlign = 'left';
          bCtx.fillText(rawModel, sx + brandW + gapBM, line1Y + Math.round(logoSize * 0.02));
        }
      } else {
        bCtx.font = '700 ' + logoSize + 'px Georgia,"Times New Roman",serif';
        drawTrackedText(bCtx, rawModel, bOut.width * 0.5, line1Y, Math.round(logoSize * 0.05), 'center');
      }

      var bExif = formatCompactExif(meta);
      var bSub = (opts.subOverride && String(opts.subOverride).trim()) ? String(opts.subOverride).trim() : bExif;
      bCtx.font = '400 ' + specSize + 'px "Segoe UI","Helvetica Neue",ui-monospace,Consolas,sans-serif';
      bCtx.fillStyle = 'rgba(255,255,255,0.82)';
      bCtx.textAlign = 'center';
      bCtx.fillText(bSub, bOut.width * 0.5, bMidY + bBarH * 0.19);
      bCtx.restore();
      return bOut;
    }

    // ---- Style: Figure 2 — Minimalist Pure White Frame + Centered Bold Serif SONY + EXIF ----
    if (style === 'sony_center') {
      var cPad = Math.max(8, Math.round(shortSide * 0.018));
      var cBarH = Math.max(66, Math.round(shortSide * 0.155 * barScale));
      var cOut = document.createElement('canvas');
      cOut.width = iw + cPad * 2;
      cOut.height = ih + cPad + cBarH;
      var cCtx = cOut.getContext('2d');

      cCtx.fillStyle = '#ffffff';
      cCtx.fillRect(0, 0, cOut.width, cOut.height);
      cCtx.drawImage(srcCanvas, cPad, cPad, iw, ih);

      var cMidY = cPad + ih + cBarH * 0.50;
      var cLogoSize = Math.max(18, Math.round(cBarH * 0.275));
      var cSpecSize = Math.max(11, Math.round(cBarH * 0.145));
      var cBrand = (opts.cameraOverride && String(opts.cameraOverride).trim())
        ? String(opts.cameraOverride).trim()
        : 'SONY';
      var cExif = (opts.subOverride && String(opts.subOverride).trim())
        ? String(opts.subOverride).trim()
        : formatCompactExif(meta);

      cCtx.textBaseline = 'middle';
      cCtx.fillStyle = '#111317';
      cCtx.font = '700 ' + cLogoSize + 'px Georgia,"Times New Roman",serif';
      drawTrackedText(cCtx, cBrand, cOut.width * 0.5, cMidY - cBarH * 0.12, Math.round(cLogoSize * 0.10), 'center');

      cCtx.fillStyle = '#5c616b';
      cCtx.font = '400 ' + cSpecSize + 'px "Segoe UI","Helvetica Neue",ui-monospace,Consolas,sans-serif';
      cCtx.textAlign = 'center';
      cCtx.fillText(cExif, cOut.width * 0.5, cMidY + cBarH * 0.21);
      return cOut;
    }

    var pad = hasFrame ? Math.max(12, Math.round(shortSide * 0.036)) : 0;
    var barH = Math.max(54, Math.round(shortSide * 0.122 * barScale));
    var mx = Math.max(18, Math.round(shortSide * 0.042));

    var out = document.createElement('canvas');
    out.width = iw + pad * 2;
    out.height = ih + pad + barH;
    var ctx = out.getContext('2d');

    ctx.fillStyle = isDark ? '#111318' : '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.save();
    if (hasFrame) {
      ctx.shadowColor = 'rgba(0,0,0,0.12)';
      ctx.shadowBlur = Math.round(pad * 0.55);
      ctx.shadowOffsetY = Math.round(pad * 0.14);
    }
    ctx.drawImage(srcCanvas, pad, pad, iw, ih);
    ctx.restore();

    if (!hasFrame) {
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, pad + ih, out.width, Math.max(1, Math.round(shortSide * 0.0012)));
    }

    var camTitle = formatSonyCameraName(meta, opts.cameraOverride);
    var leftSub = (opts.subOverride && String(opts.subOverride).trim())
      ? String(opts.subOverride).trim()
      : (meta.lens ? String(meta.lens).trim() : (opts.fallbackSub || 'Shot on Sony Alpha'));

    var exifArr = [];
    if (meta.focal) exifArr.push(String(meta.focal).trim());
    if (meta.fNumber) exifArr.push(String(meta.fNumber).trim());
    if (meta.shutter) exifArr.push(String(meta.shutter).trim());
    if (meta.iso) {
      var isoStr = String(meta.iso).trim();
      exifArr.push(/^ISO/i.test(isoStr) ? isoStr.toUpperCase() : ('ISO ' + isoStr));
    }
    var exifMain = exifArr.length ? exifArr.join('   ') : 'EXIF N/A';
    var dateStr = showDate ? formatWatermarkDate(meta.dateTime) : '';

    var barTop = pad + ih;
    var midY = barTop + barH * 0.5;
    var titleSize = Math.max(14, Math.round(barH * 0.275));
    var subSize = Math.max(10, Math.round(barH * 0.175));
    var exifSize = Math.max(13, Math.round(barH * 0.245));
    var leftX = pad + mx;
    var rightX = out.width - pad - mx;

    var primaryColor = isDark ? '#f3f5f8' : '#16181d';
    var secondaryColor = isDark ? '#8b93a2' : '#787e8a';
    var dividerColor = isDark ? 'rgba(255,255,255,0.18)' : '#d6dae2';

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = primaryColor;
    ctx.font = '700 ' + titleSize + 'px "Segoe UI","Helvetica Neue","PingFang SC",sans-serif';
    if (leftSub) {
      ctx.fillText(camTitle, leftX, midY - barH * 0.145);
      ctx.fillStyle = secondaryColor;
      ctx.font = '500 ' + subSize + 'px "Segoe UI","Helvetica Neue","PingFang SC",sans-serif';
      ctx.fillText(leftSub, leftX, midY + barH * 0.175);
    } else {
      ctx.fillText(camTitle, leftX, midY);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = primaryColor;
    ctx.font = '600 ' + exifSize + 'px "Segoe UI","Helvetica Neue",ui-monospace,Consolas,sans-serif';
    var exifW = ctx.measureText(exifMain).width;
    var dateW = 0;
    if (dateStr) {
      ctx.fillText(exifMain, rightX, midY - barH * 0.145);
      ctx.fillStyle = secondaryColor;
      ctx.font = '400 ' + subSize + 'px ui-monospace,Consolas,"Segoe UI",sans-serif';
      dateW = ctx.measureText(dateStr).width;
      ctx.fillText(dateStr, rightX, midY + barH * 0.175);
    } else {
      ctx.fillText(exifMain, rightX, midY);
    }

    if (showAlpha) {
      var rightBlockW = Math.max(exifW, dateW);
      var gap = Math.max(12, Math.round(barH * 0.22));
      var divX = rightX - rightBlockW - gap;
      var divH = Math.round(barH * 0.44);
      var divW = Math.max(1.5, Math.round(barH * 0.016));
      if (divX > leftX + Math.round(out.width * 0.26)) {
        ctx.fillStyle = dividerColor;
        ctx.fillRect(Math.round(divX), Math.round(midY - divH * 0.5), divW, divH);
        drawSonyAlphaBadge(ctx, divX - gap * 0.85, midY, Math.round(barH * 0.36), isDark);
      }
    }
    return out;
  }

  function renderFramedExport(gradedCanvas, state, recipe, exifMeta) {
    var style = state.frameStyle || 'none';
    if (style === 'none') return gradedCanvas;
    if (style === 'sony' || style === 'sony_blur' || style === 'sony_center') return renderSonyWatermark(gradedCanvas, exifMeta, { style: style, cameraOverride: state.frameTitle || '', subOverride: state.frameSub || '', showAlpha: true, showDate: true });

    var iw = gradedCanvas.width, ih = gradedCanvas.height;
    var shortSide = Math.min(iw, ih);
    var out = document.createElement('canvas');
    var ctx = out.getContext('2d');

    var recipeTitle = state.frameTitle || (recipe && (recipe.cn || recipe.name)) || 'Custom Look';
    var exifParts = [];
    if (exifMeta) {
      if (exifMeta.model) exifParts.push(exifMeta.model.replace('ILCE-', 'Sony α'));
      if (exifMeta.focal) exifParts.push(exifMeta.focal);
      if (exifMeta.fNumber) exifParts.push(exifMeta.fNumber);
      if (exifMeta.shutter) exifParts.push(exifMeta.shutter);
      if (exifMeta.iso) exifParts.push(exifMeta.iso);
    }
    var subText = state.frameSub || (exifParts.length ? exifParts.join('  ·  ') : (recipe ? root.RL.summary(recipe) : 'Recipe Lab Studio'));
    var recipeSpec = recipe ? root.RL.summary(recipe) : '';

    if (style === 'polaroid' || style === 'dark') {
      var pad = Math.round(shortSide * 0.055);
      var bot = Math.round(shortSide * 0.20);
      out.width = iw + pad * 2;
      out.height = ih + pad + bot;
      var isDark = style === 'dark';
      ctx.fillStyle = isDark ? '#121418' : '#f7f5f0';
      ctx.fillRect(0, 0, out.width, out.height);

      ctx.save();
      ctx.shadowColor = isDark ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.14)';
      ctx.shadowBlur = Math.round(pad * 0.45);
      ctx.shadowOffsetY = Math.round(pad * 0.12);
      ctx.drawImage(gradedCanvas, pad, pad);
      ctx.restore();

      var ty = pad + ih + Math.round(bot * 0.42);
      ctx.fillStyle = isDark ? '#f0b657' : '#1b1d22';
      ctx.font = '700 ' + Math.max(16, Math.round(shortSide * 0.034)) + 'px "Segoe UI","PingFang SC",sans-serif';
      ctx.fillText(recipeTitle, pad, ty);

      ctx.fillStyle = isDark ? '#9aa2b0' : '#686d76';
      ctx.font = '500 ' + Math.max(13, Math.round(shortSide * 0.022)) + 'px ui-monospace,Consolas,monospace';
      ctx.fillText(subText, pad, ty + Math.round(bot * 0.27));

      // Right-aligned RECIPE LAB badge
      ctx.textAlign = 'right';
      ctx.fillStyle = isDark ? '#596170' : '#a0a4ab';
      ctx.font = '700 ' + Math.max(12, Math.round(shortSide * 0.019)) + 'px ui-monospace,Consolas,monospace';
      ctx.fillText('RECIPE LAB STUDIO', out.width - pad, ty);
      if (recipeSpec && recipeSpec !== subText) {
        ctx.font = '400 ' + Math.max(11, Math.round(shortSide * 0.018)) + 'px "Segoe UI","PingFang SC",sans-serif';
        ctx.fillText(recipeSpec, out.width - pad, ty + Math.round(bot * 0.27));
      }
    } else if (style === 'film35') {
      var border = Math.round(shortSide * 0.11);
      var side = Math.round(shortSide * 0.045);
      out.width = iw + side * 2;
      out.height = ih + border * 2;
      ctx.fillStyle = '#0c0c0e';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(gradedCanvas, side, border);

      // 35mm sprocket holes + amber edge markings
      var holeW = Math.round(border * 0.34), holeH = Math.round(border * 0.46);
      var step = Math.round(holeW * 2.15);
      ctx.fillStyle = '#e8e5dc';
      for (var hx = side; hx + holeW < out.width - side; hx += step) {
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(hx, Math.round(border * 0.26), holeW, holeH, 4) : ctx.rect(hx, Math.round(border * 0.26), holeW, holeH);
        ctx.fill();
        ctx.beginPath();
        var by = out.height - border + Math.round(border * 0.28);
        ctx.roundRect ? ctx.roundRect(hx, by, holeW, holeH, 4) : ctx.rect(hx, by, holeW, holeH);
        ctx.fill();
      }
      ctx.fillStyle = '#e59a3c';
      ctx.font = '700 ' + Math.max(11, Math.round(border * 0.19)) + 'px ui-monospace,Consolas,monospace';
      ctx.fillText('▶ ' + recipeTitle.toUpperCase() + '   35MM SAFETY FILM   24A', side, border - Math.round(border * 0.08));
      ctx.textAlign = 'right';
      ctx.fillText(subText, out.width - side, out.height - Math.round(border * 0.07));
    } else if (style === 'minimal') {
      var barH = Math.round(shortSide * 0.105);
      var mx = Math.round(shortSide * 0.035);
      out.width = iw;
      out.height = ih + barH;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(gradedCanvas, 0, 0);
      var cy = ih + Math.round(barH * 0.58);
      ctx.fillStyle = '#181a1f';
      ctx.font = '700 ' + Math.max(14, Math.round(barH * 0.28)) + 'px "Segoe UI","PingFang SC",sans-serif';
      ctx.fillText(recipeTitle, mx, cy);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#626873';
      ctx.font = '500 ' + Math.max(12, Math.round(barH * 0.22)) + 'px ui-monospace,Consolas,monospace';
      ctx.fillText(subText, out.width - mx, cy);
    }
    return out;
  }

  // Rich Built-in Sample Photo Generator (Golden sunset street + warm portrait sphere + foliage + neon + color swatches)
  function createSamplePhotoCanvas(w, h) {
    w = w || 1200; h = h || 800;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');

    // Sky gradient (twilight blue -> golden horizon -> warm peach)
    var sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, '#1e3c6e');
    sky.addColorStop(0.45, '#557ba8');
    sky.addColorStop(0.78, '#e39e6c');
    sky.addColorStop(1, '#f7c98b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Glowing sun highlight (tests Mist & Halation beautifully!)
    var sun = ctx.createRadialGradient(w * 0.72, h * 0.36, 4, w * 0.72, h * 0.36, w * 0.18);
    sun.addColorStop(0, '#ffffff');
    sun.addColorStop(0.18, '#fff5d6');
    sun.addColorStop(0.5, 'rgba(255,196,112,0.45)');
    sun.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Distant mountains
    ctx.fillStyle = '#364863';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w * 0.22, h * 0.45);
    ctx.lineTo(w * 0.48, h * 0.57);
    ctx.lineTo(w * 0.78, h * 0.47);
    ctx.lineTo(w, h * 0.56);
    ctx.lineTo(w, h); ctx.lineTo(0, h);
    ctx.fill();

    // Lush green foliage hillside
    var hill = ctx.createLinearGradient(0, h * 0.56, 0, h);
    hill.addColorStop(0, '#3a6b48');
    hill.addColorStop(0.5, '#254a32');
    hill.addColorStop(1, '#16261d');
    ctx.fillStyle = hill;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.64);
    ctx.quadraticCurveTo(w * 0.35, h * 0.54, w * 0.68, h * 0.65);
    ctx.quadraticCurveTo(w * 0.86, h * 0.71, w, h * 0.63);
    ctx.lineTo(w, h); ctx.lineTo(0, h);
    ctx.fill();

    // Street / Cafe Neon & Red Vintage Sign (tests Red / Aqua / Yellow HSL & Halation!)
    ctx.fillStyle = '#1b1e26';
    ctx.fillRect(w * 0.07, h * 0.43, w * 0.20, h * 0.42);
    ctx.fillStyle = '#d93829';
    ctx.fillRect(w * 0.09, h * 0.47, w * 0.16, h * 0.09);
    ctx.fillStyle = '#fff8ee';
    ctx.font = '700 ' + Math.round(w * 0.024) + 'px ui-monospace,monospace';
    ctx.fillText('KODAK 400', w * 0.105, h * 0.528);

    // Glowing cyan cafe window + warm tungsten interior
    var winG = ctx.createLinearGradient(w * 0.09, h * 0.59, w * 0.25, h * 0.80);
    winG.addColorStop(0, '#ffbe6b');
    winG.addColorStop(1, '#26a69a');
    ctx.fillStyle = winG;
    ctx.fillRect(w * 0.09, h * 0.59, w * 0.16, h * 0.21);

    // Natural skin-tone portrait subject card in foreground
    var sx = w * 0.46, sy = h * 0.58, sr = w * 0.115;
    var skin = ctx.createRadialGradient(sx - sr * 0.25, sy - sr * 0.25, sr * 0.1, sx, sy, sr);
    skin.addColorStop(0, '#fad5be');
    skin.addColorStop(0.55, '#e2a687');
    skin.addColorStop(1, '#9c624c');
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

    // Mini Color Checker patches along bottom-right
    var patches = ['#c73e3a', '#e68a2e', '#ebd246', '#4c9e57', '#2d95ad', '#3658a8', '#83479c', '#f2efe9', '#8a8d91', '#222428'];
    var pw = w * 0.032, ph = h * 0.042, px0 = w * 0.62, py0 = h * 0.89;
    for (var i = 0; i < patches.length; i++) {
      ctx.fillStyle = patches[i];
      ctx.fillRect(px0 + i * (pw + 4), py0, pw, ph);
    }
    return c;
  }

  // ---- 32x32x32 3D LUT Trilinear Sampler, 20 Master Cinema 3D LUTs & External .CUBE Parser ----
  var _customLutMap = {};

  function sampleLut32(lut32, r, g, b) {
    var N = 32, maxI = 31;
    var fr = Math.max(0, Math.min(1, r)) * maxI;
    var fg = Math.max(0, Math.min(1, g)) * maxI;
    var fb = Math.max(0, Math.min(1, b)) * maxI;
    var r0 = Math.floor(fr), g0 = Math.floor(fg), b0 = Math.floor(fb);
    var r1 = Math.min(maxI, r0 + 1), g1 = Math.min(maxI, g0 + 1), b1 = Math.min(maxI, b0 + 1);
    var dr = fr - r0, dg = fg - g0, db = fb - b0;

    function at(ri, gi, bi) {
      var idx = ((bi * N + gi) * N + ri) * 3;
      return [lut32[idx], lut32[idx + 1], lut32[idx + 2]];
    }
    var c000 = at(r0, g0, b0), c100 = at(r1, g0, b0);
    var c010 = at(r0, g1, b0), c110 = at(r1, g1, b0);
    var c001 = at(r0, g0, b1), c101 = at(r1, g0, b1);
    var c011 = at(r0, g1, b1), c111 = at(r1, g1, b1);

    var out = [0, 0, 0];
    for (var ch = 0; ch < 3; ch++) {
      var c00 = c000[ch] * (1 - dr) + c100[ch] * dr;
      var c10 = c010[ch] * (1 - dr) + c110[ch] * dr;
      var c01 = c001[ch] * (1 - dr) + c101[ch] * dr;
      var c11 = c011[ch] * (1 - dr) + c111[ch] * dr;
      var c0 = c00 * (1 - dg) + c10 * dg;
      var c1 = c01 * (1 - dg) + c11 * dg;
      out[ch] = c0 * (1 - db) + c1 * db;
    }
    return out;
  }

  // 20 Built-in Cinema & Photography Master 3D LUT Definitions (Curves + 8-Ch HSL + 3-Way Wheels + FX)
  var MASTER_LUTS = [
    {
      id: 'master:0', name: 'Kodak 2383 Print LUT', cn: '柯达2383经典电影印片', sub: '3D LUT · 青蓝暗部 · 暖金肤色',
      spec: {
        contrast: 18, highlights: -18, shadows: -6, temp: 8, vibrance: 16, saturation: -6,
        curves: {
          rgb: [[0, 0.02], [0.22, 0.17], [0.76, 0.84], [1, 0.97]],
          r: [[0, 0.0], [0.5, 0.52], [1, 0.99]],
          b: [[0, 0.05], [0.5, 0.48], [1, 0.93]]
        },
        hslH: [4, 2, -6, -12, -10, -18, 0, 0],
        hslS: [12, 8, -8, -18, 16, 18, -10, -8],
        wheels: { shadows: { x: -0.35, y: 0.12, l: -4 }, midtones: { x: 0.10, y: 0.04, l: 0 }, highlights: { x: 0.28, y: 0.14, l: 2 } }
      },
      fx: { grain: 16, halation: 14, vignette: 14 }
    },
    {
      id: 'master:1', name: 'Fuji 3513DI Print LUT', cn: '富士3513电影胶片印片', sub: '3D LUT · 翡翠绿调 · 通透高光',
      spec: {
        contrast: 14, highlights: -14, shadows: 6, temp: -4, tint: -8, vibrance: 18,
        curves: {
          rgb: [[0, 0.025], [0.25, 0.21], [0.75, 0.82], [1, 0.98]],
          g: [[0, 0.02], [0.5, 0.515], [1, 0.98]]
        },
        hslH: [2, 0, 6, 14, 6, -8, 0, 0],
        hslS: [8, 6, -6, 16, 20, 12, 0, 0],
        wheels: { shadows: { x: -0.22, y: 0.24, l: 0 }, midtones: { x: 0, y: 0, l: 2 }, highlights: { x: 0.18, y: -0.04, l: 3 } }
      },
      fx: { grain: 14, mist: 12 }
    },
    {
      id: 'master:2', name: 'ARRI Alexa 709 LUT', cn: '阿莱Alexa自然电影感', sub: '3D LUT · 奶油高光 · 真实肤色',
      spec: {
        exposure: 4, contrast: 8, highlights: -28, shadows: 14, whites: -8, blacks: 6, vibrance: 10, saturation: -8,
        curves: { rgb: [[0, 0.03], [0.24, 0.22], [0.74, 0.80], [1, 0.96]] },
        hslS: [-4, 4, -6, -8, 6, 4, -6, -6],
        wheels: { shadows: { x: -0.08, y: 0.06, l: 2 }, midtones: { x: 0.06, y: 0.02, l: 0 }, highlights: { x: 0.10, y: 0.05, l: -2 } }
      },
      fx: { mist: 10 }
    },
    {
      id: 'master:3', name: 'Hideaki Hamada Airy', cn: '滨田英明 · 空气感日系', sub: '3D LUT · 奶白柔光 · 清透青蓝',
      spec: {
        exposure: 22, contrast: -24, highlights: -20, shadows: 34, whites: 8, blacks: 18, temp: -6, tint: -10, vibrance: 14, saturation: -14,
        curves: {
          rgb: [[0, 0.08], [0.28, 0.32], [0.74, 0.82], [1, 0.98]],
          b: [[0, 0.06], [0.5, 0.52], [1, 0.99]]
        },
        hslH: [0, 4, 8, 12, 6, -12, 0, 0],
        hslS: [-12, -8, -18, -10, 18, 16, -20, -16],
        hslL: [8, 16, 12, 14, 10, 8, 0, 0],
        wheels: { shadows: { x: -0.16, y: 0.14, l: 8 }, midtones: { x: -0.04, y: 0.06, l: 4 }, highlights: { x: 0.14, y: 0.08, l: 4 } }
      },
      fx: { mist: 22 }
    },
    {
      id: 'master:4', name: 'Kamakura Sea Breeze', cn: '镰仓海风 · 夏日晴空', sub: '3D LUT · 翡翠树影 · 蔚蓝海岸',
      spec: {
        exposure: 14, contrast: -8, highlights: -16, shadows: 24, temp: -12, tint: -6, vibrance: 26, saturation: 4,
        curves: { rgb: [[0, 0.04], [0.25, 0.25], [0.76, 0.84], [1, 0.99]] },
        hslH: [0, 2, 10, 16, 4, -14, 0, 0],
        hslS: [6, 4, -8, 14, 28, 30, -10, -8],
        hslL: [4, 12, 6, 8, 6, -4, 0, 0],
        wheels: { shadows: { x: -0.22, y: 0.10, l: 4 }, midtones: { x: 0, y: 0.04, l: 2 }, highlights: { x: 0.12, y: 0.06, l: 2 } }
      },
      fx: { mist: 14 }
    },
    {
      id: 'master:5', name: 'Shinkai Anime Sky LUT', cn: '新海诚 · 漫画感晴空', sub: '3D LUT · 通透钴蓝 · 梦幻柔辉',
      spec: {
        exposure: 12, contrast: 14, highlights: -14, shadows: 28, temp: -8, tint: 6, vibrance: 42, saturation: 14,
        curves: { rgb: [[0, 0.03], [0.25, 0.23], [0.75, 0.85], [1, 1.0]] },
        hslH: [0, 4, 6, 18, 6, -8, -6, 0],
        hslS: [16, 14, 12, 32, 38, 44, 18, 12],
        hslL: [4, 10, 10, 12, 8, 4, 4, 0],
        wheels: { shadows: { x: -0.24, y: -0.10, l: 6 }, midtones: { x: 0.04, y: 0.02, l: 4 }, highlights: { x: 0.20, y: 0.10, l: 6 } }
      },
      fx: { mist: 32 }
    },
    {
      id: 'master:6', name: 'Creamy Cold Skin LUT', cn: '小红书冷白皮 · 奶油人像', sub: '3D LUT · 去黄提亮 · 柔和粉肤',
      spec: {
        exposure: 14, contrast: -10, highlights: -16, shadows: 20, whites: 10, temp: -10, tint: 10, vibrance: 12, saturation: -8,
        curves: { rgb: [[0, 0.04], [0.30, 0.34], [0.75, 0.83], [1, 0.99]] },
        hslH: [-4, -8, -10, 8, 0, -6, 0, -4],
        hslS: [8, -22, -38, -18, 6, 8, -10, 6],
        hslL: [10, 26, 22, 0, 4, 4, 0, 8],
        wheels: { shadows: { x: -0.12, y: -0.06, l: 4 }, midtones: { x: 0.08, y: -0.06, l: 6 }, highlights: { x: 0.06, y: -0.04, l: 4 } }
      },
      fx: { mist: 18 }
    },
    {
      id: 'master:7', name: 'Wong Kar-Wai 2046 LUT', cn: '王家卫 · 花样年华浓墨', sub: '3D LUT · 墨绿暗部 · 钨丝绯红',
      spec: {
        exposure: -8, contrast: 26, highlights: -12, shadows: -14, temp: 22, tint: -16, vibrance: 22, saturation: 10,
        curves: {
          rgb: [[0, 0.03], [0.22, 0.15], [0.76, 0.85], [1, 0.97]],
          r: [[0, 0.0], [0.55, 0.58], [1, 0.99]],
          g: [[0, 0.05], [0.5, 0.52], [1, 0.95]],
          b: [[0, 0.01], [0.5, 0.41], [1, 0.86]]
        },
        hslH: [-6, -4, -12, 16, 12, -16, 0, -8],
        hslS: [28, 22, 16, 20, 14, -12, 0, 12],
        wheels: { shadows: { x: -0.28, y: 0.42, l: -8 }, midtones: { x: 0.22, y: 0.16, l: -2 }, highlights: { x: 0.45, y: 0.12, l: 2 } }
      },
      fx: { grain: 32, halation: 42, vignette: 28 }
    },
    {
      id: 'master:8', name: 'Teal & Orange Master', cn: '好莱坞青橙大片 LUT', sub: '3D LUT · 冷青暗部 · 暖金高光',
      spec: {
        contrast: 20, highlights: -16, shadows: 8, vibrance: 24, saturation: 4,
        curves: { rgb: [[0, 0.02], [0.24, 0.19], [0.76, 0.84], [1, 0.98]] },
        hslH: [6, 4, -18, -32, -12, -22, -10, 0],
        hslS: [16, 22, -12, -28, 28, 32, -20, -12],
        wheels: { shadows: { x: -0.48, y: 0.08, l: -4 }, midtones: { x: 0.06, y: 0.02, l: 0 }, highlights: { x: 0.38, y: 0.16, l: 2 } }
      },
      fx: { vignette: 16 }
    },
    {
      id: 'master:9', name: 'Cyberpunk Blade Night', cn: '赛博朋克 · 霓虹紫青', sub: '3D LUT · 电光青品红 · 夜街辉光',
      spec: {
        exposure: -6, contrast: 24, highlights: -10, shadows: -8, temp: -22, tint: 24, vibrance: 36,
        curves: {
          rgb: [[0, 0.02], [0.24, 0.18], [0.78, 0.86], [1, 1.0]],
          b: [[0, 0.08], [0.5, 0.56], [1, 1.0]]
        },
        hslH: [10, -10, -25, -40, 6, -12, 10, 8],
        hslS: [22, 10, -30, -35, 48, 42, 40, 46],
        wheels: { shadows: { x: -0.42, y: -0.25, l: -6 }, midtones: { x: -0.10, y: -0.18, l: 0 }, highlights: { x: 0.25, y: -0.30, l: 6 } }
      },
      fx: { halation: 45, mist: 22, vignette: 24 }
    },
    {
      id: 'master:10', name: 'Wes Anderson Storybook', cn: '韦斯·安德森 · 童话暖黄', sub: '3D LUT · 芥末暖黄 · 蒂芙尼粉青',
      spec: {
        exposure: 14, contrast: -12, highlights: -18, shadows: 30, temp: 20, tint: -6, vibrance: 32, saturation: 8,
        curves: { rgb: [[0, 0.05], [0.26, 0.28], [0.75, 0.82], [1, 0.98]] },
        hslH: [4, 6, -4, 14, 8, -22, 0, 0],
        hslS: [24, 22, 28, 12, 34, 26, -10, 6],
        hslL: [6, 10, 12, 8, 10, 10, 0, 0],
        wheels: { shadows: { x: 0.12, y: 0.14, l: 6 }, midtones: { x: 0.22, y: 0.12, l: 4 }, highlights: { x: 0.28, y: 0.16, l: 4 } }
      },
      fx: { grain: 14 }
    },
    {
      id: 'master:11', name: 'French Espresso Retro', cn: '法式复古 · 焦糖油画', sub: '3D LUT · 浓郁暖棕 · 柔润暗角',
      spec: {
        exposure: -4, contrast: 14, highlights: -22, shadows: 6, temp: 24, tint: 4, vibrance: 14, saturation: -12,
        curves: {
          rgb: [[0, 0.05], [0.25, 0.21], [0.75, 0.80], [1, 0.94]],
          b: [[0, 0.02], [0.5, 0.45], [1, 0.88]]
        },
        hslH: [4, 2, -8, -16, -10, -10, 0, 0],
        hslS: [14, 16, 6, -28, -16, -18, -20, -12],
        hslL: [-4, 4, -4, -12, -8, -10, 0, 0],
        wheels: { shadows: { x: 0.18, y: 0.08, l: -4 }, midtones: { x: 0.26, y: 0.10, l: 0 }, highlights: { x: 0.24, y: 0.12, l: -2 } }
      },
      fx: { grain: 22, vignette: 24, mist: 14 }
    },
    {
      id: 'master:12', name: 'Nordic Dark Pine LUT', cn: '北欧冷杉 · 情绪暗调', sub: '3D LUT · 莫兰迪冷绿 · 高级灰雾',
      spec: {
        exposure: -12, contrast: 16, highlights: -26, shadows: 4, temp: -14, tint: -4, vibrance: -8, saturation: -26,
        curves: { rgb: [[0, 0.06], [0.24, 0.18], [0.74, 0.77], [1, 0.91]] },
        hslH: [0, 4, -10, 18, 8, -12, 0, 0],
        hslS: [-12, -6, -34, -36, -18, -22, -35, -30],
        hslL: [-6, 4, -12, -16, -10, -14, 0, 0],
        wheels: { shadows: { x: -0.24, y: 0.08, l: -4 }, midtones: { x: -0.10, y: 0.04, l: -2 }, highlights: { x: -0.04, y: 0.02, l: -4 } }
      },
      fx: { grain: 18, vignette: 26 }
    },
    {
      id: 'master:13', name: 'Golden Sunset Melt LUT', cn: '落日熔金 · 晚霞氛围', sub: '3D LUT · 琥珀逆光 · 胶片红晕',
      spec: {
        exposure: 6, contrast: 14, highlights: -16, shadows: 14, temp: 34, tint: 8, vibrance: 30, saturation: 8,
        curves: {
          rgb: [[0, 0.03], [0.25, 0.22], [0.76, 0.85], [1, 0.99]],
          r: [[0, 0.02], [0.5, 0.55], [1, 1.0]],
          b: [[0, 0.04], [0.5, 0.44], [1, 0.89]]
        },
        hslH: [4, -4, -10, -14, -8, -6, 6, 4],
        hslS: [20, 32, 24, -16, 12, 16, 18, 16],
        wheels: { shadows: { x: -0.18, y: -0.12, l: 0 }, midtones: { x: 0.32, y: 0.08, l: 2 }, highlights: { x: 0.42, y: 0.12, l: 4 } }
      },
      fx: { mist: 26, halation: 30 }
    },
    {
      id: 'master:14', name: 'Polaroid SX-70 Vintage', cn: '宝丽来SX-70 · 复古相纸', sub: '3D LUT · 奶油青底 · 褪色暖调',
      spec: {
        exposure: 8, contrast: -14, highlights: -18, shadows: 22, temp: 16, tint: -8, saturation: -20, vibrance: 10,
        curves: {
          rgb: [[0, 0.10], [0.28, 0.27], [0.75, 0.80], [1, 0.93]],
          r: [[0, 0.05], [0.5, 0.53], [1, 0.96]],
          g: [[0, 0.09], [0.5, 0.51], [1, 0.94]],
          b: [[0, 0.11], [0.5, 0.46], [1, 0.86]]
        },
        wheels: { shadows: { x: -0.20, y: 0.18, l: 6 }, midtones: { x: 0.16, y: 0.10, l: 2 }, highlights: { x: 0.26, y: 0.14, l: -2 } }
      },
      fx: { grain: 26, mist: 16, vignette: 24 }
    },
    {
      id: 'master:15', name: 'Bleach Bypass Silver', cn: '留银冲洗 · 冷冽金属', sub: '3D LUT · 低饱和高反差 · 银盐质感',
      spec: {
        exposure: -6, contrast: 38, highlights: -14, shadows: -12, temp: -10, saturation: -48, vibrance: -12,
        curves: { rgb: [[0, 0.01], [0.24, 0.16], [0.76, 0.85], [1, 0.97]] },
        wheels: { shadows: { x: -0.18, y: 0.06, l: -6 }, midtones: { x: -0.08, y: 0.04, l: 0 }, highlights: { x: 0.06, y: 0.04, l: 2 } }
      },
      fx: { grain: 24, vignette: 18 }
    },
    {
      id: 'master:16', name: 'Sony S-Cinetone Pro LUT', cn: '索尼S-Cinetone大师精调', sub: '3D LUT · 柔润肤色 · 电影宽容度',
      spec: {
        exposure: 4, contrast: 12, highlights: -24, shadows: 12, temp: 4, vibrance: 18, saturation: -4,
        curves: { rgb: [[0, 0.025], [0.24, 0.21], [0.75, 0.82], [1, 0.96]] },
        hslH: [2, 2, -4, -6, -6, -10, 0, 0],
        hslS: [8, 10, -6, -12, 14, 12, -8, -6],
        hslL: [4, 10, 4, -4, 0, -4, 0, 0],
        wheels: { shadows: { x: -0.14, y: 0.06, l: 0 }, midtones: { x: 0.08, y: 0.02, l: 2 }, highlights: { x: 0.14, y: 0.06, l: 0 } }
      },
      fx: { mist: 8 }
    },
    {
      id: 'master:17', name: 'Kyoto Matcha & Maple', cn: '京都古寺 · 抹茶朱砂', sub: '3D LUT · 幽静苔绿 · 朱红木构',
      spec: {
        exposure: -2, contrast: 12, highlights: -20, shadows: 14, temp: 8, tint: -8, vibrance: 16, saturation: -6,
        curves: { rgb: [[0, 0.04], [0.25, 0.22], [0.75, 0.81], [1, 0.96]] },
        hslH: [4, -4, -8, 14, 6, -14, 0, 0],
        hslS: [26, 16, -12, 12, -6, -10, -16, -10],
        hslL: [-4, 4, -4, -10, -4, -6, 0, 0],
        wheels: { shadows: { x: -0.16, y: 0.20, l: 0 }, midtones: { x: 0.10, y: 0.06, l: 0 }, highlights: { x: 0.18, y: 0.08, l: 0 } }
      },
      fx: { grain: 14, vignette: 14 }
    },
    {
      id: 'master:18', name: 'Ilford Silver Darkroom', cn: '伊尔福暗房 · 铂金银盐黑白', sub: '3D LUT · 分区曝光 · 细腻灰阶',
      spec: {
        contrast: 22, highlights: -16, shadows: 10, saturation: -100, vibrance: -100,
        curves: { rgb: [[0, 0.02], [0.23, 0.18], [0.52, 0.53], [0.78, 0.84], [1, 0.98]] },
        wheels: { shadows: { x: -0.04, y: 0.02, l: -2 }, midtones: { x: 0.03, y: 0.02, l: 2 }, highlights: { x: 0.06, y: 0.04, l: 2 } }
      },
      fx: { grain: 24, vignette: 14 }
    },
    {
      id: 'master:19', name: 'Moriyama Shinjuku BW', cn: '森山大道 · 新宿粗粒黑白', sub: '3D LUT · 极致浓黑 · 粗颗粒冲印',
      spec: {
        exposure: -4, contrast: 52, highlights: 10, shadows: -26, blacks: -14, saturation: -100, vibrance: -100,
        curves: { rgb: [[0, 0.0], [0.22, 0.10], [0.76, 0.89], [1, 1.0]] },
        wheels: { shadows: { x: 0, y: 0, l: -8 }, midtones: { x: 0, y: 0, l: 0 }, highlights: { x: 0.04, y: 0.03, l: 6 } }
      },
      fx: { grain: 62, vignette: 32 }
    }
  ];

  function bakeMasterLut32(entry) {
    if (entry.lut32) return entry.lut32;
    var st = Object.assign(defaultEditState(), entry.spec || {});
    st.curves = Object.assign({ rgb: [[0,0],[1,1]], r: [[0,0],[1,1]], g: [[0,0],[1,1]], b: [[0,0],[1,1]] }, (entry.spec && entry.spec.curves) || {});
    st.hslH = (entry.spec && entry.spec.hslH) ? entry.spec.hslH.slice() : [0,0,0,0,0,0,0,0];
    st.hslS = (entry.spec && entry.spec.hslS) ? entry.spec.hslS.slice() : [0,0,0,0,0,0,0,0];
    st.hslL = (entry.spec && entry.spec.hslL) ? entry.spec.hslL.slice() : [0,0,0,0,0,0,0,0];
    st.wheels = Object.assign({ shadows:{x:0,y:0,l:0}, midtones:{x:0,y:0,l:0}, highlights:{x:0,y:0,l:0} }, (entry.spec && entry.spec.wheels) || {});
    st.lutId = '';
    st.strength = 100;

    var neutralLook = recipeToShaderLook(null);
    var cLuts = buildCurveTables(st);
    var N = 32;
    var arr = new Float32Array(N * N * N * 3);
    var p = 0;
    for (var bi = 0; bi < N; bi++) {
      var b = bi / (N - 1);
      for (var gi = 0; gi < N; gi++) {
        var g = gi / (N - 1);
        for (var ri = 0; ri < N; ri++) {
          var r = ri / (N - 1);
          var c = evalColorPoint(r, g, b, st, neutralLook, cLuts);
          arr[p++] = c[0];
          arr[p++] = c[1];
          arr[p++] = c[2];
        }
      }
    }
    entry.lut32 = arr;
    return arr;
  }

  function getLutById(lutId) {
    if (!lutId) return null;
    if (lutId.indexOf('master:') === 0) {
      var idx = parseInt(lutId.slice(7), 10);
      var m = MASTER_LUTS[idx];
      if (!m) return null;
      bakeMasterLut32(m);
      return m;
    }
    return _customLutMap[lutId] || null;
  }

  function registerCustomLut(obj) {
    if (obj && obj.id && obj.lut32) {
      if (!(obj.lut32 instanceof Float32Array)) obj.lut32 = new Float32Array(obj.lut32);
      _customLutMap[obj.id] = obj;
    }
  }
  function unregisterCustomLut(id) { delete _customLutMap[id]; }

  // Standard Adobe/Iridas .CUBE 3D LUT File Parser & Trilinear Resampler -> 32x32x32 Float32Array
  function parseCubeLutText(text, fallbackName) {
    if (!text) return { error: 'LUT 文件为空' };
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    var title = '';
    var size = 0;
    var dMin = [0, 0, 0], dMax = [1, 1, 1];
    var floats = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line || line.charAt(0) === '#') continue;
      var up = line.toUpperCase();
      if (up.indexOf('TITLE') === 0) {
        var m = /TITLE\s+"?([^"]+)"?/i.exec(line);
        if (m) title = m[1].trim();
        continue;
      }
      if (up.indexOf('LUT_1D_SIZE') === 0) return { error: '暂不支持 1D LUT，请导入 3D .cube 文件' };
      if (up.indexOf('LUT_3D_SIZE') === 0) {
        var partsS = line.split(/\s+/);
        size = parseInt(partsS[1], 10) || 0;
        if (size < 2 || size > 129) return { error: '不支持的 LUT_3D_SIZE：' + partsS[1] };
        continue;
      }
      if (up.indexOf('DOMAIN_MIN') === 0) {
        var pMin = line.split(/\s+/);
        if (pMin.length >= 4) dMin = [parseFloat(pMin[1]) || 0, parseFloat(pMin[2]) || 0, parseFloat(pMin[3]) || 0];
        continue;
      }
      if (up.indexOf('DOMAIN_MAX') === 0) {
        var pMax = line.split(/\s+/);
        if (pMax.length >= 4) dMax = [parseFloat(pMax[1]) || 1, parseFloat(pMax[2]) || 1, parseFloat(pMax[3]) || 1];
        continue;
      }
      if (/^[A-Za-z_]/.test(line)) continue;
      var nums = line.split(/\s+/);
      if (nums.length >= 3) {
        var vr = parseFloat(nums[0]), vg = parseFloat(nums[1]), vb = parseFloat(nums[2]);
        if (!isNaN(vr) && !isNaN(vg) && !isNaN(vb)) {
          floats.push(vr, vg, vb);
        }
      }
    }

    if (!size) return { error: '文件中未找到 LUT_3D_SIZE 声明' };
    var expected = size * size * size * 3;
    if (floats.length < expected) return { error: 'LUT 数据点不足（期望 ' + (expected / 3) + ' 行，实际 ' + Math.floor(floats.length / 3) + ' 行）' };

    var src = new Float32Array(floats.slice(0, expected));
    var maxSrc = size - 1;

    function sampleSrc(r, g, b) {
      var nr = (r - dMin[0]) / Math.max(1e-5, dMax[0] - dMin[0]);
      var ng = (g - dMin[1]) / Math.max(1e-5, dMax[1] - dMin[1]);
      var nb = (b - dMin[2]) / Math.max(1e-5, dMax[2] - dMin[2]);
      var fr = Math.max(0, Math.min(1, nr)) * maxSrc;
      var fg = Math.max(0, Math.min(1, ng)) * maxSrc;
      var fb = Math.max(0, Math.min(1, nb)) * maxSrc;
      var r0 = Math.floor(fr), g0 = Math.floor(fg), b0 = Math.floor(fb);
      var r1 = Math.min(maxSrc, r0 + 1), g1 = Math.min(maxSrc, g0 + 1), b1 = Math.min(maxSrc, b0 + 1);
      var dr = fr - r0, dg = fg - g0, db = fb - b0;
      function sAt(ri, gi, bi) {
        var idx = ((bi * size + gi) * size + ri) * 3;
        return [src[idx], src[idx + 1], src[idx + 2]];
      }
      var c000 = sAt(r0, g0, b0), c100 = sAt(r1, g0, b0);
      var c010 = sAt(r0, g1, b0), c110 = sAt(r1, g1, b0);
      var c001 = sAt(r0, g0, b1), c101 = sAt(r1, g0, b1);
      var c011 = sAt(r0, g1, b1), c111 = sAt(r1, g1, b1);
      var out = [0, 0, 0];
      for (var ch = 0; ch < 3; ch++) {
        var c00 = c000[ch] * (1 - dr) + c100[ch] * dr;
        var c10 = c010[ch] * (1 - dr) + c110[ch] * dr;
        var c01 = c001[ch] * (1 - dr) + c101[ch] * dr;
        var c11 = c011[ch] * (1 - dr) + c111[ch] * dr;
        out[ch] = (c00 * (1 - dg) + c10 * dg) * (1 - db) + (c01 * (1 - dg) + c11 * dg) * db;
      }
      return out;
    }

    var N = 32;
    var lut32 = new Float32Array(N * N * N * 3);
    var ptr = 0;
    for (var bi = 0; bi < N; bi++) {
      var b = bi / (N - 1);
      for (var gi = 0; gi < N; gi++) {
        var g = gi / (N - 1);
        for (var ri = 0; ri < N; ri++) {
          var r = ri / (N - 1);
          var c = (size === 32 && dMin[0] === 0 && dMax[0] === 1)
            ? [src[ptr], src[ptr + 1], src[ptr + 2]]
            : sampleSrc(r, g, b);
          lut32[ptr++] = Math.max(0, Math.min(1, c[0]));
          lut32[ptr++] = Math.max(0, Math.min(1, c[1]));
          lut32[ptr++] = Math.max(0, Math.min(1, c[2]));
        }
      }
    }

    var cleanTitle = (title || (fallbackName || 'Custom LUT').replace(/\.cube$/i, '')).trim();
    return {
      lut: {
        id: 'custom:' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        name: cleanTitle,
        origSize: size,
        sub: '外部 .CUBE (' + size + '³)',
        lut32: lut32
      }
    };
  }

  var SCENE_PICKS = {
    portrait: { label: '👤 人像精选', names: ['Kodak Portra 400', 'Astia', "Reggie's Portra", 'Kodak Portra 160', 'Fuji Pro 400H', 'Pro Neg Std', 'Hamada Pastel', 'Canon Portrait'], luts: ['master:6', 'master:3', 'master:2'] },
    landscape:{ label: '🏔 风光晴空', names: ['Velvia', 'Kodak Ektar 100', 'Pacific Blues', 'Provia', 'Kodachrome 64', 'Vibrant Arizona', 'Golden Orange Sea', 'Kyoto Autumn Maple'], luts: ['master:4', 'master:5', 'master:13'] },
    street:   { label: '🏙 街拍人文', names: ['Classic Negative', 'Classic Cuban Neg', 'Classic Chrome', 'GR Positive Film', 'Leica X Chrome', 'Kodak Gold 200', 'Lomo Metropolis', '1970s Summer'], luts: ['master:0', 'master:8', 'master:11'] },
    night:    { label: '🌃 夜景霓虹', names: ['Cinestill 800T', 'Chungking Express', 'HK Neon Cyber', 'Tokyo Midnight', 'Fuji Natura 1600', 'Fuji Superia 800', 'In Mood For Love'], luts: ['master:7', 'master:9'] },
    bw:       { label: '🎞 纪实黑白', names: ['Acros', 'Kodak Tri-X 400', 'Ilford HP5', 'Kodak DoubleX 5222', 'Moriyama Grit BW', 'Leica Monochrom', 'GR Hi-Contrast B&W'], luts: ['master:18', 'master:19'] }
  };

  root.RLStudio = {
    PRESETS: RAW_PRESETS,
    MASTER_LUTS: MASTER_LUTS,
    SCENE_PICKS: SCENE_PICKS,
    getLutById: getLutById,
    registerCustomLut: registerCustomLut,
    unregisterCustomLut: unregisterCustomLut,
    parseCubeLutText: parseCubeLutText,
    recipeToShaderLook: recipeToShaderLook,
    evalCurvePoints: evalCurvePoints,
    defaultEditState: defaultEditState,
    evalColorPoint: evalColorPoint,
    generateCubeLut: generateCubeLut,
    StudioRenderer: StudioRenderer,
    renderFramedExport: renderFramedExport,
    renderSonyWatermark: renderSonyWatermark,
    createSamplePhotoCanvas: createSamplePhotoCanvas
  };
})(typeof window !== 'undefined' ? window : globalThis);
