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
 const c=ctx.MOECatalogCandidates;
 const indexFile='src/data/generated/catalogOptimizerHints.json';
 if(process.argv.includes('--rebuild-index')){
  // Ignore any previously loaded file, including a matching but stale cache.
  c.initialize();
  fs.writeFileSync(path.join(root,indexFile),JSON.stringify(c.buildIndex())+'\n');
 }else{
  assert.equal(msgs.at(-1).indexed,true,'worker skipped the bundled equipment hints');
 }
 const index=JSON.parse(read(indexFile));
 assert.equal(index.entries.length,ctx.equipmentCatalogItems().length);
 assert.ok(index.bodies.length<index.entries.length);
 assert.equal(c.useIndex(index),true);
 // A bad row at the end of the file must never partially replace the cache.
 const corrupt=row=>({...index,entries:[...index.entries.slice(0,-1),row]});
 assert.equal(c.useIndex(corrupt([index.bodies.length])),false);
 assert.equal(c.useIndex(corrupt([0,index.bonuses.length])),false);
 assert.equal(c.useIndex(corrupt([0,null,[0]])),false);
 assert.equal(c.useIndex({...index,revision:'old'}),false);
 assert.ok(JSON.stringify(c.buildIndex())===JSON.stringify(index),'index round trip changed');
 const s=vm.runInContext('DEFAULT_STATE()',ctx);s.equipment=[];s.composite=[];
 s.skillSim.skills['集中力']=100;
 const raw={raceSelect:'newtar',str:100,spirit:100,speed:100,weaponDamage:10,weaponSkill:100,techMultiplier:1,atkCap:500};
 const goals=['swimSpeed','castMoveSpeed'];
 const check=(gear=[],buffs=[],extra={},swimMap='ordinary')=>{
   const state={...s,equipment:gear,composite:buffs};
   const inputs={...raw,...extra}; const opts=ctx.MOECatalogSearch.settingsFor({objectives:goals,swimMap},state,inputs);
   return ctx.MOECatalogSearch.official(state,inputs,opts).stats;
 };
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,[a,b].join(' != '));
 let base=check();
 near(base.swimSpeed,20);assert.equal(base.swimBonus,0);near(base.castMoveSpeed,base.speed*.6);
 const entries=ctx.equipmentCatalogItems();
 const gear=name=>{const i=entries.find(i=>i.name===name);assert.ok(i,name);return {...ctx.catalogEquipmentToRow(i),enabled:true}};
 const fin=gear('サブマリン フィン');const dress=gear('アクア マーメイド ドレス');
 assert.equal(check([gear('スーパー ザブ')]).swimBonus,10);
 const ribbon=gear('マジカル リボン');
 assert.equal(check([fin,dress]).swimBonus,18);
 assert.equal(check([{...fin,enabled:false},dress]).swimBonus,10);
 const mermaid=gear('マーメイドの尾ヒレ');
 assert.equal(check([mermaid]).swimBonus,80);
 let result=check([ribbon]);near(result.castMoveSpeed,result.speed*.6*1.15);
 result=check([ribbon],[],{equipmentBuffWorld:1});near(result.castMoveSpeed,result.speed*.6);
 const a={enabled:true,clientBuffDefinitionId:'449',name:'キャスティング ムーブ'};
 result=check([ribbon],[a]);near(result.castMoveSpeed,result.speed*.6*1.15*1.18);
 const sub=entries.find(i=>i.officialId===23599);assert.equal(check([{...ctx.catalogEquipmentToRow(sub),enabled:true}]).swimBonus,10);
 const swimBuff={enabled:true,clientBuffDefinitionId:'6896',name:'シャチ モード'};
 assert.equal(check([], [swimBuff,{...swimBuff}]).swimBonus,80);
 const swimCalc=(speed,skill,bonus,map)=>c.waterSpeed({values:{speed},rates:null},skill,bonus,map);
 near(swimCalc(100,0,0,'ordinary'),20);
 near(swimCalc(100,100,0,'ordinary'),60);
 near(swimCalc(100,100,17,'ordinary'),70.2);
 near(swimCalc(100,0,0,'nearSea'),60);
 near(swimCalc(100,100,0,'nearSea'),100);
 near(swimCalc(100,100,17,'nearSea'),117);
 near(swimCalc(80,100,50,'ordinary'),72);
 near(swimCalc(120,0,10,'ordinary'),26.4);
 assert.ok(swimCalc(120,100,30,'ordinary') > swimCalc(80,100,50,'ordinary'));
 s.skillSim.skills['水泳']=100;
 near(check().swimSpeed,60);near(check([],[],{},'nearSea').swimSpeed,100);
 // League prerequisites are checked by the existing mastery activation.
 for(const skill of ['槍','料理','釣り','取引'])s.skillSim.skills[skill]=100;
 const mastery=[{enabled:true,catalogRuleId:'mastery-sea'}];
 assert.equal(c.movementStats([],mastery,{'水泳':100},0,'nearSea',{values:{speed:100},rates:null}).swimBonus,17);
 near(swimCalc(1000,100,400,'nearSea'),5000);
 near(swimCalc(1000,100,500,'nearSea'),5000);
 near(swimCalc(1000,100,500,'ordinary'),3000);
 assert.equal(c.swimBonusLimit(500),400);
 const extreme={enabled:true,name:'cap fixture',flatSpeed:900,flatMagic:900,extraAC:700,extraAvoid:800,
    extraFireRes:300,extraWaterRes:300,extraEarthRes:300,extraWindRes:300,extraNeutralRes:300,
    extraHP:2200,extraMP:2200,extraST:2200,extraMaxWeight:2200,extraCritRatePct:160,extraAttackDelay:-77};
 const state={...s,composite:[extreme]};
 for(const world of [0,1]){
  const inputs={...raw,equipmentBuffWorld:world};
  const objectives=['speed','castMoveSpeed','swimSpeed','crit','delay','magic','hp','mp','st','weight','avoid','ac','fire','water','earth','wind','neutral'];
  const opts=ctx.MOECatalogSearch.settingsFor({objectives},state,inputs);
  const q=ctx.MOECatalogSearch.official(state,inputs,opts).stats;
  for(const [k,v] of Object.entries({speed:world?120:1000,castMoveSpeed:world?120:600,swimSpeed:world?120:702,
    crit:100,delay:-60,magic:500,hp:1000,mp:1000,st:500,weight:1000,ac:500,avoid:500,
    fire:180,water:180,earth:180,wind:180,neutral:180}))near(q[k],v);
 }

  const buff={enabled:true,flatSpeed:25,tags:'test',name:'test move'};
 result=check([ribbon],[buff]);near(result.castMoveSpeed,result.speed*.6*1.15);
 for(const goal of goals){
  await ctx.onmessage({data:{type:'run',id:2,request:{state:{...s,equipment:[fin,dress,ribbon]},inputs:raw,
   settings:{equipment:'saved',tech:'none',food:'none',pets:'none',objectives:[goal],conditions:[],budget:2}}}});
  const m=msgs.at(-1);
  assert.equal(m.type,'result',m.message);
  const all=JSON.stringify(m);
  assert.match(all,new RegExp(goal));assert.match(all,goal==='swimSpeed'?/サブマリン フィン/:/マジカル リボン/);
 }
 const ui=read('src/ui/catalogOptimizer.js');
 assert.match(ui,/swimSpeed:'水中移動速度'/);assert.match(ui,/castMoveSpeed:'詠唱移動速度'/);
 assert.match(ui,/speed:'移動速度'/);
 console.log('movements: official evaluation, swim gear and buff, cast combination and War, working worker selection for both new objectives');
})().catch(e=>{console.error(e);process.exitCode=1});

