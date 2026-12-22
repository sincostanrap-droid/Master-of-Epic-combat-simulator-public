const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {context,json}=require('../tools/benchmark-optimizer.cjs');
const path='src/data/generated/catalogUpdate20261222.generated.js';
const data=require('../'+path);
assert.deepEqual(data.equipment.map(e=>e.officialId).sort(),[23599,23600,23601]);
for(const worker of [false,true]){
 const c=context(undefined,{catalog:true,worker});
 for(let i=0;i<2;i++)vm.runInContext(fs.readFileSync(path,'utf8'),c);
 const rows=c.equipmentCatalogItems(),get=id=>rows.find(r=>r.officialId===id);
 assert.equal(c.MOE_EQUIPMENT_CATALOG_META.gameUpdateDate,'2026-12-22');
 for(const row of data.equipment)assert.equal(rows.filter(r=>r.officialId===row.officialId).length,1);
 for(const id of [23596,23598,23605,23606])assert(!get(id));
 const towel=get(23601);
 assert.deepEqual([towel.slot,towel.weaponType,towel.needLevel,towel.weaponDamage,towel.weaponAttackInterval,towel.weaponRange],['武器: 右手','素手',1,4,120,4]);
 assert.deepEqual(json(towel.extraStats),{extraST:5,speed:5});
 const sub=get(23599);
 assert.deepEqual(json(sub.extraStats),{extraAC:10,extraMaxWeight:40});
 assert(sub.addStatuses.some(s=>s.name==='泳ぎ速度'&&s.value===10&&s.ignored));
 const head=get(23600);
 assert(head.catalogPreviewOnly);
 const equipment=ids=>ids.map(id=>({...c.catalogEquipmentToRow(get(id)),enabled:true}));
 const inputs={raceSelect:'newtar',str:100,spirit:100,weaponSkill:100,targetAC:0,targetEvasion:0,attackType:'attack',atkCap:500};
 const st=json(vm.runInContext("DEFAULT_STATE()",c));
 const normal=c.computeMetrics({...st,equipment:equipment([23599,23601])},inputs);
 const war=c.computeMetrics({...st,equipment:equipment([23599,23601])},{...inputs,equipmentBuffWorld:1});
 for(const [k,v] of Object.entries({speed:5,extraST:5,extraAC:10,extraMaxWeight:40})){
  assert.equal(normal.extraStats[k],v);
  assert.equal(war.extraStats[k],v);
 }
 const privatePreview=c.computeMetrics({...st,equipment:equipment([23600])},inputs);
 assert.equal(privatePreview.extraStats.magic,4);
 assert.equal(privatePreview.extraStats.extraST,10);
 assert.equal(privatePreview.extraStats.extraMP,10);
}
console.log('December 22 equipment: exact public stats, duplicate-load protection, correct slots, withheld entries, War Age baseline');
