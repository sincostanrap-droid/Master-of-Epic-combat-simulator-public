/* Worker-only catalog adapters. Hints guide proposal order, never displayed
 * numbers, admission of a completed build or the final ranking. */
(function(g) {
  'use strict';
  let items, byId, lookup, rules, numericPages, hints;
  const slots = EQUIPMENT_SLOTS.map(e => e.slot);
  const idOf = item => String(item.catalogId || item.id || '');
  const optionsFor = item => catalogEquipmentSlots(item);
  // Match legacy registrations without rewriting their stored IDs or pin keys.
  const buffId = row => row.catalogRuleId || (family(row) ? '' :
    (+row.clientBuffDefinitionId ? rulesByDefinition.get(+row.clientBuffDefinitionId) :
      rulesByName.get(techniqueRequirementName(row.name)))?.id || '');
  const petId = row => MOE_PET_PARTY.isPet(row) ? row.catalogInputs.petId : '';
  const family = row => row.catalogInputs?.petFamily || petId(row);
  const isFood = rule => rule?.category === '食べ物Buff';
  function initialize() {
    skillPrerequisiteIndex=null;
    activationGearIndex.clear();
    activationBuffIndex.clear();
    items = equipmentCatalogItems();
    byId = new Map(items.map(i => [idOf(i), i]));
    rules = new Map(REVIEWED_BUFF_CATALOG_PHASE1.map(r => [r.id,r]));
    rulesByDefinition=new Map([...rules.values()].filter(r=>r.wikiRow?.internalId).map(r=>[r.wikiRow.internalId,r]));
    rulesByName=new Map();
    for(const r of rules.values()){
      const key=techniqueRequirementName(r.name);
      if(!key)continue;
      if(!rulesByName.has(key))rulesByName.set(key,r);
      else if(!r.wikiRow?.internalId||rulesByName.get(key)?.wikiRow?.internalId!==r.wikiRow?.internalId)rulesByName.set(key,null);
    }
    numericPages = new Map(MOE_COMBAT_CATALOG_INDEX.entries.map(e => [e.key,e.page]));
    const ids = new Map();
    for (const b of buffCatalogItems()) {
      for (const value of [b.id,b.officialTechnicId,b.catalogId]) {
        if (value && !ids.has(String(value))) ids.set(String(value),b);
      }
    }
    lookup = key => ids.get(String(key || '')) || null;
    for(const item of items){
      if(!item.technicId || !item.equipBuff?.name || restricted(item)) continue;
      const key=techniqueRequirementName(item.equipBuff.name);
      if(!activationBuffIndex.has(key))activationBuffIndex.set(key,new Set());
      activationBuffIndex.get(key).add(+item.technicId);
    }
    hints = new Map();
  }
  function inventory() {
    const foods = [...rules.values()].filter(isFood).length;
    return {equipment:items.length, foods, techniques:rules.size-foods, pets:MOE_PET_BUFF_CATALOG.catalogs.length};
  }
  const boosts={
    "625":{"petExp":[0.20000004768371582,false]},"7956":{"petExp":[0.10000002384185791,false]},"8305":{"petExp":[0.10000002384185791,false]},"9151":{"petExp":[0.10000002384185791,false]},"9936":{"petExp":[0.10000002384185791,false]},"10049":{"petExp":[0.04999995231628418,false]},"10304":{"petExp":[0.10000002384185791,false]},"10469":{"petExp":[0.10000002384185791,false]},"10510":{"petExp":[0.10000002384185791,false]},"10678":{"petExp":[0.10000002384185791,false]},"10865":{"petExp":[0.10000002384185791,false]},"11323":{"petExp":[0.04999995231628418,false]},"11534":{"petExp":[0.10000002384185791,false]},"11653":{"petExp":[0.10000002384185791,false]},"11784":{"petExp":[0.10000002384185791,false]},"11966":{"petExp":[0.04999995231628418,false]},"12207":{"petExp":[0.10000002384185791,false]},"12338":{"petExp":[0.20000004768371582,false]},"12388":{"petExp":[0.20000004768371582,false]},"12455":{"element:火属性":[0.20000000298023224,true]},"12457":{"element:水属性":[0.20000000298023224,true]},"12460":{"element:水属性":[0.10000000149011612,true]},"12598":{"element:風属性":[0.20000000298023224,false]},"12609":{"element:火属性":[0.20000000298023224,true]},"12610":{"element:地属性":[0.20000000298023224,true]},"12612":{"petExp":[0.10000002384185791,false]},"12620":{"element:火属性":[0.10000000149011612,true]},"12719":{"element:火属性":[0.10000000149011612,true]},"12766":{"element:風属性":[0.20000000298023224,true]},"12772":{"element:水属性":[0.20000000298023224,true]},"13002":{"element:水属性":[0.10000000149011612,true]},"13041":{"petExp":[0.04999995231628418,true]},"13121":{"element:火属性":[0.10000000149011612,true]},"13172":{"element:風属性":[0.20000000298023224,true]},"13284":{"petExp":[0.20000004768371582,false]},"13354":{"element:火属性":[0.10000000149011612,true]},"13387":{"element:水属性":[0.10000000149011612,true]},"13390":{"petExp":[0.20000004768371582,false]},"13394":{"element:火属性":[0.10000000149011612,true]},"13481":{"element:風属性":[0.10000000149011612,true]},"13482":{"element:無属性":[0.15000000596046448,true]},"13485":{"petExp":[0.20000004768371582,false]},"13506":{"element:水属性":[0.10000000149011612,true]},"13614":{"element:火属性":[0.10000000149011612,true],"element:風属性":[0.10000000149011612,true]},"13616":{"petExp":[0.10000002384185791,false]},"13675":{"element:火属性":[0.10000000149011612,true]},"13682":{"element:地属性":[0.10000000149011612,true]},"13691":{"petExp":[0.04999995231628418,true]},"13692":{"petExp":[0.20000004768371582,false]},"13785":{"element:火属性":[0.10000000149011612,true],"element:水属性":[0.10000000149011612,true],"element:風属性":[0.10000000149011612,true],"element:地属性":[0.10000000149011612,true]},"13787":{"petExp":[0.10000002384185791,true]},"13827":{"element:無属性":[0.15000000596046448,true]},"13868":{"element:地属性":[0.10000000149011612,true]},"13880":{"element:火属性":[0.10000000149011612,true]},"13996":{"element:火属性":[0.10000000149011612,true],"element:水属性":[0.10000000149011612,true],"element:風属性":[0.10000000149011612,true],"element:地属性":[0.10000000149011612,true],"element:無属性":[0.10000000149011612,true]},"14072":{"element:無属性":[0.15000000596046448,true]},"14095":{"element:火属性":[0.10000000149011612,false],"element:水属性":[0.10000000149011612,false],"element:地属性":[0.10000000149011612,false],"element:風属性":[0.10000000149011612,false],"element:無属性":[0.10000000149011612,false]},"14140":{"element:水属性":[0.20000000298023224,true]},"14258":{"element:水属性":[0.20000000298023224,true]},"14298":{"element:火属性":[0.10000000149011612,true],"element:水属性":[0.10000000149011612,true],"element:地属性":[0.10000000149011612,true],"element:風属性":[0.10000000149011612,true],"element:無属性":[0.10000000149011612,true]},"14301":{"element:地属性":[0.10000000149011612,true]},"14311":{"element:風属性":[0.20000000298023224,true]},"14387":{"element:火属性":[0.10000000149011612,true],"element:水属性":[0.10000000149011612,true],"element:風属性":[0.10000000149011612,true],"element:地属性":[0.10000000149011612,true],"element:無属性":[0.10000000149011612,true]},"14393":{"element:火属性":[0.10000000149011612,true]},"14404":{"element:水属性":[0.10000000149011612,true]},"14484":{"element:無属性":[0.20000000298023224,true]},"14485":{"element:地属性":[0.15000000596046448,true]},"14581":{"element:風属性":[0.20000000298023224,true]},"14611":{"element:火属性":[0.10000000149011612,true],"element:水属性":[0.10000000149011612,true],"element:風属性":[0.10000000149011612,true],"element:地属性":[0.10000000149011612,true]},"14655":{"petExp":[0.20000004768371582,false]},"14656":{"petExp":[0.10000002384185791,true]},"14685":{"element:水属性":[0.20000000298023224,true]},"14693":{"element:火属性":[0.10000000149011612,true]},"14719":{"element:無属性":[0.10000000149011612,true]},"14725":{"element:無属性":[0.10000000149011612,true]},"14730":{"petExp":[0.10000002384185791,true]}
  };
  // Receivable as well as self-castable, unless the text explicitly bans self.
  // The last three have player tests / explicit party-affecting descriptions.
  const external=new Set([114,131,132,133,140,142,153,154,155,158,162,163,164,166,384,1538,3690,13825,10733,12936,13826,6590,10730]);
  const targetsAlliesText=/(?:自分|自身)(?:自身)?を含(?:む|めた)(?:周囲の)?(?:味方|仲間|PTメンバー|パーティ(?:ー)?メンバー)|(?:味方|仲間|PTメンバー|パーティ(?:ー)?メンバー)(?:全員|一人|1人)?(?:に(?:対して)?|を対象に|の(?:攻撃力|防御力|命中|回避|移動速度|魔力|耐性|身体能力|ステータス|最大HP|最大MP|最大ST)|を(?:強化|回復|保護|聖なる力で包|バーサーク状態に))/i;
  const partyBuffText=/(?:(?:PT|パーティ(?:ー)?)メンバー(?:とペット)?の(?:動体視力|呪文抵抗力|様々なステータス|クリティカル率|攻撃力)|パーティ(?:ー)?全員の移動速度を速める|味方(?:単体)?の(?:武器の攻撃力|AC・抵抗)|周囲の味方を勇気付け|対象を中心とした周囲の魔力が増加)/i;
  const selfOnlyText=/(?:自分|自身|術者|使用者)(?:自身)?(?:に|が受ける)?(?:のみ|だけ)(?:に)?(?:効果|有効|適用)|(?:効果|対象)(?:は|：)(?:自分|自身|術者|使用者)(?:自身)?(?:のみ|だけ)/;
  let rulesByDefinition,rulesByName;
  const ruleFor=row=>rules.get(row.catalogRuleId)||rulesByDefinition?.get(+row.clientBuffDefinitionId)||
    rulesByName?.get(techniqueRequirementName(row.name));
  // A player recipient does not mean that the user can target themself.
  // "味方" alone does not forbid self-targeting, e.g. Infinity Force.
  const otherOnlyText=/(?:自分|自身|術者|使用者)(?:自身)?以外|(?:自分|自身|術者|使用者)(?:自身)?(?:に|を対象に)(?:は)?(?:使用|付与|対象指定)(?:すること)?(?:が)?(?:でき(?:ない|ません)|不可)|(?:自分|自身)(?:自身)?を対象に(?:できない|できません)|(?:自分|自身)には効果(?:が)?(?:ない|なし)|(?:術者|使用者|自分|自身)を除(?:く|い)|(?:他者|他人)(?:に)?のみ/;
  function otherOnly(rule){
    return [rule?.wikiRow?.info,rule?.wikiRow?.definition?.description,rule?.description].some(text=>otherOnlyText.test(text||''));
  }
  function supportAvailable(rule){
    const w=rule?.wikiRow,id=w?.internalId;
    const texts=[w?.info,w?.definition?.description,rule?.description];
    if(texts.some(text=>selfOnlyText.test(text||'')))return false;
    return otherOnly(rule)||external.has(id)||!!MOE_BUFF_NUMERIC_REGISTRATION.areaChild?.[id]||
      [509,511,513].includes(id)||texts.some(text=>targetsAlliesText.test(text||'')||partyBuffText.test(text||''));
  }
  function recipientRole(s,rule,row){
    if(otherOnly(rule)||row?.catalogInputs?.receivedEffect)return 'external';
    if(s.tech==='own')return 'self';
    return supportAvailable(rule)?'external':'self';
  }
  function isOwn(s,rule){
    return !otherOnly(rule) && (s.tech==='own' || (s.tech==='mixed'||s.strictActivation) && !supportAvailable(rule));
  }
  const npcEquipmentIds=new Set([
    548,557,558,559,589,927,928,931,933,1087,1088,1090,1091,1185,1186,1187,
    1188,1189,1210,1302,1489,1490,1841,1842,1843,2092,2956,2957,2961,4582,4591,4593,
    4616,4618,4619,4621,4623,4624,4679,4706,4707,4708,4709,4710,4809,4818,4824,4831,
    4841,4842,4843,4844,4873,4981,4982,5119,5229,5230,5231,5232,5233,5234,5235,5236,
    5237,5238,5239,5240,5241,5242,5243,5244,5245,5246,5247,5248,5249,5250,5251,5252,
    5253,5254,5255,5256,5257,5258,5259,5260,5275,5276,5333,5539,6020,7001,7222,7223,
    7224,7225,7226,7230,7284,7285,7286,7287,7288,7289,7290,7291,7292,7293,7294,7295,
    7296,7297,7298,7299,7300,7301,7302,7303,7304,7305,7306,7307,7308,7309,7310,7312,
    7313,7314,7315,7316,7317,7318,7319,7320,7321,7322,7323,7324,7325,7326,7327,7328,
    7329,7330,7331,7332,7333,7334,7335,7336,7337,7338,7339,7346,7347,7348,7349,7350,
    7351,7352,7353,7354,7355,7356,7357,7358,7359,7360,7361,7362,7363,7364,7365,7366,
    7367,7368,7369,7370,7371,7372,7373,7374,7375,7376,7377,7378,7379,7380,7381,7382,
    7383,7384,7385,7386,7387,7388,7389,7390,7391,7392,7393,7394,7395,7396,7397,7398,
    7399,7400,7401,7402,7403,7404,7405,7416,7417,7418,7419,7420,7421,7422,7423,7424,
    7426,8334,10327,10328,10329,12878,13147,13148,13149,13150,13151,13152,13153,13154,13155,13156,
    13157,13158,13159,13160,13161,13162,13163,13164,13165,13166,13167,13168,13169,13170,13171,13173,
    13199,13200,13201,13202,13203,13204,13205,13206,13207,13208,13209,13210,13211,13212,13213,13214,
    13215,13216,13217,13218,13219,13220,13221,13222,13224,13248,13249,13250,13255,13264,13409,14287,
    14288,14289,14290,14291,14294,14295,15070,15327,16564,17305,17306,17307,17310,17312,17313,17314,
    17315,17316,17317,17318,17319,17320,17321,20543,22860,22861,22866,23172,
  ]);
  const supplementalIds=new Map([
    ["wiki-shrine-knight-helm",23024],
    ["wiki-shrine-knight-armor",23025],
    ["wiki-shrine-knight-armguards",23027],
    ["wiki-shrine-knight-greaves",23026],
    ["wiki-shrine-knight-caliga",23028],
    ["wiki-shrine-knight-shoulderguards",23029],
    ["wiki-shrine-knight-legguards",23030],
    ["official-weapon-campaign-20261013-jugi",23520],
    ["wiki-ammo-arrow-1",1285],
    ["wiki-ammo-arrow-2",1394],
    ["wiki-ammo-arrow-3",4678],
    ["wiki-ammo-arrow-4",1407],
    ["wiki-ammo-arrow-5",1406],
    ["wiki-ammo-arrow-6",8935],
    ["wiki-ammo-arrow-7",1408],
    ["wiki-ammo-arrow-8",1189],
    ["wiki-ammo-arrow-9",1405],
    ["wiki-ammo-arrow-10",1399],
    ["wiki-ammo-arrow-11",1404],
    ["wiki-ammo-arrow-12",1396],
    ["wiki-ammo-arrow-13",5382],
    ["wiki-ammo-arrow-14",10987],
    ["wiki-ammo-arrow-15",1403],
    ["wiki-ammo-arrow-16",1402],
    ["wiki-ammo-arrow-17",8936],
    ["wiki-ammo-arrow-18",4863],
    ["wiki-ammo-arrow-19",5119],
    ["wiki-ammo-arrow-20",22309],
    ["wiki-ammo-bullet-1",1487],
    ["wiki-ammo-bullet-2",4083],
    ["wiki-ammo-bullet-3",8691],
    ["wiki-ammo-bullet-4",1489],
    ["wiki-ammo-bullet-5",1490],
    ["wiki-ammo-bullet-6",1488],
    ["wiki-ammo-bullet-7",22648],
    ["wiki-ammo-bullet-8",10986],
    ["wiki-ammo-bullet-9",22310],
    ["wiki-ammo-bullet-10",4862],
    ["wiki-ammo-metal-arrow-2",1397],
    ["wiki-ammo-metal-arrow-3",1393],
    ["wiki-ammo-metal-arrow-4",1401],
    ["wiki-ammo-metal-arrow-5",1400],
    ["wiki-ammo-metal-arrow-6",1398],
    ["wiki-ammo-metal-arrow-7",5381],
    ["wiki-ammo-metal-arrow-8",1395]
  ]);
  const produced=expandIds(
    '282-287,289-290,292-297,299-300,302-307,309-310,312-317,319-320,322-327,329-330,332-337,339-340,342-347,349-350,352-357,359-360,362-367,369-370,372-377,379-380,382-387,389-390,392-397' + ',' +
    '399-400,402-407,409-410,412-417,419-420,422-427,429-430,432-437,439-440,442-447,449-450,452-457,459-460,462-467,469-470,472-477,479-480,482-487,489-490,492-497,499-501,506-507,512-513' + ',' +
    '518-519,524-525,530-531,536-537,542,566,571-572,577-578,583,590-595,601-602,605,607-612,614-615,617-622,624-625,627-632,634-635,637-643,645,648-652,663-667,674-676' + ',' +
    '683-687,690-692,707-708,711-713,721-762,770-783,789-818,824-833,841-882,890-903,1050-1051,1054-1055,1070-1071,1073-1075,1077,1081-1082,1123,1393-1408,1488,1794,1797,1800,2027' + ',' +
    '2463,2470,2475,2543-2544,2888,2890-2891,2906-2907,2909-2919,2922-2923,2929,2935-2936,2938,2953,2976-2977,2994-3014,3016-3021,3074-3113,3188,3191,3245-3252,3910-3922,3932-3951,3966-3970' + ',' +
    '4068-4076,4083-4087,4100-4102,4105,4126-4135,4583-4585,4590,4641,4649-4664,4669,4777,4793,4856,4870,4872,4918-4919,4924,5019-5034,5103,5117-5118,5195-5196,5287-5291,5381-5382' + ',' +
    '5389-5393,5990-5994,6732-6742,6784,6792-6793,6806,6966-6968,6986-6993,6996,7006-7014,7016-7024,7026-7034,7052-7055,7058-7060,7063-7066,7069-7071,7085-7086,7089,7109,7119-7126,7130-7131,7133-7140,7150-7151' + ',' +
    '7156-7163,7218,7222-7226,7230-7232,7284-7310,7312-7339,7346-7405,7416-7424,7426,7428,7430,7526,7544,7552,7598-7599,7707-7708,7712,7757-7763,7765,7784-7833,7843,7852-7863,7865-7870' + ',' +
    '7892-7897,7921-7936,7938-7939,7949-7953,7962,7966,8098-8104,8132,8171,8175-8176,8233,8262-8263,8285,8332,8490-8503,8580,8673-8674,8680-8681,8691,8693-8773,8786,8817-8840,8842' + ',' +
    '8897,8901-8903,8925,8927-8930,8935-8936,8958,8980,8984,9032,9034-9035,9038-9040,9043-9057,9096-9103,9115,9186-9212,9352-9353,9356-9390,9399-9406,9484-9486,9519,9522,9605,9633-9640' + ',' +
    '9651-9658,10090,10102-10103,10175,10274-10277,10283,10287-10288,10302-10303,10330-10331,10540-10541,10545,10549,10559,10831-10834,10841,10956-10987,11047-11049,11071-11075,11295-11298,11304-11305,11314,11316,11559-11565' + ',' +
    '11669,11712,11720,11729,11731,11775-11778,12212-12213,12215-12222,12245,12438-12445,12559-12563,12605-12625,12630-12634,12731,12823,12901,12918-12924,12929,13147-13149,13152-13158,13160-13171,13174-13185,13187-13189' + ',' +
    '13192-13201,13203-13209,13211-13222,13225-13236,13238-13244,13247,13254,13260,13318-13320,13446,13468,13478-13479,13718-13719,13725,14005,14007-14008,14010,14034,14467,14690-14693,14716,14845,15021-15022' + ',' +
    '15031,15082-15083,15165-15166,15186-15187,15210,15236,15241-15244,15258,15487,15490-15491,15496-15501,15528-15530,15539-15540,15548,15574,15585-15592,15594-15595,15657-15658,15726-15727,15739,16101-16103,16177,16269-16270' + ',' +
    '16716-16717,17089,17092-17093,17133-17142,17162-17163,17590,17604-17611,17992,18136-18137,18271,18304-18305,18355,18412,18417,18583,18597,18734,18876,18988-18990,19060,19096,19198-19206,19208-19210' + ',' +
    '19296,19397-19398,19674,19678,19728,19875,20183,20372,20467-20468,20569,20572,20625,20649-20650,20661-20664,20827,20836,20943,21058,21069-21071,21129-21137,21173,21189,21226-21227' + ',' +
    '21471,22016,22038,22156,22248,22301-22310,22312-22313,22383,22958,22980-22981,23071,23101,23182,23285-23286,23376-23377,23462-23463,23493');
  const dropped=expandIds(
    '282,284,292,302,312,327,342,352,372,382,402,412,422,432,442,452,462,501,507,513,519,525,537' + ',' +
    '543-547,552,554-555,560,565-566,572,578,585,587-589,592,595,602,607,627,642,646-652,674-676,685-687,690-692,708,712,789-793,841-847' + ',' +
    '904-910,1004,1010,1032-1035,1043-1044,1047,1049-1051,1054-1055,1083-1086,1129,1180,1206,1211,1213,1215-1224,1234-1243,1247-1256,1258-1265,1282-1283,1292-1300,1394,1399,1402-1403' + ',' +
    '1405-1408,1523,1525,1794,1797,1799,2027,2095-2098,2543-2544,2546,2803-2807,2809-2810,2875,2911,2918,2922-2923,2942,2947,2953-2954,2962-2965,2973-2974,2976-2977,2984' + ',' +
    '2986,2992,2994-2999,3008-3011,3074,3090,3098,3106,3245-3248,3383,3450-3453,3562-3563,3818,3821,3910-3922,3989,4059,4065-4067,4069,4078-4079,4095,4106,4615' + ',' +
    '4620,4678,4705,4736-4738,4768,4770-4772,4778-4792,4821,4823,4825-4828,4830,4836,4840,4851-4852,4868-4870,4880-4881,4891,4900,4915,4920,4929,4959-4964,5046' + ',' +
    '5098-5101,5116-5117,5171-5176,5198-5202,5292-5296,5907,6793,7015,7025,7056-7057,7061-7062,7067-7068,7072-7073,7080-7082,7085-7086,7093-7094,7135-7136,7171,7228,7694,7834-7835,7847,7929' + ',' +
    '8030,8032-8041,8056,8129,8156-8157,8167,8348,8559,8662,8787-8788,8817,8970-8973,9001,9105,9144,9146,9154-9156,9170-9176,9179,9285-9286,9288,9295,9397' + ',' +
    '9457,9512,9514,9603,9641-9642,9647,10096,10098-10101,10152-10154,10172,10300-10301,10316,10352,10535-10539,10543,10550,10560,10573,10734-10735,10737,10827-10830,10836,10849-10850' + ',' +
    '10855,11014,11288,11299,11365,11369-11370,11439-11440,11454,11514,11599,11726-11727,11731,11779,11819,11821,11823-11827,11854-11859,11864,11937-11939,11989,12238,12451,12509-12512' + ',' +
    '12600-12601,12629,12717-12721,12774,12895,12904,12925,12927-12928,12930-12931,12935-12936,13096,13138,13285,13411,13523-13524,14013-14018,14064-14065,14405,14414,14632,14706,14708,14710' + ',' +
    '14735-14742,14754,14759-14763,15018,15101-15103,15212-15214,15236,15245,15280,15433,15441,15613-15616,15673,15717,15775,15787,15789,15814,15840,15947,15958,16032,16037' + ',' +
    '16057,16063-16068,16270,16279,16609,16629,16725,16750,16771,16793,16795,17081-17084,17086,17194,17281,17285,17328,17583,17593,17686,17700,17778,18136-18137' + ',' +
    '18176,18305-18307,18609,18611,18644,18696-18697,18725,18919,18942,18944-18946,18949,18954,19013,19056,19064,19381,19564,19566,19577,19714,19797,19811,19859' + ',' +
    '20062,20265,20268,20353,20617,21028,21202,21206,21224,21244,21255,21353,21364,21407,21787-21789,22016,22043,22073,22258,22441,22839,22867,23222');
  function expandIds(text){
    const values=new Set();
    for(const token of text.split(',')){
      const [first,last=first]=token.split('-').map(Number);
      for(let i=first;i<=last;i++)values.add(i);
    }
    return values;
  }
  // A positive recipe or drop record identifies a possible source only.
  // Unlisted items remain eligible with the unrestricted selector.
  function itemNumber(item){return Number(item.officialId)||supplementalIds.get(idOf(item));}
  function route(item){
    const id=itemNumber(item);
    return (produced.has(id)?1:0)|(dropped.has(id)?2:0);
  }
  function priceBook(s){
    const prices=new Map();
    if(s.goldLimit==null)return prices;
    const identifiers=new Map(), names=new Map();
    const norm=t=>String(t).normalize('NFKC').replace(/\s/g,'').toLowerCase();
    for(const i of items){
      const id=idOf(i),n=itemNumber(i),k=norm(i.name);
      identifiers.set(id,id);
      if(n)identifiers.set(String(n),id);
      names.set(k,names.has(k)?null:id);
    }
    for(const [i,line] of String(s.priceList||'').split(/\r?\n/).entries()){
      const t=line.trim();
      if(!t||t.startsWith('#'))continue;
      const m=t.match(/^(.+?)(?:\t+|[,，]| +)\s*(\d+(?:,\d{3})*)$/);
      const key=m?.[1].trim(), id=m && (identifiers.get(key)||names.get(norm(key)));
      const price=m?Number(m[2].replace(/,/g,'')):NaN;
      if(!id||!Number.isSafeInteger(price)||price<0)throw Error('価格表 '+(i+1)+'行目：装備IDまたは一意な装備名と金額を指定してください。');
      if(prices.has(id)&&prices.get(id)!==price)throw Error('価格表 '+(i+1)+'行目：同じ装備に異なる価格があります。');
      prices.set(id,price);
    }
    return prices;
  }
  function restricted(item){
    const id=Number(item?.officialId||String(item?.catalogId||'').match(/^official-\w+-(\d+)$/)?.[1]);
    // User-confirmed unavailable; keep normal catalog data intact.
    if(id===8161||item?.catalogPreviewOnly===true)return true;
    if(npcEquipmentIds.has(id)||npcEquipmentIds.has(supplementalIds.get(item?.catalogId)))return true;
    if((id>=18335&&id<=18347)||(id>=21820&&id<=21824)||(id>=21853&&id<=22014))return true;
    const text=((item?.name||'')+' '+(item?.info||item?.description||'')).normalize('NFKC').replace(/\s/g,'');
    return !!item?.npcOnly || /フューチャーノア|青の廟堂内でのみ|NPC専用|NPC用装備|モンスター専用|プレイヤー装備不可|^▲/i.test(text);
  }
  function boostId(r){
    return +r.clientBuffDefinitionId || (r.catalogRuleId==='mastery-bre'?625:rules.get(r.catalogRuleId)?.wikiRow?.internalId);
  }

  const activeBoostRow=row=>row?.enabled&&!row.excluded&&!row._suppressedByGroup;
  const elementCodes=new Map(Object.entries(MOE_EQUIPMENT_BUFF_NUMERICS.elementNames)
    .map(([code,name])=>['element:'+name+'属性',Number(code)]));
  const nativeElementCache=[new Map(),new Map()];
  function nativeElementBonuses(id,world) {
    const cache=nativeElementCache[world];
    if (!cache.has(id)) cache.set(id,MOE_EQUIPMENT_BUFF_NUMERICS.collect([{clientBuffDefinitionId:id}],world).elements);
    return cache.get(id);
  }
  function elementBoostPercents(rows,m,s) {
    const world=s.world===1?1:0, seen=new Set();
    const values={2:0,3:0,4:0,5:0,6:0,...m.weaponElementPercents};
    function add(code,value){if(Number.isFinite(value))values[code]=Math.fround(values[code]+value);}
    for (const row of rows) {
      if (!activeBoostRow(row)) continue;
      const id=boostId(row);
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      const reviewed=boosts[id], handled=new Set();
      for (const [key,[fraction,preOnly]] of Object.entries(reviewed||{})) {
        const code=elementCodes.get(key);
        if (!code) continue;
        handled.add(code);
        if (!preOnly || world===0) add(code,fraction*100);
      }
      if (id) for (const [key,value] of Object.entries(nativeElementBonuses(id,world))) {
        const code=Number(key);
        if (!Object.hasOwn(values,code) || handled.has(code)) continue;
        handled.add(code);
        add(code,value*100);
      }
      for (const effect of row.extraEffects||[]) {
        if (effect.key!=='elementDamagePct') continue;
        const code=elementCodes.get('element:'+effect.name);
        if (code && !handled.has(code)) add(code,Number(effect.value));
      }
    }
    return values;
  }
  function boostStats(rows,m,s,elements=elementBoostPercents(rows,m,s)){
    const stats={},seen=new Set();
    let owner=1,pet=1+(s.petLove ? 0.2:0)+(s.petDX?1:0);
    const temporary=(s.petSand?1.1:1)*(s.petAll?1.5:1);
    for(const [key,code] of elementCodes)stats[key]=elements[code];
    for(const row of rows){
      if(!activeBoostRow(row))continue;
      const id=boostId(row),entry=boosts[id]?.petExp;
      if(!entry||seen.has(id))continue;
      seen.add(id);
      const [v,pre]=entry;
      if(pre&&s.world===1)continue;
      if(id===10049||id===12338)pet=Math.fround(pet+v);
      else owner=Math.fround(owner*(1+v));
    }
    stats.petOwner=owner;stats.petDirect=pet;stats.petTemporary=temporary;
    stats.petRaw=Math.fround(owner*pet*temporary);
    stats.petExp=Math.min(20,stats.petRaw);
    return stats;
  }
  function choices() {
    const out=[];
    for (const item of items) for (const slot of optionsFor(item))
      if(!restricted(item))out.push(['c:'+idOf(item)+':'+slots.indexOf(slot),item.name,slot,'item:'+idOf(item)]);
    for (const rule of rules.values()) {
      if (!restricted(rule) && !restricted(rule.wikiRow) && !rule.wikiRow?.isAttack && rule.wikiTimeStatus?.kind!=='instant')
        out.push(['rule:'+rule.id,rule.name,isFood(rule)?'食べ物':'技・魔法']);
    }
    for (const pet of MOE_PET_BUFF_CATALOG.catalogs) out.push(['pet:'+pet.id,pet.name+'　'+pet.mode,'ペット']);
    return out;
  }
  function toRow(item, settings, slot) {
    const grade = settings.quality === 'HG_MG' ? 'HG_MG' : 'raw';
    const row={...catalogEquipmentToRow(item, grade, settings.enhancement || 0, slot, lookup), enabled:true};
    const mithril=MOE_EQUIPMENT_BUFF_NUMERICS;
    const element=mithril.normalizeElement(settings.mithrilElement);
    if (element && item.category==='weapon' && mithril.mithrilWeapon(row)) row.mithrilElement=element;
    return row;
  }
  function groupKeys(row) {
    return [...new Set([buffGroupName(row), ...activeBuffGroupTags(row)].filter(Boolean).map(k => k.toLowerCase()))];
  }
  const extra = {hp:'HP',mp:'MP',st:'ST',weight:'MaxWeight',ac:'AC',hit:'Hit',avoid:'Avoid',delay:'AttackDelay',cast:'MagicDelay',
    fire:'FireRes',water:'WaterRes',wind:'WindRes',earth:'EarthRes',neutral:'NeutralRes'};
  // Use only structured additions and reviewed, fixed effects; do not infer
  // a speed from flavor text, motion replacements, or unknown percentages.
  const reviewedSwim=new Map([[11373,30],[9454,20],[6595,80],[10677,10],[13340,20],
    [13010,20],[12562,20],[6896,80],[7150,10],[7839,50],[9660,20],
    [9453,20],[8640,30],[13191,30],[14073,50],[12523,65],[9961,20]]);
  const movementRecords=new Map(MOE_EQUIPMENT_BUFF_NUMERICS.records.map(r=>[r.id,r]));
  const castMoveEffects=new Map([[449,[1.18,false]]]);
  for(const record of MOE_EQUIPMENT_BUFF_NUMERICS.records) {
    const {id}=record;
    const e=record.effects.find(x=>x.kind===91&&!x.selector&&!x.qualifier&&!x.other10&&!x.other18&&x.value>0&&!(x.flags&0x1000));
    if(e)castMoveEffects.set(id,[e.value,(e.flags&0x300)===0x100]);
  }
  function swimBody(row) {
    return (row.extraEffects||[]).reduce((n,e)=>n+(e.key==='custom'&&e.name==='泳ぎ速度'&&
      e.note==='装備本体の未対応追加ステータス'&&Number.isFinite(+e.value)?+e.value:0),0);
  }
  function movementBuff(row,world=0) {
    const id=boostId(row), cast=castMoveEffects.get(id);
    const swim=(row.catalogNumeric?.values||[]).find(e=>!e.estimated&&e.scope==='本体'&&e.id.startsWith(id+':')&&
      e.name.startsWith('泳ぎ速度能力への加算')&&Number.isFinite(e.value));
    const equipment=movementRecords.get(id);
    const presentOnly=equipment?.effects.some(e=>(e.flags&0x300)===0x100) ||
      /War\s*Ageでは効果が(?:無|な)い/i.test(row.note||'');
    return {swimSpeed:world===1&&presentOnly?0:(swim?.value??reviewedSwim.get(id)??0),
      castFactor:cast && !(cast[1]&&world===1)?cast[0]:1};
  }
  // Actual in-game display scale, not distance per second. Regular underwater
  // and near-sea test points (skill 0 and 100) are separate map assumptions.
  const swimFactor=(skill,map)=> (map==='nearSea'?.60:.20)+.004*Math.max(0,Math.min(100,Number(skill)||0));
  // The saved ordinary player stat table caps selector 72 at 500 total,
  // including the default 100. This is not a cap of 500 on final speed.
  const swimBonusLimit=bonus=>Math.max(-100,Math.min(400,bonus));
  function scaledMovement(movement,factor,world=0) {
    const api=MOE_EQUIPMENT_BUFF_NUMERICS;
    return api.limitMovement(api.standardMovement({...movement.values,
      speed:Math.fround(movement.values.speed*factor)},movement.rates),world);
  }
  function waterSpeed(movement,skill,addition,map,world=0) {
    const ratio=Math.fround((100+swimBonusLimit(addition))*Math.fround(.01));
    return scaledMovement({...movement,values:{...movement.values,
      speed:Math.fround(movement.values.speed*swimFactor(skill,map))}},ratio,world);
  }
  function movementStats(equipment,rows,skills,world,swimMap,movement) {
    let swimSpeed=0,cast=1;
    for(const row of equipment)if(row.enabled!==false&&!row.excluded)swimSpeed+=swimBody(row);
    const seen=new Set();
    for(const row of rows)if(activeBoostRow(row)){
      if(row.catalogRuleId==='mastery-sea'&&!seen.has('mastery-sea')){
        seen.add('mastery-sea');
        swimSpeed+=17;
      }
      const id=boostId(row);
      if(!id||seen.has(id))continue;
      seen.add(id);
      const m=movementBuff(row,world);
      swimSpeed+=m.swimSpeed;
      cast=Math.fround(cast*Math.fround(m.castFactor));
    }
    const k=Math.max(0,Math.min(214748.3647,Number(skills['集中力'])||0));
    const factor=MOE_COMBAT_CASTING_NUMERICS.movement(k,Math.min(3,cast)).factor;
    return {swimSpeed:waterSpeed(movement,skills['水泳'],swimSpeed,swimMap,world),swimBonus:swimBonusLimit(swimSpeed),swimBonusRaw:swimSpeed,castMoveSpeed:scaledMovement(movement,factor,world)};
  }
  function values(row, isBuff, world=0) {
    const out = {};
    const put = (key, value) => {if (Number.isFinite(+value) && +value) out[key]=+value;};
    put('attack',isBuff ? row.flatAttack : row.attack);
    put('magic',isBuff ? row.flatMagic : row.magic);
    put('speed',isBuff ? row.flatSpeed : row.speed);
    const m=isBuff?movementBuff(row,world):null;
    put('swimSpeed',m?m.swimSpeed:swimBody(row));
    if(m)put('castMoveBoost',Math.log(m.castFactor));
    put('crit',row.extraCritRatePct);
    if (+row.clientBuffDefinitionId===14698) put('magicToHit',10);
    put('power:キック',row.extraKickAttack);put('power:牙',row.extraFangAttack);
    put('accuracy:キック',row.extraKickHit);put('accuracy:牙',row.extraFangHit);
    put('reduction',row.extraDamageReducePct);
    for (const [key,suffix] of Object.entries(extra)) {
      put(key,row['extra'+suffix]);
      put(key+'Pct',row['extra'+suffix+'Pct']);
    }
    for (const k of ['attackPct','magicPct','speedPct','convMagicRate','convMagicSpeedRate','convSpeedRate','convDrunkRate','dmgPct']) put(k,row[k]);
    if (+row.special>1) put(row.specialTarget?'special:'+normalizeTargetRaceKey(row.specialTarget):'special',+row.special-1);
    if (hasForcedEvasionValue(row.forcedEvasion)) out.forced=+row.forcedEvasion;
    for (const e of row.extraEffects || []) {
      if (e.key === 'skillPlus' && e.name) put('skill:'+e.name,e.value);
      if (e.key==='custom' && e.name?.endsWith('固定威力用技能')) put('power:'+e.name.slice(0,-7),e.value);
      if (e.key==='custom' && e.name?.endsWith('命中用技能')) put('accuracy:'+e.name.slice(0,-5),e.value);
      if (e.key==='custom' && e.name==='魔法与ダメージ' && e.unit==='%') put('magicDamage',e.value);
      if (e.key==='elementDamagePct') put('element:'+e.name,e.value);
      if (+row.clientBuffDefinitionId===11584 && e.name==='回避から移動速度への変換率' && e.unit==='%') put('convAvoidSpeedRate',e.value);
    }
    return out;
  }
  function buffHint(row,world=0) {
    const effects=values(row,true,world);
    for (const effect of attackDelayBSourcesFromResolvedState({composite:[row]})) {
      const key='shorten:'+effect.skill;
      effects[key]=Math.max(effects[key]||0,effect.percent);
    }
    return {effects,groups:groupKeys(row),cost:row.slot===false?0:1};
  }
  function equipmentHint(row,s={}) {
    const body = values(row,false);
    const innate=MOE_TECHNIQUE_DAMAGE.weaponSpecial(row,'');
    if (innate?.selected && innate.supported) body['innate:'+innate.target]=.2;
    const b = row.equipBuffEnabled ? equipmentBuffToCompositeRow(row) : null;
    const hint = b?.enabled ? buffHint(MOE_EQUIPMENT_BUFF_NUMERICS.periodRow(b,s.period,s.world),s.world) : null;
    const bonus = hint && (compositeHasEffect(b) || Object.keys(hint.effects).length) ? hint : null;
    return {body,bonus,hard:optimizerEquipmentConflictKeys(row)};
  }
  function getHint(item) {
    const key=idOf(item);
    if (!hints.has(key)) hints.set(key,equipmentHint(toRow(item,{},item.slot)));
    return hints.get(key);
  }
  // This is a performance cache only. A mismatched, missing or unreadable
  // index falls back to building hints from the current bundled catalog.
  function revision() {
    let sum=2166136261;
    const update=value=>{
      const text=JSON.stringify(value);
      for (let i=0;i<text.length;i++) sum=Math.imul(sum^text.charCodeAt(i),16777619);
    };
    update(items.map(r=>[idOf(r),r.slot,r.armorClass,r.technicId,r.addStatuses,r.extraStats,r.equipBuff,r.buffRefs]));
    update(buffCatalogItems());
    for (const k of OPTIMIZER_RUNTIME_DATA_KEYS) if (k!=='MOE_SKILL_SIM_KNOWLEDGE') update(g[k]??null);
    return 'v13-'+(sum>>>0);
  }
  // Each row stores a body ID, then only the optional bonus ID and conflicts.
  // Keep item order: identical stats do not make two items interchangeable.
  function hintTable() {
    const ids = new Map(), values = [];
    function intern(value) {
      const key = JSON.stringify(value);
      if (!ids.has(key)) {
        ids.set(key, values.length);
        values.push(value);
      }
      return ids.get(key);
    }
    return {intern, values};
  }
  function buildIndex() {
    const bodies = hintTable(), bonuses = hintTable();
    const entries = items.map(item => {
      const {body, bonus, hard} = getHint(item);
      const row = [bodies.intern(body)];
      if (bonus || hard.length) row.push(bonus ? bonuses.intern(bonus) : null);
      if (hard.length) row.push(hard);
      return row;
    });
    return {revision:revision(), bodies:bodies.values, bonuses:bonuses.values, entries};
  }
  function useIndex(data) {
    if (data?.revision !== revision()) return false;
    const {bodies, bonuses, entries} = data;
    const stats = v => v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(Number.isFinite);
    const tags = v => Array.isArray(v) && v.every(tag => typeof tag === 'string');
    const validId = (id, table) => Number.isInteger(id) && id >= 0 && id < table.length;
    if (!Array.isArray(entries) || entries.length !== items.length ||
        !Array.isArray(bodies) || !bodies.every(stats) ||
        !Array.isArray(bonuses) || !bonuses.every(b => stats(b?.effects) && tags(b.groups) && (b.cost===0 || b.cost===1))) return false;
    const next = new Map();
    for (let i=0; i<items.length; i++) {
      const row = entries[i];
      if (!Array.isArray(row) || row.length > 3) return false;
      const [base, extra=null, hard=[]] = row;
      if (!validId(base, bodies) || (extra !== null && !validId(extra, bonuses)) || !tags(hard)) return false;
      next.set(idOf(items[i]), {body:bodies[base], bonus:extra===null ? null : bonuses[extra], hard});
    }
    // Never replace a usable cache with an incomplete one.
    hints = next;
    return true;
  }
  function skillOK(requirements, skills) {
    return (requirements || []).every(r => {
      const name=r.name || r.skill, have=+skills[name] || 0;
      return have >= +(r.required ?? r.min ?? 0) && (r.max == null || have <= +r.max);
    });
  }
  function loadoutRequirements(requirements,slot,countArmorClass){
    const armor=/^(?:防具|装飾):/.test(typeof slot==='number'?slots[slot]||'':slot||'');
    return (requirements||[]).filter(r=>!(armor&&!countArmorClass&&(r.name||r.skill)==='着こなし'));
  }
  // Budget counts native/base skill, not bonuses on the casting gear.
  // Intersect per-skill requirements; a skill shared by five techniques is paid once.
  function skillPlan(st,s,gear,units) {
    const skills=st.skillSim.skills, cap=st.skillSim.cap || 850;
    const countArmorClass=s.objectives?.includes('ac')||s.conditions?.some(c=>c.key==='ac');
    const initial=new Map(Object.entries(skills).filter(([,n])=>n>0)
      .map(([skill,n])=>[skill,{min:Math.round(n*10),max:1000,sources:[]}]));
    const shared=[], choices=[], unknown=new Set(), externalNames=new Set(), castAdjustments=[];
    const normalize=name=>techniqueRequirementName(name).replace(/隱/g,'隠');
    const mastery=globalThis.MOE_MASTERY_CATALOG;
    const library=globalThis.MOE_WIKI_PLAYER_CATALOG;
    const byName=()=> skillPrerequisiteIndex ||= new Map(
      [...(library?.rows||[]),...(library?.attacks||[]),...Array.from(rules.values(),r=>r.wikiRow).filter(Boolean)]
        .map(row=>[normalize(row.name),row]));
    const gate=(requirements,source,tier=0)=>requirements.map(r=>({
      skill:r.skill || r.name, min:Math.max(tier,+(r.min ?? r.required ?? 0)),
      max:r.max,source
    })).filter(r=>r.min>0||r.max!=null);
    function add(key,terms=[]) {
      if(terms.includes(key))return [[]];
      const prereq=mastery?.techniqueRequirements?.[key];
      if(!prereq)return [[]];
      return prereq.alternatives.flatMap(variant=>{
        let plans=[[]];
        for(const term of variant){
          const name=normalize(term.name);
          let rows, more=[[]];
          if(term.code){
            const m=mastery.records.find(x=>x.code===term.code);
            const first=m?.tiers?.reduce((n,t)=>Math.min(n,t.min),Infinity);
            if(!m?.requirements.length || !Number.isFinite(first)){unknown.add(term.name);continue;}
            rows=gate(m.requirements,term.name,first);
          }else{
            const tech=byName().get(name)||byName().get(name+'マスタリー');
            if(!tech?.requirements?.length){unknown.add(term.name);continue;}
            rows=gate(tech.requirements,term.name);
            more=add(name,[...terms,key]);
          }
          plans=plans.flatMap(plan=>more.map(extra=>[...plan,...rows,...extra]));
        }
        return plans;
      });
    }
    const take=variants=>variants.length===1?shared.push(...variants[0]):choices.push(variants);
    const action=s.skillPlanAction;
    if(action&&action!=='attack'){
      const attack=MOE_TECHNIQUE_DAMAGE.skillEligibility(action,skills);
      shared.push(...gate(attack.requirements.filter(r=>!r.optional),attack.name));
      take(add(normalize(attack.name)));
    }
    function withCastGear(u){
      if(u?.actualSetup){
        for(const e of u.actualSetup)
          shared.push(...gate(loadoutRequirements(e.skillRequirements,e.slot,false),e.name+'（発動時）'));
        return;
      }
      if(!u?.setupGear?.length) return;
      const choices=u.setupSetSlots?.length?u.setupSetSlots.map(slot=>u.setupGear.filter(item=>item.slot===slot)):[u.setupGear];
      for(const options of choices)if(options.length)
        take(options.map(item=>gate(loadoutRequirements(item.requirements,item.slot,false),item.name+'（発動時）')));
    }
    if(s.castPlanRule?.wikiRow) {
      const rule=s.castPlanRule;
      shared.push(...gate(rule.wikiRow.requirements||[],rule.name));
      if(s.castGear?.setupGear){
        if(!s.castGear.requires||!setupRequirementsMet(s.castGear,gear))withCastGear(s.castGear);
      }else take(add(normalize(rule.name)));
    }
    for(const e of gear)if(e?.skillRequirements?.length)shared.push(...gate(loadoutRequirements(e.skillRequirements,e.slot,countArmorClass),e.name));
    for(const u of units){
      if(u.castRole!=='external' && !u.rows.some(r=>otherOnly(ruleFor(r))))withCastGear(u);
      if(u.kind!=='tech'){u.rows.forEach(r=>externalNames.add(r.name));continue;}
      for(const row of u.rows){
        const rule=ruleFor(row), wiki=rule?.wikiRow;
        if ((u.castRole||recipientRole(s,rule,row))==='external'){
          externalNames.add(row.name);continue;
        }
        if(!wiki?.requirements?.length){unknown.add(row.name);continue;}
        if(wiki.internalId!==14487)shared.push(...gate(wiki.requirements,row.name));
        if (!equipmentGrant(wiki,wiki.internalId || +row.clientBuffDefinitionId)) take(add(normalize(wiki.name)));
        if((+row.clientBuffDefinitionId||wiki.internalId)===2429)
          shared.push({skill:'生命力',min:70,source:row.name});
        const cast=row.catalogNumeric?.activationSkill;
        const scaleSkill=cast?.name || rule.skillLabel || wiki.requirements[0]?.skill;
        const base=cast?.base ?? (cast!==null && /skill/i.test(rule.inputKind||'') ? row.catalogInputs?.skill : undefined);
        if(scaleSkill && Number.isFinite(base) && base>0) {
          const native=Math.min(100,base);
          const effective=Number.isFinite(cast?.value)?Math.max(base,cast.value):base;
          shared.push({skill:scaleSkill,min:native,source:row.name+'（発動時の素スキル）'});
          if(effective>native && Object.hasOwn(skills,scaleSkill))
            castAdjustments.push({name:row.name,skill:scaleSkill,native,effective,bonus:effective-native});
        }
      }
    }
    function merge(plan,rows){
      for(const {skill,min,max,source} of rows){
        if(!skill || !Object.hasOwn(skills,skill)){unknown.add(skill||source);continue;}
        const prev=plan.get(skill)||{min:0,max:1000,sources:[]};
        plan.set(skill,{min:Math.max(prev.min,Math.ceil(min*10-1e-8)),
          max:Math.min(prev.max,max==null?1000:Math.floor(max*10+1e-8)),
          sources:prev.sources.includes(source)?prev.sources:[...prev.sources,source]});
      }
      return plan;
    }
    const base=merge(initial,shared);
    let best;
    function solve(plan,i){
      if(i<choices.length){for(const variant of choices[i])solve(merge(new Map(plan),variant),i+1);return;}
      const total=[...plan.values()].reduce((sum,v)=>sum+v.min,0);
      const conflicts=[...plan].filter(([,v])=>v.min>v.max).map(([skill,v])=>({skill,min:v.min/10,max:v.max/10}));
      if(best&&(best.conflicts.length<conflicts.length||
          (best.conflicts.length===conflicts.length && best.total<=total)))return;
      best={plan,total,conflicts};
    }
    solve(base,0);
    const entries=[...best.plan].map(([skill,v])=>({skill,value:v.min/10,current:skills[skill]||0,sources:v.sources}));
    return {entries,total:best.total/10,cap,excess:Math.max(0,Math.round((best.total-cap*10)))/10,
      conflicts:best.conflicts,unknown:[...unknown],external:[...externalNames],castAdjustments};
  }
  let skillPrerequisiteIndex;
  function equipmentPool(st,s,policy,progress) {
    const pool=slots.map(()=>[]), locked=new Map(), excluded=new Set(), registered=new Set();
    const skills=st.skillSim.skills;
    const countArmorClass=s.objectives?.includes('ac')||s.conditions?.some(c=>c.key==='ac');
    const saved=normalizeEquipmentRows(st.equipment);
    const banned=new Set(s.excluded || []);
    const pins=new Set((s.pins||[]).map(p=>p.key));
    const fixedIds=new Set(Object.keys(policy).filter(k=>policy[k]==='fixed'));
    const enforce = s.equipment === 'all';
    const prices=priceBook(s);
    const allowance=({craft:1,drop:2,either:3})[s.availability]||0;
    const original=slots.map(slot=>saved.findIndex(e=>e.enabled && e.slot===slot && equipmentCandidateHasData(e)));
    // A cast may temporarily use a different weapon or a slot that cannot
    // change for combat. All other slots share the combat candidate list.
    const staging=pool.map((list,i)=>s.planCasts && (s.changeLimit===0 || s.weapon && i<2) ? [] : list);
    s.originalGear=original.map(i=>i<0?null:{name:saved[i].name});
    for (const row of saved) if (row.optimizerExcluded && row.catalogId) excluded.add(String(row.catalogId));
    function add(row,item,slot,origin,index,lock) {
      const i=slots.indexOf(slot), id=String(row?.catalogId || (item && idOf(item)) || '');
      const alias='c:'+id+':'+i;
      const key=origin==='saved'?'e:'+index+':'+i+':'+encodeURIComponent(id || row.name || ''):alias;
      const fixed=lock || pins.has(key) || (id && pins.has(alias)) || (enforce && fixedIds.has(id) && slot===item?.slot);
      function reject(reason) {
        if (fixed) throw Error('固定装備「'+(row?.name || item?.name || slot)+'」を使用できません。'+reason);
      }
      if (restricted(item)||restricted(row)) return reject('特殊用途の装備です。');
      if (s.world!==1 && s.techniqueAction && s.offense &&
          (id==='official-defense-23608' || +row?.equipBuffTechnicId===14828))
        return reject('スーパー ザブ装備中は使用できる技が限られます。');
      if (i<0) return reject('不明な部位です。');
      if (row?.optimizerExcluded || excluded.has(id) || (enforce && policy[id]==='excluded') || banned.has(key) || (id && banned.has('item:'+id))) return reject('除外指定があります。');
      if(!row&&allowance&&!(route(item)&allowance))return reject('入手経路の条件外です。');
      if(!row&&s.goldLimit!=null&&(!prices.has(id)||prices.get(id)>s.goldLimit))
        return reject(prices.has(id)?'購入予算を超えます。':'価格表にない装備です。');
      if (item && s.gender && item.equipGender && item.equipGender!=='ALL' && item.equipGender!==s.gender) return reject('性別条件を確認してください。');
      const req = loadoutRequirements(row ? (row.weaponReq?.some(r=>r.required) ? row.weaponReq : row.armorRequirements) : item.requirements || item.weaponReq,slot,countArmorClass);
      if (s.requireSkills && !skillOK(req,skills)) return reject('スキルが不足しています。');
      const isWeapon = i<2 && (row ? weaponRowHasCalcData(row) : item.category==='weapon');
      const weaponSkills = !isWeapon ? [] : row ? optimizerWeaponSkillNames(row) :
        (item.weaponReq || []).map(r=>r.name).filter(n=>OPTIMIZER_MAIN_WEAPON_SKILLS.includes(n));
      const setupOnly=s.weapon && isWeapon && !weaponSkills.includes(s.weapon);
      if(setupOnly && (fixed||!s.planCasts))return reject('武器種が一致しません。');
      const weaponInfo = row || item;
      const hint = row ? equipmentHint(row,s) : (s.world===1 && s.movementGoal || MOE_EQUIPMENT_BUFF_NUMERICS.hasPeriod(item.technicId))
        ? equipmentHint(toRow(item,s,slots[i]),s) : getHint(item);
      const base = {...hint.body};
      const mithril=MOE_EQUIPMENT_BUFF_NUMERICS;
      const element=mithril.normalizeElement(row ? row.mithrilElement : s.mithrilElement);
      if (element && isWeapon && mithril.mithrilWeapon(row || item)) {
        const key='element:'+mithril.elementNames[Math.floor(element/10)]+'属性';
        base[key]=(base[key]||0)+2*(element%10);
      }
      const boost=boosts[row?equipmentEffectId(row):item.technicId];
      if(boost)for(const [k,[v,pre]] of Object.entries(boost)){
        if(k!=='petExp'&&!(pre&&s.world===1)&&!hint.bonus?.effects[k])base[k]=v*100;
      }
      if (!row && item.category!=='weapon' && (s.quality==='HG_MG' || s.enhancement)) {
        base.ac=(base.ac||0)+catalogItemWithQuality(item,s.quality,s.enhancement).armorClass-(+item.armorClass||0);
      }
      // A proposal attaches request-specific score vectors. Keep the shared
      // catalog index immutable across searches with different objectives.
      const entry = {key,alias,id,slot:i,origin,index,fixed:!!fixed,body:base,bonuses:hint.bonus?[{...hint.bonus}]:[],hard:hint.hard,
        row, item, name:row?.name||item?.name, weapon:isWeapon, weaponSkills, skillRequirements:req,
        price:row?0:prices.get(id)||0, existing:row&&original[i]===index, route:item?route(item):0,
        grants:row ? equipmentEffectId(row) : +item.technicId||0,
        both:isWeapon && (row ? optimizerWeaponUsesBothHands(row) : weaponSkills.includes('弓') || /2HAND|両手/i.test(item.weaponHand || item.equip || '')),
        projectile:isWeapon ? projectileWeaponKind(weaponInfo) : '',
        ammo:i===2 ? ({arrow:'bow',bullet:'gun'}[item?.ammoKind] || optimizerAmmoKind(weaponInfo)) : '',
        gender:['男','女'].includes(item?.equipGender)?item.equipGender:''};
      if (entry.weapon || i===2) {
        base.weapon=+(row || catalogItemWithQuality(item,s.quality,s.enhancement)).weaponDamage || 0;
        base.interval=+weaponInfo.weaponAttackInterval || 0;
        if(s.heavy && entry.weapon)base.weaponMass=+(row?.weaponWeight ?? item?.weaponWeight ?? item?.weight) || 0;
      }
      if (fixed) {
        if (locked.has(i)) throw Error(slot+' に固定装備が複数あります。');
        locked.set(i,entry);
      }
      if(s.petGoal && boost?.petExp && !(s.world===1&&boost.petExp[1])){
        const group=MOE_EQUIPMENT_BUFF_NUMERICS.nativeGroup({clientBuffDefinitionId:entry.grants})?.[0]||entry.grants;
        const b=entry.bonuses[0]||{groups:[],effects:{},cost:1};
        entry.bonuses=[{...b,groups:[...b.groups,'pet-owner:'+group],effects:{...b.effects,petExp:boost.petExp[0]*100}}];
      }
      if (origin==='saved' && id) registered.add(i+':'+id);
      if(staging[i]!==pool[i])staging[i].push(entry);
      if(setupOnly)return;
      if(s.changeLimit===0 && !entry.existing)return reject('変更可能な部位数が0です。');
      pool[i].push(entry);
    }
    saved.forEach((r,index)=>{
      if (!equipmentCandidateHasData(r)) return;
      const current = s.equipment==='current';
      if (current && !r.enabled && !r.optimizerFixed) return;
      if (current && r.optimizerFixed && !r.enabled) throw Error('現在装備と固定が一致しません。'+r.slot);
      const item=byId.get(String(r.catalogId));
      add({...r,enabled:true},item,r.slot,'saved',index,r.optimizerFixed || current);
    });
    if (s.equipment==='all') {
      let count=0;
      for (const item of items) {
        const id=idOf(item);
        if (!(++count%500)) progress('装備候補を整理中',count,items.length);
        for (const slot of optionsFor(item)) {
          const i=slots.indexOf(slot);
          if (registered.has(i+':'+id) || (locked.has(i) && !fixedIds.has(id) && !pins.has('c:'+id+':'+i))) continue;
          add(null,item,slot,'catalog',null,false);
        }
      }
    }
    if (enforce) for (const id of fixedIds) {
      if (![...locked.values()].some(e=>e.id===id)) throw Error('カタログで固定した装備を使えません。'+(byId.get(id)?.name || id));
    }
    for (let i=0;i<pool.length;i++) {
      if (locked.has(i)) pool[i]=staging[i]=[locked.get(i)];
      else if (s.equipment==='current') pool[i]=staging[i]=[];
    }
    if (s.weapon && !pool.slice(0,2).flat().some(e=>e.weaponSkills.includes(s.weapon))) throw Error(s.weapon+' の武器候補がありません。武器種・スキル・固定指定を確認してください。');
    return {pool,locked,staging};
  }
  function buffKind(row) {
    if (petId(row)) return 'pets';
    if (isFood(rules.get(buffId(row))) || /^food:/i.test(row.stackRule || '')) return 'food';
    return 'tech';
  }
  // A prerequisite at cast time is distinct from a permanent stat effect.
  // Values are equipment Buff IDs. Alternative granting items share a list.
  const grantIds=new Map([
    [10049,[10048]],[12338,[12337]],[11105,[11084]],[13403,[13402]],[6602,[6603]],[6572,[6561]],[7472,[7470,10974,11759]],
    [6270,[8251]],[8370,[8369]],[9749,[9748]],[9259,[9258]],[9474,[9473]],[9704,[9703]],
    [9876,[9875]],[10039,[10038]],[10042,[10038]],[10137,[10114]],[12206,[12205]],
    [11775,[11838]],[11228,[11227]],[12332,[12310]],[12447,[12446]],[13472,[13471]],
    [12399,[12395]],[13832,[13831]],[11263,[11264]],[13727,[13478]],[13097,[13096]],
    [11025,[10988]],[1570,[1564]],[14487,[14486]],[14095,[14092]]
  ]);
  // Keep equipment-linked attacks and mechanical movement conservatively on
  // their granting gear. For other independent Buffs, support a cast loadout.
  const keepGrantGear=new Set([1570,5828,7472,8131,8198,11025,12332,12399]);
  const observedSwap=new Set([9474,13727]);
  const requiredSetSlots=new Map([[12447,['防具: 頭','防具: 胴','防具: パンツ','防具: 手','防具: 靴','防具: 肩']],
    [13472,['防具: 胴','防具: 靴','装飾: 頭']],[12822,['防具: 胴','防具: パンツ','防具: 靴']]]);
  const activationGearIndex=new Map(),activationBuffIndex=new Map();
  function equipmentGrant(wiki,id) {
    if(grantIds.has(id))return grantIds.get(id);
    const label=(wiki?.info||'').match(/発動に必要な\s*Buff\s*[:：]\s*([^\r\n]+)/i)?.[1]?.trim();
    if(!label)return null;
    const alternatives=label.split(/\s+(?:or|または|又は)\s+/i);
    const providers=alternatives.map(name=>activationBuffIndex.get(techniqueRequirementName(name)));
    // An unmatched alternative may be a non-equipment route such as a mastery.
    return providers.every(Boolean)?[...new Set(providers.flatMap(p=>[...p]))]:null;
  }
  function gearForActivation(wiki,id,grants) {
    const key=(id||wiki?.key)+'|'+grants.join(',');
    if (!activationGearIndex.has(key)) {
      activationGearIndex.set(key,items.filter(i=>grants.includes(+i.technicId)&&!restricted(i))
        .map(i=>({name:i.name,slot:i.slot,requirements:i.requirements?.length?i.requirements:i.weaponReq||[]})));
    }
    return activationGearIndex.get(key);
  }
  function setupRequirementsMet({requires,setupSetSlots},gear){
    if(!requires)return true;
    const grants=e=>e && requires.includes(e.grants);
    if(!setupSetSlots?.length)return gear.some(grants);
    return setupSetSlots.every(slot=>gear.some(e=>grants(e) && slots[e.slot]===slot));
  }
  function equipmentEffectId(row) {
    return row?.equipBuffEnabled ? Number(row.equipBuffTechnicId || String(row.equipBuffCatalogId||'').replace(/^technic-/,'')) : 0;
  }
  // Reviewed self-effects that were not classified as player-targeted by
  // the general importer. Never admit every row with an unknown recipient.
  const reviewedSelf=new Set([83,1633,1570,14487,9509,13605,1632,347]);
  const preOnly=new Set([6660,7472,8370,9008,9704,10042,12206,11775,11228,11263,12332,12447]);
  const specialConditions=new Map([[2429,'レゾナンス フォース'],[1570,'ドワーヴン ライフルの発動'],
    [347,'投てき武器'],[399,'ドワーヴン キャノン'],[12835,'ダークマター']]);
  function actionRestriction(id,s) {
    if (s.world===1 && preOnly.has(id)) return 'War Ageでは無効です。';
    if (id===14579 && s.techniqueAction && s.offense) return '全力疾走中はテクニックを使用できません。';
    if(id===396&&(s.movementGoal||s.objectives?.includes('speed')||s.conditions?.some(c=>c.key==='speed')))
      return '伏せ撃ち中は移動できません。';
    if ((id===379 || id===11603 || id===1632) && s.offense)
      return '行動で解除されるか、攻撃できない状態です。';
    if (id===1546 && s.techniqueAction && s.offense)
      return 'リミット ブレイク中はメイン攻撃に限ります。';
    if ((id===8002 || id===13051) && s.magicAction && s.offense)
      return '効果中は魔法を使用できません。';
    if (id===347 && s.dps) return '姿を隠した状態の短縮は連続DPSに使用できません。';
    return '';
  }
  function activation(row,s) {
    const rule=ruleFor(row),wiki=rule?.wikiRow;
    const id=wiki?.internalId || +row.clientBuffDefinitionId;
    const grant=equipmentGrant(wiki,id);
    const outside=!s.forCastMeasure && recipientRole(s,rule,row)==='external';
    const requires=grant && !outside && (s.strictGear || keepGrantGear.has(id) ||
      s.strictActivation&&!observedSwap.has(id)) ? grant : null;
    const setupGear=grant?gearForActivation(wiki,id,grant):null;
    const setupSetSlots=requiredSetSlots.get(id)||null;
    const setupAssumed=!!grant&&!observedSwap.has(id)&&!requires&&!outside;
    const label=({
      396:'伏せ撃ち中は移動・武器換装不可',
      399:'ドワーヴン キャノンを消費・武器換装不可',
      12835:'ダークマターを消費',
      14579:'テクニック使用不可',
      13051:'魔法使用不可',
      8002:'魔法使用不可',
      2429:'レゾナンス フォースを発動済みと仮定',
      1570:'ドワーヴン ライフルの特殊効果が発動中と仮定',
      83:'ジャンプで解除。MP消費増加は未評価',
      13605:'命中上昇のみ。敵の攻撃を防ぐ効果は未評価',
      9509:'カオス系への特攻',
      347:'投げ武器を消費して姿を隠した直後の短縮',
      379:'効果中は攻撃・技・魔法を使用不可',
      11603:'行動またはジャンプで解除',
      1546:'メイン攻撃専用。ジャンプで解除',
      14487:'ドラゴン ジーン。ジャンプで解除',
      7472:'ドライビング、レッドゾーン、トランスフォーム・タイタン！のいずれか'
    })[id] || wiki?.info?.split(/発動に必要な\s*Buff\s*[:：]?\s*/i)[1]?.split(/\r?\n/)[0]?.trim() ||
      (wiki && globalThis.MOE_MASTERY_CATALOG?.techniqueRequirements?.[techniqueRequirementName(wiki.name)]?.text) || '';
    const note=[id===12338?'ペット経験値 ＋20%（通常攻撃のみ）':id===10049?'ペット経験値 ＋5%（詠唱制限）':'',label && '発動条件　'+label,
      row.catalogInputs?.chargeStage && (row.catalogInputs.chargeStage+'段階の付与に成功した状態。チャージ中の消費と時間は未評価'),
      optimizerOneHitBuff(row) && '一撃限定',row.catalogInputs?.receivedEffect && row.note].filter(Boolean).join(' ／ ');
    return {requires,castRequires:outside?null:grant,note,setupGear,setupSetSlots,setupAssumed,otherOnly:otherOnly(rule)};
  }
  function skillProfile(s,rule,own){
    const skill=rule.skillLabel||rule.wikiRow?.requirements?.[0]?.skill;
    return Object.hasOwn(s.skillProfiles||{},skill)?s.skillProfiles[skill][own?'own':'external']:undefined;
  }
  function conditions(rule,st,s) {
    const wiki=rule.wikiRow;
    if (isFood(rule)) return {};
    if (s.tech==='own' && otherOnly(rule)) return null;
    // Existing explicit reviewed effects are retained even if the wiki record
    // has no recipient. Unresolved actions and attacks are never stat Buffs.
    const id=wiki?.internalId;
    const oneHit=optimizerOneHitBuff({clientBuffDefinitionId:id});
    if (id===347 && !s.singleStrike || id===9509 && s.targetRace!=='chaos') return null;
    if (actionRestriction(id,s)) return null;
    if (oneHit && (!s.singleStrike || s.dps)) return null;
    if (id===14390 && !s.magicAction || id===10061 && s.magicAction) return null;
    const area=globalThis.MOE_BUFF_NUMERIC_REGISTRATION?.areaChild?.[id];
    if ((id===1570||area) && !s.receivedEffects) return null;
    if (wiki?.isAttack || rule.wikiTimeStatus?.kind==='instant' || wiki?.recipient==='other' ||
        (wiki && !wiki.prior && wiki.recipient!=='player' && !oneHit && !reviewedSelf.has(id))) return null;
    const child=({511:'ダンス',513:'ダンス',509:'ダンス',395:'銃器'})[wiki?.internalId];
    if (child && (!s.receivedEffects || (child==='ダンス' && s.tech==='own'))) return null;
    // Theory mode relaxes eligibility, not the identity of the caster.
    const own=recipientRole(s,rule)==='self', requireCurrent=isOwn(s,rule)&&!s.skillBudget;
    const req=wiki?.requirements || [];
    if(s.strictActivation && own && specialConditions.has(id))return null;
    if (requireCurrent && id===2429 && !(+st.skillSim.skills['生命力']>=70)) return null;
    if(isOwn(s,rule)){
      if(!req.length||requireCurrent&&id!==14487&&!skillOK(req,st.skillSim.skills))return null;
      if(requireCurrent&&!equipmentGrant(wiki,id)){
        // A currently enabled spell blocker can be absent from the proposed
        // build. Only character-intrinsic mastery gates are stable here.
        if(s.planCasts){
          const gate=globalThis.MOE_MASTERY_CATALOG?.techniqueRequirements?.[techniqueRequirementName(wiki.name)];
          if(gate&&gate.alternatives.every(list=>list.every(t=>t.code&&t.code!=='WAR'))){
            const codes=new Set(activeSkillSimMasteries(st).map(m=>m.code));
            if(!gate.alternatives.some(list=>list.every(t=>codes.has(t.code))))return null;
          }
        }else if(!techniqueMasteryCondition(wiki,st).ok)return null;
      }
    }
    const skillName=rule.skillLabel || req[0]?.skill;
    const override=Object.hasOwn(s.castOverrides||{},rule.id)?s.castOverrides[rule.id]:null;
    const profile=skillProfile(s,rule,own);
    const floor=id!==14487 && (s.skillBudget || s.tech==='all') ? +(req.find(r=>r.skill===skillName)?.min||0) : 0;
    const skill=override?.skill ?? profile ?? (own ? Math.max(floor,+st.skillSim.skills[skillName]||0) : 100);
    if (own && /skill/i.test(rule.inputKind) && !Number.isFinite(skill)) return null;
    const input={skill:skill||0,magic:override?.magic ?? (own?s.ownMagic ?? 100:s.casterMagic)};
    if (area) input.receivedEffect=true;
    if (oneHit) input.singleStrike=true;
    if ([1570,14487,1632,347].includes(id)) input.assumeActivation=true;
    if (id===9509) input.targetCategoryMatched=true;
    if (child) {
      input.receivedEffect=true;
      input.skills={[child]:child==='銃器'?+st.skillSim.skills[child]||0:input.skill};
      if (child==='銃器') {
        if (input.skills[child]<10 || (s.weapon && s.weapon!==child)) return null;
        input.skill=input.skills[child];
      }
    }
    for (const option of rule.catalogOptions || []) {
      if (option.defaultValue!=null) input[option.key]=option.defaultValue;
    }
    if(input.casterEquipment)input.casterEquipment=own?'own':'external';
    const castElements=s.castElements?.[own?'own':'external'];
    if(castElements&&Object.keys(castElements).length){
      input.casterElementStrengthByElement=castElements;
      // Older reviewed estimators read the single-element field.
      const element=wiki?.definition?.element;
      if(!rule.wikiPlayerKey && Object.hasOwn(castElements,element))input.casterElementStrengthPct=castElements[element];
    }
    if (id===11775) input.chargeStage=s.boostStage||1;
    if (id===3745) input.chargeStage=s.manaStage||1;
    if (s.world===1) input.world=1;
    return input;
  }
  async function externalPool(st,s,progress) {
    const groups=new Map(), used=new Set(), banned=new Set(s.excluded || []), units=[];
    const pins=new Set((s.pins||[]).map(p=>p.key));
    const stats={seen:rules.size,skipped:0,incomplete:0,excludedByReason:{}};
    function skip(reason) {
      stats.skipped++;
      stats.excludedByReason[reason]=(stats.excludedByReason[reason]||0)+1;
    }
    function add(key,rows,kind,indexes,fixed) {
      if (kind==='food') rows=rows.map(MOE_WIKI_PLAYER_EFFECTS.reviewedFood);
      const name=rows[0].name, familyId=family(rows[0]);
      const alias=buffId(rows[0])?'rule:'+buffId(rows[0]):key;
      fixed=fixed || pins.has(key) || pins.has(alias);
      const reject=reason=>{
        if (fixed) throw Error('固定Buff「'+name+'」を使用できません。'+reason);
        if (!indexes) skip(reason);
      };
      if(kind==='tech' && s.tech==='own' && rows.some(r=>otherOnly(ruleFor(r))))
        return reject('自分では付与できず、外部支援が必要です。');
      if(indexes && kind==='tech' && (s.strictActivation || ['own','mixed'].includes(s.tech))){
        for(const r of rows){
          const rule=ruleFor(r);
          if(s.strictActivation&&!rule)return reject('発動条件が不明です。');
          if(rule && isOwn(s,rule) && !conditions(rule,st,s))return reject('自力発動の条件を満たしません。');
        }
      }
      if (rows.some(r=>restricted(r)||restricted(rules.get(r.catalogRuleId))||restricted(rules.get(r.catalogRuleId)?.wikiRow))) return reject('特殊用途のBuffです。');
      if(s.castTarget && rows.some(r=>r.catalogRuleId===s.castTarget || +r.clientBuffDefinitionId===s.castId))return reject('比較対象の技は事前に付与できません。');
      if (banned.has(key) || banned.has(alias) || rows.some(r=>r.excluded || (r.fixed&&!r.enabled))) return reject('除外または固定OFFです。');
      if (s[kind]==='none') return reject('探索対象から外れています。');
      const timed=rows.map(row=>{
        const d=buffDurationSeconds(row);
        const override=MOESustainedAttack.number(row.sustainDurationSeconds);
        return override ?? d;
      });
      for (const row of rows) {
        const id=+row.clientBuffDefinitionId || rules.get(row.catalogRuleId)?.wikiRow?.internalId;
        const reason=actionRestriction(id,s);
        if (reason) return reject(reason);
      }
      if (s.dps && rows.some(optimizerOneHitBuff))
        return reject('一撃限定の効果は連続DPSに使用できません。');
      if (s.minDuration>0 && !selfCasts.has(rows[0]) && timed.some(d=>!(d>=s.minDuration))) return reject('効果時間が不足または不明です。');
      if (!indexes && timed.some(d=>d===0)) return reject('即時効果です。');
      const incomplete=rows.some(r=>MOE_WIKI_PLAYER_EFFECTS.incomplete(r));
      if (incomplete) stats.incomplete++;
      if (!(s.petGoal && !s.dps && [10049,12338].includes(boostId(rows[0]))) && incomplete && (s.completeOnly || s.dps) && rows.some(r=>MOE_WIKI_PLAYER_EFFECTS.blocksCombat(r) &&
          !(+r.clientBuffDefinitionId===6660 && r.flatSpeed && !s.dps &&
            r.catalogNumeric.pending?.every(p=>p.id==='6660:1')))) return reject('計算未対応の効果を含んでいます。');
      if (s.sustained) {
        if (rows.some(r=>r.catalogInputs?.receivedEffect && (s.renew==='refresh' ||
            s.renew==='saved' && indexes && r.sustainMode && r.sustainMode!=='once')))
          return reject('条件付きの支援は開始時のみ対応しています。');
        for (const [i,r] of rows.entries()) {
          if (s.renew!=='saved' || !indexes) {
            r.sustainMode=s.renew==='refresh'?'refresh':'once';
            if (s.renew==='refresh'){
              r.sustainDowntimeSeconds=s.downtime;
              if(s.normalCast&&kind==='tech'&&recipientRole(s,ruleFor(r),r)==='self'&&
                  MOESustainedAttack.normalCastWindow(r.catalogRuleId,st.skillSim.skills['集中力']))r.sustainMode='normalCast';
            }
          }
          const profile=MOESustainedAttack.profile(r);
          if (profile.mode!=='maintained' && !(timed[i]>0)) return reject('効果時間が不明です。');
          if (profile.mode==='refresh' && timed[i]<s.minutes*60 && profile.downtime===null) return reject('更新停止時間が不明です。');
        }
      }
      const bonuses=rows.map(r=>buffHint(r,s.world));
      rows.forEach((r,i)=>{
        for(const [k,[v,pre]] of Object.entries(boosts[boostId(r)]||{})){
          if(!pre||s.world!==1)bonuses[i].effects[k]=v*100;
        }
      });
      if (!fixed && !bonuses.some(b=>Object.keys(b.effects).length) && !rows.some(r=>MOE_ATTACK_FOLLOWUPS.hasBuffFollowup(r))) return reject('比較できる効果がありません。');
      const own = kind==='pets' ? MOE_PET_PARTY.usage({composite:rows}).own : 0;
      const {requires,castRequires,note,setupGear,setupSetSlots,setupAssumed,otherOnly:onlyOther}=kind==='tech'?activation(rows[0],s):{};
      const castRole=kind==='tech'?recipientRole(s,ruleFor(rows[0]),rows[0]):'';
      units.push({key,alias,name,kind,rows,indexes,fixed,timed,family:familyId,own,bonuses,incomplete,requires,castRequires,note,setupGear,setupSetSlots,setupAssumed,castRole,onlyOther,
        identity:familyId?'pet:'+familyId:buffId(rows[0]) || ''});
    }
    const saved=normalizeCompositeRows(st.composite);
    saved.forEach((row,i)=>{
      // One pet produces an indivisible package. Excluding any member
      // prevents reintroducing the same family through catalog variants.
      const key=petId(row)?'pet:'+petId(row):'b:'+i+':'+encodeURIComponent(row.catalogRuleId||row.name||'');
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(i);
      if (buffId(row)) used.add(buffId(row));
      if (family(row)) used.add('pet:'+family(row));
    });
    for (const [key,idx] of groups) {
      const rows=idx.map(i=>saved[i]), fixed=rows.some(r=>r.enabled && r.fixed);
      const kind=buffKind(rows[0]);
      if (s[kind]==='current' && rows.every(r=>!r.enabled)) continue;
      if (rows.some(r=>r.excluded || (r.fixed && !r.enabled))) {
        if (fixed) throw Error('固定中の支援に除外または固定OFFの効果があります。'+rows[0].name);
        continue;
      }
      add(key,rows.map(r=>({...r,enabled:true})),kind,idx,fixed || s[kind]==='current');
    }
    const candidates=[];
    for (const rule of rules.values()) {
      if (used.has(rule.id)) {skip('同じ登録データを優先');continue;}
      if (!(isFood(rule)?s.food==='all':['all','own','mixed'].includes(s.tech))) {skip('選択範囲外');continue;}
      if(!s.petGoal && [10049,12338].includes(rule.wikiRow?.internalId)) {skip('ペット経験値の比較時のみ');continue;}
      const inputs=conditions(rule,st,s);
      if (inputs) candidates.push({rule,inputs});
      else skip(s.tech==='own'?'攻撃技・即時・対象外・必要条件不足':'攻撃技・即時・自身への効果の対象外');
    }
    // Only prefetch pages needed after applying the user's filters.
    // Evaluate in page order even if the responses arrive out of order.
    const page = r=> numericPages.get(r.wikiPlayerKey) ?? -1;
    candidates.sort((a,b)=>page(a.rule)-page(b.rule));
    const numeric=MOE_BUFF_NUMERIC_REGISTRATION;
    const prepare=numeric.prepareSequence?.(candidates.map(c=>c.rule)) || numeric.prepare;
    let count=0;
    for (const {rule} of candidates) {
      if (!(++count%40)) progress('Buffの効果量と時間を計算中',count,candidates.length);
      if (!numeric.ready(rule)) await prepare(rule);
      if (!numeric.ready(rule)) throw Error('Buff計算データがありません。'+rule.name);
      // Loading numeric data also installs this rule's input defaults. Apply
      // them on the first run just as on a warm Worker.
      const inputs=conditions(rule,st,s);
      if (!inputs) {skip('発動条件を満たしません');continue;}
      const effect=rule.evaluate(inputs);
      if (effect.catalogNumericError || effect.catalogNumericDeferred) {skip('効果量未確定');continue;}
      const row={...reviewedBuffCatalogDefaultRow(),...effect,enabled:true,
        name:rule.name,tags:rule.conflictGroup || '',catalogRuleId:rule.id,catalogSource:'reviewed-buff-catalog-v1',catalogInputs:inputs};
      if (!rule.wikiRow?.prior && rule.wikiRow?.recipient && rule.wikiRow.recipient!=='player' &&
          !reviewedSelf.has(rule.wikiRow.internalId) && !optimizerOneHitBuff(row)) row.slot=false;
      if(!isFood(rule) && recipientRole(s,rule,row)==='self'){
        const skillPinned=Number.isFinite(s.castOverrides?.[rule.id]?.skill)||Number.isFinite(skillProfile(s,rule,true));
        const evaluate=numeric.bindCast?.(rule);
        const magicPinned=Number.isFinite(s.castOverrides?.[rule.id]?.magic);
        if(evaluate)selfCasts.set(row,{evaluate,skillPinned,magicPinned});
      }
      add('rule:'+rule.id,[row],isFood(rule)?'food':'tech',null,false);
    }
    for (const pet of MOE_PET_BUFF_CATALOG.catalogs) {
      if (s.pets!=='all') {skip('選択範囲外');continue;}
      if (used.has('pet:'+(pet.family || pet.id))) {skip('同じ登録データを優先');continue;}
      if (!pet.levelIndependent && (s.petLevel<pet.minLevel || s.petLevel>pet.maxLevel)) {skip('ペットのレベル範囲外');continue;}
      const rows=MOE_PET_BUFF_CATALOG.build(pet.id,s.petLevel).map(r=>({...r,enabled:true}));
      if (rows.length) add('pet:'+pet.id,rows,'pets',null,false);
      else skip('支援効果なし');
    }
    units.forEach((u,i)=>{u.order=i;});
    return {units,stats};
  }
  const selfCasts=new WeakMap();
  function castInfo(row){
    const rule=ruleFor(row),wiki=rule?.wikiRow,cast=selfCasts.get(row);
    const id=wiki?.internalId||+row.clientBuffDefinitionId;
    const mastery=globalThis.MOE_MASTERY_CATALOG?.techniqueRequirements?.[techniqueRequirementName(wiki?.name||'')];
    return {id,wiki,rule,cast,skill:rule?.skillLabel||wiki?.requirements?.[0]?.skill,
      magic:wiki?.definition?.action_type===1||wiki?.family==='magic',
      element:wiki?.definition?.element,mastery,condition:specialConditions.get(id)};
  }
  function castUnits(units,equipment,world){
    if(!units.some(u=>selfCasts.has(u.rows[0])))return units;
    const equipmentBuffRows=castEquipmentBuffRows(equipment,world);
    const {skills,elements}=MOE_EQUIPMENT_BUFF_NUMERICS.collect(equipmentBuffRows,world);
    if(!Object.keys(skills).length&&!Object.keys(elements).length)return units;
    const key=JSON.stringify([skills,elements]);
    return units.map(unit=>{
      const row=unit.rows[0],cast=selfCasts.get(row);
      if(!cast)return unit;
      if(cast.key===key)return cast.last;
      const castContext=cast.skillPinned
        ? {resolvedCastElementPercents:Object.fromEntries(Object.entries(elements).map(([element,ratio])=>[element,ratio*100]))}
        : {equipmentBuffRows};
      // The explicit effective skill must not also receive equipment skill bonuses.
      const effect=cast.evaluate({...row.catalogInputs,...castContext});
      const next={...row,...effect};
      const updated={...unit,rows:[next],info:null,timed:[buffDurationSeconds(next)],bonuses:[buffHint(next,world)]};
      cast.key=key;cast.last=updated;
      return updated;
    });
  }
  function materialize(entry,settings) {
    if (!entry.row) entry.row=toRow(entry.item,settings,slots[entry.slot]);
    return entry.row;
  }
  g.MOECatalogCandidates=Object.freeze({buffIdentity:buffId,skillPlan,castInfo,skillOK,actionRestriction,otherOnly,supportAvailable,describeActivation:activation,setupRequirementsMet,movementStats,swimFactor,swimBonusLimit,waterSpeed,boostStats,elementBoostPercents,castUnits,initialize,inventory,slots,equipmentPool,externalPool,equipmentEffectId,materialize,buildIndex,useIndex,revision,choices});
})(globalThis);
