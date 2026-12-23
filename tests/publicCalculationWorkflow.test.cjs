// Bounded release regression: five selected techniques, serial page reads.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {context,json,root}=require('../tools/benchmark-optimizer.cjs'); // loader only
const numeric=require('../src/calc/combatNumerics');
const {connect}=require('../src/calc/buffNumericRegistration');
const index=require('../src/data/generated/combatCatalogIndex.generated');
const ctx=context(root,{data:false});ctx.structuredClone=structuredClone;
const source=fs.readFileSync('src/main.js','utf8');
const base={skill:100,magic:100,world:0,seed:10,targetDefense:100,resistance:50,targetAmplificationAllowed:true};
const fixtures=[
 ['バースト',{},'ダメージ（指定したばらつき）',78.401123046875],
 ['ヒーリング',{skill:75,magic:123.4},'HP回復量',73.87997436523438],
 ['エンライテン',{},'命中',17.76365852355957],
 ['ウィークネス アナライズ',{},'攻撃力',-29.70075035095215],
 ['フレイム ブレイド',{bladeMode:'normal',bladeSelected:true,skills:{'神秘魔法':100}},'HPダメージ',4.752120018005371]
];
const state={composite:[{name:'利用者の既存行',note:'保持',flatMagic:12,enabled:false}]};
const sandbox={structuredClone,state,combatBuffCatalogTransfer:null,reviewedBuffCatalogSelectedRule:()=>sandbox.rule,
 reviewedBuffCatalogInputs:()=>sandbox.inputs,reviewedBuffCatalogDefaultRow:ctx.reviewedBuffCatalogDefaultRow,
 normalizeCompositeRows:ctx.normalizeCompositeRows,renderCompositeTable(){},renderTagLinkSummary(){},renderShowcaseTab(){},calc(){},closeReviewedBuffCatalog(){}};
vm.createContext(sandbox);vm.runInContext(source.slice(source.indexOf('function evaluateReviewedCast('),source.indexOf('function reviewedBuffCatalogInputs()'))+'\n'+source.slice(source.indexOf('function addReviewedBuffCatalogSelection()'),source.indexOf('function openReviewedBuffCatalog(')),sandbox);
const results=[];
for(const [name,conditions,label,expected] of fixtures){
 const entry=index.entries.find(e=>e.name===name);assert.ok(entry);
 const page=JSON.parse(fs.readFileSync('src/data/generated/combatNumericPages/'+String(entry.page).padStart(3,'0')+'.json'));
 const bundle=page.rows.find(b=>b.row.key===entry.key),inputs={...base,...conditions};
 const evaluate=p=>connect(bundle,numeric,p,{},page.skillNames);
 sandbox.rule={id:bundle.row.id,name,wikiPlayerKey:entry.key,evaluate};sandbox.inputs=inputs;
 const effect=evaluate(inputs),value=effect.catalogNumeric.values.find(q=>q.name===label);
 assert.ok(value,name+' result');assert.equal(value.value,expected);
 sandbox.addReviewedBuffCatalogSelection();
 const row=state.composite.at(-1);row.note='利用者メモ';row.tags='利用者グループ';row.enabled=false;
 sandbox.addReviewedBuffCatalogSelection();assert.equal(state.composite.filter(r=>r.catalogRuleId===bundle.row.id).length,1);
 assert.equal(state.composite.at(-1).note,'利用者メモ');assert.equal(state.composite.at(-1).enabled,false);
 const restored=json(ctx.normalizeCompositeRows(json(state.composite)));
 assert.deepEqual(restored.at(-1).catalogNumeric,json(row.catalogNumeric));
 assert.deepEqual(restored.at(-1).catalogInputs,json(inputs));
 results.push({name,value:expected,time:effect.durationSeconds});
}
assert.equal(state.composite.length,6);assert.equal(state.composite[0].note,'保持');assert.equal(state.composite[0].flatMagic,12);
const buff=state.composite.find(r=>r.name==='エンライテン');assert.equal(buff.extraHit,17.76365852355957);
const debuff=state.composite.find(r=>r.name==='ウィークネス アナライズ');assert.equal(debuff.flatAttack,0);assert.equal(debuff.flatMagic,0);
for(const name of ['ヒーリング','バースト','フレイム ブレイド'])assert.equal(state.composite.find(r=>r.name===name).extraHP,0);
// Search/list rendering remains bounded; it does not fetch numerical pages.
const listCode=source.slice(source.indexOf('let reviewedBuffCatalogListLimit='),source.indexOf('function reviewedBuffCatalogSelectedRule()'));
let evaluations=0;const nodes={reviewedBuffCatalogList:{innerHTML:'',appendChild(){},querySelectorAll:()=>[]},reviewedBuffCatalogCount:{}};
const listContext={byId:id=>nodes[id],reviewedBuffCatalogSelectedId:'0',reviewedBuffCatalogFilteredRules:()=>Array.from({length:1642},(_,i)=>({id:String(i)})),reviewedBuffCatalogCardHtml:()=>{evaluations++;return '<button></button>';},document:{createElement:()=>({})}};
vm.runInNewContext(listCode+';renderReviewedBuffCatalogList();',listContext);assert.equal(evaluations,60);assert.match(nodes.reviewedBuffCatalogCount.textContent,/1642件中 60件/);
console.log(JSON.stringify({passed:true,results,duplicateRegistration:false,serialPages:5,jsonRoundTrip:true,existingRowPreserved:true,debuffNotAppliedToCaster:true,catalogueInitialCards:evaluations}));

