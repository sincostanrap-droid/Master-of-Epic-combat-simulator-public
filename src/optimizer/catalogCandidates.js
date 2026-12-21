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
    items = equipmentCatalogItems();
    byId = new Map(items.map(i => [idOf(i), i]));
    rules = new Map(REVIEWED_BUFF_CATALOG_PHASE1.map(r => [r.id,r]));
    numericPages = new Map(MOE_COMBAT_CATALOG_INDEX.entries.map(e => [e.key,e.page]));
    const ids = new Map();
    for (const b of buffCatalogItems()) {
      for (const value of [b.id,b.officialTechnicId,b.catalogId]) {
        if (value && !ids.has(String(value))) ids.set(String(value),b);
      }
    }
    lookup = key => ids.get(String(key || '')) || null;
    hints = new Map();
  }
  function inventory() {
    const foods = [...rules.values()].filter(isFood).length;
    return {equipment:items.length, foods, techniques:rules.size-foods, pets:MOE_PET_BUFF_CATALOG.catalogs.length};
  }
  function choices() {
    const out=[];
    for (const item of items) for (const slot of optionsFor(item))
      out.push(['c:'+idOf(item)+':'+slots.indexOf(slot),item.name,slot,'item:'+idOf(item)]);
    for (const rule of rules.values()) {
      if (!rule.wikiRow?.isAttack && rule.wikiTimeStatus?.kind!=='instant')
        out.push(['rule:'+rule.id,rule.name,isFood(rule)?'食べ物':'技・魔法']);
    }
    for (const pet of MOE_PET_BUFF_CATALOG.catalogs) out.push(['pet:'+pet.id,pet.name+'　'+pet.mode,'ペット']);
    return out;
  }
  function exampleEquipment() {
    return ['official-weapon-583','wiki-ammo-arrow-2'].map(id=>byId.get(id)).filter(Boolean).map(i=>toRow(i,{},i.slot));
  }
  function toRow(item, settings, slot) {
    const grade = settings.quality === 'HG_MG' ? 'HG_MG' : 'raw';
    return {...catalogEquipmentToRow(item, grade, settings.enhancement || 0, slot, lookup), enabled:true};
  }
  function groupKeys(row) {
    return [...new Set([buffGroupName(row), ...activeBuffGroupTags(row)].filter(Boolean).map(k => k.toLowerCase()))];
  }
  const extra = {hp:'HP',mp:'MP',st:'ST',ac:'AC',hit:'Hit',avoid:'Avoid',delay:'AttackDelay',cast:'MagicDelay',
    fire:'FireRes',water:'WaterRes',wind:'WindRes',earth:'EarthRes',neutral:'NeutralRes'};
  function values(row, isBuff) {
    const out = {};
    const put = (key, value) => {if (Number.isFinite(+value) && +value) out[key]=+value;};
    put('attack',isBuff ? row.flatAttack : row.attack);
    put('magic',isBuff ? row.flatMagic : row.magic);
    put('speed',isBuff ? row.flatSpeed : row.speed);
    put('crit',row.extraCritRatePct);
    put('reduction',row.extraDamageReducePct);
    for (const [key,suffix] of Object.entries(extra)) {
      put(key,row['extra'+suffix]);
      put(key+'Pct',row['extra'+suffix+'Pct']);
    }
    for (const k of ['attackPct','magicPct','speedPct','convMagicRate','convMagicSpeedRate','convSpeedRate','dmgPct']) put(k,row[k]);
    if (+row.special>1) put('special',+row.special-1);
    if (hasForcedEvasionValue(row.forcedEvasion)) put('forced',row.forcedEvasion);
    for (const e of row.extraEffects || []) {
      if (e.key === 'skillPlus' && e.name) put('skill:'+e.name,e.value);
    }
    return out;
  }
  function buffHint(row) {
    const effects=values(row,true);
    for (const effect of attackDelayBSourcesFromResolvedState({composite:[row]})) {
      const key='shorten:'+effect.skill;
      effects[key]=Math.max(effects[key]||0,effect.percent);
    }
    return {effects,groups:groupKeys(row),cost:row.slot===false?0:1};
  }
  function equipmentHint(row) {
    const body = values(row,false);
    const b = row.equipBuffEnabled ? equipmentBuffToCompositeRow(row) : null;
    const hint = b?.enabled ? buffHint(b) : null;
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
    return 'v2-'+(sum>>>0);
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
  function equipmentPool(st,s,policy,progress) {
    const pool=slots.map(()=>[]), locked=new Map(), excluded=new Set(), registered=new Set();
    const skills=st.skillSim.skills;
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
      if (i<0) return reject('不明な部位です。');
      if (row?.optimizerExcluded || excluded.has(id) || (enforce && policy[id]==='excluded') || banned.has(key) || (id && banned.has('item:'+id))) return reject('除外指定があります。');
      if (item && s.gender && item.equipGender && item.equipGender!=='ALL' && item.equipGender!==s.gender) return reject('性別条件を確認してください。');
      const req = row ? (row.weaponReq?.some(r=>r.required) ? row.weaponReq : row.armorRequirements) : item.requirements || item.weaponReq;
      if (s.requireSkills && !skillOK(req,skills)) return reject('スキルが不足しています。');
      const isWeapon = i<2 && (row ? weaponRowHasCalcData(row) : item.category==='weapon');
      const weaponSkills = !isWeapon ? [] : row ? optimizerWeaponSkillNames(row) :
        (item.weaponReq || []).map(r=>r.name).filter(n=>OPTIMIZER_MAIN_WEAPON_SKILLS.includes(n));
      if (s.weapon && isWeapon && !weaponSkills.includes(s.weapon)) return reject('武器種が一致しません。');
      const cached = row;
      const weaponInfo = row || item;
      const hint = row ? equipmentHint(row) : getHint(item);
      const base = {...hint.body};
      if (!row && item.category!=='weapon' && (s.quality==='HG_MG' || s.enhancement)) {
        base.ac=(base.ac||0)+catalogItemWithQuality(item,s.quality,s.enhancement).armorClass-(+item.armorClass||0);
      }
      // A proposal attaches request-specific score vectors. Keep the shared
      // catalog index immutable across searches with different objectives.
      const entry = {key,alias,id,slot:i,origin,index,fixed:!!fixed,body:base,bonuses:hint.bonus?[{...hint.bonus}]:[],hard:hint.hard,
        row:cached, item, name:row?.name||item?.name, weapon:isWeapon, weaponSkills,
        both:isWeapon && (row ? optimizerWeaponUsesBothHands(row) : weaponSkills.includes('弓') || /2HAND|両手/i.test(item.weaponHand || item.equip || '')),
        projectile:isWeapon ? projectileWeaponKind(weaponInfo) : '',
        ammo:i===2 ? ({arrow:'bow',bullet:'gun'}[item?.ammoKind] || optimizerAmmoKind(weaponInfo)) : '',
        gender:['男','女'].includes(item?.equipGender)?item.equipGender:''};
      if (entry.weapon || i===2) {
        base.weapon=+(row || catalogItemWithQuality(item,s.quality,s.enhancement)).weaponDamage || 0;
        base.interval=+weaponInfo.weaponAttackInterval || 0;
      }
      if (fixed) {
        if (locked.has(i)) throw Error(slot+' に固定装備が複数あります。');
        locked.set(i,entry);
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
  function conditions(rule,st,s) {
    const wiki=rule.wikiRow;
    if (isFood(rule)) return {};
    // Existing explicit reviewed effects are retained even if the wiki record
    // has no recipient. Unresolved actions and attacks are never stat Buffs.
    if (wiki?.isAttack || rule.wikiTimeStatus?.kind==='instant' || wiki?.recipient==='other' ||
        (wiki && !wiki.prior && wiki.recipient!=='player')) return null;
    const own=s.tech==='own', req=wiki?.requirements || [];
    if (own && (!req.length || !skillOK(req,st.skillSim.skills) ||
        !techniqueMasteryCondition(wiki,st).ok)) return null;
    const skillName=rule.skillLabel || req[0]?.skill;
    const skill=own ? +st.skillSim.skills[skillName] : s.casterSkill;
    if (own && /skill/i.test(rule.inputKind) && !Number.isFinite(skill)) return null;
    const input={skill:skill||0,magic:s.casterMagic};
    for (const option of rule.catalogOptions || []) {
      if (option.defaultValue!=null) input[option.key]=option.defaultValue;
    }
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
      const name=rows[0].name, familyId=family(rows[0]);
      const alias=buffId(rows[0])?'rule:'+buffId(rows[0]):key;
      fixed=fixed || pins.has(key) || pins.has(alias);
      const reject=reason=>{
        if (fixed) throw Error('固定Buff「'+name+'」を使用できません。'+reason);
        if (!indexes) skip(reason);
      };
      if (banned.has(key) || banned.has(alias) || rows.some(r=>r.excluded || (r.fixed&&!r.enabled))) return reject('除外または固定OFFです。');
      if (s[kind]==='none') return reject('探索対象から外れています。');
      const timed=rows.map(row=>{
        const d=buffDurationSeconds(row);
        const override=MOESustainedAttack.number(row.sustainDurationSeconds);
        return override ?? d;
      });
      if (s.minDuration>0 && timed.some(d=>!(d>=s.minDuration))) return reject('効果時間が不足または不明です。');
      if (!indexes && timed.some(d=>d===0)) return reject('即時効果です。');
      const incomplete=rows.some(r=>MOE_WIKI_PLAYER_EFFECTS.incomplete(r));
      if (incomplete) stats.incomplete++;
      if (incomplete && (s.completeOnly || s.dps)) return reject('計算未対応の効果を含んでいます。');
      if (s.sustained) {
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
      const bonuses=rows.map(buffHint);
      if (!fixed && !bonuses.some(b=>Object.keys(b.effects).length) && !rows.some(r=>MOE_ATTACK_FOLLOWUPS.hasBuffFollowup(r))) return reject('比較できる効果がありません。');
      const own = kind==='pets' ? MOE_PET_PARTY.usage({composite:rows}).own : 0;
      units.push({key,alias,name,kind,rows,indexes,fixed,timed,family:familyId,own,bonuses,incomplete,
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
      if (!(isFood(rule)?s.food==='all':['all','own'].includes(s.tech))) {skip('選択範囲外');continue;}
      const inputs=conditions(rule,st,s);
      if (inputs) candidates.push({rule,inputs});
      else skip(s.tech==='own'?'攻撃技・即時・対象外・必要条件不足':'攻撃技・即時・自身への効果の対象外');
    }
    // The registration adapter retains two numeric pages. Reading in page
    // order avoids loading the same file for each individual skill.
    const page = r=> numericPages.get(r.wikiPlayerKey) ?? -1;
    candidates.sort((a,b)=>page(a.rule)-page(b.rule));
    const numeric=MOE_BUFF_NUMERIC_REGISTRATION;
    let count=0;
    for (const {rule,inputs} of candidates) {
      if (!(++count%40)) progress('Buffの効果量と時間を計算中',count,candidates.length);
      if (!numeric.ready(rule)) await numeric.prepare(rule);
      if (!numeric.ready(rule)) throw Error('Buff計算データがありません。'+rule.name);
      const effect=rule.evaluate(inputs);
      if (effect.catalogNumericError || effect.catalogNumericDeferred) {skip('効果量未確定');continue;}
      const row={...reviewedBuffCatalogDefaultRow(),...effect,enabled:true,
        name:rule.name,tags:rule.conflictGroup || '',catalogRuleId:rule.id,catalogSource:'reviewed-buff-catalog-v1',catalogInputs:inputs};
      if (!rule.wikiRow?.prior && rule.wikiRow?.recipient && rule.wikiRow.recipient!=='player') row.slot=false;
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
  function materialize(entry,settings) {
    if (!entry.row) entry.row=toRow(entry.item,settings,slots[entry.slot]);
    return entry.row;
  }
  g.MOECatalogCandidates=Object.freeze({initialize,inventory,slots,equipmentPool,externalPool,materialize,buildIndex,useIndex,revision,choices,exampleEquipment});
})(globalThis);
