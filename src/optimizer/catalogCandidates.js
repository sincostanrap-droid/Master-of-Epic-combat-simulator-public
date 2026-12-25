/* Worker-only catalog adapters. Hints guide proposal order, never displayed
 * numbers, admission of a completed build or the final ranking. */
(function(g) {
  'use strict';
  let items, byId, lookup, rules, numericPages, hints;
  const slots = EQUIPMENT_SLOTS.map(e => e.slot);
  const idOf = item => String(item.catalogId || item.id || '');
  const optionsFor = item => catalogEquipmentSlots(item);
  const buffId = row => row.catalogRuleId || '';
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
      else if(rulesByName.get(key)?.wikiRow?.internalId!==r.wikiRow?.internalId)rulesByName.set(key,null);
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
    return !otherOnly(rule) && (s.tech==='own' || s.tech==='mixed' && !supportAvailable(rule));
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
  const ammoItemIds=new Map([["wiki-ammo-arrow-8",1189],["wiki-ammo-arrow-19",5119],["wiki-ammo-bullet-4",1489],["wiki-ammo-bullet-5",1490]]);
  function restricted(item){
    const id=Number(item?.officialId||String(item?.catalogId||'').match(/^official-\w+-(\d+)$/)?.[1]);
    // User-confirmed unavailable; keep normal catalog data intact.
    if(id===8161||item?.catalogPreviewOnly===true)return true;
    if(npcEquipmentIds.has(id)||npcEquipmentIds.has(ammoItemIds.get(item?.catalogId)))return true;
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
    return 'v12-'+(sum>>>0);
  }
  function buildIndex() {
    return {revision:revision(),entries:items.map(item=>{
      const h=getHint(item);
      return [h.body,h.bonus,h.hard];
    })};
  }
  function useIndex(data) {
    if (data?.revision!==revision() || data.entries?.length!==items.length) return false;
    const entries=new Map();
    for (let i=0;i<items.length;i++) {
      if (!Array.isArray(data.entries[i])) return false;
      const [body,bonus,hard]=data.entries[i];
      if (!body || !Array.isArray(hard) || (bonus && (!bonus.effects || !Array.isArray(bonus.groups)))) return false;
      entries.set(idOf(items[i]),{body,bonus,hard});
    }
    hints=entries;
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
      if(!u?.setupGear?.length) return;
      const choices=u.setupSetSlots?.length?u.setupSetSlots.map(slot=>u.setupGear.filter(item=>item.slot===slot)):[u.setupGear];
      for(const options of choices)if(options.length)
        take(options.map(item=>gate(loadoutRequirements(item.requirements,item.slot,false),item.name+'（発動時）')));
    }
    if(s.castPlanRule?.wikiRow) {
      const rule=s.castPlanRule;
      shared.push(...gate(rule.wikiRow.requirements||[],rule.name));
      if(s.castGear?.setupGear)withCastGear(s.castGear);
      else take(add(normalize(rule.name)));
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
        shared.push(...gate(wiki.requirements,row.name));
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
      if (i<0) return reject('不明な部位です。');
      if (row?.optimizerExcluded || excluded.has(id) || (enforce && policy[id]==='excluded') || banned.has(key) || (id && banned.has('item:'+id))) return reject('除外指定があります。');
      if (item && s.gender && item.equipGender && item.equipGender!=='ALL' && item.equipGender!==s.gender) return reject('性別条件を確認してください。');
      const req = loadoutRequirements(row ? (row.weaponReq?.some(r=>r.required) ? row.weaponReq : row.armorRequirements) : item.requirements || item.weaponReq,slot,countArmorClass);
      if (s.requireSkills && !skillOK(req,skills)) return reject('スキルが不足しています。');
      const isWeapon = i<2 && (row ? weaponRowHasCalcData(row) : item.category==='weapon');
      const weaponSkills = !isWeapon ? [] : row ? optimizerWeaponSkillNames(row) :
        (item.weaponReq || []).map(r=>r.name).filter(n=>OPTIMIZER_MAIN_WEAPON_SKILLS.includes(n));
      if (s.weapon && isWeapon && !weaponSkills.includes(s.weapon)) return reject('武器種が一致しません。');
      const cached = row;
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
        row:cached, item, name:row?.name||item?.name, weapon:isWeapon, weaponSkills, skillRequirements:req,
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
      if (locked.has(i)) pool[i]=[locked.get(i)];
      else if (s.equipment==='current') pool[i]=[];
    }
    if (s.weapon && !pool.slice(0,2).flat().some(e=>e.weaponSkills.includes(s.weapon))) throw Error(s.weapon+' の武器候補がありません。武器種・スキル・固定指定を確認してください。');
    return {pool,locked};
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
  function setupRequirementsMet(u,gear){
    if(!u.requires)return true;
    const matching=gear.filter(e=>e && u.requires.includes(e.grants));
    return u.setupSetSlots?.length?u.setupSetSlots.every(slot=>matching.some(e=>slots[e.slot]===slot)):matching.length>0;
  }
  function equipmentEffectId(row) {
    return row?.equipBuffEnabled ? Number(row.equipBuffTechnicId || String(row.equipBuffCatalogId||'').replace(/^technic-/,'')) : 0;
  }
  // Reviewed self-effects that were not classified as player-targeted by
  // the general importer. Never admit every row with an unknown recipient.
  const reviewedSelf=new Set([83,1633,1570,14487,9509,13605,1632,347]);
  function actionRestriction(id,s) {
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
    const requires=grant && !outside && (s.strictGear || keepGrantGear.has(id)) ? grant : null;
    const setupGear=grant?gearForActivation(wiki,id,grant):null;
    const setupSetSlots=requiredSetSlots.get(id)||null;
    const setupAssumed=!!grant&&!observedSwap.has(id)&&!requires&&!outside;
    const label=({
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
    return {requires,note,setupGear,setupSetSlots,setupAssumed,otherOnly:otherOnly(rule)};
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
    if (requireCurrent && id===2429 && !(+st.skillSim.skills['生命力']>=70)) return null;
    if (isOwn(s,rule) && (!req.length || requireCurrent && (id!==14487 && !skillOK(req,st.skillSim.skills) ||
        !equipmentGrant(wiki,id) && !techniqueMasteryCondition(wiki,st).ok))) return null;
    const skillName=rule.skillLabel || req[0]?.skill;
    const override=Object.hasOwn(s.castOverrides||{},rule.id)?s.castOverrides[rule.id]:null;
    const profile=skillProfile(s,rule,own);
    const floor=s.skillBudget || s.tech==='all' ? +(req.find(r=>r.skill===skillName)?.min||0) : 0;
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
      if(indexes && kind==='tech' && ['own','mixed'].includes(s.tech)){
        for(const r of rows){
          const rule=ruleFor(r);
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
            if (s.renew==='refresh') r.sustainDowntimeSeconds=s.downtime;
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
      const {requires,note,setupGear,setupSetSlots,setupAssumed,otherOnly:onlyOther}=kind==='tech'?activation(rows[0],s):{};
      const castRole=kind==='tech'?recipientRole(s,ruleFor(rows[0]),rows[0]):'';
      units.push({key,alias,name,kind,rows,indexes,fixed,timed,family:familyId,own,bonuses,incomplete,requires,note,setupGear,setupSetSlots,setupAssumed,castRole,onlyOther,
        identity:familyId?'pet:'+familyId:buffId(rows[0]) || ''});
    }
    const saved=normalizeCompositeRows(st.composite);
    saved.forEach((row,i)=>{
      // One pet produces an indivisible package. Excluding any member
      // prevents reintroducing the same family through catalog variants.
      const key=petId(row)?'pet:'+petId(row):'b:'+i+':'+encodeURIComponent(buffId(row)||row.name||'');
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
        if(evaluate)selfCasts.set(row,{evaluate,skillPinned});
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
  g.MOECatalogCandidates=Object.freeze({skillPlan,otherOnly,supportAvailable,describeActivation:activation,setupRequirementsMet,movementStats,swimFactor,swimBonusLimit,waterSpeed,boostStats,elementBoostPercents,castUnits,initialize,inventory,slots,equipmentPool,externalPool,equipmentEffectId,materialize,buildIndex,useIndex,revision,choices});
})(globalThis);
