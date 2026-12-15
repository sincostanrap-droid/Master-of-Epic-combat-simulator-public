const assert = require('node:assert/strict');
const api = require('../src/calc/combatNumerics.js');
const damage = require('../src/calc/techniqueDamage.js');
const {context} = require('../tools/benchmark-optimizer.cjs');
const page = require('../src/data/generated/combatNumericPages/061.json');
const index = require('../src/data/generated/combatCatalogIndex.generated.js');
const filters = require('../src/data/generated/combatCatalogFilters.generated.js');
const input = {
  skill:100, magic:100, seed:10, world:0, targetAmplificationAllowed:true,
  targetDefense:80, resistance:0, random15:0, shotDistance:3,
  skills:{'牙':100,'死の魔法':90,'破壊魔法':90},
  damageContext:{attack:120,hit:100,defense:80,evasion:50,powerMultiplier:1,specialMultiplier:1,targetMultiplier:1,incoming:1,finalCap:500}
};
const results = new Map();
for(const bundle of page.rows){
  const row = bundle.row;
  assert.equal(index.entries.find(r=>r.id===row.internalId).page,61);
  assert.equal(filters.rows[row.key].requirements.length,2);
  const result = api.evaluate(bundle,{...input,itemClass:row.internalId===14733?0xf0001:0},page.skillNames);
  results.set(row.internalId,result);
  if(row.isAttack){
    assert.ok(result.attack.average>0);
    assert.equal(damage.get(row.attackKey).name,row.name);
  }
}
assert.equal(results.get(14732).effects.find(e=>e.kind===287).value,20);
assert.equal(results.get(14736).effects.find(e=>e.kind===289).value,8);
assert.deepEqual(results.get(14734).physicalResults.map(r=>r.definitionId),[14734,14735]);
assert.ok(results.get(14748).effects.find(e=>e.kind===11).value>0);
assert.ok(results.get(14748).effects.find(e=>e.kind===41).value<0);
const moralePage = require('../src/data/generated/combatNumericPages/026.json');
const morale = moralePage.rows.find(b=>b.row.name==='モラール ブースター');
const buffAmount = w=>api.evaluate(morale,{...input,weaponElementPercents:w},moralePage.skillNames).effects.find(e=>e.kind===41).value;
assert.ok(buffAmount({2:10})>buffAmount({}));
assert.equal(buffAmount({3:10}),buffAmount({}));
const dance = damage.selectionRecords.find(a=>a.name==='焔の舞').hits[0];
assert.equal(damage.bonuses([],dance,{3:10}).additionalElementPct,10);
assert.equal(damage.bonuses([],dance,{4:10}).additionalElementPct,0);
for(const worker of [false,true]){
  const p=context(undefined,{worker,catalog:true});
  const gear=p.equipmentCatalogItems();
  const item=gear.find(e=>e.officialId===23563);
  const row=p.catalogEquipmentToRow(item);
  assert.deepEqual([row.weaponDamage,row.weaponAttackInterval,row.weaponRange,row.weaponTwoHanded],[68,280,4.8,'×']);
  assert.equal(p.MOE_EQUIPMENT_BUFF_NUMERICS.weaponElements([{...row,enabled:true,mithrilElement:35}])[3],10);
  assert.equal(require('../src/data/generated/catalogUpdate20261211.generated.js').date,'2026-12-08');
  assert.ok(!p.MOE_CATALOG_UPDATE_20261211.equipment.some(e=>e.officialId===23562));
}
console.log('December 8 catalogue, player and worker routes, primary and secondary effects passed');
