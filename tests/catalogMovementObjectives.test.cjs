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
 if(process.argv.includes('--rebuild-index')){
  fs.writeFileSync(path.join(root,'src/data/generated/catalogOptimizerHints.json'),JSON.stringify(c.buildIndex())+'\n');
 }
 const s=vm.runInContext('DEFAULT_STATE()',ctx);s.equipment=[];s.composite=[];
 s.skillSim.skills['集中力']=100;
 const raw={raceSelect:'newtar',str:100,spirit:100,weaponDamage:10,weaponSkill:100,techMultiplier:1,atkCap:500};
 const goals=['swimSpeed','castMoveSpeed'];
 const check=(gear=[],buffs=[],extra={})=>{
   const state={...s,equipment:gear,composite:buffs};
   const inputs={...raw,...extra}; const opts=ctx.MOECatalogSearch.settingsFor({objectives:goals},state,inputs);
   return ctx.MOECatalogSearch.official(state,inputs,opts).stats;
 };
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,[a,b].join(' != '));
 let base=check();
 assert.equal(base.swimSpeed,0);near(base.castMoveSpeed,base.speed*.6);
 const entries=ctx.equipmentCatalogItems();
 const gear=name=>{const i=entries.find(i=>i.name===name);assert.ok(i,name);return {...ctx.catalogEquipmentToRow(i),enabled:true}};
 const fin=gear('サブマリン フィン');const dress=gear('アクア マーメイド ドレス');
 const ribbon=gear('マジカル リボン');
 assert.equal(check([fin,dress]).swimSpeed,18);
 assert.equal(check([{...fin,enabled:false},dress]).swimSpeed,10);
 const mermaid=gear('マーメイドの尾ヒレ');
 assert.equal(check([mermaid]).swimSpeed,80);
 let result=check([ribbon]);near(result.castMoveSpeed,result.speed*.6*1.15);
 result=check([ribbon],[],{equipmentBuffWorld:1});near(result.castMoveSpeed,result.speed*.6);
 const a={enabled:true,clientBuffDefinitionId:'449',name:'キャスティング ムーブ'};
 result=check([ribbon],[a]);near(result.castMoveSpeed,result.speed*.6*1.15*1.18);
 const sub=entries.find(i=>i.officialId===23599);assert.equal(check([{...ctx.catalogEquipmentToRow(sub),enabled:true}]).swimSpeed,10);
 const swimBuff={enabled:true,clientBuffDefinitionId:'6896',name:'シャチ モード'};
 assert.equal(check([], [swimBuff,{...swimBuff}]).swimSpeed,80);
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

