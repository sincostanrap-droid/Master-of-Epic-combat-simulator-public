(function(root){'use strict';
 const common=typeof module!=='undefined'&&module.exports;
 const sources=[common?require('../data/generated/equipmentAdditions20261013.generated.js'):root.MOE_EQUIPMENT_ADDITIONS_20261013,
  common?require('../data/generated/catalogUpdate20261020.generated.js'):root.MOE_CATALOG_UPDATE_20261020,
  common?require('../data/generated/catalogUpdate20261027.generated.js'):root.MOE_CATALOG_UPDATE_20261027,
  common?require('../data/generated/catalogUpdate20261104.generated.js'):root.MOE_CATALOG_UPDATE_20261104,
  common?require('../data/generated/catalogUpdate20261110.generated.js'):root.MOE_CATALOG_UPDATE_20261110,
  common?require('../data/generated/catalogUpdate20261117.generated.js'):root.MOE_CATALOG_UPDATE_20261117,
  common?require('../data/generated/catalogUpdate20261124.generated.js'):root.MOE_CATALOG_UPDATE_20261124,
  common?require('../data/generated/catalogUpdate20261201.generated.js'):root.MOE_CATALOG_UPDATE_20261201,
  common?require('../data/generated/catalogUpdate20261211.generated.js'):root.MOE_CATALOG_UPDATE_20261211,
  common?require('../data/generated/catalogUpdate20261216.generated.js'):root.MOE_CATALOG_UPDATE_20261216].filter(Boolean);
 const data={records:sources.flatMap(source=>source.records)};
 const records=new Map(data.records.map(r=>[r.id,r])),f=Math.fround;
 const id=row=>Number(row.clientBuffDefinitionId||String(row.catalogRuleId||'').replace(/^technic-/,''));
 // Audited persistent equipment rows (2026-12-16, self recipient,
 // bypassed scaling). The compact list contains only missing components.
 // 41 = flat, 147 = percent. A stat change is never inferred from a name.
 const reviewed=new Map();
 function register(ids,field,value,war=false){
  for(const key of ids){
   if(!reviewed.has(key))reviewed.set(key,[]);
   reviewed.get(key).push({field,value,war});
  }
 }
 register([7079],'extraNeutralResPct',20);
 register([8697],'attackPct',5);
 register([7942],'extraFireRes',-20,true);
 register([7947],'extraFireResPct',-50);
 register([11201],'extraMaxWeight',30,true);
 register([12615],'extraMaxWeightPct',20,true);
 register([13082],'extraMaxWeightPct',-75);
 register([14254,10370,10937,12870],'extraHitPct',10);
 register([13716,13910],'extraHitPct',20);
 register([13353],'extraHitPct',15);
 register([7475,7476,8193],'attackPct',2);
 register([9009,10435,11201,11463,12287,13121],'attackPct',3);
 register([7477],'magicPct',2);
 register([8089,9519,10506,12067,12994,13470,13674,13863,14298,14356,14387],'magicPct',3);
 register([9838,10575,11385],'extraACPct',5);
 register([10252],'extraMPPct',10);
 register([13140],'extraMPPct',5);
 register([14158],'extraMPPct',15);
 register([12335],'extraMP',30);
 register([11264],'attackPct',-5,true);
 register([11264],'extraAvoidPct',-5,true);
 register([11835],'extraAvoidPct',3);
 register([12287],'extraAvoidPct',10);
 register([12778],'extraAvoidPct',15);
 register([13008],'extraAvoidPct',5);
 register([12073,13007],'speedPct',5);
 register([14403],'speedPct',10);
 register([8251],'speedPct',-100,true);
 register([4672,7538],'flatSpeed',-30,true);
 register([6177],'flatSpeed',-40,true);
 register([6670,7802],'flatSpeed',-20,true);
 register([8456],'flatSpeed',5,true);
 register([7837,9592,9718],'flatSpeed',5);
 register([5976,6596,6679,6859,7149,7946,8200],'flatSpeed',10);
 register([8985],'flatSpeed',15);
 register([5142],'extraWaterRes',50,true);
 register([5142],'extraFireRes',-50,true);
 register([8641],'extraEarthResPct',30);
 for(const element of ['Fire','Water','Earth','Wind','Neutral']){
  const field='extra'+element+'Res';
  register([5881,8899],field,10);
  register([8258],field,5);
  register([12440],field,15);
  register([9516],field+'Pct',10);
  if(element!=='Neutral')register([10690],field+'Pct',10);
 }
 // Add points to the reuse stat before applying separate multipliers.
 register([8838],'extraAttackDelay',-5);
 register([13008],'extraAttackDelay',-10);
 register([10248,10472,11280,13828],'extraMagicDelay',-10);
 register([14311],'extraMagicDelay',-5);
 // 108 and 109 are distinct, multiplicative channels.
 register([2823],'extraMagicDelayPct',-3,true);
 register([3772,7633],'extraMagicDelayPct',-10);
 register([6311],'extraMagicDelayPct',-5);
 register([13828],'extraMagicDelayPct',-15);
 register([11959],'extraMagicDelayPct',-20);
 register([8501],'attackDelayB',5);
 register([9117,10040],'attackDelayB',18);
 register([14357],'attackDelayB',20);
 // Skill-specific inputs, sent to the existing physical collector. They
 // neither raise weapon attack nor count as general skillPlus (kind 235).
 function skillInput(ids,skill,power,hit,war=false){
  if(power)register(ids,skill+'固定威力用技能',power,war);
  if(hit)register(ids,skill+'命中用技能',hit,war);
 }
 skillInput([5164,14083],'キック',5,0);
 skillInput([6675],'キック',10,10,true);
 skillInput([7093,7228],'キック',10,0,true);
 skillInput([7731,7801,9663],'キック',10,0);
 skillInput([7894],'キック',15,0,true);
 skillInput([9272],'キック',15,0);
 skillInput([10396,14403],'キック',20,0);
 skillInput([11081],'キック',10,10);
 skillInput([11262],'キック',0,25,true);
 skillInput([12284],'キック',10,15);
 skillInput([5572],'牙',5,0,true);
 skillInput([6368,6604],'牙',15,15,true);
 skillInput([7624],'牙',15,0,true);
 skillInput([7802,8253],'牙',10,0);
 skillInput([7873],'牙',0,15);
 skillInput([12704],'牙',15,15);
 skillInput([14618],'牙',20,20);
 // 274 modifies magic power. 275 is restricted to the named element.
 register([12623,13830,12611,12762,13478,13505,12779,13868,13994,14158,14427,14610,14430,14640],'魔法与ダメージ',10);
 register([13717],'魔法与ダメージ',15);
 register([13081],'魔法与ダメージ',5);
 register([14301],'地属性',10);
 register([14258],'水属性',20);
 register([14311],'風属性',20);
 register([14404],'水属性',10);
 for(const name of ['火','水','風','地','無'])register([14387],name+'属性',10);
 const effectName=field=>field==='attackDelayB'?'全武器':field;
 const isEffect=field=>field==='attackDelayB'||field.endsWith('用技能')||field==='魔法与ダメージ'||field.endsWith('属性');
 // 244 is conditional on the target race. A legacy 1.2 default was
 // attached to three distinct multipliers. Retain other manual values.
 const raceBonus=new Map([
  [8996,['dragon',1.2]],[8998,['demon',1.2]],[11641,['demon',1.25]],
  [13198,['undead',1.25]],[14577,['dragon',1.5]],
  [10530,['chaos',1.15,1.2]],[10688,['giant',1.5,1.2]],[14141,['demon',1.5,1.2]]
 ]);
 // Drop only exact obsolete importer messages after the corresponding
 // number has been added. Keep independent caveats and free-form notes.
 const resolvedMessages=new Map([
  [14301,['地属性効果上昇（上昇率不明）']],
  [6368,['牙攻撃力・牙命中が大幅上昇（上昇量不明）']],
  [9009,['攻撃力上昇（上昇量不明）']],[9718,['移動速度上昇（上昇量不明）']],
  [13910,['命中上昇（上昇量不明）']],[14158,['魔法与ダメージ上昇（上昇率不明）']],
  [14311,['風属性効果上昇（上昇量不明）','破壊魔法効果上昇（上昇量不明）']],
  [14387,['魔力上昇（上昇量不明）','火・水・風・地・無属性効果上昇（上昇量不明）']]
 ]);
 for(const key of [6604,7624,7873,8253,12704])resolvedMessages.set(key,['牙攻撃力上昇（上昇量不明）','牙命中上昇（上昇量不明）']);
 function completeEquipment(row){
  const key=Number(row.equipBuffTechnicId||String(row.equipBuffCatalogId||'').replace(/^technic-/,''));
  const trait=raceBonus.get(key);
  if(trait){
   const [target,multiplier,legacy]=trait;
   if((!row.equipBuffSpecialTarget||row.equipBuffSpecialTarget===target)&&
      (!+row.equipBuffSpecial||+row.equipBuffSpecial===1||+row.equipBuffSpecial===legacy)){
    row.equipBuffSpecial=multiplier;row.equipBuffSpecialTarget=target;
   }
   if(row.equipBuffSpecialTarget===target&&+row.equipBuffSpecial>1){
    row.extraEffects=row.extraEffects.filter(e=>!(e.note==='TSV候補'&&e.key==='custom'&&
      /^(ドラゴン|悪魔)系への与ダメージ上昇（倍率不明）$/.test(e.name)));
    if(key===14577)for(const e of row.extraEffects)
     if(e.note==='TSV候補'&&e.name==='ドラゴン特攻・HP自然回復増加（倍率・回復量未確認）')e.name='HP自然回復増加（回復量未確認）';
   }
  }
  if(key===13482)for(const e of row.extraEffects)
   if(e.key==='elementDamagePct'&&e.name==='無属性'&&+e.value===20&&e.note==='Wiki併用2 / グループA')e.value=15;
  // Reviewed kind 147, selectors 16/17. Only move the legacy catalog value.
  if(key===13953 || [11834,13398,13714,13715].includes(key)){
   const flat=key===13953?'equipBuffExtraAttackDelay':'equipBuffExtraMagicDelay';
   if(+row[flat]===-5 && (!+row[flat+'Pct'] || +row[flat+'Pct']===-5)){
    row[flat]=0;
    row[flat+'Pct']=-5;
   }
  }
  const entries=reviewed.get(key);
  if(!entries)return row;
  // Correct known catalog artifacts on the calculation copy only.
  if(key===9272&&+row.equipBuffAttackPct===15)row.equipBuffAttackPct=0;
  if(key===8089&&+row.equipBuffSpeedPct===10)row.equipBuffSpeedPct=0;
  if(key===8985&&+row.equipBuffSpeedPct===15)row.equipBuffSpeedPct=0;
  if(key===6311&&+row.equipBuffExtraMagicDelay===-6)row.equipBuffExtraMagicDelay=0;
  if(key===7093)row.extraEffects=row.extraEffects.filter(e=>!(e.key==='skillPlus'&&e.name==='キック'&&e.value===10));
  for(const {field,value} of entries){
   if(isEffect(field)){
    const key=field==='attackDelayB'?'attackDelayB':field.endsWith('属性')?'elementDamagePct':'custom',name=effectName(field);
    if(name==='魔法与ダメージ')row.extraEffects=row.extraEffects.filter(e=>!(e.key==='custom'&&e.name==='魔法与ダメ'&&+e.value===value&&e.unit==='%'));
    if(!row.extraEffects.some(e=>e.key===key&&e.name===name))
     row.extraEffects.push({key,name,value,unit:field.endsWith('用技能')?'':'%',scope:'display',note:'装備効果'});
   }else{
    const prop='equipBuff'+field[0].toUpperCase()+field.slice(1);
    if(!+row[prop])row[prop]=value;
   }
  }
  if([8838,10248,10472,11280,13008,13828,14311].includes(key))
   row.extraEffects=row.extraEffects.filter(e=>!(e.note==='TSV候補'&&e.key==='custom'&&
    /^(攻撃|魔法)ディレイ：定義値（固定値側・単位未確認、計算未対応）$/.test(e.name)));
  // The legacy adapter removes and reinserts its own TSV rows on each
  // resolve. Keep the additions after them, preserving both internal orders.
  row.extraEffects.sort((a,b)=>Number(a.note==='装備効果')-Number(b.note==='装備効果'));
  const stale=resolvedMessages.get(key);
  if(stale)row.extraEffects=row.extraEffects.filter(e=>!(e.note==='TSV候補'&&e.key==='custom'&&!+e.value&&stale.includes(e.name)));
  if(key===14404)for(const e of row.extraEffects)
   if(e.note==='TSV候補'&&e.name==='水属性効果増加・水属性被効果軽減（数値未確認）')e.name='水属性被効果10%軽減（被ダメージの一律軽減には含めない）';
  return row;
 }
 // Shared groups, including received pet and technique
 // effects. Only groups with competing active candidates are listed.
 // Keep manual compatibility tags and same-ID deduplication independent.
 const sharedGroups=new Map([
  [11148,[11148,14299]],
  [1577,[1577,1578,1579]],[3690,[3690,10730]],[158,[8911,158]],
  [6590,[6590,7999,10039]],[11905,[11905,11907,11906,11946,12886]],
  [9118,[9118,11376]],[9119,[9119,11370,12600,13568]],[96,[13055,96]],
  [55,[1633,8439,12332,55,379]],[6270,[6270,10636]],[7310,[9008,12447]],
  [9473,[9474,9473]],[10061,[10061,11775,11776,11777,11778,11779,13727,11025]],
  [6769,[11228,9162,10333]],[11264,[11263,11264]],[13096,[13097,13096]],
  [12567,[13664,12567,14390]],[12349,[12399,12349]],
  [12944,[13824,12944,12949]],[12941,[12941,12946]],[12942,[12942,12947]],
  [78,[1917,1918,1919,2507,2508,2921,2922,2941,3143,3194,3290,3291,3292,3293,3294,4445,4446,4447,
    4448,4449,4450,4451,4452,4453,4454,4455,4456,4457,4458,4459,4460,4461,4462,4463,4464,4465,
    4668,5108,5142,5236,5389,5390,5391,5392,5472,5494,5495,5650,5651,5841,5842,6276,6295,6296,
    6297,6301,6302,6303,6304,6367,6461,6481,6570,6571,6600,6601,6663,6665,6684,6685,6686,6687,
    6774,6775,6776,6777,6783,6861,6862,6863,6864,6865,6866,6867,6887,6888,6900,6962,6976,6977,
    7055,7056,7085,7086,7087,7145,7147,7159,7219,7220,7221,7259,7296,7297,7298,7444,7572,7573,
    7574,7575,7722,7733,7738,7739,7740,7741,7810,7818,7819,7820,7829,7840,7872,7874,7944,7947,
    8020,8021,8022,8023,8024,8025,8026,8027,8028,8155,8256,8257,8310,8395,8396,8397,8443,8447,
    8448,8449,8458,8459,8513,8514,8567,8580,8581,8582,8583,8681,8691,8697,8755,8777,8821,8822,
    8826,8827,8896,8902,8913,8975,8976,8977,8992,8993,8994,9216,9217,9224,9225,9255,9387,9396,
    9397,9398,9451,9460,9528,9529,9530,9598,9599,9654,9664,9753,9822,9823,9832,9833,9995,10367,
    10368,10417,10461,10462,10513,10515,10519,10520,10521,10737,10738,10814,10815,10816,10864,10930,10982,10983,
    10984,10985,10986,10987,10988,10989,11015,11153,11154,11155,11204,11205,11206,11207,11222,11223,11224,11283,
    11369,11474,11475,11476,11477,11480,11481,11521,11522,11523,11590,11591,11592,11593,11634,11635,11636,11637,
    11638,11639,11640,11667,11762,11781,11892,11893,11894,12066,12138,12246,12268,12343,12395,12396,12397,12441,
    12565,12657,12658,12659,12767,12768,12887,12926,12996,12997,12998,13003,13006,13135,13136,13185,13186,13190,
    13291,13292,13293,13350,13484,13610,13611,13613,13668,13822,13823,13918,13949,13955,13992,14080,14081,14148,
    14165,14166,14167,14309,14315,14405,14481,14543,14632,14697]],
  [83,[2823,3772,5880,9126,9381,10252,10576,11760,11959,13432,13828]],
  [103,[2402,3756,5897,6406,6480,6483,6891,7227,7803,8063,8320,8768,8774,9511,9839,9881,11828,13829]],
  [502,[2578,6886,12384]],
  [813,[1337,1338,8194,8501,10140]],
  [854,[2968,13391]],
  [987,[987,988,989,3477]],
  [1042,[2950,2993,3376,4812,7625,7747,7949,8973]],
  [1103,[1398,1399,9000,9276,9604,12336]],
  [1336,[1336,11967]],
  [1397,[1397,3550,13239]],
  [2440,[2440,2441,2442,7328,7369]],
  [2575,[2575,4581]],
  [2917,[2917,3358,3371,4836,6081,6383,12440]],
  [2967,[2967,7731,9597]],
  [3038,[3038,8631]],
  [3104,[3104,4941]],
  [3277,[3277,3549]],
  [3466,[3466,3467,3468,3469,3470,3471,3472]],
  [4672,[4672,6199]],
  [4794,[4794,4795,4796,4797,4798,4799,4800]],
  [4828,[4828,4835]],
  [5091,[13122,14482]],
  [5166,[5166,6896]],
  [5558,[5558,5695]],
  [5582,[5582,5649,5883,5976,5988,6177,6263]],
  [6396,[6396,11379]],
  [6470,[6470,6781]],
  [6591,[6591,6679]],
  [6592,[6592,7079]],
  [6595,[6595,7080,9825]],
  [6604,[6604,10196]],
  [6856,[6856,9875]],
  [7378,[7378,9893]],
  [7529,[7529,7539]],
  [7569,[7569,7750]],
  [7624,[7624,12704]],
  [7837,[7837,7839,12701]],
  [7879,[7879,7946,8064]],
  [7955,[7955,9321,14069]],
  [7993,[7993,9125]],
  [8129,[8129,10386]],
  [8137,[8137,9001,9391,9667]],
  [8305,[8305,10678,13692]],
  [8502,[8502,8503,8504]],
  [8639,[8639,8640]],
  [8685,[8685,9128,11160]],
  [8754,[8754,8892]],
  [8763,[8763,9401,10186,10637]],
  [8781,[8781,13044]],
  [9117,[9117,10040,14357]],
  [9129,[9129,10114]],
  [9151,[9151,10865,11534]],
  [9277,[9277,9453]],
  [9324,[9324,10258]],
  [9590,[9590,10876,10934]],
  [9600,[9600,10063]],
  [9667,[9668,9669]],
  [9828,[9828,9837]],
  [9894,[9894,10248]],
  [9935,[9935,11483]],
  [9997,[9997,10531]],
  [10198,[10198,13141]],
  [10304,[10304,11784,13691]],
  [10387,[10387,11408]],
  [10426,[10426,11158,13615]],
  [10431,[10431,10650]],
  [10681,[10681,11596]],
  [10682,[10682,12073,12866]],
  [10686,[10686,11304,11594]],
  [10882,[10882,10933]],
  [11029,[11029,13470]],
  [11146,[11146,12709,12827]],
  [11157,[11157,11840]],
  [11262,[11262,11273,11274,11275]],
  [11323,[11323,11966,12207]],
  [11459,[11459,12064,12698]],
  [11527,[11527,11575,11576]],
  [11528,[11528,12000,12145]],
  [11653,[11653,13485]],
  [11763,[11763,13666,13909]],
  [11832,[11832,11837,12994]],
  [11969,[11969,13486]],
  [12139,[12139,12223,13385]],
  [12270,[12270,12561]],
  [12388,[12388,13284]],
  [12455,[12455,12609]],
  [12457,[12457,12772]],
  [12612,[12612,13616]],
  [12623,[12623,12779]],
  [12829,[12829,12993]],
  [13011,[13011,13012]],
  [13285,[13285,13869]],
  [13504,[13504,13864,14156]],
  [13505,[13505,13717,14158]],
  [13577,[13577,14157]],
  [14306,[14306,14392]],
  [14701,[14701,14702]]
 ]);
 const groupById=new Map();
 for(const [group,members] of sharedGroups)for(const key of members)groupById.set(key,group);
 function sharedGroup(key,sourceGroup){
  return groupById.get(+key)||(sharedGroups.has(+sourceGroup)?+sourceGroup:0);
 }
 // Only lasting effects whose every component has 0x100 set and
 // 0x200 clear. Keep mixed-world rows for the component check below.
 const preOnly=new Set([
  8838,10472,
  1336,1337,1338,1397,1398,1399,2917,2968,3106,3107,3276,3358,3371,3466,3467,3468,3469,3470,
  3471,3472,3550,3583,3764,3765,3766,3767,3768,3769,3770,3771,3772,3774,3775,4041,4794,4795,
  4796,4797,4798,4799,4800,4836,5878,5879,5880,5881,5884,5977,6081,6310,6311,6376,6383,6399,
  7369,7475,7476,7477,7478,7578,7631,7633,7657,7731,7757,7758,7817,7821,7829,7873,8089,8127,
  8129,8137,8194,8202,8247,8258,8308,8312,8320,8367,8500,8501,8517,8641,8647,8685,8753,8766,
  8820,8834,8843,8899,8978,8986,9000,9001,9010,9011,9117,9126,9129,9201,9208,9211,9212,9215,
  9262,9272,9273,9276,9381,9390,9392,9393,9394,9395,9405,9406,9516,9518,9519,9591,9592,9597,
  9603,9605,9663,9667,9668,9669,9709,9710,9723,9789,9838,9839,9894,10038,10040,10047,10050,10060,
  10062,10063,10066,10094,10113,10114,10140,10186,10196,10198,10205,10206,10214,10248,10252,10253,10258,10374,
  10381,10383,10384,10386,10387,10426,10431,10435,10458,10506,10508,10509,10576,10577,10637,10650,10681,10682,
  10683,10684,10686,10690,10829,10876,10928,10934,10937,10974,10977,11081,11082,11083,11084,11143,11147,11148,
  11156,11157,11158,11160,11169,11216,11227,11265,11267,11280,11304,11305,11368,11372,11377,11383,11384,11385,
  11408,11459,11460,11461,11462,11463,11464,11468,11469,11524,11533,11579,11584,11586,11594,11596,11597,11598,
  11600,11641,11690,11698,11702,11774,11832,11833,11834,11835,11836,11837,11839,11948,11950,11951,11962,11963,
  11967,11968,11969,12064,12073,12131,12139,12154,12193,12203,12204,12205,12219,12223,12248,12249,12284,12287,
  12307,12310,12334,12335,12336,12383,12384,12440,12444,12446,12455,12460,12494,12556,12609,12610,12611,12613,
  12616,12617,12620,12622,12623,12698,12704,12705,12714,12718,12719,12720,12762,12763,12766,12769,12772,12773,
  12774,12778,12779,12784,12827,12833,12870,12871,12874,12937,12994,12995,13002,13007,13008,13009,13011,13012,
  13041,13042,13044,13080,13081,13082,13083,13089,13125,13128,13132,13140,13141,13175,13177,13178,13189,13191,
  13198,13239,13240,13285,13337,13338,13353,13354,13362,13385,13386,13387,13391,13394,13395,13396,13397,13398,
  13399,13400,13402,13432,13434,13470,13471,13474,13475,13476,13477,13478,13481,13482,13486,13487,13504,13505,
  13506,13507,13577,13578,13614,13615,13667,13671,13674,13675,13677,13678,13679,13681,13682,13685,13686,13691,
  13693,13716,13717,13721,13722,13785,13787,13788,13827,13828,13829,13830,13831,13863,13864,13868,13869,13870,
  13876,13880,13910,13919,13920,13953,13962,13963,13994,13995,13996,13997,14069,14070,14072,14082,14083,14091,
  14129,14130,14140,14145,14147,14150,14151,14152,14156,14157,14158,14252,14257,14258,14262,14263,14298,14299,
  14300,14301,14305,14306,14307,14310,14311,14312,14343,14346,14347,14348,14354,14355,14356,14357,14386,14387,
  14392,14393,14401,14403,14404,14426,14427,14429,14430,14431,14482,14485,14486,14538,14539,14576,14577,14581,
  14610,14611,14618,14633,14634,14635,14636,14640,14641,14654,14685,14686,14687,14692,14693,14698,14699,14700,
  14701,14702,14719,14720,14721,14723,14724,14725,14726,14728,14729,14730,14765
 ]);
 function gate(state,world=0){
  if(![0,1].includes(+world))throw Error('装備Buffの世界条件が不正です');
  if(+world!==1)return state;
  return {...state,world:1,composite:(state.composite||[]).map(row=>{
   const key=id(row),d=records.get(key);
   if(preOnly.has(key)||d&&d.effects.every(e=>(e.flags&0x300)===0x100))return {...row,enabled:false};
   if(!reviewed.has(key))return row;
   const out={...row};
   for(const {field,war} of reviewed.get(key)){
    if(war)continue;
    if(isEffect(field))out.extraEffects=(out.extraEffects||[]).filter(e=>!(e.name===effectName(field)&&e.note==='装備効果'));
    else out[field]=0;
   }
   return out;
  })};
 }
 function collect(rows,world=0){
  if(![0,1].includes(+world))throw Error('装備Buffの世界条件が不正です');
  const seen=new Set(),skills={},elements={},reductions={},names=[];
  for(const row of rows||[]){
   const d=records.get(id(row));if(!d||row.enabled===false||row.excluded||seen.has(d.id))continue;
   seen.add(d.id);if(+world===1&&d.effects.every(e=>(e.flags&0x300)===0x100))continue;names.push(d.name);
   for(const e of d.effects){
    if(e.kind===235){const name=({15:'薬調合',18:'包帯',40:'キック',47:'調教',51:'音楽',52:'シャウト',56:'破壊魔法',57:'回復魔法',58:'神秘魔法',59:'強化魔法',62:'死の魔法',66:'暗黒命令'})[e.selector];if(name)skills[name]=f((skills[name]||0)+e.value);}
    if(e.kind===275)elements[e.selector]=f((elements[e.selector]||0)+e.value);
    if(e.kind===273)reductions[e.selector]=f((reductions[e.selector]||0)+e.value);
   }
  }
  return {skills,elements,reductions,names};
 }
 function incomingElement(rows,amount,element,world=0){
  const label=({3:'火',4:'水',5:'風',6:'地'})[element];if(!label)throw Error('軽減対象の属性が不正です');
  if(amount==null||amount===''||!Number.isFinite(+amount)||+amount<0)throw Error('軽減前の'+label+'属性要求量を指定してください');
  const pct=collect(rows,world).reductions[element]||0;
  return {before:+amount,percent:pct,after:f(f(+amount)*(1-f(pct)*f(.01))),scope:'この装備のkind273が選択された条件の量。最終HP減少量とは別で、他の軽減・反射・耐性・上限処理は含みません。'};
 }
 const incomingFire=(rows,amount,world=0)=>incomingElement(rows,amount,3,world);
 const incomingWater=(rows,amount,world=0)=>incomingElement(rows,amount,4,world);
 // Standard movement only. The resolved calculator order stands in for
 // the actor's live slots. 263 and 266 each consume their FIRST entry.
 function movementRates(rows,world=0){
  let magic=0,avoid=0;
  for(const row of rows||[]){
   if(row.enabled===false||row.excluded)continue;
   if(!magic&&+row.convMagicSpeedRate)magic=+row.convMagicSpeedRate;
   if(!avoid&&+row.clientBuffDefinitionId===11584){
    const e=row.extraEffects?.find(e=>e.name==='回避から移動速度への変換率'&&e.unit==='%');
    avoid=+e?.value||0;
   }
   if(magic&&avoid)break;
  }
  if(+world===1||!(magic||avoid))return null;
  return {magic,avoid};
 }
 function standardMovement(values,rates){
  let speed=values.speed;
  if(!rates)return speed;
  if(rates.magic)speed=f(speed+values.magic*f(rates.magic)*f(.01));
  if(rates.avoid)speed+=values.avoid*f(rates.avoid)*f(.01);
  return Math.max(0,speed);
 }
 function magicToHit(rows,magic,baseHit,world=0){
  if(![0,1].includes(+world)||!Number.isFinite(magic)||!Number.isFinite(baseHit)||!Number.isFinite(f(magic))||!Number.isFinite(f(baseHit)))throw Error('魔力・補正前命中・世界条件を指定してください');
  const seen=new Set();let rate=0;
  for(const row of rows||[]){const d=records.get(id(row));if(!d||row.enabled===false||row.excluded||seen.has(d.id))continue;seen.add(d.id);
   let sum=rate;for(const e of d.effects)if(e.kind===284){const bits=e.flags&0x300;
    if(bits===0x100&&+world===1||bits===0x200&&+world!==1)continue;
    if(e.qualifier||e.other10||e.other18||e.flags&0x1000)throw Error('未対応の魔力→命中条件です');
    sum+=f(e.value)*f(.01);
   }rate=f(sum);
  }
  const before=f(baseHit),addition=f(f(magic)*rate),after=rate?f(before+f(magic)*rate):baseHit;
  return {before,rate,addition,after,scope:'有効な装備Buffの魔力→命中加算。不可視認識・射程・サーバーの最終命中判定は含まない。'};
 }
 function mainAttackSources(rows,world=0){
  const seen=new Set();return (rows||[]).flatMap(row=>{const d=records.get(id(row));if(!d||row.enabled===false||row.excluded||seen.has(d.id))return [];seen.add(d.id);
   return d.effects.filter(e=>e.kind===108&&!(+world===1&&(e.flags&0x300)===0x100)).map(e=>({name:d.name,percent:100-e.value,skill:'全武器',kind:'attack',excludeUnarmed:false}));});
 }
 const mithrilIds=new Set(sources.flatMap(source=>source.mithrilWeaponIds||[]));
 const elementNames={2:'無',3:'火',4:'水',5:'風',6:'地'};
 function mithrilWeapon(row){
  const id=String(row?.catalogId||'').match(/^official-weapon-(\d+)$/);
  return mithrilIds.has(Number(id?id[1]:row?.officialId));
 }
 function normalizeElement(value){
  const n=Number(value),level=n%10;
  return Number.isInteger(n)&&Object.hasOwn(elementNames,Math.floor(n/10))&&level>=1&&level<=5?n:0;
 }
 function weaponElements(rows){
  const result={};
  const hands=['武器: 右手','武器: 左手'].map(slot=>rows.find(r=>r.slot===slot&&r.enabled!==false&&!r.excluded));
  for(const row of hands){
   const n=normalizeElement(row?.mithrilElement);
   if(n&&mithrilWeapon(row)){
    const element=Math.floor(n/10);
    result[element]=Math.max(result[element]||0,2*(n%10));
   }
   if(row?.weaponTwoHanded==='○')break;
  }
  return result;
 }
 const api=Object.freeze({completeEquipment,sharedGroup,movementRates,standardMovement,mithrilWeapon,normalizeElement,elementNames,weaponElements,mainAttackSources,gate,collect,incomingElement,incomingFire,incomingWater,magicToHit,records:data.records});
 if(common)module.exports=api;else root.MOE_EQUIPMENT_BUFF_NUMERICS=api;
})(globalThis);
