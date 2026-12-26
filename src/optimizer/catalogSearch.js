/* Full-catalog search driver. Ranking and hard constraints are always based
 * on the existing calculator. A proposal is never displayed before validation. */
(function(g) {
  'use strict';
  const C=g.MOECatalogCandidates;
  const epsilon=1e-6;
  const minimize=new Set(['delay','cast','castPct','slots']);
  function sign(key) { return minimize.has(key)?-1:1; }
  function settingsFor(raw,st,inputs) {
    const s={equipment:'all',food:'all',tech:'all',pets:'all',maxSlots:24,maxPets:3,objectives:['attack','hp','slots'],
      conditions:[],budget:10,petLevel:150,minDuration:0,ownMagic:100,casterMagic:100,quality:'raw',enhancement:0,
      weapon:'',gender:'',requireSkills:false,minutes:3,renew:'once',downtime:null,critical:false,...raw};
    for(const [key,max,name] of [['changeLimit',C.slots.length,'変更部位数'],['goldLimit',Number.MAX_SAFE_INTEGER,'購入予算']]){
      if(s[key]!=null && (!Number.isSafeInteger(s[key])||s[key]<0||s[key]>max))throw Error(name+'を確認してください。');
    }
    s.limited=s.goldLimit!=null||s.changeLimit!=null;
    s.baseSkills=st.skillSim.skills;
    s.castGap=s.castGap??0;
    if(!Number.isFinite(s.castGap)||s.castGap<0||s.castGap>3600)throw Error('付与間隔は0～3600秒で指定してください。');
    s.planCasts=!!(s.planCasts||s.autoMagic||s.swapGear||s.castGap||s.strictActivation||s.limited||s.availability);
    if(s.strictActivation&&s.tech==='all')s.tech='mixed';
    const overrides=Object.create(null);
    for (const [key,row] of Object.entries(s.castOverrides||{})) {
      const valid={};
      for (const [field,max] of [['skill',214748.3647],['magic',1000]]) {
        const value=row?.[field];
        if (Number.isFinite(value) && value>=0 && value<=max) valid[field]=value;
      }
      if (Object.keys(valid).length) overrides[key]=valid;
    }
    s.castOverrides=overrides;
    const profiles=Object.create(null);
    for (const [skill,row] of Object.entries(s.skillProfiles||{})) {
      if (!skill || skill.length>60) continue;
      const value={};
      for (const mode of ['own','external']) if(Number.isFinite(row?.[mode]) && row[mode]>=0 && row[mode]<=214748.3647) value[mode]=row[mode];
      if(Object.keys(value).length) profiles[skill]=value;
    }
    s.skillProfiles=profiles;
    const castElements={};
    for(const role of ['own','external']){
      const values={};
      for(const element of [2,3,4,5,6]){
        const value=s.castElements?.[role]?.[element];
        if(Number.isFinite(value)&&value>=-100&&value<=1000)values[element]=value;
      }
      if(Object.keys(values).length)castElements[role]=values;
    }
    s.castElements=castElements;
    s.objectives=[...new Set(s.objectives.filter(Boolean))];
    if (!s.objectives.length) throw Error('目的を選択してください。');
    // A fixed battle length makes total damage and average DPS equivalent
    // for ranking. The public result keeps both unrounded quantities.
    s.objectives=[...new Set(s.objectives.map(k=>k==='battleDamage'?'sustainedDps':k))];
    s.sustained=s.objectives.includes('sustainedDps');
    s.dps=s.sustained || s.objectives.includes('attackDps');
    if(s.sustained){
      if(s.battleSeconds!=null)s.minutes=s.battleSeconds/60;
      if(!Number.isFinite(s.minutes)||s.minutes<1/60||s.minutes>60)throw Error('戦闘時間は1～3600秒で指定してください。');
    }
    s.conditions=s.conditions.map(c=>({...c}));
    const targets=[...s.objectives,...s.conditions.map(c=>c.key)];
    s.movementGoal=targets.some(k=>k==='swimSpeed'||k==='castMoveSpeed');
    s.delayGoal=targets.includes('delay');
    s.swimMap=s.swimMap==='nearSea' && (+inputs.equipmentBuffWorld||0)!==1?'nearSea':'ordinary';
    s.swimFactor=C.swimFactor(st.skillSim.skills['水泳'],s.swimMap);
    s.petGoal=targets.includes('petExp');
    s.boostGoal=s.petGoal||targets.some(k=>k.startsWith('element:'));
    if(targets.includes('castEffect')){
      s.castTarget=s.cast?.startsWith('numeric:')?s.cast.slice(8):s.cast;
      s.castNumeric=!!s.cast?.startsWith('numeric:');
      if(s.castNumeric && !s.castMetric)throw Error('比較するBuffの効果を選んでください。');
    }
    const damageGoal=targets.includes('damage');
    if (s.dps) {
      if (damageGoal && inputs.attackType && inputs.attackType!=='attack') throw Error('通常アタックDPSと技・魔法のダメージは、別々に比較してください。');
      inputs.attackType='attack';
    }
    s.skillPlanAction=damageGoal?inputs.attackType:null;
    s.heavy=damageGoal && inputs.attackType==='heavy';
    if (damageGoal && !s.skillBudget) {
      const eligibility=MOE_TECHNIQUE_DAMAGE.skillEligibility(inputs.attackType,st.skillSim.skills);
      if (eligibility.error) throw Error(eligibility.error);
    }
    if (s.heavy) s.weapon='こんぼう';
    s.targetCritPoints=Math.max(0,Math.min(100,Number(inputs.targetCritBonusPct)||0));
    s.magicAction=damageGoal&&MOE_TECHNIQUE_DAMAGE.get(inputs.attackType)?.family==='magic';
    s.techniqueAction=damageGoal&&!!inputs.attackType&&inputs.attackType!=='attack';
    s.offense=s.dps || [...s.objectives,...s.conditions.map(c=>c.key)].some(k=>k==='attack'||k==='damage');
    s.targetRace=normalizeTargetRaceKey(inputs.targetRace);
    for (const [key,max] of [['boostStage',5],['manaStage',4]]) {
      s[key]=Number(s[key]??1);
      if (!Number.isInteger(s[key]) || s[key]<1 || s[key]>max) throw Error('チャージ段階を確認してください。');
    }
    s.world=+inputs.equipmentBuffWorld||0;
    s.period=inputs.equipmentBuffPeriod||'';
    if (s.dps) {
      s.attackDps=optimizerAttackDpsConfig({...st.attackDps,criticalCancel:s.critical,sustainMinutes:s.minutes,
        weaponCategory:s.motionCategory || st.attackDps?.weaponCategory,
        gearMotion:s.motionProfile!=null || st.attackDps?.gearMotion===true,
        motionProfile:s.motionProfile || st.attackDps?.motionProfile,
        stDelayBonus:s.stDelayBonus ?? st.attackDps?.stDelayBonus});
      const need=100-s.targetCritPoints;
      if (s.critical && need>0 && !s.conditions.some(c=>c.key==='crit' && c.op==='gte' && c.value>=need))
        s.conditions.push({key:'crit',op:'gte',value:need});
    }
    if (s.objectives.includes('damage') && MOE_TECHNIQUE_DAMAGE.get(inputs.attackType)?.calculationSupported===false)
      throw Error('選択中の技はダメージ計算に対応していません。');
    if (s.sustained && s.renew==='refresh' && !(Number.isFinite(s.downtime) && s.downtime>=0))
      throw Error('かけ直しで攻撃を止める秒数を入力してください。');
    if (!Number.isInteger(s.maxSlots) || s.maxSlots<0 || s.maxSlots>24 || !Number.isInteger(s.maxPets) || s.maxPets<0 || s.maxPets>3)
      throw Error('Buff枠は0～24、ペット数は0～3の整数で指定してください。');
    if (!Number.isFinite(s.budget) || s.budget<=0 || s.budget>60) throw Error('探索時間を確認してください。');
    for (const c of s.conditions) {
      if (!Number.isFinite(c.value) || !['gte','lte','eq'].includes(c.op)) throw Error('必須条件の値を入力してください。');
      for (const d of s.conditions) if (c.key===d.key && c.op!=='lte' && d.op!=='gte' && c.value>d.value+epsilon)
        throw Error('同じ項目の下限が上限を超えています。必須条件を確認してください。');
    }
    return s;
  }
  function summarize(m) {
    const t=m.totalStats, e=m.extraStats;
    const shortening=optimizerAttackDelayBSelection(m,{});
    return {attack:m.atk, damage:m.finalDamage, magic:m.stats.magic, speed:m.stats.speed, hit:m.playerHit, hitRate:m.hitRatePct,
      hp:t.hp,mp:t.mp,st:t.st,weight:t.weight,avoid:m.forcedEvasion ?? t.avoid,ac:m.defense,crit:Math.max(0,Math.min(100,+e.extraCritRatePct||0)),
      delay:Math.max(-60,+e.extraAttackDelay||0),cast:e.extraMagicDelay,castPct:e.extraMagicDelayPct,reduction:e.extraDamageReducePct,
      shortening:shortening?.percent || 0,shorteningSource:shortening?.name || '',
      fire:t.fireRes,water:t.waterRes,earth:t.earthRes,wind:t.windRes,neutral:t.neutralRes,
      slots:m.slots.total,pets:m.petParty.total,
      attackDps:m.attackDps?.optimizationSupported ? m.attackDps.continuousDps : null,
      attackDpsMotion:m.attackDps?.supported ? {label:m.attackDps.motion.label,category:m.attackDps.category,provider:m.attackDps.motionProvider?.name,
        lock:m.attackDps.motionLockSec,delay:m.attackDps.delaySec,period:m.attackDps.periodSec} : null,
      sustainedDps:m.sustainedAttack?.supported ? m.sustainedAttack.averageDps : null,
      battleDamage:m.sustainedAttack?.totalDamage,attackSeconds:m.sustainedAttack?.attackSeconds,
      seconds:m.sustainedAttack?.seconds,downtime:m.sustainedAttack?.downtimeSeconds, refreshes:m.sustainedAttack?.refreshes,
      ...Object.fromEntries(Object.entries(m.skillPlusTotals||{}).map(([k,v])=>['skill:'+k,v]))};
  }
  function value(stats,key) {return key.startsWith('skill:') ? (stats[key] || 0) : stats[key];}
  function gap(v,c) {
    if (!Number.isFinite(v)) return Infinity;
    const d=c.op==='gte'?c.value-v:c.op==='lte'?v-c.value:Math.abs(c.value-v);
    return d>epsilon ? d : 0;
  }
  // The calculator accepts prepared equipment rows. Only a single search
  // shares them. The group winners, stat caps, mastery, slots, pet count and
  // damage are still evaluated by computeMetrics on every distinct build.
  function prepareEquipment(st) {
    const normalized=new WeakMap(), effects=new WeakMap(), buffs=new WeakMap(), armor=new WeakMap();
    // Rows are immutable. Generated skill plans can change mastery and armor.
    // Keep group suppression, order, duration and final damage per build.
    const mastery=expandSkillSimMasteryBuffState({...st,composite:[]});
    const catalog={
      masteries:active=>({...active,other:mastery.other,
        composite:active.composite.filter(r=>r.catalogSource!=='skillSimMastery').concat(mastery.composite)}),
      normalize:row=>{
        if (!buffs.has(row)) buffs.set(row,normalizeCompositeRows([row])[0]);
        return buffs.get(row);
      },
      armor:row=>{
        if (!armor.has(row)) armor.set(row,equipmentArmorAC(row,st.skillSim));
        return armor.get(row);
      }
    };
    const blanks=C.slots.map(slot=>defaultEquipmentCandidate(slot,true));
    function buffRow(row) {
      if (!effects.has(row)) {
        const resolved=resolveEquipmentBuffRow(row);
        const hasEffect=equipmentBuffHasEffect(resolved);
        const stackKey=hasEffect?equipmentBuffStackKey(resolved):'';
        const prototype=hasEffect?equipmentBuffToCompositeRow(restoreEquipmentBuffCompatibilityGroups(clone(resolved))):null;
        effects.set(row,{hasEffect,stackKey,copyComposite:()=>prototype});
      }
      return effects.get(row);
    }
    return (equipment,skillSim=st.skillSim)=>{
      const selected=equipment.map(r=>{
        if (!normalized.has(r)) normalized.set(r,normalizeEquipmentCandidate(r));
        return normalized.get(r);
      });
      const occupied=new Set(selected.map(r=>r.slot));
      const activeCatalog=skillSim===st.skillSim?catalog:{...catalog,masteries:expandSkillSimMasteryBuffState,
        armor:row=>equipmentArmorAC(row,skillSim)};
      return {catalog:activeCatalog,normalizedEquipment:selected.concat(blanks.filter(r=>!occupied.has(r.slot))),buffRow,equipmentBuffCompositeOnly:true};
    };
  }
  function adjustedInputs(st,inputs,s){
    if(!s.skillBudget||st.skillSim.skills===s.baseSkills)return inputs;
    const skills=st.skillSim.skills;
    return {...inputs,
      str:skills['筋力']!==s.baseSkills['筋力']?skills['筋力']:inputs.str,
      spirit:skills['精神力']!==s.baseSkills['精神力']?skills['精神力']:inputs.spirit};
  }
  function official(st,inputs,s,prepared=null,renew=null) {
    inputs=adjustedInputs(st,inputs,s);
    const capture={};
    const m=computeMetrics(st,s.dps ? {...inputs, attackType:'attack',techMultiplier:1,allowCrit:s.critical,critRate:s.critical?1:0} : inputs,capture,prepared);
    if (s.dps) {
      optimizerAttachAttackDps(m,s,capture);
      if (s.sustained && m.attackDps.optimizationSupported) {
        // An expiry segment needs one instantaneous DPS calculation. Running
        // a second sustained simulation inside each segment is exponential.
        const single={...s,sustained:false,objective:'attackDps',requireMotionLimit:!!s.motion};
        const perSegment=prepared && {
          resolved:capture.resolvedBuffState,renew,
          segment:composite=>official({...st,composite},inputs,single,prepared).m
        };
        m.sustainedAttack=computeSustainedAttack(st,inputs,s.attackDps,single,m,perSegment);
      }
    }
    const stats=summarize(m);
    const rows=capture.resolvedBuffState.composite;
    const elements=s.boostGoal || s.castTarget ? C.elementBoostPercents(rows,m,s) : null;
    if(s.boostGoal)Object.assign(stats,C.boostStats(rows,m,s,elements));
    if(s.movementGoal)Object.assign(stats,C.movementStats(capture.normalizedEquipment,rows,st.skillSim.skills,s.world,s.swimMap,capture.movementInputs));
    if(s.delayGoal) {
      const delays=collectAttackDpsDelaySourcesPrepared(capture.normalizedEquipment,capture.resolvedBuffState,capture.catalogRows);
      stats.delay=Math.max(-60,delays.total);
    }
    if(s.castTarget)stats.castEffect=s.evaluateCast(st,m,elements,rows);
    return {m,stats,resolved:capture.resolvedBuffState,elements};
  }
  function compare(a,b) {
    if (a.penalty!==b.penalty) return a.penalty-b.penalty;
    for (let i=0;i<a.rank.length;i++) {
      if (a.rank[i]!==b.rank[i]) return b.rank[i]-a.rank[i];
    }
    return a.key<b.key?-1:a.key>b.key?1:0;
  }
  function checks(m,stats,resolved,s,external) {
    const missing=[],reasons=[];
    let penalty=0;
    const check=c=>{
      const v=value(stats,c.key),distance=gap(v,c);
      if (distance) {
        missing.push({...c,actual:v,distance});
        penalty+=.05 + Math.min(50,distance/Math.max(10,Math.abs(c.value)));
      }
    };
    for (const c of s.conditions) check(c);
    check({key:'slots',op:'lte',value:s.maxSlots});
    check({key:'pets',op:'lte',value:s.maxPets});
    if (s.dps) {
      if (!m.attackDps.optimizationSupported) reasons.push(...m.attackDps.optimizationReasons);
      if (s.motion && optimizerMotionLimitMissing(m,{objective:'attackDps',requireMotionLimit:true})>0)
        reasons.push('モーション上限に届きません。');
      if (s.sustained && m.sustainedAttack?.supported===false) reasons.push(...m.sustainedAttack.reasons);
    }
    if (s.objectives.some(k=>!Number.isFinite(value(stats,k))) && !reasons.length) reasons.push('選んだ目的の評価値が未確定です。');
    const conflicts=resolved.composite.filter(r=>r._suppressedByGroup)
      .map(r=>({name:r.name,winners:[...new Set(r._catalogWinners||[])]}));
    const suppressed=conflicts.map(r=>r.name);
    // One suppressed effect can be unavoidable for a pet package. For a
    // single requested Buff the selected row itself has to be in effect.
    for (let i=0;i<external.length;i++) {
      if (resolved.composite[i] && !resolved.composite[i].enabled && !resolved.composite[i]._suppressedByGroup)
        reasons.push('発動条件外　'+external[i].name);
      if (resolved.composite[i]?._suppressedByGroup && !(MOE_PET_PARTY.isPet(external[i]) &&
          external.some((p,j)=>MOE_PET_PARTY.isPet(p) && p.catalogInputs.petId===external[i].catalogInputs.petId &&
            resolved.composite[j]?.enabled && !resolved.composite[j]._suppressedByGroup)))
        reasons.push('競合により無効　'+external[i].name);
    }
    penalty+=reasons.length*10;
    return {missing,reasons,penalty,suppressed,conflicts};
  }
  function mainWeapon(gear) {return gear[0]?.weapon ? gear[0] : gear[1]?.weapon ? gear[1] : null;}
  function legal(gear,buffs,s,locks,fixed) {
    const tags=new Set(),identities=new Set();
    let gender=s.gender;
    for (const [i,entry] of locks) if (gear[i]!==entry) return false;
    if (!fixed.every(unit=>buffs.includes(unit))) return false;
    if (gear[0] && gear[1] && (gear[0].both || gear[1].both)) return false;
    for (const entry of gear) if (entry) {
      if (gender && entry.gender && gender!==entry.gender) return false;
      if (entry.gender) gender=entry.gender;
      // Hints may order proposals, never decide admission of a build.
      if (!entry.checkedTags) entry.checkedTags=[...new Set(optimizerEquipmentConflictKeys(C.materialize(entry,s)))];
      for (const tag of entry.checkedTags) {
        if (tags.has(tag)) return false;
        tags.add(tag);
      }
    }
    for (const u of buffs) if (u.identity) {
      if (identities.has(u.identity)) return false;
      identities.add(u.identity);
    }
    const main=mainWeapon(gear);
    if (s.weapon && !main?.weaponSkills.includes(s.weapon)) return false;
    if (s.castGear && !C.setupRequirementsMet(s.castGear,gear)) return false;
    for (const u of buffs) if (!C.setupRequirementsMet(u,gear)) return false;
    if (main?.projectile!=='gun' && buffs.some(u=>u.rows.some(r=>r.catalogInputs?.receivedEffect &&
        String(r.clientBuffDefinitionId)==='1490'))) return false;
    if (gear[2] && (!main?.projectile || gear[2].ammo && gear[2].ammo!==main.projectile)) return false;
    if (s.dps && (!main || !main.body.interval || main.projectile && !gear[2])) return false;
    return true;
  }
  // Compare slots, not item names. Emptying a slot is also a change.
  function replacements(gear,s){
    const changes=[];
    for(let i=0;i<gear.length;i++){
      const e=gear[i],prior=s.originalGear[i];
      if(!e&&!prior||e?.existing)continue;
      changes.push({slot:C.slots[i],from:prior?.name||'',to:e?.name||'',price:e?.price||0});
    }
    return changes;
  }
  function compact(gear,buffs,st,s) {
    // Preserve relative registration order, including first-wins effects.
    const selected=gear.filter(Boolean).sort((a,b)=>(a.index??Infinity)-(b.index??Infinity));
    const equipment=selected.map(e=>C.materialize(e,s));
    // One registered pet can have effects separated by other registered
    // rows. Restore the original order, including ties between refreshes.
    const casts=!s.planCasts&&['own','mixed'].includes(s.tech)?C.castUnits(buffs,equipment,s.world):buffs;
    const ordered=casts.slice().sort((a,b)=>a.order-b.order);
    const composite=ordered.flatMap(u=>u.rows.map((row,i)=>({row,index:u.indexes?.[i]??Infinity})))
      .sort((a,b)=>a.index-b.index).map(e=>e.row);
    return {active:{...st,equipment,composite},casts};
  }
  function activeEquipment(rows,equipment){
    const ids=new Set(equipment.map(C.equipmentEffectId).filter(Boolean));
    return rows.filter(r=>r.enabled&&!r.excluded&&!r._suppressedByGroup&&ids.has(+r.clientBuffDefinitionId))
      .map(r=>({clientBuffDefinitionId:r.clientBuffDefinitionId}));
  }
  const castBlocksAll=new Set([379,11603,1546,1632,14579]);
  const castBlocksMagic=new Set([8002,13051]);
  const castLocksHands=new Set([396,399]);
  function blockMessage(info,rows){
    for(const row of rows){
      if(row.enabled===false||row.excluded||row._suppressedByGroup)continue;
      const id=+row.clientBuffDefinitionId;
      if(castBlocksAll.has(id) || info.magic&&castBlocksMagic.has(id))
        return row.name+' の効果中は '+(info.rule?.name||'指定技')+' を使えません。';
    }
    return '';
  }
  function skillMessage(info,active,rows,s){
    const {wiki,id,mastery}=info;
    if(!wiki?.requirements?.length)return s.strictActivation?'発動に必要なスキルが不明です。':'';
    if(!s.strictActivation&&s.tech==='all'&&!s.skillBudget)return '';
    if(id!==14487&&!C.skillOK(wiki.requirements,active.skillSim.skills))
      return wiki.name+' の必要スキルが不足しています。';
    if(!mastery)return '';
    const names=new Set(rows.filter(r=>r.enabled&&!r.excluded&&!r._suppressedByGroup).map(r=>techniqueRequirementName(r.name)));
    const codes=new Set(activeSkillSimMasteries(active).map(m=>m.code));
    const has=t=>t.code?codes.has(t.code)||t.code==='WAR'&&names.has('パーフェクトウォリアー'):
      names.has(techniqueRequirementName(t.name))||names.has(techniqueRequirementName(t.name).replace(/マスタリー$/,''));
    return mastery.alternatives.some(list=>list.every(has))?'':wiki.name+' の前提を満たしません。'+mastery.text;
  }
  function prepPlanner(st,inputs,s,staging,locked,prepare){
    const infoCache=new WeakMap(),ranked=new Map(),byGrant=new Map();
    const info=u=>{
      if(!infoCache.has(u))infoCache.set(u,C.castInfo(u.rows[0]));
      return infoCache.get(u);
    };
    for(const group of staging)for(const e of group)if(e.grants){
      if(!byGrant.has(e.grants))byGrant.set(e.grants,[]);
      byGrant.get(e.grants).push(e);
    }
    const own=u=>u.castRole==='self'&&!u.indexes;
    function setupAvailable(u){
      if(!u.castRequires||u.requires)return true;
      const providers=u.castRequires.flatMap(id=>byGrant.get(id)||[]);
      return C.setupRequirementsMet({...u,requires:u.castRequires},providers);
    }
    // The shortlist only suggests changes. Every selected loadout is resolved
    // with the same group rules, mastery, skill and element gates as combat.
    function priority(i,variant){
      const skill=i.cast?.skillPinned?'':i.skill, el=i.element;
      const elemental=s.castElements.own?.[el]==null&&MOE_EQUIPMENT_BUFF_NUMERICS.elementNames[el];
      const element=elemental?'element:'+elemental+'属性':'';
      const magic=s.autoMagic&&!i.cast?.magicPinned&&i.magic;
      const key=[skill,element,magic,variant].join('|');
      if(ranked.has(key))return ranked.get(key);
      const score=e=>{
        if(!e)return 0;
        const stat=k=>(e.body[k]||0)+e.bonuses.reduce((n,b)=>n+(b.effects[k]||0),0);
        return (magic?stat('magic')+stat('magicPct'):0)+(skill?stat('skill:'+skill)*(variant===1?4:1):0)
          +(element?stat(element)*(variant===1?1:4):0);
      };
      const lists=staging.map(group=>group.map(e=>({e,v:score(e)})).filter(a=>a.v>0)
        .sort((a,b)=>b.v-a.v||a.e.price-b.e.price||a.e.key.localeCompare(b.e.key)));
      const top={score,lists};
      ranked.set(key,top);
      return top;
    }
    function validSetup(gear,gender){
      const tags=new Set();
      if(gear[0]&&gear[1]&&(gear[0].both||gear[1].both))return false;
      if(gear[2]&&(!mainWeapon(gear)?.projectile||gear[2].ammo&&gear[2].ammo!==mainWeapon(gear)?.projectile))return false;
      for(const e of gear)if(e){
        if(e.gender&&gender&&gender!==e.gender)return false;
        if(e.gender)gender=e.gender;
        e.checkedTags??=[...new Set(optimizerEquipmentConflictKeys(C.materialize(e,s)))];
        for(const tag of e.checkedTags){if(tags.has(tag))return false;tags.add(tag);}
      }
      return true;
    }
    const sorted=gear=>gear.filter(Boolean).sort((a,b)=>(a.index??Infinity)-(b.index??Infinity));
    const equips=gear=>sorted(gear).map(e=>C.materialize(e,s));
    function ledger(gear,book,save=false){
      if(s.goldLimit==null)return 0;
      let cost=book.cost;
      const counts=new Map();
      for(const e of gear)if(e?.price){
        counts.set(e.id,(counts.get(e.id)||0)+1);
        if(counts.get(e.id)>(book.counts.get(e.id)||0)){
          cost+=e.price;
          if(save)book.extra.push({name:e.name,price:e.price});
        }
      }
      if(save){
        for(const [id,n] of counts)book.counts.set(id,Math.max(n,book.counts.get(id)||0));
        book.cost=cost;
      }
      return cost;
    }
    function selectSetup(u,gear,book,protectedSlots,variant){
      const i=info(u), need=u.castRequires;
      const boost=variant&&s.swapGear&&i.cast&&priority(i,variant);
      if(!need&&!boost)return gear;
      const frozen=new Set(protectedSlots);
      if(castLocksHands.has(i.id)){frozen.add(0);frozen.add(1);}
      let selected=gear;
      function use(e,slot){
        if(selected[slot]===e)return true;
        if(frozen.has(slot))return false;
        if(e&&s.strictActivation&&!s.skillBudget&&!C.skillOK(e.skillRequirements,st.skillSim.skills))return false;
        const trial=selected.slice();
        trial[slot]=e;
        if(slot<2){
          const other=1-slot;
          if(trial[other]&&e&&(trial[other].both||e.both)){
            if(frozen.has(other))return false;
            trial[other]=null;
          }
          if(trial[2]&&(!mainWeapon(trial)?.projectile||trial[2].ammo&&trial[2].ammo!==mainWeapon(trial)?.projectile)){
            if(frozen.has(2))return false;
            trial[2]=null;
          }
        }
        if(!validSetup(trial,book.gender)||s.goldLimit!=null&&ledger(trial,book)>s.goldLimit)return false;
        selected=trial;
        return true;
      }
      if(need){
        const providers=need.flatMap(id=>byGrant.get(id)||[]);
        for(const slot of u.setupSetSlots||[null]){
          const candidates=providers.filter(e=>!slot||C.slots[e.slot]===slot);
          const equipped=candidates.find(e=>e===selected[e.slot]);
          const score=e=>boost?boost.score(e):0;
          candidates.sort((a,b)=>score(b)-score(a)||Number(b===equipped)-Number(a===equipped)||a.price-b.price);
          const chosen=u.requires?equipped:candidates.find(e=>use(e,e.slot));
          if(!chosen)return null;
          frozen.add(chosen.slot);
        }
      }
      if(boost){
        for(const [slot,list] of boost.lists.entries()){
          if(frozen.has(slot))continue;
          const old=boost.score(selected[slot]);
          for(const {e,v} of list){
            if(v<=old)break;
            if(use(e,slot)){frozen.add(slot);break;}
          }
          if(!frozen.has(slot)&&old<0)use(null,slot);
        }
      }
      if(!C.setupRequirementsMet({...u,requires:need},selected))return null;
      if(!book.gender)book.gender=selected.find(e=>e?.gender)?.gender||'';
      ledger(selected,book,true);
      return selected;
    }
    function sequence(buffs,ordering){
      const rank=u=>{
        const i=info(u);
        if(castBlocksAll.has(i.id))return 10;
        if(castBlocksMagic.has(i.id))return 9;
        if(castLocksHands.has(i.id))return 8;
        if(ordering===1)return 1;
        const bonus=u.bonuses[0]?.effects||{};
        const magic=(bonus.magic||0)+(bonus.magicPct||0);
        if(magic<0)return 5;
        const element=Object.keys(bonus).some(k=>k.startsWith('element:')&&bonus[k]>0);
        if(element)return ordering===2?1:0;
        if(magic>0)return ordering===2?0:1;
        return i.magic?2:3;
      };
      return buffs.filter(own).sort((a,b)=>rank(a)-rank(b)||(b.timed[0]||0)-(a.timed[0]||0)||a.order-b.order);
    }
    function setups(gear,buffs,order,variant){
      const book={gender:s.gender||gear.find(e=>e?.gender)?.gender||'',counts:new Map(),cost:0,extra:[]};
      ledger(gear,book,true);
      book.extra=[];
      const protectedSlots=new Set(locked.keys());
      function protect(u){
        if(u.requires)for(const e of gear)if(e&&u.requires.includes(e.grants))protectedSlots.add(e.slot);
        if(u.kind==='tech'&&castLocksHands.has(info(u).id)){protectedSlots.add(0);protectedSlots.add(1);}
      }
      const initial=buffs.filter(u=>!own(u)).sort((a,b)=>a.order-b.order);
      for(const u of initial)protect(u);
      const steps=[];
      for(const u of order){
        const setup=selectSetup(u,gear,book,protectedSlots,variant);
        if(!setup)return null;
        const actualSetup=setup.filter((e,k)=>e&&(gear[k]!==e||u.castRequires?.includes(e.grants)));
        const providers=actualSetup.filter(e=>u.castRequires?.includes(e.grants));
        const selected={...u,actualSetup,setup,
          setupGear:providers.length?providers.map(e=>({slot:C.slots[e.slot],name:e.name,requirements:e.skillRequirements})):null,
          setupAssumed:u.setupAssumed&&!C.setupRequirementsMet({...u,requires:u.castRequires},gear)};
        steps.push(selected);
        protect(u);
      }
      return {initial,steps,book};
    }
    function context(active,equipment,composite){
      const capture={};
      const m=computeMetrics({...active,equipment,composite},adjustedInputs(active,castInputs,s),capture,prepare(equipment,active.skillSim));
      const rows=capture.resolvedBuffState.composite;
      return {m,rows,equipmentBuffRows:activeEquipment(rows,equipment),
        resolvedCastElementPercents:C.elementBoostPercents(rows,m,s)};
    }
    const castInputs={...inputs,attackType:'attack',techMultiplier:1,allowCrit:false,critRate:0};
    function execute(u,active,prior,gear){
      const row=u.rows[0],i=info(u),cast=i.cast;
      const equipment=u.setup===gear?active.equipment:equips(u.setup);
      const ctx=context(active,equipment,prior);
      const {m,rows,equipmentBuffRows,resolvedCastElementPercents}=ctx;
      let invalid=blockMessage(i,rows)||skillMessage(i,active,rows,s);
      if(!invalid&&u.castRequires){
        const grants=u.actualSetup.filter(e=>u.castRequires.includes(e.grants));
        for(const e of grants){
          const id=e.grants,grantRow=C.materialize(e,s);
          if(!grantRow.equipBuffEnabled||C.equipmentEffectId(grantRow)!==id||
             rows.some(r=>+r.clientBuffDefinitionId===id&&(!r.enabled||r.excluded||r._suppressedByGroup))){
            invalid=u.name+' の発動用装備が無効です。';break;
          }
        }
      }
      if(!invalid&&m.slots.total>s.maxSlots)invalid=u.name+' の発動時にBuff枠を超えます。';
      if(!invalid&&row.slot!==false&&m.slots.total===s.maxSlots){
        // The granting passive may be replaced by the new effect itself.
        // Resolve that collision before deciding whether the slot is free.
        const after=context(active,equipment,prior.concat(row));
        if(after.m.slots.total>s.maxSlots)invalid=u.name+' の付与直後にBuff枠を超えます。';
      }
      if(invalid)return {invalid};
      if(!cast)return {row:{...row},time:u.timed[0],basis:{constant:!!(i.wiki?.definition?.flags&4096)}};
      const automatic=s.autoMagic&&!cast.magicPinned;
      const magic=automatic?m.stats.magic:row.catalogInputs.magic;
      const skill=cast.skillPinned?row.catalogInputs.skill:Math.max(row.catalogInputs.skill||0,+active.skillSim.skills[i.skill]||0);
      const catalogInputs={...row.catalogInputs,skill,magic};
      const effect=cast.evaluate({...catalogInputs,resolvedCastElementPercents,
        equipmentBuffRows:cast.skillPinned?[]:equipmentBuffRows});
      const next={...row,...effect,catalogInputs};
      const time=buffDurationSeconds(next);
      const elemental=catalogInputs.casterElementStrengthByElement?.[i.element]??resolvedCastElementPercents[i.element];
      return {row:next,time,basis:{automatic,skillPinned:cast.skillPinned,magic,
        element:i.element,elemental}};
    }
    function assemble(gear,buffs,plan){
      const {initial,steps,book}=plan;
      const {active}=compact(gear,initial,st,s);
      const skillPlan=s.skillBudget?C.skillPlan(st,s,gear,initial.concat(steps)):null;
      if(skillPlan&&!skillPlan.excess&&!skillPlan.conflicts.length)
        active.skillSim={...active.skillSim,skills:{...active.skillSim.skills,
          ...Object.fromEntries(skillPlan.entries.map(e=>[e.skill,e.value]))}};
      const casts=initial.slice(),refresh=new Map();
      // Repeated refreshes often see exactly the same set of active snapshots.
      // Cache within one build. A changed power or duration is a different key.
      const renewals=new Map();
      for(const [index,u] of steps.entries()){
        const evaluated=execute(u,active,active.composite,gear);
        if(evaluated.invalid)return evaluated;
        const {row,time,basis}=evaluated;
        const elapsed=(steps.length-index-1)*s.castGap;
        const remaining=Number.isFinite(time)?time-elapsed:null;
        if(remaining!=null && remaining<=0)return {invalid:u.name+' が戦闘前に切れます。'};
        if(elapsed>0&&remaining==null)return {invalid:u.name+' の効果時間が不明です。'};
        if(s.sustained&&elapsed>0)row.sustainInitialSeconds=remaining;
        const unit={...u,setup:u.setup.slice(),rows:[row],timed:[remaining],info:null,basis,step:index+1};
        infoCache.set(unit,info(u));
        casts.push(unit);
        if(s.sustained&&['refresh','normalCast'].includes(row.sustainMode))refresh.set(active.composite.length,unit);
        active.composite.push(row);
      }
      const renew=refresh.size?(index,prior)=>{
        const u=refresh.get(index);
        if(!u)return null;
        const handsLocked=prior.some(r=>castLocksHands.has(+r.clientBuffDefinitionId));
        if(handsLocked&&(u.setup[0]!==gear[0]||u.setup[1]!==gear[1]))
          return {invalid:u.name+' の更新時に武器を換装できません。'};
        const keep=steps.find(v=>v.requires&&prior.some(r=>r.catalogRuleId===v.rows[0].catalogRuleId)&&
          !C.setupRequirementsMet(v,u.setup));
        if(keep)return {invalid:keep.name+' の維持装備を外せません。'};
        const key=JSON.stringify([index,prior.map(r=>[r.catalogRuleId||r.name,r.clientBuffDefinitionId,
          r.catalogNumeric?.activationSkill?.value,r.catalogInputs?.magic,r.catalogNumeric?.values?.map(v=>v.value)])]);
        if(renewals.has(key))return renewals.get(key);
        const result=execute(u,active,prior,gear);
        if(!result.invalid)result.row={...result.row,sustainInitialSeconds:undefined};
        if(renewals.size<128)renewals.set(key,result);
        return result;
      }:null;
      return {active,casts,skillPlan,renew,cost:book.cost,extra:book.extra};
    }
    function* plans(gear,buffs){
      const used=new Set(),base=sequence(buffs,0);
      const variants=base.length&&s.swapGear?[1,0,2]:[0];
      const orderings=base.length>1&&(s.castGap||s.autoMagic||s.swapGear)?[0,1,2]:[0];
      let failure='';
      for(const ordering of orderings){
        const order=ordering?sequence(buffs,ordering):base;
        for(const variant of variants){
          const plan=setups(gear,buffs,order,variant);
          if(!plan){failure='発動に必要な装備を同時に使用できません。';continue;}
          const key=plan.steps.map(u=>u.order+'='+u.setup.map((e,k)=>e!==gear[k]?e?.key||'-':'').join(',')).join('|');
          if(used.has(key))continue;
          used.add(key);
          const assembled=assemble(gear,buffs,plan);
          if(assembled.invalid){failure=assembled.invalid;continue;}
          yield assembled;
        }
      }
      if(failure)yield {invalid:failure};
    }
    return {plans,setupAvailable};
  }
  function equipmentInfo(row) {
    const effects=[extraStatsEffectText(row,'base'),equipmentEffectText(row)].flatMap(t=>t.split(' / ')).filter(Boolean);
    if (row.weaponDamage) effects.unshift('武器ダメージ '+fmt(row.weaponDamage,1));
    if (row.weaponAttackInterval) effects.push('攻撃間隔 '+fmt(row.weaponAttackInterval,1));
    let bonus=row.equipBuffEnabled?equipmentBuffEffectText(row):'';
    if (row.equipBuffEnabled && [1262,1266].includes(+row.equipBuffTechnicId))
      bonus+=(+row.equipBuffTechnicId===1266?' 被クリティカル関連':' 攻撃力・防御力関連')+'（発動条件・対象未確定のため未加算）';
    return {effects:[...new Set(effects)].join(' / '),bonus:bonus==='効果なし'?'':bonus};
  }
  function present(result,s) {
    if (!result) return null;
    const {gear,stats,missing,reasons,suppressed,warnings,skillPlan}=result;
    // Reuse proposal identities during search; expose the actual cast snapshots.
    const buffs=result.casts||result.buffs;
    const targetGear=s.castGear?.requires?gear.filter(e=>e&&s.castGear.requires.includes(e.grants))
      .map(e=>({slot:C.slots[e.slot],name:e.name})):s.castGear?.setupGear;
    const stack=new Map();
    const selected=gear.filter(Boolean).sort((a,b)=>(a.index??Infinity)-(b.index??Infinity));
    for (const e of selected) {
      const row=C.materialize(e,s);
      if (!row.equipBuffEnabled) continue;
      const resolved=resolveEquipmentBuffRow(row);
      e.stackKey=equipmentBuffStackKey(resolved);
      if (e.stackKey && equipmentBuffHasEffect(resolved)) stack.set(e.stackKey,e);
    }
    return {conflicts:result.conflicts,changes:replacements(gear,s),cost:result.cost,extra:result.extra,castBasis:result.castBasis,key:result.key,rank:result.rank,penalty:result.penalty,stats,elements:result.elements,missing,reasons,suppressed,warnings,skillPlan,targetOtherOnly:C.otherOnly(s.castPlanRule),castGear:s.castGear?{setupGear:targetGear,setupSetSlots:s.castGear.setupSetSlots,setupAssumed:s.castGear.setupAssumed,keepSetupGear:s.castGear.keepSetupGear}:null,ok:result.penalty===0,
      gear:gear.filter(Boolean).map(e=>{
        const row=C.materialize(e,s);
        const latest=stack.get(e.stackKey);
        return {key:e.key,slot:C.slots[e.slot],id:e.id,index:e.index,fixed:e.fixed,row,route:e.route,price:e.price,
          info:e.info || (e.info=equipmentInfo(row)),duplicate:latest && latest!==e?C.slots[latest.slot]:''};
      }),
      buffs:buffs.slice().sort((a,b)=>(a.step||0)-(b.step||0)||a.order-b.order).map(u=>({
        step:u.step,basis:u.basis,swap:u.setup?.flatMap((e,i)=>e!==gear[i]?[{slot:C.slots[i],name:e?.name||'',back:gear[i]?.name||'',id:e?.id}]:[]),
        key:u.key,kind:u.kind,fixed:u.fixed,rows:u.rows,note:u.note,setupGear:u.setupGear,setupSetSlots:u.setupSetSlots,setupAssumed:u.setupAssumed,castRole:u.castRole,onlyOther:u.onlyOther,keepSetupGear:!!u.requires,
        info:u.info || (u.info=u.rows.map(row=>[compositeEffectText(row),
          ...(row.catalogNumeric?.pending||[]).map(p=>'未計算　'+p.name)].filter(Boolean).join(' ／ '))),indexes:u.indexes,timed:u.timed,incomplete:u.incomplete}))};
  }
  // Certified bound for additive primary objectives in smaller catalogs.
  // Derive it from normalized rows, never from the compact ordering hints.
  // A grouped Buff may contribute its full amount or zero. Ignoring conflicts
  // and negative Buffs therefore produces an upper bound even with overrides.
  const flatObjectives={crit:'extraCritRatePct',cast:'extraMagicDelay',
    castPct:'extraMagicDelayPct',reduction:'extraDamageReducePct'};
  function boundedSearch({st,s,pool,locked,fixedGear,free,fixed,prepare,evaluate,best,steps,until,timeUp}) {
    const target=s.objectives[0],prop=flatObjectives[target],dir=sign(target);
    const skill=target.startsWith('skill:')?target.slice(6):'';
    const ceiling=row=>{
      const r=normalizeCompositeRows([row])[0];
      const value=skill?skillPlusTotalsFromResolvedState(st,[r])[skill]:r[prop];
      return Math.max(0,dir*(+value||0));
    };
    const buffBound=rows=>MOE_WIKI_PLAYER_EFFECTS.refreshState({composite:rows}).composite
      .reduce((n,row)=>n+ceiling(row),0);
    const gearBound=e=>{
      const row=C.materialize(e,s),cache=prepare([row]),r=cache.normalizedEquipment[0];
      const base={};
      addExtraStatsInto(base,r,'base');
      const b=r.equipBuffEnabled && cache.buffRow(r);
      return (skill?0:dir*(base[prop]||0))+(b?.hasEffect?ceiling(MOE_EQUIPMENT_BUFF_NUMERICS.periodRow(b.copyComposite(),s.period,s.world)):0);
    };
    const gear=fixedGear.slice(),chosen=fixed.slice(),domains=[];
    let base=expandSkillSimMasteryBuffState({...st,composite:[]}).composite.reduce((n,r)=>n+ceiling(r),0);
    for (const e of locked.values()) base+=gearBound(e);
    for (const u of fixed) base+=buffBound(u.rows);
    function group(slot,entries,upper) {
      const options=[{entry:null,upper:0},...entries.map(entry=>({entry,upper:upper(entry)}))];
      options.sort((a,b)=>b.upper-a.upper);
      domains.push({slot,options,top:options[0].upper});
    }
    pool.forEach((list,i)=>{if (list.length && !locked.has(i)) group(i,list,gearBound);});
    for (const u of free) group(-1,[u],x=>buffBound(x.rows));
    domains.sort((a,b)=>b.top-a.top);
    const suffix=[0];
    for (let i=domains.length-1;i>=0;i--) suffix.unshift(suffix[0]+domains[i].top);
    // Decline exceptional magnitudes for which the floating-point margin
    // is no longer conservative. The general proposal path still runs.
    if (!Number.isFinite(base) || Math.abs(base)>1e8 ||
        domains.some(d=>d.options.some(x=>!(Math.abs(x.upper)<1e6)))) return false;
    let stopped=false;
    function visit(i,score) {
      if (performance.now()>=until || timeUp()) {stopped=true;return;}
      steps.exactNodes++;
      // Keep ties for secondary objectives and the deterministic tie-break.
      if (best[2]?.penalty===0 && score+suffix[i]+1e-4<best[2].rank[0]) {
        steps.exactPruned++;return;
      }
      if (i===domains.length) {evaluate(gear,chosen);return;}
      const {slot,options}=domains[i];
      for (const {entry,upper} of options) {
        if (slot>=0) gear[slot]=entry;
        else if (entry) chosen.push(entry);
        visit(i+1,score+upper);
        if (slot<0 && entry) chosen.pop();
        if (stopped) break;
      }
      if (slot>=0) gear[slot]=null;
    }
    visit(0,base);
    return !stopped && !timeUp();
  }
  async function search(request,report=()=>{}) {
    const start=performance.now();
    const {policy={},npc={}}=request;
    const inputs={...request.inputs},cfg=request.settings;
    if (Number.isFinite(cfg.targetCrit))inputs.targetCritBonusPct=cfg.targetCrit;
    if (Number.isFinite(cfg.targetTaken)){
      inputs.targetDamageTakenPct=cfg.targetTaken;
      inputs.targetDamageTakenOnce=cfg.targetTakenOnce===true;
    }
    if (inputs.targetDamageTakenOnce && cfg.objectives.some(key=>key==='attackDps'||key==='sustainedDps'||key==='battleDamage'))
      throw Error('次の1ヒットのみの被ダメージ上昇はDPS比較に使えません。「対象へのデバフ」で解除してください。');
    if(cfg.action&&(cfg.objectives.includes('damage')||cfg.conditions?.some(c=>c.key==='damage'))){
      const action=MOE_TECHNIQUE_DAMAGE.get(cfg.action);
      if(cfg.action!=='heavy'&&(!action||action.calculationSupported===false))throw Error('選択した攻撃を計算できません。');
      inputs.attackType=cfg.action;
    }
    const st=clone(request.state);
    st.skillSim=normalizeSkillSim(st.skillSim);
    st.combatTrial=null;
    state=st; // Isolated worker, never the editor state.
    g.MOE_NPC_EFFECT_SLOTS={getAcDelta:()=>npc.acDelta||0,getEvasionDelta:()=>npc.evasionDelta||0,getDamageTakenMultiplier:()=>npc.damageTakenMultiplier||1};
    const s=settingsFor(request.settings,st,inputs);
    if(s.castTarget){
      const fields={'senki-kaihou':'flatAttack',berserk:'flatAttack',vigor:'flatAttack',enlighten:'extraHit',quickening:'extraAvoid','spirit-guard':'extraAC','blood-rush':'extraHP','mind-rush':'extraMP','reviewed-manual-904':'flatMagic'};
      const rule=REVIEWED_BUFF_CATALOG_PHASE1.find(r=>r.id===s.castTarget);
      const field=fields[s.castTarget],numeric=MOE_BUFF_NUMERIC_REGISTRATION;
      if(!rule||(!field&&!s.castNumeric))throw Error('効果量を比較する技を選んでください。');
      if(!numeric.ready(rule))await numeric.prepare(rule);
      const evaluate=numeric.bindCast(rule);
      if(!evaluate)throw Error('指定技の計算式を読み込めません。');
      s.castPlanRule=rule;
      const castGear=C.describeActivation({catalogRuleId:rule.id},{...s,forCastMeasure:true});
      if(castGear.setupGear){
        if(s.planCasts)castGear.requires=castGear.castRequires;
        s.castGear={...castGear,setupAssumed:!castGear.requires&&castGear.setupAssumed,keepSetupGear:!!castGear.requires};
      }
      s.castId=rule.wikiRow.internalId;
      s.castSkill=rule.skillLabel;
      s.targetInfo=C.castInfo({catalogRuleId:rule.id});
      if(s.planCasts&&s.world===1&&C.actionRestriction(s.castId,{...s,offense:false,techniqueAction:false}))
        throw Error('指定した技をこの条件で使用できません。');
      if(s.strictActivation&&s.targetInfo.condition)throw Error('指定技には '+s.targetInfo.condition+' が必要です。');
      if(s.world===1 && s.castId===11228)throw Error('仙気解放はWar Ageでは無効です。');
      s.evaluateCast=(active,m,elements,rows)=>{
        const skill=+active.skillSim.skills[s.castSkill]||0;
        const output=evaluate({skill,magic:m.stats.magic,world:s.world,casterEquipment:'own',
          // Per-element totals are authoritative, not additive with raw equipment
          // or the weapon. Equipment rows still supply separately parsed skills.
          resolvedCastElementPercents:elements,equipmentBuffRows:activeEquipment(rows,active.equipment)});
        m.castBasis={skill:output.catalogNumeric?.activationSkill,magic:m.stats.magic,duration:buffDurationSeconds(output)};
        return castValue(output);
      };
      const trialInput={skill:100,magic:100,world:s.world,casterEquipment:'own'};
      try{
        const base=castValue(evaluate(trialInput));
        s.castMagicWeight=(castValue(evaluate({...trialInput,magic:150}))-base)/50;
        for(const [element,name] of Object.entries(MOE_EQUIPMENT_BUFF_NUMERICS.elementNames)){
          const bonus=castValue(evaluate({...trialInput,resolvedCastElementPercents:{[element]:10}}))-base;
          if(bonus>epsilon){s.castElement='element:'+name+'属性';break;}
        }
      }catch{/* This hint is optional; the exact evaluation retains its own validation. */}
      function castValue(output){
        const numeric=output.catalogNumeric;
        const v=s.castNumeric
          ? (s.castMetric===s.castId+':duration'
            ? numeric?.times?.find(t=>Number(t.definitionId)===Number(s.castId) && !t.conditional && t.seconds>0)?.seconds
            : numeric?.applied.includes(s.castMetric) && String(s.castMetric).startsWith(String(s.castId)+':')
              ? numeric.values.find(item=>item.id===s.castMetric && !item.estimated)?.value : undefined)
          : output[field];
        if(!Number.isFinite(v))throw Error('付与効果を算出できませんでした。');
        return v;
      }
    }
    const baseResult=official(st,inputs,s),current=baseResult.stats;
    const currentElements=baseResult.elements || C.elementBoostPercents(baseResult.resolved.composite,baseResult.m,s);
    if (s.dps && s.critical && current.crit+s.targetCritPoints<100-epsilon) {
      current.attackDps=current.sustainedDps=current.battleDamage=null;
      current.damage=null;
    }
    const baseline=official({...st,equipment:[],composite:[]},inputs,s).stats;
    const prepare=prepareEquipment(st);
    let last=-Infinity;
    const progress=(phase,count,total)=>{
      if (performance.now()-last>120) {last=performance.now();report({phase,count,total});}
    };
    report({phase:'候補を準備中',current,currentElements});
    const {pool,locked,staging}=C.equipmentPool(st,s,policy,progress);
    const {units,stats:coverage}=await C.externalPool(st,s,progress);
    const planner=s.planCasts?prepPlanner(st,inputs,s,staging,locked,prepare):null;
    const providers=new Map();
    for (const group of pool) for (const e of group) if (e.grants) {
      if (!providers.has(e.grants)) providers.set(e.grants,[]);
      providers.get(e.grants).push(e);
    }
    if(s.castGear?.requires){
      s.castGear.providers=s.castGear.requires.flatMap(id=>providers.get(id)||[]);
      if(!C.setupRequirementsMet(s.castGear,s.castGear.providers))throw Error('比較対象の発動用装備が検索候補にありません。');
    }
    for (let i=units.length-1;i>=0;i--) {
      const u=units[i];
      if(planner&&u.castRole==='self'){
        const info=C.castInfo(u.rows[0]);
        u.stopsActions=castBlocksAll.has(info.id);u.stopsMagic=castBlocksMagic.has(info.id);u.isSpell=info.magic;
      }
      if(planner&&u.castRole==='self'&&(!u.indexes||s.strictActivation)&&!planner.setupAvailable(u)){
        const reason='発動用の装備が候補にありません';
        if(u.fixed)throw Error('固定Buff「'+u.name+'」の'+reason+'。');
        units.splice(i,1);
        coverage.skipped++;
        coverage.excludedByReason[reason]=(coverage.excludedByReason[reason]||0)+1;
        continue;
      }
      if (!u.requires) continue;
      u.providers=u.requires.flatMap(id=>providers.get(id)||[]);
      if (!C.setupRequirementsMet(u,u.providers)) {
        if (u.fixed) throw Error('固定Buff「'+u.name+'」の発動に必要な装備がありません。'+u.note);
        units.splice(i,1);
        if (!u.indexes) {
          coverage.skipped++;
          const reason='発動に必要な装備が候補にありません';
          coverage.excludedByReason[reason]=(coverage.excludedByReason[reason]||0)+1;
        }
      } else for (const e of u.providers) (e.grantees??=[]).push(u);
    }
    const fixed=units.filter(u=>u.fixed),free=units.filter(u=>!u.fixed);
    const required=[...locked.values(),...fixed];
    for (const pin of s.pins || []) {
      if (!required.some(e=>e.key===pin.key || e.alias===pin.key))
        throw Error('「'+pin.name+'」を固定できません。探索範囲、登録済みの除外、必要スキル、計算対応を確認してください。');
    }
    const fixedGear=C.slots.map((_,i)=>locked.get(i)||null);
    if (fixedGear[0] && fixedGear[1] && (fixedGear[0].both || fixedGear[1].both))
      throw Error('固定した両手武器と反対側の装備が競合しています。');
    const counts={equipment:pool.reduce((sum,list)=>sum+list.length,0),buffs:units.length,
      food:units.filter(u=>u.kind==='food').length,tech:units.filter(u=>u.kind==='tech').length,pets:units.filter(u=>u.kind==='pets').length,
      incomplete:coverage.incomplete,skipped:coverage.skipped,excludedByReason:coverage.excludedByReason,
      registered:units.filter(u=>u.indexes).length};
    const started=performance.now(), deadline=started+Math.min(s.budget*1000,
      s.lane===1 && Number.isFinite(s.deadline) ? Math.max(0,s.deadline-Date.now()) : Infinity);
    const seen=new Set(), best=[],byChanges=new Map(),failed=new Map();
    function miss(reason){failed.set(reason,(failed.get(reason)||0)+1);}
    const steps={pareto:0,beam:0,rebuilds:0,bounded:0,pruned:0,exactNodes:0,exactPruned:0};
    let evaluated=0,lastId='',expired=false,firstMs=null;
    function timeUp() {if (performance.now()>=deadline) expired=true;return expired;}
    function status() {return {current,currentElements,counts,large:combinations>1200,steps:{...steps},evaluated,firstMs,preparationMs:started-start,elapsedMs:performance.now()-start,
      searchMs:performance.now()-started,expired,feasible:best.filter(r=>!r.penalty).length};}
    function notify(force=false) {
      const now=performance.now();
      if (!force && now-last<250) return;
      last=now;
      const top=best[0], msg={phase:'組み合わせを探索中',...status()};
      if (top && lastId!==top.key) {msg.preview=present(top,s);lastId=top.key;}
      report(msg);
    }
    function evaluate(gear,buffs,reference=false) {
      if (timeUp() || !legal(gear,buffs,s,locked,fixed)) return;
      const key=gear.map(e=>e?.key||'').join(',')+'|'+buffs.map(b=>b.order).sort((a,b)=>a-b).join(',');
      if (seen.has(key)) return;
      seen.add(key);
      const changes=s.changeLimit!=null?replacements(gear,s).length:0;
      const buy=gear.reduce((v,e)=>v+(e?.price||0),0);
      if(!reference&&s.changeLimit!=null&&changes>s.changeLimit || s.goldLimit!=null&&buy>s.goldLimit)return;
      let choice;
      const variants=planner?planner.plans(gear,buffs):[compact(gear,buffs,st,s)];
      for(const variant of variants){
        if(variant.invalid){if(!choice)miss(variant.invalid);continue;}
        const {active,casts,renew,cost=buy,extra=[]}=variant;
        const skillPlan=variant.skillPlan||(s.skillBudget||s.strictActivation?C.skillPlan(st,s,gear,casts):null);
        if(!planner&&skillPlan&&!skillPlan.excess&&!skillPlan.conflicts.length)
          active.skillSim={...active.skillSim,skills:{...active.skillSim.skills,
            ...Object.fromEntries(skillPlan.entries.map(e=>[e.skill,e.value]))}};
        if(s.minDuration>0&&casts.some(u=>u.timed.some(d=>!(d>=s.minDuration))))continue;
        const {m,stats,resolved,elements}=official(active,inputs,s,prepare(active.equipment,active.skillSim),renew);
        evaluated++;
        const checked=checks(m,stats,resolved,s,active.composite);
        if(s.castTarget&&planner){
          const disabled=s.castGear?.requires&&resolved.composite.some(r=>!r.enabled&&s.castGear.requires.includes(+r.clientBuffDefinitionId));
          const why=disabled?'比較対象の発動用装備が無効です。':blockMessage(s.targetInfo,resolved.composite)||
            (s.strictActivation||s.skillBudget||['mixed','own'].includes(s.tech)?skillMessage(s.targetInfo,active,resolved.composite,s):'');
          if(why){checked.penalty+=10;checked.reasons.push(why);}
        }
        if(s.skillBudget&&(skillPlan.excess||skillPlan.conflicts.length)){
          checked.penalty+=10+(skillPlan.excess+100*skillPlan.conflicts.length)/1000;
          checked.reasons.push(skillPlan.excess?'スキル上限を '+skillPlan.excess+' 超過':'スキルの上限・下限を同時に満たせません');
        }
        if(s.strictActivation&&skillPlan.unknown.length){
          checked.penalty+=10;
          checked.reasons.push('必要条件が未確定　'+skillPlan.unknown.join('、'));
        }
        const rank=s.objectives.map(k=>Number.isFinite(value(stats,k))?value(stats,k)*sign(k):-Infinity);
        if(s.goldLimit!=null)rank.push(-cost);
        if(s.changeLimit!=null)rank.push(-changes);
        rank.push(-stats.slots,-buffs.length,-active.equipment.length);
        const swaps=casts.reduce((n,u)=>n+(u.setup?.filter((e,k)=>e!==gear[k]).length||0),0);
        if(planner)rank.push(-swaps);
        const result={key,cost,extra,castBasis:m.castBasis,gear:gear.slice(),buffs:buffs.slice(),casts:casts===buffs?null:casts,
          rank,stats,raw:m.statBeforeLimits,...checked,warnings:m.unsupportedBuffs||[],skillPlan,elements};
        if(!choice||compare(result,choice)<0){
          result.elements=elements||C.elementBoostPercents(resolved.composite,m,s);
          choice=result;
        }
        if(timeUp())break;
      }
      if(!choice)return;
      const result=choice;
      if(!result.penalty&&s.changeLimit!=null&&(!byChanges.has(changes)||compare(result,byChanges.get(changes))<0))
        byChanges.set(changes,result);
      if(reference&&changes>s.changeLimit)return;
      if(best.length<8||compare(result,best[best.length-1])<0){
        result.skillPlan??=C.skillPlan(st,s,gear,result.casts||result.buffs);
        best.push(result);
        best.sort(compare);
        if(best.length>8)best.pop();
      }
      const first=!result.penalty && firstMs===null;
      if (first) firstMs=performance.now()-start;
      notify(first || evaluated===1);
      return result;
    }
    const combinations=pool.reduce((n,list,i)=>n*(locked.has(i)?1:list.length+1),2**free.length);
    let boundedComplete=false;
    notify(true);
    if (combinations<=1200) {
      // Full enumeration for small, constrained catalogs, including blank slots.
      const gear=fixedGear.slice(), chosen=fixed.slice();
      function subset(n) {
        if (timeUp()) return;
        if (n===free.length) {evaluate(gear,chosen);return;}
        subset(n+1);
        chosen.push(free[n]);subset(n+1);chosen.pop();
      }
      function equip(i) {
        if (timeUp()) return;
        if (i===gear.length) {subset(0);return;}
        equip(i+1);
        if (!locked.has(i)) {
          for (const e of pool[i]) {gear[i]=e;equip(i+1);if (timeUp()) break;}
          gear[i]=null;
        }
      }
      equip(0);
    } else {
      // A self-cast value depends on equipment and has no independent additive bound.
      if (!s.planCasts && !s.limited && !s.skillBudget && !['own','mixed'].includes(s.tech) && !s.lane && combinations<=2**24 && counts.equipment+counts.buffs<=180 &&
          (Object.hasOwn(flatObjectives,s.objectives[0]) || s.objectives[0].startsWith('skill:')) &&
          !inputs.timedBuffScenario && !inputs.combatCatalogScenario && !s.dps) {
        boundedComplete=boundedSearch({st,s,pool,locked,fixedGear,free,fixed,prepare,evaluate,best,steps,
          until:started+s.budget*300,timeUp});
      }
      if (!boundedComplete) g.MOECatalogProposals.explore({pool,locked,units,fixed,free,fixedGear,s,baseline,st,inputs,best,timeUp,evaluate,
        compare,sign,gap,value,mainWeapon,notify,steps});
    }
    timeUp();
    const valid=best.filter(result=>!result.penalty);
    return {...status(),results:valid.slice(0,3).map(r=>present(r,s)),closest:valid.length?null:present(best[0],s),
      comparison:Array.from(byChanges,([changes,r])=>({changes,unrestricted:changes>s.changeLimit,stats:r.stats,cost:r.cost,gear:replacements(r.gear,s)})),
      failure:valid.length?'':Array.from(failed).sort((a,b)=>b[1]-a[1])[0]?.[0]||'',
      boundedComplete,smallComplete:combinations<=1200 && !expired &&
        !(planner&&(s.swapGear||units.filter(u=>u.castRole==='self'&&!u.indexes).length>1))};
  }
  g.MOECatalogSearch=Object.freeze({search,settingsFor,summarize,official});
})(globalThis);
