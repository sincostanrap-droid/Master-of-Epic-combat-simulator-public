/* Search ordering only. All displayed values, including shortfalls, come
 * from the ordinary calculator after conflict resolution. */
(function(g) {
  'use strict';
  const sum=(a,b)=>a.map((x,i)=>x+b[i]);
  function projection(raw,key,base,inputs,action,castSkill,castElement,swimFactor,castMagicWeight) {
    const percent=(name,reference)=> (raw[name]||0) + (raw[name+'Pct']||0)*reference/100;
    const weapon=raw.weapon || 0;
    const magic=percent('magic',Math.max(80,base.magic));
    if (key==='castEffect')return (raw['skill:'+castSkill]||0)+magic*(castMagicWeight??(castSkill==='強化魔法'?.3:0))+(raw[castElement]||0);
    if (key==='speed' || key==='castMoveSpeed' || key==='swimSpeed') {
      const baseMove=percent('speed',Math.max(100,base.speed));
      const conversion=((raw.convMagicSpeedRate||0)*Math.max(80,base.magic)+(raw.convAvoidSpeedRate||0)*base.avoid)/100;
      if(key==='swimSpeed')return swimFactor*(baseMove+(Math.max(100,base.speed)+baseMove)*(raw.swimSpeed||0)/100)+conversion;
      const speed=baseMove+conversion;
      if (key==='speed')return speed;
      // Ordering hint only: the exact search reevaluates products and the cap.
      const ref=base.speed>0?base.castMoveSpeed/base.speed:0.4;
      return ref*speed+Math.max(40,base.castMoveSpeed)*(raw.castMoveBoost||0);
    }
    const attack=percent('attack',Math.max(140,base.attack))+weapon+
      (raw.convDrunkRate||0)*(+inputs.drunk||0)/100+
      (raw.convMagicRate||0)*Math.max(100,base.magic)/100+(raw.convSpeedRate||0)*Math.max(100,base.speed)/100;
    if (key==='attack') return attack;
    if (key==='magic') return magic;
    const hit=percent('hit',Math.max(90,base.hit))+(raw.magicToHit||0)*Math.max(100,base.magic)/100;
    if (key==='hit') return hit;
    if (key==='hitRate') return .5*(action?.fixed ? (raw['accuracy:'+action.skill]||0) : hit);
    if (key==='avoid' && raw.forced!=null) return raw.forced-base.avoid;
    if (key==='damage' || key==='attackDps' || key==='sustainedDps') {
      const specific=inputs.targetRace ? (raw['special:'+inputs.targetRace]||0)+(raw['innate:'+inputs.targetRace]||0) : 0;
      const damage=attack+2*(raw.dmgPct||0)+Math.min(100,200*(specific+(raw.special||0)));
      if (key==='damage') {
        if (inputs.attackType==='heavy') return damage*Math.max(0.9,0.029*(31.2+(raw.weaponMass||0)));
        if (!action) return damage;
        const skill=raw['skill:'+action.skill]||0,element=raw[action.element]||0;
        if (action.magic) return magic+skill+2*((raw.magicDamage||0)+element);
        if (action.fixed) return skill+(raw['power:'+action.skill]||0)+
          1.5*((raw.dmgPct||0)+element)+.05*damage;
        return damage+2*element;
      }
      const interval=raw.interval || 0;
      return damage + .8*hit-1.8*(raw.delay||0) -(interval ? .22*(interval-260) : 0);
    }
    if (key==='swimBonus') return raw.swimSpeed||0;
    if (key==='slots') return 0;
    return percent(key,Math.max(50,base[key]||0));
  }
  // Compare only like-for-like pieces within a slot. The full list is
  // retained for direct swaps and the first pass. Non-monotone dimensions
  // (equality, conflicting directions) have to match, never just improve.
  function frontier(options,directions,steps,skillBudget) {
    const groups=new Map(),out=[];
    for (const e of options) {
      if (e.fixed || e.origin==='saved' || e.slot<3) {out.push(e);continue;}
      const cls=JSON.stringify([e.price,e.gender,e.hard,e.item?.technicId||0,e.tokens,e.cost,
        e.body.forced,e.body.ac && e.item?.requiredSkill,skillBudget?e.skillRequirements:null]);
      let front=groups.get(cls);
      if (!front) groups.set(cls,front=[]);
      let dominated=false;
      for (let i=front.length-1;i>=0;i--) {
        const ref=front[i];
        let better=false,worse=false;
        for (let j=0;j<directions.length;j++) {
          const diff=e.total[j]-ref.total[j];
          if (!diff) continue;
          const dir=directions[j];
          if (!dir) {better=true;worse=true;break;}
          if (diff*dir>0) better=true;
          else worse=true;
          if (better && worse) break;
        }
        if (!better) {dominated=true;break;}
        if (!worse) {front[i]=front[front.length-1];front.pop();}
      }
      if (!dominated) front.push(e);
    }
    for (const list of groups.values()) out.push(...list);
    steps.pareto+=options.length-out.length;
    return out;
  }
  function explore({pool,locked,units,fixed,free,fixedGear,s,baseline,st,inputs,best,timeUp,evaluate,compare,sign,gap,value,mainWeapon,notify,steps}) {
    inputs={...inputs,targetRace:normalizeTargetRaceKey(inputs.targetRace)};
    const goals=[...s.objectives,...s.conditions.map(c=>c.key)];
    const skillPlan=s.skillBudget ? g.MOECatalogCandidates.skillPlan : null;
    const skillFloor=skillPlan?.(st,s,[],[]);
    const technique=!s.dps && MOE_TECHNIQUE_DAMAGE.get(inputs.attackType);
    const action=technique && {skill:technique.skillName,magic:technique.family==='magic',
      element:'element:'+({2:'無',3:'火',4:'水',5:'風',6:'地'})[technique.definition?.element]+'属性',
      fixed:technique.family==='physical' && technique.itemClass===0 && technique.definition?.fixed_branch_predicate};
    const offense=k=>['attack','attackDps','sustainedDps'].includes(k) || k==='damage' && !action?.magic && !action?.fixed;
    const offensive=goals.some(offense);
    const prepPower=s.autoMagic&&units.some(u=>u.isSpell&&!u.indexes&&u.castRole==='self')&&
      !s.petGoal&&goals.some(k=>['attack','attackDps','sustainedDps','hp','st','mp','ac','hit','avoid','damage','speed'].includes(k));
    const dims=[...new Set([...goals,...(prepPower?['magic']:[]),...(goals.includes('swimSpeed')?['swimBonus']:[]),...(s.dps?['delay','shortening','hit']:[]),
      ...(offensive?['attack','magic','speed','convMagicRate','convSpeedRate','attackPct','dmgPct']:[]),
      ...(goals.includes('speed')?['magic','avoid','convMagicSpeedRate','convAvoidSpeedRate']:[]),
      ...(goals.includes('hit')||goals.includes('hitRate')?['magic','magicToHit']:[])])];
    const magicIdx=dims.indexOf('magic'),speedIdx=dims.indexOf('speed');
    const cmIdx=dims.indexOf('convMagicRate'),csIdx=dims.indexOf('convSpeedRate');
    const attackIdx=dims.indexOf('attack'),damageIdx=dims.indexOf('damage');
    const swimIdx=dims.indexOf('swimSpeed'),swimBonusIdx=dims.indexOf('swimBonus');
    const hitIdx=dims.indexOf('hit'),attackPctIdx=dims.indexOf('attackPct'),dmgIdx=dims.indexOf('dmgPct');
    const msIdx=dims.indexOf('convMagicSpeedRate'),asIdx=dims.indexOf('convAvoidSpeedRate');
    const avoidIdx=dims.indexOf('avoid'),mhIdx=dims.indexOf('magicToHit');
    const zero=dims.map(()=>0);
    // Track slack above the cap as well. A build with 530 raw magic can
    // trade 30 for MP without losing any of its 500 effective magic.
    const rawKeys=dims.map(k=>({swimBonus:'swimBonusRaw',ac:'defense',fire:'fireRes',water:'waterRes',wind:'windRes',
      earth:'earthRes',neutral:'neutralRes'})[k]||k);
    const caps=rawKeys.map(k=>MOE_ORDERED_STATS.fields.find(f=>f[0]===k)?.[5]??Infinity);
    const floors=dims.map(k=>k==='delay'?-60:k==='crit'?0:-Infinity);
    if(dims.includes('crit'))caps[dims.indexOf('crit')]=100;
    if(dims.includes('hitRate'))caps[dims.indexOf('hitRate')]=100;
    if(s.world===1)for(const k of ['speed','swimSpeed','castMoveSpeed'])
      if(dims.includes(k))caps[dims.indexOf(k)]=120.00000762939453;
    const capValue=(k,v)=>Math.max(floors[k],Math.min(caps[k],v));
    const hitCeiling=(Math.max(0,+inputs.targetEvasion||0)+45)*99/58-45;
    // Compare products in log space. Final results use the resolved active rows.
    const scaleValue=(k,v)=>k==='petExp'?100*Math.log(Math.max(1e-8,v)):v;
    const petIdx=dims.indexOf('petExp');
    if(petIdx>=0)caps[petIdx]=scaleValue('petExp',20);
    const initial=dims.map(k=>scaleValue(k,(k==='swimBonus'?baseline.swimBonusRaw:value(baseline,k)) || 0));
    const objectives=s.objectives.map((k,i)=>({idx:dims.indexOf(k),factor:sign(k)*[1,.025,.0005][i]}));
    const needs=s.conditions.map(c=>({...c,value:scaleValue(c.key,c.value),idx:dims.indexOf(c.key)}));
    const slotIdx=dims.indexOf('slots'),delayIdx=dims.indexOf('delay');
    const shortIdx=dims.indexOf('shortening'), skill=s.weapon || st.skillSim.weaponSkill;
    const dpsWeight=objectives.filter(a=>dims[a.idx]==='attackDps'||dims[a.idx]==='sustainedDps')
      .reduce((total,a)=>total+a.factor,0);
    function vector(effects,cost=0) {
      const a=dims.map(k=>projection(effects,k,baseline,inputs,action,s.castSkill,s.castElement,s.swimFactor,s.castMagicWeight));
      if(petIdx>=0)a[petIdx]=100*Math.log1p((effects.petExp||0)/100);
      if (shortIdx!==-1) a[shortIdx]=Math.max(effects['shorten:全武器']||0,effects['shorten:'+skill]||0);
      if (slotIdx!==-1) a[slotIdx]=cost;
      return a;
    }
    function prepare(e) {
      e.base=e.body ? vector(e.body) : zero;
      e.total=e.base.slice();
      e.tokens=[];
      e.cost=0;
      for (const [i,b] of e.bonuses.entries()) {
        b.vec=vector(b.effects,b.cost);
        // Rank short, one-shot effects lower for sustained combat. The final
        // evaluator integrates the actual expiry and refresh intervals.
        if (s.sustained && e.rows?.[i]?.sustainMode==='once') {
          const t=dims.indexOf('sustainedDps');
          b.vec[t]*=Math.min(1,e.timed[i]/(s.minutes*60));
        }
        e.cost+=b.cost;
        e.total=sum(e.total,b.vec);
        e.tokens.push(...b.groups);
      }
      e.dpsMotion=s.dps && s.attackDps?.gearMotion && e.slot!=null ? attackDpsMotionProvider(e.row||e.item) : null;
      e.useful=!!e.existing || !!e.dpsMotion || !!e.grantees || e.total.some(v=>v!==0) || e.base.some(v=>v!==0) || e.weapon || e.slot===2 ||
        (s.dps && e.rows?.some(row=>MOE_ATTACK_FOLLOWUPS.hasBuffFollowup(row)));
      e.baseScore=objectives.reduce((sum,a)=>sum+e.total[a.idx]*a.factor,0);
      if(skillPlan) e.budgetSkills=e.rows ? skillPlan(st,s,[],[e]).entries.filter(r=>r.sources.length).map(r=>[r.skill,r.value])
        : (e.skillRequirements||[]).map(r=>[r.skill||r.name,Number(r.min??r.required)||0]).filter(([,min])=>min>0);
    }
    for (const group of pool) for (const e of group) prepare(e);
    for (const b of units) prepare(b);
    const body=pool.map(group=>group.filter(e=>e.useful));
    const extras=free.filter(u=>u.useful);
    const directions=dims.map(k=>{
      const ds=needs.filter(c=>c.key===k).map(c=>c.op==='eq'?0:c.op==='lte'?-1:1);
      if (s.objectives.includes(k) || !ds.length || s.dps && ['delay','shortening','hit'].includes(k)) ds.push(sign(k));
      return ds.every(d=>d===ds[0])?ds[0]:0;
    });
    let front;
    const reduce=()=>front || (front=body.map(group=>frontier(group,directions,steps,s.skillBudget)));
    const lane=s.lane===1?1:0;
    const conversionWeight=objectives.reduce((n,a)=>n+(offense(dims[a.idx])?a.factor:0),0);
    const hands=body.slice(0,2).flat().filter(e=>e.weapon);
    const canUseMain=e=>{
      if (!s.dps) return true;
      if (!e.body.interval) return false;
      const category=s.attackDps.weaponCategory;
      if (category==='auto') return attackDpsCategory(s.attackDps,e.row||e.item)>0;
      const seek={1:'素手',2:'こんぼう',3:'こんぼう',4:'こんぼう',5:'刀剣',6:'刀剣',7:'槍',8:'刀剣',9:'刀剣',10:'刀剣',12:'弓',13:'銃器',18:'槍',19:'銃器'}[category];
      if (seek && !e.weaponSkills.includes(seek)) return false;
      return !(seek==='銃器' && e.both!==(category==='13'));
    };
    const weapons=hands.filter(canUseMain);
    const motionPieces=body.flat().filter(e=>e.dpsMotion && !(e.dpsMotion.notWar && s.world===1));
    function permitsMotion(e,main) {
      const p=e.dpsMotion,profile=s.attackDps.motionProfile;
      return (profile==='fastest'||profile===p.profile) &&
        (!p.category || attackDpsCategory(s.attackDps,main?.row||main?.item)===p.category);
    }
    if (s.dps && !weapons.length) throw Error('DPSを計算できる武器がありません。武器の攻撃間隔と分類を確認してください。分類データのない武器は「武器のモーション区分」を手動で指定できます。');
    function merit(vec,at,scale=1,conversionBias=1) {
      let score=0;
      // Only the proposal is linearized. Each finalist is recomputed with
      // the calculator's ordered percentages, conversion rules and caps.
      let moveCross=0,hitCross=0;
      if (msIdx>=0 || mhIdx>=0) {
        const magic=Math.min(500,at[magicIdx]),dMagic=Math.min(500,at[magicIdx]+vec[magicIdx])-magic;
        if (msIdx>=0) moveCross=(vec[msIdx]*(magic-Math.max(80,baseline.magic))+
          (at[msIdx]+vec[msIdx])*dMagic+vec[asIdx]*(at[avoidIdx]-baseline.avoid)+
          (at[asIdx]+vec[asIdx])*vec[avoidIdx])/100;
        if (mhIdx>=0) hitCross=(vec[mhIdx]*(magic-Math.max(100,baseline.magic))+
          (at[mhIdx]+vec[mhIdx])*dMagic)/100;
      }
      let swimCross=0;
      if(swimIdx>=0&&vec[swimBonusIdx]){
        const x=at[swimBonusIdx],d=vec[swimBonusIdx],limit=MOECatalogCandidates.swimBonusLimit;
        swimCross=s.swimFactor*Math.max(100,baseline.speed)*(limit(x+d)-limit(x)-d)/100;
      }
      for (const a of objectives) {
        const k=a.idx,delta=vec[k]+(k===speedIdx?moveCross:k===hitIdx?hitCross:k===swimIdx?swimCross:0);
        score+=(capValue(k,at[k]+delta)-capValue(k,at[k]))*a.factor;
      }
      if (conversionWeight && conversionBias) {
        // Marginal cross terms, including the value of changing both sides
        // in the same move. The real calculator applies caps and row order.
        const magic=Math.min(500,at[magicIdx]),speed=at[speedIdx];
        const cross=(vec[cmIdx]*(magic-Math.max(100,baseline.magic))+
          vec[csIdx]*(speed-Math.max(100,baseline.speed))+
          (at[cmIdx]+vec[cmIdx])*(Math.min(500,at[magicIdx]+vec[magicIdx])-magic)+
          (at[csIdx]+vec[csIdx])*vec[speedIdx])/100;
        score+=conversionWeight*conversionBias*cross;
        const attack=attackIdx<0 ? (damageIdx<0?0:at[damageIdx]) : at[attackIdx];
        if (attack>140) score+=conversionWeight*vec[attackPctIdx]*(attack-140)/100;
        if (dpsWeight || damageIdx>=0)
          score+=conversionWeight*vec[dmgIdx]*Math.max(0,attack-200)/100;
      }
      if (dpsWeight && (vec[hitIdx] || hitCross)) {
        const before=at[hitIdx],effective=Math.min(hitCeiling,before+vec[hitIdx]+hitCross)-Math.min(hitCeiling,before);
        score+=.8*dpsWeight*(effective-vec[hitIdx]);
      }
      // Avoid spending the entire slot budget on delay after reaching
      // the common -60 threshold. Explicit lower targets remain searchable.
      if (dpsWeight && vec[delayIdx]) {
        const before=at[delayIdx],change=vec[delayIdx];
        const effective=Math.max(-60,before+change)-Math.max(-60,before);
        score+=1.8*(change-effective)*dpsWeight;
      }
      if (dpsWeight && vec[shortIdx]) score+=3*dpsWeight*Math.max(0,vec[shortIdx]-at[shortIdx]);
      for (const c of needs) {
        const change=vec[c.idx]+(c.idx===speedIdx?moveCross:c.idx===hitIdx?hitCross:c.idx===swimIdx?swimCross:0);
        if (!change) continue;
        const before=at[c.idx];
        const after=c.idx===shortIdx && change>0?Math.max(before,change):before+change;
        score+=(gap(capValue(c.idx,before),c)-gap(capValue(c.idx,after),c))*scale*900/Math.max(20,Math.abs(c.value));
      }
      return score;
    }
    // Deterministic seed variation. All candidates enter the first passes.
    let randomState=20261221+lane*104729;
    const next=()=>((randomState=(Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296);
    function construct(seed,anchor=null,limit=s.changeLimit,diverse=false) {
      const choices=seed<3 && !anchor ? body : reduce();
      const unlocked=new Set();
      if(limit!=null){
        const start=seed===3?Math.max(0,slotOrder.findIndex(e=>e.i>=3)):seed;
        for(let j=0;j<limit;j++)unlocked.add(slotOrder[(j+start)%slotOrder.length].i);
      }
      const selected=fixedGear.slice(),chosen=[],groups=new Set(),hard=new Set(),taken=new Set(),identities=new Set();
      let slots=baseline.slots,pets=baseline.pets,gender=s.gender,at=initial.slice();
      const scale=[2,1,4,.5,10][seed%5], noise=diverse ? .48 : seed<4?0:.04+(seed%6)*.047;
      // Cheap marginal skill cost for building initial candidates. Some seeds
      // ignore this estimate so alternate mastery paths can still be found.
      const budgeted=skillFloor && seed%4!==3;
      const levels=new Map(skillFloor?.entries.map(r=>[r.skill,r.value]));
      let skillTotal=skillFloor?.total || 0;
      function skillCost(e,apply=false){
        if(!budgeted || !e.budgetSkills.length)return 0;
        let cost=0;
        const raised=new Map();
        for(const [skill,min] of e.budgetSkills){
          const before=raised.get(skill)??levels.get(skill)??0;
          if(min>before){cost+=min-before;raised.set(skill,min);}
        }
        if(apply)for(const [skill,min] of raised)levels.set(skill,min);
        return cost;
      }
      let spent=0,changed=0;
      function room(e) {
        if (budgeted && skillTotal+skillCost(e)>skillFloor.cap+1e-8) return false;
        if (e.slot!=null) {
          if (selected[e.slot] || (gender && e.gender && gender!==e.gender)) return false;
          if(s.goldLimit!=null && spent+e.price>s.goldLimit)return false;
          if(limit!=null&&!e.existing){
            if(changed>=limit)return false;
            if(!anchor&&seed%3===0&&!unlocked.has(e.slot)&&
                !(e.slot<3&&(s.dps||s.weapon))&&!e.grantees&&!s.castGear?.requires?.includes(e.grants))return false;
          }
          if (e.hard.some(k=>hard.has(k))) return false;
          if (e.slot<2 && selected[1-e.slot] && (e.both || selected[1-e.slot].both)) return false;
          if (e.slot===2 && e.ammo && mainWeapon(selected)?.projectile!==e.ammo) return false;
          if (e.weapon && selected[2] && (!e.projectile || selected[2].ammo && selected[2].ammo!==e.projectile)) return false;
          return true;
        }
        if (!g.MOECatalogCandidates.setupRequirementsMet(e,selected)) return false;
        if(e.kind==='tech'&&e.castRole==='self'&&s.planCasts&&
          (e.stopsActions&&chosen.some(b=>b.stopsActions)||e.stopsMagic&&chosen.some(b=>b.stopsActions&&b.isSpell)))return false;
        if (e.rows.some(r=>r.catalogInputs?.receivedEffect && +r.clientBuffDefinitionId===1490) &&
            mainWeapon(selected)?.projectile!=='gun') return false;
        return !taken.has(e) && (!e.identity || !identities.has(e.identity)) && pets+e.own<=s.maxPets;
      }
      const blocked=e=>e.tokens.some(t=>groups.has(t));
      function put(e) {
        if (!e) return;
        skillTotal+=skillCost(e,true);
        if (e.slot!=null) {
          selected[e.slot]=e;
          spent+=e.price||0;
          if(!e.existing)changed++;
          if (e.gender) gender=e.gender;
          for (const t of e.hard) hard.add(t);
        } else {
          chosen.push(e);taken.add(e);pets+=e.own;
          if (e.identity) identities.add(e.identity);
        }
        at=sum(at,e.base);
        for (const b of e.bonuses) if (!b.groups.some(k=>groups.has(k))) {
          const shortened=shortIdx!==-1?Math.max(at[shortIdx],b.vec[shortIdx]):0;
          at=sum(at,b.vec);slots+=b.cost;
          if (shortIdx!==-1) at[shortIdx]=shortened;
          for (const k of b.groups) groups.add(k);
        }
      }
      function pick(options,required=false) {
        let top=null,score=required?-Infinity:0;
        for (const e of options) {
          if (!room(e)) continue;
          const conflict=blocked(e);
          if (conflict && e.rows) continue;
          const cost=conflict ? 0 : e.cost;
          if (!required && slots+cost>s.maxSlots) continue;
          let gain=merit(conflict?e.base:e.total,at,scale,seed%5===0?0:seed%5===3?2:1);
          if (e.grantees && seed%3!==0) for (const u of e.grantees)
            if (!taken.has(u) && !blocked(u)) gain+=Math.max(0,merit(u.total,at,scale));
          // Include a power-boosting first cast on alternate seeds. Its actual
          // contribution, including any expiry, is measured by the planner.
          if(prepPower&&seed%3===1&&e.rows&&e.total[magicIdx]>0)
            gain+=e.total[magicIdx]*.12;
          if (s.goldLimit && e.price && gain>0 && seed%3!==0)
            gain/=1+e.price/s.goldLimit*(seed%3===1?4:20);
          if (noise && gain>0) gain*=1+noise*(2*next()-1);
          gain-=cost*(seed%4===2 ? .9 : .002);
          if(budgeted && !required)gain/=1+skillCost(e)/Math.max(35,skillFloor.cap-skillTotal);
          if (gain>score) {score=gain;top=e;}
        }
        put(top);
        return top;
      }
      for (const u of fixed) put(u);
      for (const e of locked.values()) put(e);
      for (const u of [...fixed,...(s.castGear?[s.castGear]:[])]) if (u.requires && !g.MOECatalogCandidates.setupRequirementsMet(u,selected)){
        if(u.setupSetSlots?.length){
          for(const slot of u.setupSetSlots)if(!selected.some(e=>e && g.MOECatalogCandidates.slots[e.slot]===slot && u.requires.includes(e.grants)))
            pick(u.providers.filter(e=>g.MOECatalogCandidates.slots[e.slot]===slot),true);
        }else pick(u.providers,true);
      }
      if (anchor) {
        // Destroy a varying subset of whole pieces and pet packages. Locks
        // were already placed. Occasionally replace both hands and ammo.
        const radius=[.22,.38,.55,.7][seed%4],reroll=seed%6===1;
        const keep=e=>!e.fixed && (e.slot<3 && e.slot!=null ? !reroll : next()>=radius);
        for (const e of anchor.gear) if (e && keep(e) && room(e)) put(e);
        for (const u of anchor.buffs) if (keep(u) && room(u) && (!reroll || !u.rows.some(r=>r.catalogInputs?.receivedEffect))) put(u);
        steps.rebuilds++;
      }
      // Preserve the starting loadout except for the most promising upgrades.
      // Rotate the open slots across restarts so a weapon does not always win.
      if(limit!=null){
        for(const original of currentGear)if(original?.existing && !selected[original.slot] &&
          !unlocked.has(original.slot) && room(original))put(original);
      }
      if (!mainWeapon(selected)&&!(limit!=null&&seed===3&&!s.dps&&!s.weapon))pick(weapons,!!s.weapon || s.dps || !!selected[2]);
      const main=mainWeapon(selected);
      if (main && motionPieces.length && !selected.some(e=>e?.dpsMotion) && !anchor) {
        const eligible=motionPieces.filter(e=>permitsMotion(e,main));
        if (s.attackDps.motionProfile!=='fastest' || s.attackDps.criticalCancel && seed%3!==1)
          pick(eligible,true);
      }
      if (main?.projectile && !selected[2]) pick(body[2],true);
      for (const i of [0,1]) if (!selected[i] && !main?.both) {
        pick(body[i].filter(e=>!e.weapon || i===1 && selected[0]?.weapon && !e.projectile));
      }
      const order=body.map((_,i)=>i).slice(3);
      if (seed>1) for (let i=order.length-1;i>0;i--) {
        const j=Math.floor(next()*(i+1));[order[i],order[j]]=[order[j],order[i]];
      }
      const fill=count=>{for(let j=0;j<count;j++) if (!pick(extras)) break;};
      if (seed%3===0) fill(extras.length);
      if (seed%3===2) fill(Math.max(1,Math.floor(s.maxSlots/4)));
      if(limit!=null)order.sort((a,b)=>Number(unlocked.has(b))-Number(unlocked.has(a)));
      for (const i of order) {
        if (!selected[i]) pick(choices[i]);
        if (seed%3===2) fill(1);
      }
      if(limit!=null)for(const e of currentGear)if(e?.existing&&room(e))put(e);
      fill(extras.length);
      return {gear:selected,buffs:chosen};
    }
    // Stagnation can trap all eight leaders in the same neighborhood.
    // Remember the best fresh neighbor of a restart for a few steps even
    // when it has not yet reached the main leaderboard.
    let seeking=false,challenger=null;
    function consider(r) {
      if (seeking && r && (!challenger || compare(r,challenger)<0)) challenger=r;
    }
    function attempt(gear,buffs) {
      // Keep the arrays stable for ranking, and retry without a colliding
      // optional external Buff if a higher-priority equipment effect wins.
      // Include the granting piece in a move, even when it has no stats
      // of its own. Never displace a lock to make an optional Buff fit.
      const missing=buffs.filter(u=>u.requires && !gear.some(g=>g && u.requires.includes(g.grants)));
      if (missing.length) {
        gear=gear.slice();
        for (const u of missing) {
          if (gear.some(g=>g && u.requires.includes(g.grants))) continue;
          const provider=u.providers.find(e=>!locked.has(e.slot) &&
            !buffs.some(v=>v.requires?.includes(gear[e.slot]?.grants) && !v.requires.includes(e.grants)));
          if (!provider) {
            if (u.fixed) return;
            buffs=buffs.filter(x=>x!==u);
          } else gear[provider.slot]=provider;
        }
      }
      if(s.changeLimit!=null||s.goldLimit!=null){
        const revert=[],copy=gear.slice();
        let used=0,change=0;
        copy.forEach((e,i)=>{
          if(e?.existing || !e&&!s.originalGear[i])return;
          change++;used+=e?.price||0;
          if(!locked.has(i))revert.push({i,score:(e?.baseScore||0)-(currentGear[i]?.baseScore||0)});
        });
        for(const {i} of revert.sort((a,b)=>a.score-b.score)){
          const overCount=s.changeLimit!=null&&change>s.changeLimit, overCost=s.goldLimit!=null&&used>s.goldLimit;
          if(!overCount&&!overCost) break;
          if(!overCount&&!copy[i]?.price)continue;
          used-=copy[i]?.price||0;
          copy[i]=currentGear[i];
          if(copy[i]?.existing||!s.originalGear[i])change--;
        }
        gear=copy;
      }
      const r=evaluate(gear,buffs);
      consider(r);
      if (!r?.suppressed.length) return;
      const remove=new Set(r.suppressed);
      const nextBuffs=buffs.filter(u=>u.fixed || u.kind==='pets' || !remove.has(u.name));
      if (nextBuffs.length!==buffs.length) consider(evaluate(gear,nextBuffs));
    }
    const currentGear=pool.map((list,i)=>locked.get(i) || list.find(e=>e.origin==='saved' && st.equipment[e.index]?.enabled) || null);
    const slotOrder=s.changeLimit!=null?body.map((list,i)=>{
      const old=currentGear[i]?.total || zero;
      let score=0;
      for(const e of list)if(!e.existing)score=Math.max(score,merit(e.total.map((v,k)=>v-old[k]),initial,2));
      return {i,score};
    }).sort((a,b)=>b.score-a.score):[];
    const currentBuffs=units.filter(u=>u.fixed || u.indexes?.some(i=>st.composite[i]?.enabled));
    // Retain a legal current build. Do not let its neighborhood consume the
    // whole budget before the first catalog-wide equipment + Buff proposal.
    if(s.limited){
      attempt(currentGear,fixed);
      if(!timeUp())attempt(currentGear,currentBuffs);
      if(s.changeLimit>0&&!timeUp()){
        const top=construct(1);
        attempt(top.gear,top.buffs);
        // Also seed the smaller update sizes. A legal ranged weapon and
        // ammunition may have to enter together, leaving some sizes empty.
        for(let n=0;n<s.changeLimit&&!timeUp();n++){
          const prefix=construct(0,null,n);
          attempt(prefix.gear,prefix.buffs);
          if(n>0&&!timeUp()){
            // A weapon with unmet skill requirements can have a large paper
            // gain and no actual damage. Try non-weapon updates independently.
            const other=construct(3,null,n);
            attempt(other.gear,other.buffs);
          }
        }
        if(!timeUp()&&s.changeLimit<pool.length){
          const unrestricted=construct(0,null,null);
          evaluate(unrestricted.gear,unrestricted.buffs,true);
        }
      }
    }
    for (let seed=0;seed<10 && !timeUp();seed++) {
      const p=construct(seed+lane*17);attempt(p.gear,p.buffs);
      if (!seed) attempt(currentGear,currentBuffs);
    }
    const conflicts=(a,b)=>a.tokens.some(t=>b.tokens.includes(t)) || (a.identity && a.identity===b.identity);
    function alternatives(anchor,scanAll) {
      const at=dims.map((k,i)=>value(anchor.stats,k)===caps[i] && anchor.raw?.[rawKeys[i]]>caps[i] ?
        anchor.raw[rawKeys[i]] : scaleValue(k,(k==='swimBonus'?anchor.stats.swimBonusRaw:value(anchor.stats,k)) || 0)), moves=[],seen=new Set();
      const shortlist=scanAll ? body : reduce();
      for (const i of [cmIdx,csIdx,attackPctIdx,dmgIdx,msIdx,asIdx,mhIdx]) if (i>=0)
        at[i]=anchor.gear.concat(anchor.buffs).reduce((sum,e)=>sum+(e?.total[i]||0),0);
      const {gear,buffs}=anchor;
      function queue(add,drop,priority=0) {
        const key=(add?.key || '-')+'|'+drop.map(u=>u.key).join(',');
        if (seen.has(key)) return;
        seen.add(key);
        const v=add ? add.total.slice() : zero.slice();
        for (const x of drop) for (let i=0;i<v.length;i++) v[i]-=x.total[i];
        const saved=drop.reduce((n,u)=>n+u.cost,0)-(add?.cost||0);
        const freeSlots=anchor.stats.slots-s.maxSlots;
        const cost=freeSlots>0 ? 100*Math.min(saved,freeSlots) : -.5*Math.max(0,freeSlots-saved);
        const own=(add?.own||0)-drop.reduce((n,e)=>n+(e.own||0),0);
        const score=merit(v,at,2)+cost+priority;
        const raw=merit(v,at,0);
        moves.push({add,drop,v,saved,own,score,raw});
      }
      for (const u of buffs) if (!u.fixed) queue(null,[u]);
      const light=buffs.filter(u=>!u.fixed).map(u=>({u,loss:-merit(u.total.map(x=>-x),at)}))
        .sort((a,b)=>a.loss-b.loss).map(e=>e.u);
      for (const add of extras) {
        if (buffs.includes(add)) continue;
        const drop=buffs.filter(b=>conflicts(b,add));
        if (drop.some(u=>u.fixed)) continue;
        // Multi-change search can release the necessary slots elsewhere.
        const eligible=light.filter(b=>!drop.includes(b));
        const slots=anchor.stats.slots+add.cost-drop.reduce((n,u)=>n+u.cost,0);
        const pets=anchor.stats.pets+add.own-drop.reduce((n,u)=>n+u.own,0);
        if (slots>s.maxSlots || pets>s.maxPets) queue(add,drop.slice(),-100);
        if (pets>s.maxPets) {
          const pet=eligible.find(u=>u.own);
          if (pet) drop.push(pet);
        }
        if (slots>s.maxSlots) {
          let shortage=slots-s.maxSlots-drop.filter(u=>eligible.includes(u)).reduce((n,u)=>n+u.cost,0);
          for (const candidate of eligible) {
            if (shortage<=0) break;
            if (candidate.cost && !drop.includes(candidate)) {drop.push(candidate);shortage-=candidate.cost;}
          }
        }
        queue(add,drop);
      }
      for (let i=0;i<body.length;i++) {
        if (locked.has(i)) continue;
        const old=gear[i];
        const candidates=[];
        if (old) queue(null,[old]);
        for (const add of shortlist[i]) {
          if (add===old) continue;
          if (add.weapon && !canUseMain(add) && (!i || !gear[0]?.weapon)) continue;
          const conflict=buffs.some(b=>conflicts(add,b));
          const v=(conflict?add.base:add.total).map((x,k)=>x-(old?.total[k]||0));
          const score=merit(v,at,2);
          if (add.dpsMotion && permitsMotion(add,mainWeapon(gear))) queue(add,old?[old]:[],10);
          candidates.push({add,score,raw:merit(v,at,0)});
        }
        // Include strong pieces that would violate a constraint in isolation.
        const byRaw=candidates.slice().sort((a,b)=>b.raw-a.raw);
        candidates.sort((a,b)=>b.score-a.score);
        // Retain alternatives with different effects even when many matching
        // cosmetic variants would otherwise occupy every high-ranking place.
        const classes=new Set();
        for (let j=0;j<candidates.length*2;j++) {
          const {add}=(j%2?byRaw:candidates)[j>>1];
          const signature=JSON.stringify([add.base,add.total,add.tokens,add.hard,add.both,add.gender,add.ammo,add.projectile]);
          if (classes.has(signature)) continue;
          classes.add(signature);
          const drop=old?[old]:[];
          if (i<2 && gear[1-i] && (add.both || gear[1-i].both)) drop.push(gear[1-i]);
          if (drop.some(d=>d.fixed)) continue;
          const collision=buffs.filter(u=>conflicts(u,add));
          queue(add,drop);
          if (collision.length && !collision.some(u=>u.fixed)) queue(add,drop.concat(collision));
          if (add.cost>(old?.cost || 0) && anchor.stats.slots>=s.maxSlots && light.length)
            queue(add,drop.concat(light[0]));
          if (classes.size>=14) break;
        }
      }
      return {moves:moves.sort((a,b)=>b.score-a.score),at};
    }
    function mutate(anchor,changes) {
      const gear=anchor.gear.slice(), buffs=anchor.buffs.slice();
      for (const {add,drop} of changes) {
        for (const e of drop) {
          if (e.slot!=null) gear[e.slot]=null;
          else if (buffs.includes(e)) buffs.splice(buffs.indexOf(e),1);
        }
        if (add?.slot!=null) {
          gear[add.slot]=add;
          if (add.slot<2 && !locked.has(2)) {
            const w=mainWeapon(gear);
            if (!w?.projectile) gear[2]=null;
            else if (gear[2]?.ammo!==w.projectile)
              gear[2]=body[2].filter(u=>!u.ammo || u.ammo===w.projectile).sort((a,b)=>b.baseScore-a.baseScore)[0] || null;
          }
        } else if (add && !buffs.includes(add)) buffs.push(add);
      }
      attempt(gear,buffs);
    }
    // A neighborhood is a multiple-choice problem. An option replaces a
    // piece, adds a Buff, or trades it against one or more removable rows.
    // The bounds here apply ONLY to the additive proposal model. They never
    // prune the exact enumerator or claim an optimum for nonlinear damage.
    function multiChange(anchor,moves,at,round) {
      const groups=new Map();
      for (const move of moves) {
        const {add,drop}=move;
        const slot=add?.slot ?? drop[0]?.slot;
        const key=slot!=null ? 'g'+slot : drop[0] || 'b'+(add.order%5);
        let list=groups.get(key);
        if (!list) groups.set(key,list=[]);
        list.push(move);
      }
      const domains=[];
      for (const list of groups.values()) {
        const opts=new Set(list.slice(0,2));
        const byGain=list.slice().sort((a,b)=>b.raw-a.raw);
        for (const m of byGain.slice(0,2)) opts.add(m);
        for (const c of needs) {
          const dir=c.op==='lte'||c.op==='eq' && at[c.idx]>c.value?-1:1;
          let best=0,choice;
          for (const m of list) if (dir*m.v[c.idx]>best) {
            best=dir*m.v[c.idx];choice=m;
          }
          if (choice) opts.add(choice);
        }
        const cheap=list.find(m=>m.saved>0);
        if (cheap) opts.add(cheap);
        if (round%3) opts.add(list[Math.floor(next()*list.length)]);
        const options=[...opts].sort((a,b)=>b.raw-a.raw);
        domains.push({options,priority:Math.max(list[0].score,options[0].raw*.65)+next()*(round%3?18:1)});
      }
      if (domains.length<2) return;
      domains.sort((a,b)=>b.priority-a.priority);
      const shift=round%3===2?Math.floor(next()*Math.max(1,domains.length-6)):0;
      const selected=domains.slice(shift,shift+14);
      const budget=s.maxSlots-anchor.stats.slots,petRoom=s.maxPets-anchor.stats.pets;
      const penalties=needs.map(c=>1200/Math.max(20,Math.abs(c.value)));
      function loss(delta,save,own,tail) {
        let n=90*Math.max(0,-budget-save-(tail?.save||0))+110*Math.max(0,own-petRoom-(tail?.pets||0));
        for (let i=0;i<needs.length;i++) {
          const c=needs[i],k=c.idx,mid=at[k]+delta[k];
          const lo=capValue(k,mid+(tail?.lo[k]||0)),hi=capValue(k,mid+(tail?.hi[k]||0));
          if (c.op!=='lte' && hi<c.value) n+=(c.value-hi)*penalties[i];
          if (c.op!=='gte' && lo>c.value) n+=(lo-c.value)*penalties[i];
        }
        return n;
      }
      const root={changes:[],delta:zero,raw:0,save:0,own:0,score:-loss(zero,0,0)};
      function extend(node,m) {
        for (const p of node.changes) {
          if (m.drop.some(x=>p.drop.includes(x))) return;
          if (m.add && p.add && (m.add===p.add || conflicts(m.add,p.add))) return;
        }
        const delta=sum(node.delta,m.v),save=node.save+m.saved,own=node.own+m.own;
        const raw=node.raw+m.raw;
        return {changes:node.changes.concat(m),delta,save,own,raw,score:raw-loss(delta,save,own)};
      }
      // Beam search keeps different trade-offs, including prefixes that are
      // temporarily short of a requirement or use one extra slot.
      const width=lane?14:10;
      let beam=[root];
      for (const {options} of selected) {
        if (timeUp()) return;
        const children=beam.slice();
        for (const b of beam) for (const m of options) {
          const child=extend(b,m);
          if (!child) continue;
          child.score+=merit(child.delta,at,0)-child.raw;
          children.push(child);
        }
        steps.beam+=children.length-beam.length;
        children.sort((a,b)=>b.score-a.score);
        const keep=new Set(children.slice(0,width-3));
        children.sort((a,b)=>b.raw-a.raw);
        for (const x of children) {
          if (keep.size>=width-1) break;
          keep.add(x);
        }
        keep.add(root);
        beam=[...keep];
      }
      const finalists=beam.filter(n=>n.changes.length>1).sort((a,b)=>b.score-a.score);
      for (const n of finalists.slice(0,5)) {
        if (timeUp()) return;
        mutate(anchor,n.changes);
      }

      // A second, depth-first search on a smaller slice uses optimistic
      // suffix gains and independent min/max envelopes for each constraint.
      // They relax conflicts and include the unchanged option (zero).
      const part=selected.slice(0,8),tails=[];
      let tail={lo:zero,hi:zero,gain:0,save:0,pets:0};
      tails[part.length]=tail;
      for (let i=part.length-1;i>=0;i--) {
        const list=part[i].options;
        const high=get=>Math.max(0,...list.map(get));
        tail={lo:tail.lo.map((x,k)=>x-high(m=>-m.v[k])),hi:tail.hi.map((x,k)=>x+high(m=>m.v[k])),
          gain:tail.gain+high(m=>m.raw),save:tail.save+high(m=>m.saved),pets:tail.pets+high(m=>-m.own)};
        tails[i]=tail;
      }
      const leaves=[];
      let remaining=lane?1800:900;
      function branch(i,node) {
        if (remaining--<=0) return;
        steps.bounded++;
        const t=tails[i];
        if (leaves.length===4 && node.raw+t.gain-loss(node.delta,node.save,node.own,t)<=leaves[3].score) {
          steps.pruned++;return;
        }
        if (i===part.length) {
          if (node.changes.length<2) return;
          leaves.push(node);leaves.sort((a,b)=>b.score-a.score);
          if (leaves.length>4) leaves.pop();
          return;
        }
        for (const m of part[i].options) {
          const child=extend(node,m);
          if (child) branch(i+1,child);
          if (remaining<=0) return;
        }
        branch(i+1,node);
      }
      branch(0,root);
      for (const n of leaves) if (!timeUp()) mutate(anchor,n.changes);
    }
    const visits=new Map();
    let seed=10,round=0,depth=0,dry=0,stale=0,leader=null;
    const extended=s.budget>=60 || s.budget===-1;
    const wide=extras.length>24 || body.some(list=>list.length>30);
    while (!timeUp() && best.length) {
      if (leader!==best[0]) {leader=best[0];stale=0;}
      else stale++;
      if (extended && (stale>=48 || dry>=4 || (!wide && round>80))) {
        // Try independent starts and follow the strongest new challenger,
        // even when it initially ranks below the retained leaders.
        if (!extras.length && body.every(group=>group.length<2)) break;
        visits.clear();
        seeking=true;challenger=null;
        for(let j=0;j<6 && !timeUp();j++){
          const fresh=construct(seed++,null,s.changeLimit,j%2===0);
          attempt(fresh.gear,fresh.buffs);
        }
        if(challenger)for(const r of best)visits.set(r.key,3);
        depth=5;stale=round=dry=0;steps.restarts++;
        notify();
      }
      let anchor=best.find(r=>(visits.get(r.key) || 0)<3);
      seeking=!anchor;
      if (anchor) {depth=0;challenger=null;}
      else if (challenger && depth>0) {
        anchor=challenger;challenger=null;depth--;
      } else {
        if ((!wide && round>80) || dry>=4 || !extras.length && body.every(group=>group.length<2)) break;
        challenger=null;
        for (let j=0;j<5 && !timeUp();j++) {
          const p=construct(seed++,j===0?null:best[j%best.length]);
          attempt(p.gear,p.buffs);
        }
        dry=challenger?0:dry+1;
        depth=wide?4:1;
        round++;
        continue;
      }
      const visit=visits.get(anchor.key)||0;
      visits.set(anchor.key,visit+1);
      const {moves,at}=alternatives(anchor,visit>0 || round%4===0);
      if (round%2===lane || visit>0) multiChange(anchor,moves,at,round);
      if (!timeUp()) {
        const rebuilt=construct(seed++ + lane*37,anchor);
        attempt(rebuilt.gear,rebuilt.buffs);
      }
      round++;
      const width=visit===0?28:visit===1?72:160;
      for (let i=0;i<Math.min(width,moves.length) && !timeUp();i++) {
        if (i>5 && best[0]!==anchor && !visit && anchor!==best[1]) break;
        if (i>= (visit===0 ? 0 : visit===1 ? 28 : 72)) mutate(anchor,[moves[i]]);
        if (i<20 && i%2===0 && moves.length>2) {
          const other=moves[Math.floor(next()*Math.min(35,moves.length))];
          if (other!==moves[i]) mutate(anchor,[moves[i],other]);
        }
      }
      if ((seed<32 || round%4===0) && !timeUp()) {
        const p=construct(seed++);attempt(p.gear,p.buffs);
      }
      notify();
    }
  }
  g.MOECatalogProposals=Object.freeze({explore});
})(globalThis);
