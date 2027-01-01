const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const msgs=[];
const ctx=vm.createContext({URL,structuredClone,performance,setTimeout,clearTimeout,console,
 location:{href:'https://test.invalid/src/optimizer/catalog-optimizer.worker.js'},
 postMessage:m=>msgs.push(m)});
ctx.self=ctx;
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
ctx.fetch=async url=>{const name=new URL(url).pathname.slice(1);return {ok:fs.existsSync(path.join(root,name)),json:async()=>JSON.parse(read(name))}};
const load=f=>vm.runInContext(read(f),ctx,{filename:f});
ctx.importScripts=(...urls)=>urls.forEach(s=>load(new URL(s,ctx.location.href).pathname.slice(1)));
load('src/optimizer/catalog-optimizer.worker.js');
const html=read('index.html'),scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
(async()=>{
 await ctx.onmessage({data:{type:'init',id:1,scripts}});
 assert.equal(msgs.at(-1).type,'ready',msgs.at(-1).message);

 const planFor=ctx.MOECatalogCandidates.skillPlan;
 const base=vm.runInContext('DEFAULT_STATE()',ctx);
 base.equipment=[];base.composite=[];
 const wiki=ctx.MOE_WIKI_PLAYER_CATALOG.rows;
 const fog=wiki.find(x=>x.internalId===13084);
 assert.ok(fog);
 const fogUnit={kind:'tech',rows:[{name:fog.name,catalogRuleId:fog.id,clientBuffDefinitionId:fog.internalId}]};
 const fogPlan=planFor(base,{tech:'all'},[],[fogUnit]);
 const values=Object.fromEntries(fogPlan.entries.map(r=>[r.skill,r.value]));
 for(const name of ['刀剣','物まね','自然調和'])assert.equal(values[name],90);
 for(const name of ['罠','薬調合','落下耐性','投げ'])assert.equal(values[name],90);
 assert.equal(fogPlan.total,630);
 assert.equal(fogPlan.cap,850);
 assert.equal(fogPlan.unknown.length,0);
 const equipment=[{name:'test',skillRequirements:[{skill:'刀剣',min:85},{skill:'筋力',min:100.0}]}];
 const food={kind:'food',rows:[{name:'test food',catalogInputs:{skill:100}}]};
 const pets={kind:'pets',rows:[{name:'test pet',catalogInputs:{skill:100}}]};
 const rules=vm.runInContext('REVIEWED_BUFF_CATALOG_PHASE1',ctx);
 const fighting=rules.find(r=>r.id==='berserk'), enhancer=rules.find(r=>r.id==='vigor');
 assert.ok(fighting && enhancer);
 const group={kind:'tech',rows:[{name:fighting.name,catalogRuleId:fighting.id,catalogNumeric:{
    activationSkill:{name:'戦闘技術',base:95.1,bonus:20,value:115.1}
 }},{name:enhancer.name,catalogRuleId:enhancer.id,catalogInputs:{skill:100}}]};
 const planned=planFor(base,{tech:'all'},equipment,[fogUnit,group,food,pets]);
 assert.equal(planned.entries.find(r=>r.skill==='戦闘技術').value,95.1);
 assert.equal(planned.entries.find(r=>r.skill==='刀剣').value,90);
 assert.equal(planned.entries.some(r=>r.skill==='強化魔法'),false);
 assert.deepEqual([...planned.external],[enhancer.name,'test food','test pet']);
 assert.equal(planned.total,825.1);
 const boostedRow={name:fighting.name,catalogRuleId:fighting.id,
   catalogNumeric:{activationSkill:{name:'戦闘技術',base:125,value:140,bonus:15}}};
 const boosted=planFor(base,{tech:'all'},[],[{kind:'tech',castRole:'own',rows:[boostedRow]}]);
 assert.equal(boosted.entries.find(r=>r.skill==='戦闘技術').value,100);
 assert.equal(boosted.conflicts.length,0);
 assert.equal(boosted.castAdjustments[0].native,100);
 assert.equal(boosted.castAdjustments[0].effective,140);
 assert.equal(boosted.castAdjustments[0].bonus,40);
 const supported=planFor(base,{tech:'all'},[],[{kind:'tech',castRole:'external',rows:[boostedRow]}]);
 assert.equal(supported.entries.find(r=>r.skill==='戦闘技術'),undefined);
 const conflicted=planFor(base,{tech:'all'},[{name:'min',skillRequirements:[{skill:'刀剣',min:70}]},
   {name:'max',skillRequirements:[{skill:'刀剣',max:60}]}],[]);
 assert.equal(conflicted.conflicts[0].max,60);
 // Actual worker: without the budget a high-output path remains visible;
 // with the budget the same path cannot be returned as feasible.
 const stats={raceSelect:'newtar',str:100,spirit:100,speed:100,weaponDamage:10,weaponSkill:100,techMultiplier:1,atkCap:500};
 const state={...base,skillSim:{...base.skillSim,cap:20,skills:{...base.skillSim.skills}}};
 const row={enabled:true,name:fighting.name,catalogRuleId:fighting.id,flatAttack:20,catalogNumeric:{
    activationSkill:{name:'戦闘技術',base:95.1,bonus:20,value:115.1}
 }};
 for(const skillBudget of [false,true]){
  await ctx.onmessage({data:{type:'run',id:2,request:{state:{...state,composite:[row]},inputs:stats,
   settings:{equipment:'saved',tech:'current',food:'none',pets:'none',objectives:['attack'],conditions:[],budget:2,skillBudget}}}});
  const m=msgs.at(-1);
  assert.equal(m.type,'result',m.message);
  const choice=m.results[0]||m.closest;
  assert.equal(m.results.length,skillBudget?0:1);
  assert.equal(choice.buffs.length,1);
  assert.equal(choice.skillPlan.excess,10);
  assert.equal(choice.ok,!skillBudget);
 }

 const armor={name:'armor',slot:'防具: 頭',skillRequirements:[{name:'着こなし',required:91}]};
 const sword={name:'sword',slot:0,skillRequirements:[{name:'刀剣',required:81}]};
 const worn=[armor,sword];
 const castOnly={kind:'tech',rows:[],setupGear:[{name:'swap armor',slot:'防具: 胴',requirements:[{name:'着こなし',required:100}]}]};
 assert.equal(planFor(base,{objectives:['damage']},worn,[castOnly]).total,81);
 assert.equal(planFor(base,{objectives:['ac']},worn,[castOnly]).total,172);
 assert.equal(planFor(base,{objectives:['damage'],conditions:[{key:'ac',value:80}]},worn,[castOnly]).total,172);
 const c=ctx.MOECatalogCandidates, castSt=structuredClone(base);
 castSt.skillSim.skills['暗黒命令']=1;
 castSt.skillSim.skills['生命力']=60;
 const onlyOtherIds=[7400,9118,9119,11370,12600,13606,13832];
 for(const id of onlyOtherIds){
   const r=rules.find(r=>r.wikiRow?.internalId===id);
   assert.ok(r,'missing definition '+id);
   assert.equal(c.otherOnly(r),true,r.name);
 }
 assert.equal(c.otherOnly(rules.find(r=>r.id==='infinity-force')),false);
 assert.equal(c.otherOnly(rules.find(r=>r.id==='berserk')),false);
 // These are dual-target, not ally-only: party settings spend no owner
 // skill on them, but solo still pays for using them.
 const dual=[10733,12936,13826].map(id=>rules.find(r=>r.wikiRow?.internalId===id));
 for(const rule of dual){
   assert.ok(rule);
   assert.equal(c.otherOnly(rule),false,rule.name);
   assert.equal(c.supportAvailable(rule),true,rule.name);
 }
 for(const id of [5096,8911,6590,10726,10730,13403,6270,9876,10636,13824,2443,379,375]){
   const r=rules.find(r=>r.wikiRow?.internalId===id);
   assert.ok(r,'missing '+id);
   assert.equal(c.supportAvailable(r),true,r.name);
   assert.equal(c.skillPlan(base,{tech:'all'},[],[{kind:'tech',rows:[{name:r.name,catalogRuleId:r.id}]}]).total,0,r.name);
 }
 const reverse=rules.find(r=>r.wikiRow?.internalId===12835);
 assert.equal(c.supportAvailable(reverse),false);
 const selfOnly=rules.find(r=>r.wikiRow?.internalId===13727);
 assert.equal(c.supportAvailable(selfOnly),false);
 const dualUnits=dual.map(rule=>({kind:'tech',rows:[{name:rule.name,catalogRuleId:rule.id,catalogInputs:{skill:100}}]}));
 for(const tech of ['all','mixed']){
   const externalPlan=c.skillPlan(base,{tech},[],dualUnits);
   assert.equal(externalPlan.total,0);
   assert.equal(externalPlan.external.length,3);
 }
 const soloPlan=c.skillPlan(base,{tech:'own'},[],dualUnits);
 for(const skill of ['強化魔法','神秘魔法','回復魔法','シャウト'])
   assert.ok(soloPlan.entries.some(e=>e.skill===skill),skill);
 const knight=rules.find(r=>r.wikiRow?.internalId===9119);
 const infinity=rules.find(r=>r.id==='infinity-force');
 const actor=structuredClone(base);
 actor.skillSim.skills['強化魔法']=90;
 actor.skillSim.skills['魔法熟練']=90;
 actor.composite=[{name:knight.name,enabled:true,attackPct:10},{name:infinity.name,catalogRuleId:infinity.id,enabled:true,attackPct:20}];
 for(const skillBudget of [false,true])for(const tech of ['own','mixed','all']){
   const opts={tech,skillBudget,casterSkill:100,casterMagic:100,ownMagic:100,food:'none',pets:'none',maxPets:3,world:0,completeOnly:false};
   const p=await c.externalPool(actor,opts,()=>{});
   const k=p.units.find(u=>u.name===knight.name), i=p.units.find(u=>u.name===infinity.name);
   assert.ok(i,'Infinity Force missing in '+tech);
   if(tech==='own'){
     assert.ok(!k,'Knight slipped into own mode');
     assert.equal(i.castRole,'self');
     for(const u of p.units)assert.ok(!u.onlyOther,u.name);
   }else{
     assert.equal(k.castRole,'external');
     assert.equal(i.castRole,'external');
     assert.equal(c.skillPlan(actor,opts,[],[k]).total,180);
   }
 }
 // The explicit role-specific element total must reach the native-effect adapter.
 const elementsSt=structuredClone(base);
 for(const skill of Object.keys(elementsSt.skillSim.skills))elementsSt.skillSim.skills[skill]=100;
 const raw={raceSelect:'newtar',str:100,spirit:100,speed:100,weaponDamage:10,weaponSkill:100,techMultiplier:1,atkCap:500};
 // Compare against an unchanged, full skill budget and a fixed buff.
 {
   const actor=structuredClone(base);
   for(const skill of Object.keys(actor.skillSim.skills))actor.skillSim.skills[skill]=0;
   Object.assign(actor.skillSim.skills,{'筋力':100,'生命力':100,'知能':50,'持久力':100,'精神力':100,'戦闘技術':100,'強化魔法':100,'神秘魔法':100,'料理':100});
   actor.composite=['固定','入替A','入替B'].map((name,i)=>({enabled:true,fixed:!i,name,slot:true,flatMagic:1}));
   const original=JSON.stringify(actor);
   const settings={advice:true,budget:10,objectives:['attack'],equipment:'current',planCasts:true};
   const advise=options=>ctx.MOECatalogSearch.search({state:actor,inputs:{...raw,attackType:'attack'},settings:{...settings,...options}});
   const {advice:a,current}=await advise({});
   assert.deepEqual(Array.from(a.loss,x=>x.remove[0]),['入替A','入替B']);
   assert.ok(a.single.length&&a.pair.length&&a.training.length);
   for(const r of [...a.single,...a.pair,...a.training]){
     assert.ok(r.delta>0&&!r.invalid&&!r.remove.includes('固定'));
     assert.equal(r.delta,r.stats.attack-current.attack);
     assert.equal(Math.round(r.edits.reduce((sum,e)=>sum+e.to-e.from,0)*10),0);
   }
   assert.ok(a.training.some(r=>r.stats.st<current.st||r.stats.hp<current.hp||r.stats.mp<current.mp));
   assert.equal(a.equipment.length,0);
   const full=await advise({maxSlots:3});
   assert.ok(full.advice.single.some(x=>x.remove.length&&x.add.length));
   assert.ok(full.advice.single.every(x=>x.stats.slots<=3));
   const protectedRow=await advise({pins:[{key:'b:1:'+encodeURIComponent('入替A')}],excluded:['rule:berserk']});
   assert.deepEqual(Array.from(protectedRow.advice.loss,x=>x.remove[0]),['入替B']);
   assert.ok(!protectedRow.advice.single.some(r=>r.add.includes('バーサーク')));
   const banned=await advise({excluded:['rule:berserk'],conditions:[{key:'attack',op:'gte',value:99999}]});
   assert.equal(banned.advice.single.length+banned.advice.pair.length+banned.advice.training.length,0);
   assert.equal(JSON.stringify(actor),original);
 }
 async function castCandidate(tech,castElements) {
   const settings=ctx.MOECatalogSearch.settingsFor({tech,castElements,casterSkill:100,casterMagic:100,ownMagic:100,food:'none',pets:'none',completeOnly:false},elementsSt,raw);
   const pool=await c.externalPool(elementsSt,settings,()=>{});
   const row=pool.units.find(u=>u.rows[0].catalogRuleId==='keen-edge')?.rows[0];
   assert.ok(row,'Keen Edge must reach the actual catalog pool');
   return {settings,row};
 }
 const unchanged=await castCandidate('all',{external:{3:25,2:1001,9:25}});
 const externalBoost=await castCandidate('all',{external:{6:25},own:{6:99}});
 const ownBoost=await castCandidate('own',{own:{6:25},external:{6:99}});
 const ownZero=await castCandidate('own',{own:{6:0},external:{6:99}});
 assert.equal(unchanged.settings.castElements.external[3],25);
 assert.ok(!Object.hasOwn(unchanged.settings.castElements.external,2)&&!Object.hasOwn(unchanged.settings.castElements.external,9));
 assert.equal(externalBoost.row.catalogInputs.casterElementStrengthByElement[6],25);
 assert.equal(ownBoost.row.catalogInputs.casterElementStrengthByElement[6],25);
 const findEffect=row=>row.catalogNumeric.values.find(v=>v.id==='10726:0').value;
 assert.ok(findEffect(externalBoost.row)>findEffect(unchanged.row));
 assert.equal(findEffect(ownBoost.row),findEffect(externalBoost.row));
 assert.equal(findEffect(ownZero.row),findEffect(unchanged.row));
 // Theory mode changes eligibility only; caster roles must still agree with the UI.
 const roleActor=structuredClone(elementsSt);
 roleActor.skillSim.skills['戦闘技術']=0;
 const roleSettings={
   tech:'all',casterSkill:273,casterMagic:240,ownMagic:155,food:'none',pets:'none',completeOnly:false,
   skillProfiles:{'戦闘技術':{own:120,external:185},'強化魔法':{own:140,external:160}},
   castElements:{own:{6:25},external:{6:40}}
 };
 const getCandidate=(pool,id)=>pool.units.find(u=>u.rows[0].catalogRuleId===id);
 const poolAll=await c.externalPool(roleActor,ctx.MOECatalogSearch.settingsFor(roleSettings,roleActor,raw),()=>{});
 // Legacy registrations have no catalog ID. Keep the saved row and its pin key.
 const legacy=[['擬竜','giryu'],['レイジ ドライブ','rage-drive'],['絶断','zetsudan']];
 const registered={...roleActor,composite:legacy.map(([name],i)=>({name,enabled:true,dmgPct:10,fixed:i===0,excluded:i===2}))};
 const before=JSON.stringify(registered.composite);
 const dedup=await c.externalPool(registered,ctx.MOECatalogSearch.settingsFor(roleSettings,registered,raw),()=>{});
 for(const [i,[name,id]] of legacy.entries()){
   assert.ok(getCandidate(poolAll,id),id);
   const matches=dedup.units.filter(u=>u.identity===id||u.rows[0].name===name);
   assert.equal(matches.length,i===2?0:1,name);
   if(i===2)continue;
   assert.equal(matches[0].identity,id);
   assert.equal(matches[0].key,'b:'+i+':'+encodeURIComponent(name));
   if(!i)assert.ok(matches[0].fixed);
 }
 assert.equal(JSON.stringify(registered.composite),before);
 const selfTheory=getCandidate(poolAll,'berserk');
 const externalTheory=getCandidate(poolAll,'keen-edge');
 assert.ok(selfTheory&&externalTheory);
 assert.equal(selfTheory.castRole,'self');
 assert.equal(selfTheory.rows[0].catalogInputs.skill,120);
 assert.equal(selfTheory.rows[0].catalogInputs.magic,155);
 assert.equal(selfTheory.rows[0].catalogInputs.casterElementStrengthByElement[6],25);
 assert.equal(c.skillPlan(roleActor,roleSettings,[],[selfTheory]).entries.find(r=>r.skill==='戦闘技術').value,100);
 assert.equal(externalTheory.castRole,'external');
 assert.equal(externalTheory.rows[0].catalogInputs.skill,160);
 assert.equal(externalTheory.rows[0].catalogInputs.magic,240);
 assert.equal(externalTheory.rows[0].catalogInputs.casterElementStrengthByElement[6],40);
 const defaults=await c.externalPool(roleActor,ctx.MOECatalogSearch.settingsFor({...roleSettings,skillProfiles:{}},roleActor,raw),()=>{});
 const floorForBerserk=fighting.wikiRow.requirements.find(r=>r.skill==='戦闘技術').min;
 assert.equal(getCandidate(defaults,'berserk').rows[0].catalogInputs.skill,floorForBerserk);
 assert.equal(getCandidate(defaults,'keen-edge').rows[0].catalogInputs.skill,100);
 const practical=await c.externalPool(roleActor,ctx.MOECatalogSearch.settingsFor({...roleSettings,tech:'mixed'},roleActor,raw),()=>{});
 assert.equal(getCandidate(practical,'berserk'),undefined);
 assert.equal(getCandidate(practical,'keen-edge').rows[0].catalogInputs.skill,160);
 // Candidate gear affects only the owner's automatic element total. A pinned
 // effective skill (already wearing cast gear) must not also get +50 skill.
 const gearNumerics=ctx.MOE_EQUIPMENT_BUFF_NUMERICS, gearRows=ctx.castEquipmentBuffRows;
 ctx.castEquipmentBuffRows=()=>[{testCastGear:true}];
 ctx.MOE_EQUIPMENT_BUFF_NUMERICS={...gearNumerics,collect:(rows,world)=>rows?.some(r=>r.testCastGear)
   ?{skills:{'強化魔法':50},elements:{6:.25},reductions:{},names:[]}:gearNumerics.collect(rows,world)};
 try {
   const opts={tech:'own',casterSkill:100,casterMagic:100,ownMagic:100,food:'none',pets:'none',
    completeOnly:false,world:0,skillProfiles:{'強化魔法':{own:100}}};
   for(const [test,role,element] of [['auto','own',{}],['wrong','own',{3:25}],['zero','own',{6:0}],['external','all',{6:0}]]){
     const pool=await c.externalPool(elementsSt,{...opts,tech:role,castElements:{[role==='own'?'own':'external']:element}},()=>{});
     const keen=pool.units.find(u=>u.rows[0].catalogRuleId==='keen-edge');
     assert.ok(keen);
     const row=c.castUnits([keen],[{}],0)[0].rows[0];
     assert.equal(row.catalogNumeric.activationSkill.value,100,test);
     assert.equal(findEffect(row),findEffect(test==='auto'||test==='wrong'?externalBoost.row:unchanged.row),test);
   }
 } finally {
   ctx.castEquipmentBuffRows=gearRows;ctx.MOE_EQUIPMENT_BUFF_NUMERICS=gearNumerics;
 }

 const grants=['release-of-force','unlimited-force'];
 const knownSetup=(id,strictGear=false)=>{
   const rule=rules.find(r=>r.wikiRow?.internalId===id);
   assert.ok(rule,'missing '+id);
   return c.describeActivation({catalogRuleId:rule.id},{strictGear,tech:'own'});
 };
 for(const [id,name] of [[11228,'仙人の道衣'],[11775,'赤龍帝の籠手'],[13097,'魔封蝋のネックレス'],[14308,'シスフレニー ドレス']]){
   const setup=knownSetup(id);
   assert.equal(setup.requires,null);
   assert.ok(setup.setupGear.some(e=>e.name===name),name);
 }
 const gun=knownSetup(1570);
 assert.equal(gun.requires[0],1564);
 const set=knownSetup(12447,true);
 assert.equal(set.setupSetSlots.length,6);
 assert.equal(c.setupRequirementsMet(set,[{slot:c.slots.indexOf('防具: 頭'),grants:12446}]),false);
 assert.equal(c.setupRequirementsMet(set,set.setupSetSlots.map(slot=>({slot:c.slots.indexOf(slot),grants:12446}))),true);
 const names=[['チェインアーム ブレスレット'],['ドラゴニック ウィッグ','ドラゴニック ウイング']];
 for (const strictGear of [false,true]) {
  const settings={tech:'own',casterSkill:100,casterMagic:100,ownMagic:100,food:'none',pets:'none',
   maxPets:3,world:0,completeOnly:true,singleStrike:true,strictGear};
  const pool=await c.externalPool(castSt,settings,()=>{});
  grants.forEach((id,i)=>{
   const unit=pool.units.find(u=>u.rows[0].catalogRuleId===id);
   assert.ok(unit,'Missing cast candidate: '+id);
   assert.deepEqual(Array.from(unit.setupGear,e=>e.name).sort(),names[i].slice().sort());
   assert.equal(!!unit.requires,strictGear);
   const setup=c.skillPlan(castSt,settings,[],[unit]);
   assert.deepEqual(Array.from(setup.unknown),[]);
   if(i===0)assert.equal(unit.bonuses[0].effects.delay,-25);
   else assert.ok(Math.abs(unit.bonuses[0].effects.dmgPct-20)<.001);
  });
 }
 // Presentation from the real worker: the cast can be in the winning set
 // even though none of its setup gear occupies a final slot.
 const settings={equipment:'saved',tech:'current',food:'none',pets:'none',objectives:['attack'],
  conditions:[],budget:2,skillBudget:true,strictGear:false,completeOnly:false};
 const forced={enabled:true,fixed:true,name:'fixture',catalogRuleId:'unlimited-force',flatAttack:30};
 await ctx.onmessage({data:{type:'run',id:3,request:{state:{...castSt,composite:[forced]},inputs:stats,settings}}});
 const swap=msgs.at(-1);assert.equal(swap.type,'result',swap.message);
 assert.equal(swap.results[0].gear.length,0);
 assert.equal(swap.results[0].buffs[0].keepSetupGear,false);
 assert.deepEqual(Array.from(swap.results[0].buffs[0].setupGear,e=>e.name).sort(),names[1].slice().sort());
 // Use the actual worker and catalog, excluding unrelated rules so this
 // exercises both orders and the swap without relying on search luck.
 {
  const sim=ctx.MOECatalogSearch;
  const st=vm.runInContext('DEFAULT_STATE()',ctx);
  Object.assign(st.skillSim.skills,{'強化魔法':100,'魔法熟練':100,'自然調和':100,'精神力':100});
  const row=(name,enabled,magic)=>({...ctx.defaultEquipmentCandidate('防具: 頭',enabled),name,enabled,magic});
  st.equipment=[row('battle',true,0),row('cast',false,50)];
  st.composite=[{name:'active',flatMagic:10,fixed:true,enabled:true,slot:true,durationSeconds:800}];
  const inputs={...stats,targetAC:80,targetEvasion:120,attackType:'attack'};
  const only=(...ids)=>({equipment:'registered',food:'none',tech:'own',pets:'none',autoMagic:true,swapGear:true,
    budget:2,objectives:['attack'],changeLimit:0,
    excluded:rules.filter(r=>!ids.includes(r.id)).map(r=>'rule:'+r.id),
    pins:ids.map(id=>({key:'rule:'+id,name:id}))});
  const search=settings=>sim.search({state:st,inputs,settings});
  const params=only('reviewed-manual-904','vigor');
  for(const budget of [60,180,300,600,1800,-1]){
    assert.equal(sim.settingsFor({...params,budget},st,inputs).budget,budget);
    assert.ok(html.match(/id="coBudget"[^>]*>(.*?)<\/select>/)[1].includes('value="'+budget+'"'));
  }
  for(const budget of [0,-2,1801,NaN,Infinity])
    assert.throws(()=>sim.settingsFor({...params,budget},st,inputs),/探索時間/);
  // Exhaustive runs must finish even without a deadline.
  const unbounded=await search({...params,budget:-1});
  assert.ok(!unbounded.large && !unbounded.expired);
  assert.ok((await search({...only(),tech:'current',swapGear:false,budget:-1})).smallComplete);
  const frozen=JSON.stringify(st);
  const best=(await search(params)).results[0];
  assert.equal(unbounded.results[0].stats.attack,best.stats.attack);
  const self=r=>r.buffs.filter(u=>u.step);
  const [blessing,vigor]=self(best);
  assert.equal(blessing.rows[0].catalogRuleId,'reviewed-manual-904');
  assert.equal(vigor.rows[0].catalogRuleId,'vigor');
  assert.equal(blessing.basis.magic,110);
  assert.ok(Math.abs(vigor.basis.magic-186.08571434)<.00002);
  assert.ok(Math.abs(vigor.rows[0].flatAttack-23.69964218)<.00002);
  assert.equal(vigor.swap[0].name,'cast');
  assert.equal(vigor.swap[0].back,'battle');
  assert.equal(best.changes.length,0);
  assert.equal(JSON.stringify(st),frozen);
  const manual=(await search({...params,autoMagic:false,ownMagic:75})).results[0];
  assert.equal(self(manual).find(u=>u.rows[0].catalogRuleId==='vigor').basis.magic,75);
  const reversed=(await search({...params,castGap:25})).results[0];
  assert.equal(self(reversed)[0].rows[0].catalogRuleId,'vigor');
  assert.equal(self(reversed)[0].basis.magic,160);
  assert.equal(self(reversed)[0].timed[0],self(reversed)[0].rows[0].durationSeconds-25);
  st.equipment[1].optimizerExcluded=true;
  const noSwap=(await search(params)).results[0];
  assert.equal(self(noSwap)[1].swap.length,0);
  assert.ok(noSwap.stats.attack<best.stats.attack);
  load('src/ui/catalogOptimizer.js');
  const exported=ctx.MOECatalogOptimizerConfig.resultConfig({state:st,inputs,settings:params},best);
  const round=ctx.computeMetrics(exported.state,exported.inputs);
  assert.equal(round.atk,best.stats.attack);
  assert.equal(round.stats.magic,best.stats.magic);
  assert.equal(exported.state.equipment[1].enabled,false);
  assert.equal(exported.state.composite.at(-1).catalogInputs.magic,vigor.basis.magic);
  assert.equal(st.composite.length,1);
  st.composite=[];st.equipment=[];
  const warrior=rules.find(r=>r.wikiRow?.internalId===8002);
  st.composite=[{name:warrior.name,catalogRuleId:warrior.id,clientBuffDefinitionId:'8002',enabled:true,flatAttack:1}];
  const allowed=(await search({...params,strictActivation:true})).results[0];
  assert.ok(allowed.buffs.some(u=>u.rows[0].catalogRuleId==='vigor'));
  assert.ok(!allowed.buffs.some(u=>u.rows[0].catalogRuleId===warrior.id));
  st.composite=[];
  const buy={...only('senki-kaihou'),equipment:'all',goldLimit:50000,priceList:'仙人の道衣 50000'};
  const senki=(await search(buy)).results[0],step=senki.buffs[0];
  assert.equal(senki.cost,50000);
  assert.equal(senki.gear.length,0);
  assert.equal(senki.extra[0].name,'仙人の道衣');
  assert.equal(step.swap[0].name,'仙人の道衣');
  assert.equal(step.rows[0].catalogNumeric.activationSkill.value,120);
  assert.equal(step.rows[0].catalogNumeric.activationSkill.bonus,20);
  assert.ok(Math.abs(step.rows[0].flatAttack-24.9)<1e-5);
  assert.ok(step.setupAssumed);
  await assert.rejects(search({...buy,goldLimit:49999}),/固定|発動/);
  await assert.rejects(search({...buy,strictActivation:true}),/固定|発動/);
  await assert.rejects(search({...buy,excluded:[...buy.excluded,'item:official-defense-20303']}),/固定|発動/);
  const strict=(await search({...buy,strictActivation:true,changeLimit:1})).results[0];
  assert.equal(strict.gear[0].row.name,'仙人の道衣');
  assert.equal(strict.cost,50000,'one purchase across both sets');
  assert.equal(strict.buffs[0].setupAssumed,false);
  const catalog=availability=>c.equipmentPool(st,sim.settingsFor({availability,autoMagic:true,tech:'none',
    priceList:'282 1\n283 2\n543 3\n1189 0\n20303 5',goldLimit:10},st,inputs),{},()=>{}).pool.flat();
  const ids=route=>[...new Set(catalog(route).map(e=>e.item.officialId))].sort();
  assert.deepEqual(ids('craft'),[282,283]);
  assert.deepEqual(ids('drop'),[282,543]);
  assert.deepEqual(ids('either'),[282,283,543]);
  assert.deepEqual(ids(''),[20303,282,283,543],'unlisted items are allowed, NPC-only items are not');
  const paid={equipment:'all',tech:'none',food:'none',pets:'none',changeLimit:1,priceList:'18127 50000\n18021 30000',
    objectives:['attack'],budget:1};
  const cheap=await search({...paid,goldLimit:30000});
  assert.equal(cheap.results[0].cost,30000);assert.equal(cheap.results[0].changes.length,1);
  assert.equal(cheap.counts.equipment,1,'unknown prices cannot enter for free');
  const high=(await search({...paid,goldLimit:50000})).results[0];
  assert.equal(high.cost,50000);assert.ok(high.stats.attack>cheap.results[0].stats.attack);
  assert.equal((await search({...paid,goldLimit:0})).counts.equipment,0);
  await assert.rejects(search({...paid,goldLimit:30,priceList:'18127 10\n18127 20'}),/価格/);
  assert.ok(c.actionRestriction(11228,{world:1}));
  assert.ok(c.actionRestriction(14579,{offense:true,techniqueAction:true}));
  assert.ok(c.actionRestriction(13051,{offense:true,magicAction:true}));
  assert.equal(c.actionRestriction(13051,{offense:true,magicAction:false}),'');
 }
 console.log('skill budget: real fog technique, mastery, shared thresholds, base cast value, external effects and worker ranking');
})().catch(e=>{console.error(e);process.exitCode=1});