// Damage techniques share a player-facing skill gate, including compound spells.
const techniqueApi=require('../src/calc/techniqueDamage');
const actionKey=name=>techniqueApi.selectionRecords.find(e=>e.name===name).key;
const burst=actionKey('バースト'),elemental=actionKey('エレメンタル バースト');
assert.deepEqual(techniqueApi.skillEligibility(burst,{'破壊魔法':59.9}).missing.map(r=>r.skill),['破壊魔法']);
assert.equal(techniqueApi.skillEligibility(burst,{'破壊魔法':60}).error,'');
const elementalSkills={'破壊魔法':90,'回復魔法':90,'強化魔法':89.9,'神秘魔法':90};
assert.deepEqual(techniqueApi.skillEligibility(elemental,elementalSkills).missing.map(r=>r.skill),['強化魔法']);
assert.equal(techniqueApi.skillEligibility(elemental,{...elementalSkills,'強化魔法':90}).error,'');
assert.match(techniqueApi.skillEligibility(actionKey('エクセキューション'),{'刀剣':59.9}).error,/刀剣 60以上/);
assert.match(techniqueApi.skillEligibility('heavy',{'こんぼう':70,'戦闘技術':69.9}).error,/戦闘技術 70以上/);
assert.equal(techniqueApi.skillEligibility('heavy',{'こんぼう':70,'戦闘技術':70}).error,'');
for(const name of ['ピーチ キャノン','マナ キャノン','ドラゴン テイル ウィップ','カオス バースト']){
  assert.equal(techniqueApi.skillEligibility(actionKey(name),{}).requirements[0].optional,true);
  assert.equal(techniqueApi.skillEligibility(actionKey(name),{}).error,'');
}
for(const action of ['attack','manual'])assert.equal(techniqueApi.skillEligibility(action,{}).error,'');

// Buff cards use the actual cast snapshot, including gear and historical registrations.
const cardUI=vm.createContext({});
vm.runInContext(fs.readFileSync('src/ui/catalogOptimizer.js','utf8'),cardUI);
const castText=cardUI.MOECatalogOptimizerConfig.activationSkillText;
assert.equal(castText('tech',buff),'発動時：強化魔法 100.0');
const renderCast=skill=>castText('tech',{catalogNumeric:{activationSkill:skill},catalogInputs:{skill:200}});
assert.equal(renderCast({name:'自然調和',base:87.5,bonus:20,value:107.5}),'発動時：自然調和 107.5（入力 87.5、装備補正 +20.0）');
assert.equal(renderCast({name:'ダンス',base:0,bonus:0,value:0}),'発動時：ダンス 0.0');
assert.equal(renderCast(null),'');
assert.equal(castText('tech',{catalogInputs:{skill:61.5}},{skillLabel:'戦闘技術',inputKind:'skill'}),'発動時：戦闘技術 61.5（記録された入力値）');
assert.equal(castText('tech',{catalogInputs:{skill:100}},{inputKind:'magic'}),'');
assert.equal(castText('tech',{}),'発動スキル：記録なし');
for(const kind of ['pets','food'])assert.equal(castText(kind,buff),'');
const key=index.entries.find(e=>e.name==='エンライテン');
const page=JSON.parse(fs.readFileSync('src/data/generated/combatNumericPages/'+String(key.page).padStart(3,'0')+'.json'));
const bundle=page.rows.find(b=>b.row.key===key.key);
const without=connect(bundle,numeric,{...base,skill:78.5},{},page.skillNames);
const equipped=connect(bundle,{...numeric,evaluate(...args){
  const out=numeric.evaluate(...args);
  return {...out,controls:{...out.controls,equipmentSkillBonuses:{'強化魔法':20}}};
}}, {...base,skill:78.5},{},page.skillNames);
assert.equal(castText('tech',without),'発動時：強化魔法 78.5');
assert.equal(castText('tech',equipped),'発動時：強化魔法 98.5（入力 78.5、装備補正 +20.0）');
assert.equal(equipped.extraHit,without.extraHit,'display metadata does not modify combat stats');
