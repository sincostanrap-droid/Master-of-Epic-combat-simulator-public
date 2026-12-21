/* Search ordering only. All displayed values, including shortfalls, come
 * from the ordinary calculator after conflict resolution. */
(function(g) {
  'use strict';
  const sum=(a,b)=>a.map((x,i)=>x+b[i]);
  function projection(raw,key,base,inputs) {
    const percent=(name,reference)=> (raw[name]||0) + (raw[name+'Pct']||0)*reference/100;
    const weapon=raw.weapon || 0;
    const magic=percent('magic',Math.max(80,base.magic));
    const attack=percent('attack',Math.max(140,base.attack))+weapon+
      (raw.convMagicRate||0)*Math.max(100,base.magic)/100+(raw.convSpeedRate||0)+(raw.convMagicSpeedRate||0)*1.5;
    if (key==='attack') return attack;
    if (key==='magic') return magic;
    if (key==='hit') return percent('hit',Math.max(90,base.hit));
    if (key==='hitRate') return .5*percent('hit',Math.max(90,base.hit));
    if (key==='avoid' && raw.forced) return raw.forced-base.avoid;
    if (key==='damage' || key==='attackDps' || key==='sustainedDps') {
      const damage=attack+2*(raw.dmgPct||0)+(inputs.targetRace?Math.min(80,150*(raw.special||0)):0);
      if (key==='damage') return damage;
      const interval=raw.interval || 0;
      return damage + .8*percent('hit',100)-1.8*(raw.delay||0) -(interval ? .22*(interval-260) : 0);
    }
    if (key==='slots') return 0;
    return percent(key,Math.max(50,base[key]||0));
  }
  function explore({pool,locked,units,fixed,free,fixedGear,s,baseline,st,inputs,best,timeUp,evaluate,sign,gap,value,mainWeapon,notify}) {
    const dims=[...new Set([...s.objectives,...s.conditions.map(c=>c.key),...(s.dps?['delay','shortening']:[])])];
    const zero=dims.map(()=>0);
    const initial=dims.map(k=>value(baseline,k) || 0);
    const objectives=s.objectives.map((k,i)=>({idx:dims.indexOf(k),factor:sign(k)*[1,.025,.0005][i]}));
    const needs=s.conditions.map(c=>({...c,idx:dims.indexOf(c.key)}));
    const slotIdx=dims.indexOf('slots'),delayIdx=dims.indexOf('delay');
    const shortIdx=dims.indexOf('shortening'), skill=s.weapon || st.skillSim.weaponSkill;
    const dpsWeight=objectives.filter(a=>dims[a.idx]==='attackDps'||dims[a.idx]==='sustainedDps')
      .reduce((total,a)=>total+a.factor,0);
    function vector(effects,cost=0) {
      const a=dims.map(k=>projection(effects,k,baseline,inputs));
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
      e.useful=e.total.some(v=>v!==0) || e.base.some(v=>v!==0) || e.weapon || e.slot===2 ||
        (s.dps && e.rows?.some(row=>MOE_ATTACK_FOLLOWUPS.hasBuffFollowup(row)));
      e.baseScore=objectives.reduce((sum,a)=>sum+e.total[a.idx]*a.factor,0);
    }
    for (const group of pool) for (const e of group) prepare(e);
    for (const b of units) prepare(b);
    const body=pool.map(group=>group.filter(e=>e.useful));
    const extras=free.filter(u=>u.useful);
    const hands=body.slice(0,2).flat().filter(e=>e.weapon);
    const canUseMain=e=>{
      if (!s.dps) return true;
      if (!e.body.interval) return false;
      const category=s.attackDps.weaponCategory;
      if (category==='auto') return !!e.projectile;
      const seek={1:'素手',2:'こんぼう',3:'こんぼう',4:'こんぼう',5:'刀剣',6:'刀剣',7:'槍',8:'刀剣',9:'刀剣',10:'刀剣',12:'弓',13:'銃器',18:'槍',19:'銃器'}[category];
      if (seek && !e.weaponSkills.includes(seek)) return false;
      return !(seek==='銃器' && e.both!==(category==='13'));
    };
    const weapons=hands.filter(canUseMain);
    if (s.dps && !weapons.length) throw Error('DPSを計算できる武器がありません。スキル、武器種、アタックDPS α のモーションを確認してください。');
    function merit(vec,at,scale=1) {
      let score=0;
      for (const a of objectives) score+=vec[a.idx]*a.factor;
      // Avoid spending the entire slot budget on delay after reaching
      // the common -60 threshold. Explicit lower targets remain searchable.
      if (dpsWeight && vec[delayIdx]) {
        const before=at[delayIdx],change=vec[delayIdx];
        const effective=Math.max(-60,before+change)-Math.max(-60,before);
        score+=1.8*(change-effective)*dpsWeight;
      }
      if (dpsWeight && vec[shortIdx]) score+=3*dpsWeight*Math.max(0,vec[shortIdx]-at[shortIdx]);
      for (const c of needs) {
        const change=vec[c.idx];
        if (!change) continue;
        const before=at[c.idx];
        const after=c.idx===shortIdx && change>0?Math.max(before,change):before+change;
        score+=(gap(before,c)-gap(after,c))*scale*900/Math.max(20,Math.abs(c.value));
      }
      return score;
    }
    // Deterministic seed variation. All candidates enter the first passes.
    let randomState=20261221;
    const next=()=>((randomState=(Math.imul(randomState,1664525)+1013904223)>>>0)/4294967296);
    function construct(seed) {
      const selected=fixedGear.slice(),chosen=[],groups=new Set(),hard=new Set(),taken=new Set(),identities=new Set();
      let slots=baseline.slots,pets=baseline.pets,gender=s.gender,at=initial.slice();
      const scale=[2,1,4,.5,10][seed%5], noise=seed<4?0:.04+(seed%6)*.047;
      function room(e) {
        if (e.slot!=null) {
          if (selected[e.slot] || (gender && e.gender && gender!==e.gender)) return false;
          if (e.hard.some(k=>hard.has(k))) return false;
          if (e.slot<2 && selected[1-e.slot] && (e.both || selected[1-e.slot].both)) return false;
          if (e.slot===2 && e.ammo && mainWeapon(selected)?.projectile!==e.ammo) return false;
          if (e.weapon && selected[2] && (!e.projectile || selected[2].ammo && selected[2].ammo!==e.projectile)) return false;
          return true;
        }
        return !taken.has(e) && (!e.identity || !identities.has(e.identity)) && pets+e.own<=s.maxPets;
      }
      const blocked=e=>e.tokens.some(t=>groups.has(t));
      function put(e) {
        if (!e) return;
        if (e.slot!=null) {
          selected[e.slot]=e;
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
          let gain=merit(conflict?e.base:e.total,at,scale);
          if (noise && gain>0) gain*=1+noise*(2*next()-1);
          gain-=cost*(seed%4===2 ? .9 : .002);
          if (gain>score) {score=gain;top=e;}
        }
        put(top);
        return top;
      }
      for (const u of fixed) put(u);
      for (const e of locked.values()) put(e);
      if (!mainWeapon(selected)) pick(weapons,!!s.weapon || s.dps || !!selected[2]);
      const main=mainWeapon(selected);
      if (main?.projectile && !selected[2]) pick(body[2],true);
      for (const i of [0,1]) if (!selected[i] && !main?.both) {
        pick(body[i].filter(e=>!e.weapon || i===1 && selected[0]?.weapon && !e.projectile));
      }
      const order=body.map((_,i)=>i).slice(3);
      if (seed>1) for (let i=order.length-1;i>0;i--) {
        const j=Math.floor(next()*(i+1));[order[i],order[j]]=[order[j],order[i]];
      }
      const fill=limit=>{for(let j=0;j<limit;j++) if (!pick(extras)) break;};
      if (seed%3===0) fill(extras.length);
      if (seed%3===2) fill(Math.max(1,Math.floor(s.maxSlots/4)));
      for (const i of order) {
        if (!selected[i]) pick(body[i]);
        if (seed%3===2) fill(1);
      }
      fill(extras.length);
      return {gear:selected,buffs:chosen};
    }
    function attempt(gear,buffs) {
      // Keep the arrays stable for ranking, and retry without a colliding
      // optional external Buff if a higher-priority equipment effect wins.
      const r=evaluate(gear,buffs);
      if (!r?.suppressed.length) return;
      const remove=new Set(r.suppressed);
      const nextBuffs=buffs.filter(u=>u.fixed || u.kind==='pets' || !remove.has(u.name));
      if (nextBuffs.length!==buffs.length) evaluate(gear,nextBuffs);
    }
    const currentGear=pool.map((list,i)=>locked.get(i) || list.find(e=>e.origin==='saved' && st.equipment[e.index]?.enabled) || null);
    const currentBuffs=units.filter(u=>u.fixed || u.indexes?.some(i=>st.composite[i]?.enabled));
    // Retain a legal current build. Do not let its neighborhood consume the
    // whole budget before the first catalog-wide equipment + Buff proposal.
    for (let seed=0;seed<10 && !timeUp();seed++) {
      const p=construct(seed);attempt(p.gear,p.buffs);
      if (!seed) attempt(currentGear,currentBuffs);
    }
    const conflicts=(a,b)=>a.tokens.some(t=>b.tokens.includes(t)) || (a.identity && a.identity===b.identity);
    function alternatives(anchor) {
      const at=dims.map(k=>value(anchor.stats,k) || 0), moves=[],seen=new Set();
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
        moves.push({add,drop,score:merit(v,at,2)+cost+priority});
      }
      for (const u of buffs) if (!u.fixed) queue(null,[u]);
      const light=buffs.filter(u=>!u.fixed).sort((a,b)=>merit(a.total,at)-merit(b.total,at));
      for (const add of extras) {
        if (buffs.includes(add)) continue;
        const drop=buffs.filter(b=>conflicts(b,add));
        if (drop.some(u=>u.fixed)) continue;
        const eligible=light.filter(b=>!drop.includes(b));
        const slots=anchor.stats.slots+add.cost-drop.reduce((n,u)=>n+u.cost,0);
        const pets=anchor.stats.pets+add.own-drop.reduce((n,u)=>n+u.own,0);
        if (pets>s.maxPets) {
          const pet=eligible.find(u=>u.own);
          if (pet) drop.push(pet);
        }
        if (slots>s.maxSlots) {
          let shortage=slots-s.maxSlots;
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
        for (const add of body[i]) {
          if (add===old) continue;
          if (add.weapon && !canUseMain(add) && (!i || !gear[0]?.weapon)) continue;
          const conflict=buffs.some(b=>conflicts(add,b));
          const v=(conflict?add.base:add.total).map((x,k)=>x-(old?.total[k]||0));
          const score=merit(v,at,2);
          candidates.push({add,score});
        }
        candidates.sort((a,b)=>b.score-a.score);
        // Retain alternatives with different effects even when many matching
        // cosmetic variants would otherwise occupy every high-ranking place.
        const classes=new Set();
        for (const {add} of candidates) {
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
          if (classes.size>=10) break;
        }
      }
      return moves.sort((a,b)=>b.score-a.score);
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
    const visits=new Map();
    let seed=10;
    while (!timeUp() && best.length) {
      const anchor=best.find(r=>(visits.get(r.key) || 0)<3);
      if (!anchor) break;
      const visit=visits.get(anchor.key)||0;
      visits.set(anchor.key,visit+1);
      const moves=alternatives(anchor);
      const width=visit===0?28:visit===1?72:160;
      for (let i=0;i<Math.min(width,moves.length) && !timeUp();i++) {
        if (i>5 && best[0]!==anchor && !visit && anchor!==best[1]) break;
        if (i>= (visit===0 ? 0 : visit===1 ? 28 : 72)) mutate(anchor,[moves[i]]);
        if (i<20 && i%2===0 && moves.length>2) {
          const other=moves[Math.floor(next()*Math.min(35,moves.length))];
          if (other!==moves[i]) mutate(anchor,[moves[i],other]);
        }
      }
      if (seed<32 && !timeUp()) {
        const p=construct(seed++);attempt(p.gear,p.buffs);
      }
      notify();
    }
  }
  g.MOECatalogProposals=Object.freeze({explore});
})(globalThis);
