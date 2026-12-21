/* Full-catalog search driver. Ranking and hard constraints are always based
 * on the existing calculator. A proposal is never displayed before validation. */
(function(g) {
  'use strict';
  const C=g.MOECatalogCandidates;
  const epsilon=1e-6;
  const minimize=new Set(['delay','cast','slots']);
  function sign(key) { return minimize.has(key)?-1:1; }
  function settingsFor(raw,st,inputs) {
    const s={equipment:'all',food:'all',tech:'all',pets:'all',maxSlots:24,maxPets:3,objectives:['attack','hp','slots'],
      conditions:[],budget:10,petLevel:150,minDuration:0,casterSkill:100,casterMagic:100,quality:'raw',enhancement:0,
      weapon:'',gender:'',requireSkills:true,minutes:3,renew:'once',downtime:null,critical:false,...raw};
    s.objectives=[...new Set(s.objectives.filter(Boolean))];
    if (!s.objectives.length) throw Error('目的を選択してください。');
    s.sustained=s.objectives.includes('sustainedDps');
    s.dps=s.sustained || s.objectives.includes('attackDps');
    s.conditions=s.conditions.map(c=>({...c}));
    if (s.dps) {
      if (inputs.attackType && inputs.attackType!=='attack') throw Error('DPS比較では計算タブの攻撃の種類を「アタック」にしてください。');
      s.attackDps=optimizerAttackDpsConfig({...st.attackDps,criticalCancel:s.critical,sustainMinutes:s.minutes,
        weaponCategory:s.motionCategory || st.attackDps?.weaponCategory});
      if (s.critical && !s.conditions.some(c=>c.key==='crit' && c.op==='gte' && c.value>=100))
        s.conditions.push({key:'crit',op:'gte',value:100});
      if (s.attackDps.weaponCategory==='auto' && s.weapon && !['弓','銃器'].includes(s.weapon))
        throw Error('モーションの武器区分を選択してください。自動判定は弓・銃器に対応しています。');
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
      hp:t.hp,mp:t.mp,st:t.st,avoid:m.forcedEvasion ?? t.avoid,ac:m.defense,crit:e.extraCritRatePct,
      delay:e.extraAttackDelay,cast:e.extraMagicDelay,reduction:e.extraDamageReducePct,
      shortening:shortening?.percent || 0,shorteningSource:shortening?.name || '',
      fire:t.fireRes,water:t.waterRes,earth:t.earthRes,wind:t.windRes,neutral:t.neutralRes,
      slots:m.slots.total,pets:m.petParty.total,
      attackDps:m.attackDps?.optimizationSupported ? m.attackDps.continuousDps : null,
      sustainedDps:m.sustainedAttack?.supported ? m.sustainedAttack.averageDps : null,
      downtime:m.sustainedAttack?.downtimeSeconds, refreshes:m.sustainedAttack?.refreshes,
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
  function prepareEquipment() {
    const normalized=new WeakMap(), effects=new WeakMap();
    const blanks=C.slots.map(slot=>defaultEquipmentCandidate(slot,true));
    function buffRow(row) {
      if (!effects.has(row)) {
        const resolved=resolveEquipmentBuffRow(row);
        const hasEffect=equipmentBuffHasEffect(resolved);
        const stackKey=hasEffect?equipmentBuffStackKey(resolved):'';
        const prototype=hasEffect?equipmentBuffToCompositeRow(restoreEquipmentBuffCompatibilityGroups(clone(resolved))):null;
        effects.set(row,{hasEffect,stackKey,copyComposite:()=>clone(prototype)});
      }
      return effects.get(row);
    }
    return equipment=>{
      const selected=equipment.map(r=>{
        if (!normalized.has(r)) normalized.set(r,normalizeEquipmentCandidate(r));
        return normalized.get(r);
      });
      const occupied=new Set(selected.map(r=>r.slot));
      return {normalizedEquipment:selected.concat(blanks.filter(r=>!occupied.has(r.slot))),buffRow,equipmentBuffCompositeOnly:true};
    };
  }
  function official(st,inputs,s,prepared=null) {
    const capture={};
    const m=computeMetrics(st,s.dps ? {...inputs, attackType:'attack',techMultiplier:1,allowCrit:s.critical,critRate:s.critical?1:0} : inputs,capture,prepared);
    if (s.dps) {
      optimizerAttachAttackDps(m,s,capture);
      if (s.sustained && m.attackDps.optimizationSupported) m.sustainedAttack=computeSustainedAttack(st,inputs,s.attackDps,
        {objective:'sustainedDps',requireMotionLimit:!!s.motion,attackDps:s.attackDps},m);
    }
    return {m,stats:summarize(m),resolved:capture.resolvedBuffState};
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
    const suppressed=resolved.composite.filter(r=>r._suppressedByGroup).map(r=>r.name);
    // One suppressed effect can be unavoidable for a pet package. For a
    // single requested Buff the selected row itself has to be in effect.
    for (let i=0;i<external.length;i++) {
      if (resolved.composite[i]?._suppressedByGroup && !MOE_PET_PARTY.isPet(external[i]))
        reasons.push('競合により無効　'+external[i].name);
    }
    penalty+=reasons.length*10;
    return {missing,reasons,penalty,suppressed};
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
    if (gear[2] && (!main?.projectile || gear[2].ammo && gear[2].ammo!==main.projectile)) return false;
    if (s.dps && (!main || !main.body.interval || main.projectile && !gear[2])) return false;
    return true;
  }
  function compact(gear,buffs,st,s) {
    // Preserve relative registration order, including first-wins effects.
    const selected=gear.filter(Boolean).sort((a,b)=>(a.index??Infinity)-(b.index??Infinity));
    const equipment=selected.map(e=>C.materialize(e,s));
    // One registered pet can have effects separated by other registered
    // rows. Restore the original order, including ties between refreshes.
    const ordered=buffs.slice().sort((a,b)=>a.order-b.order);
    const composite=ordered.flatMap(u=>u.rows.map((row,i)=>({row,index:u.indexes?.[i]??Infinity})))
      .sort((a,b)=>a.index-b.index).map(e=>e.row);
    return {...st,equipment,composite};
  }
  function equipmentInfo(row) {
    const effects=[extraStatsEffectText(row,'base'),equipmentEffectText(row)].flatMap(t=>t.split(' / ')).filter(Boolean);
    if (row.weaponDamage) effects.unshift('武器ダメージ '+fmt(row.weaponDamage,1));
    if (row.weaponAttackInterval) effects.push('攻撃間隔 '+fmt(row.weaponAttackInterval,1));
    const bonus=row.equipBuffEnabled?equipmentBuffEffectText(row):'';
    return {effects:[...new Set(effects)].join(' / '),bonus:bonus==='効果なし'?'':bonus};
  }
  function present(result,s) {
    if (!result) return null;
    const {gear,buffs,stats,missing,reasons,suppressed,warnings}=result;
    const stack=new Map();
    const selected=gear.filter(Boolean).sort((a,b)=>(a.index??Infinity)-(b.index??Infinity));
    for (const e of selected) {
      const row=C.materialize(e,s);
      if (!row.equipBuffEnabled) continue;
      const resolved=resolveEquipmentBuffRow(row);
      e.stackKey=equipmentBuffStackKey(resolved);
      if (e.stackKey && equipmentBuffHasEffect(resolved)) stack.set(e.stackKey,e);
    }
    return {stats,missing,reasons,suppressed,warnings,ok:result.penalty===0,
      gear:gear.filter(Boolean).map(e=>{
        const row=C.materialize(e,s);
        const latest=stack.get(e.stackKey);
        return {key:e.key,slot:C.slots[e.slot],id:e.id,index:e.index,fixed:e.fixed,row,
          info:e.info || (e.info=equipmentInfo(row)),duplicate:latest && latest!==e?C.slots[latest.slot]:''};
      }),
      buffs:buffs.slice().sort((a,b)=>a.order-b.order).map(u=>({key:u.key,kind:u.kind,fixed:u.fixed,rows:u.rows,
        info:u.info || (u.info=u.rows.map(compositeEffectText)),indexes:u.indexes,timed:u.timed,incomplete:u.incomplete}))};
  }
  async function search(request,report=()=>{}) {
    const start=performance.now();
    const {inputs,policy={},npc={}}=request;
    const st=clone(request.state);
    st.skillSim=normalizeSkillSim(st.skillSim);
    st.combatTrial=null;
    state=st; // Isolated worker, never the editor state.
    g.MOE_NPC_EFFECT_SLOTS={getAcDelta:()=>npc.acDelta||0,getEvasionDelta:()=>npc.evasionDelta||0,getDamageTakenMultiplier:()=>npc.damageTakenMultiplier||1};
    const s=settingsFor(request.settings,st,inputs);
    const current=official(st,inputs,s).stats;
    if (s.dps && s.critical && current.crit<100-epsilon) {
      current.attackDps=current.sustainedDps=null;
      current.damage=null;
    }
    const baseline=official({...st,equipment:[],composite:[]},inputs,s).stats;
    const prepare=prepareEquipment();
    let last=-Infinity;
    const progress=(phase,count,total)=>{
      if (performance.now()-last>120) {last=performance.now();report({phase,count,total});}
    };
    report({phase:'候補を準備中',current});
    const {pool,locked}=C.equipmentPool(st,s,policy,progress);
    const {units,stats:coverage}=await C.externalPool(st,s,progress);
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
    const started=performance.now(), deadline=started+s.budget*1000;
    const seen=new Set(), best=[];
    let evaluated=0,lastId='',expired=false,firstMs=null;
    function timeUp() {if (performance.now()>=deadline) expired=true;return expired;}
    function status() {return {current,counts,evaluated,firstMs,preparationMs:started-start,elapsedMs:performance.now()-start,
      searchMs:performance.now()-started,expired,feasible:best.filter(r=>!r.penalty).length};}
    function notify(force=false) {
      const now=performance.now();
      if (!force && now-last<250) return;
      last=now;
      const top=best[0], msg={phase:'組み合わせを探索中',...status()};
      if (top && lastId!==top.key) {msg.preview=present(top,s);lastId=top.key;}
      report(msg);
    }
    function evaluate(gear,buffs) {
      if (timeUp() || !legal(gear,buffs,s,locked,fixed)) return;
      const key=gear.map(e=>e?.key||'').join(',')+'|'+buffs.map(b=>b.order).sort((a,b)=>a-b).join(',');
      if (seen.has(key)) return;
      seen.add(key);
      const active=compact(gear,buffs,st,s);
      const {m,stats,resolved}=official(active,inputs,s,prepare(active.equipment));
      evaluated++;
      const checked=checks(m,stats,resolved,s,active.composite);
      const rank=s.objectives.map(k=>Number.isFinite(value(stats,k))?value(stats,k)*sign(k):-Infinity);
      rank.push(-stats.slots,-buffs.length,-active.equipment.length);
      const result={key,gear:gear.slice(),buffs:buffs.slice(),rank,stats,...checked,warnings:m.unsupportedBuffs || []};
      if (best.length<8 || compare(result,best[best.length-1])<0) {
        best.push(result);
        best.sort(compare);
        if (best.length>8) best.pop();
      }
      const first=!result.penalty && firstMs===null;
      if (first) firstMs=performance.now()-start;
      notify(first || evaluated===1);
      return result;
    }
    notify(true);
    const combinations=pool.reduce((n,list,i)=>n*(locked.has(i)?1:list.length+1),2**free.length);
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
      g.MOECatalogProposals.explore({pool,locked,units,fixed,free,fixedGear,s,baseline,st,inputs,best,timeUp,evaluate,
        sign,gap,value,mainWeapon,notify});
    }
    timeUp();
    const valid=best.filter(result=>!result.penalty);
    return {...status(),results:valid.slice(0,3).map(r=>present(r,s)),closest:valid.length?null:present(best[0],s),
      smallComplete:combinations<=1200 && !expired};
  }
  g.MOECatalogSearch=Object.freeze({search,settingsFor,summarize,official});
})(globalThis);
