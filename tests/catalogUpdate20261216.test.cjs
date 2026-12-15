const assert=require('node:assert/strict');
const vm=require('node:vm');
const {context,json}=require('../tools/benchmark-optimizer.cjs');
const data=require('../src/data/generated/catalogUpdate20261216.generated.js');
assert.deepEqual(data.equipment.map(r=>r.officialId),[23562,...Array.from({length:18},(_,i)=>23574+i)]);
for(const worker of [false,true]){
  const p=context(undefined,{catalog:true,worker});
  const build=json(vm.runInContext('DEFAULT_STATE()',p)),catalog=p.equipmentCatalogItems();
  const gear=id=>({...p.catalogEquipmentToRow(catalog.find(r=>r.officialId===id)),enabled:true});
  const calc=(ids,equipmentBuffWorld=0)=>p.computeMetrics({...build,equipment:ids.map(gear)},
    {raceSelect:'newtar',str:100,spirit:100,weaponDamage:100,weaponSkill:100,targetAC:100,targetEvasion:100,atkCap:500,equipmentBuffWorld});
  assert.equal(p.MOE_EQUIPMENT_CATALOG_META.gameUpdateDate,data.date);
  for(const e of data.equipment)assert.equal(catalog.filter(r=>r.officialId===e.officialId).length,1);
  assert.ok(!catalog.some(r=>r.officialId===23595));
  for(let k=0;k<8;k++){
    const a=catalog.find(r=>r.officialId===23574+k),b=catalog.find(r=>r.officialId===23582+k);
    assert.equal(a.slot,b.slot);
    assert.deepEqual(json(a.extraStats),json(b.extraStats));
  }
  const ids=[23574,23583,23581,23562],normal=calc(ids),war=calc(ids,1);
  assert.deepEqual(json(normal.skillPlusTotals),{'強化魔法':20,'調教':20});
  assert.deepEqual(json(war.skillPlusTotals),{});
  for(const [key,value] of Object.entries({attack:9,magic:12,extraST:10,extraMP:10,speed:6,extraAttackDelay:-6,extraMagicDelay:-6})){
    assert.equal(normal.extraStats[key],value,key);assert.equal(war.extraStats[key],value,key);
  }
  for(const [key,value] of Object.entries({extraTailoringGradeZone:6,extraCookingGradeZone:6,extraTailoringGaugeSlip:-3,extraCookingGaugeSlip:-3,extraBeautyGaugeSlip:-3})){
    assert.equal(normal.extraStats[key],value,key);assert.equal(war.extraStats[key],0,key);
  }
  assert.deepEqual([...p.MOE_BUFF_CATALOG_GENERATED.find(b=>b.officialTechnicId===13962).sourceEquipmentIds].sort(),['23070','23590']);
  assert.equal(calc([23590,23070]).extraStats.extraHitPct,20);
  assert.equal(calc([23590]).extraStats.extraAttackDelay,-3);
  assert.equal(calc([23590],1).extraStats.extraHitPct,0);
  const lance=catalog.find(r=>r.officialId===23591);
  assert.deepEqual([lance.weaponHand,lance.weaponType,lance.needLevel,lance.weaponDamage,lance.weaponAttackInterval,lance.weaponRange],['1HAND','槍',11,12,120,4.8]);
  assert.deepEqual(json(lance.extraStats),{magic:3,extraHP:12,extraST:12,extraMP:12});
}
console.log('December 15 equipment, duplicate buffs and War Age checks passed');
