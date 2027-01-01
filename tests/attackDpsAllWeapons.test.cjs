const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c={};vm.createContext(c);vm.runInContext(fs.readFileSync('src/domain/attackDpsState.js','utf8'),c);
const cfg={damageSource:'manual',manualDamage:100,weaponDelaySource:'manual',manualWeaponDelay:150,weaponCategory:'12',motionProfile:'form477',equipmentBuffDelaySource:'manual',equipmentBuffDelay:-60,attackDelayBuff:0,stDelayBonus:-10};
function run(overrides={}){return c.calculateAttackDps({cfg:{...cfg,...overrides}})}
assert.equal(run().periodSec,.768);assert.equal(run().continuousDps,100/.768);
assert.equal(run({criticalCancel:false}).periodSec,2.08);
assert.equal(run({weaponCategory:'13'}).periodSec,.8);
assert.ok(Math.abs(run({weaponCategory:'19',motionProfile:'tackleGun'}).periodSec-.944)<1e-12);
assert.equal(run({manualWeaponDelay:200}).periodSec,1.024);
const bow155=attackDelayBuff=>run({manualWeaponDelay:155,attackDelayBuff});
assert.equal(bow155(0).delaySec,.800);
assert.equal(bow155(-5).delaySec,.752);
assert.equal(bow155(-5).periodSec,.768);
assert.equal(bow155(-5).skillMotionBudget.requiredReductionPct,2.5);
assert.ok(bow155(-2.4).periodSec>.768);
assert.equal(bow155(-2.5).periodSec,.768);
assert.equal(run({manualWeaponDelay:300}).periodSec,1.552);
assert.equal(run({manualWeaponDelay:80}).delaySec,run({manualWeaponDelay:150}).delaySec);
assert.equal(run({fps:144,damageFrame:999}).periodSec,run().periodSec);
assert.equal(run({weaponCategory:'auto'}).supported,false);
assert.equal(run({manualAttackBonus:false}).supported,false);
assert.equal(run({manualWeaponDelay:0}).supported,false);

for(const category of [1,2,3,4,5,6,7,8,9,10,12,13,15,18,19])for(const criticalCancel of [false,true]){
 const r=run({weaponCategory:String(category),criticalCancel});assert.equal(r.supported,true);assert.ok(Number.isFinite(r.continuousDps));
}
const bare=run({weaponCategory:'1',manualWeaponDelay:0});assert.equal(bare.supported,true);assert.equal(bare.baseReuseDelay,182);
console.log('All weapon categories, normal/critical, delay boundaries and unsupported inputs passed');

vm.runInContext(fs.readFileSync('src/ui/attackDpsControls.js','utf8'),c);
c.escapeHtml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const compact=c.attackDpsMotionOptionsHtml('auto');assert.equal((compact.match(/<option /g)||[]).length,11);
assert.ok(compact.includes('猫又'));assert.ok(compact.includes('ショルダー タックル'));
const saved=c.attackDpsMotionOptionsHtml('form353');assert.equal((saved.match(/<option /g)||[]).length,12);assert.ok(saved.includes('value="form353"'));assert.ok(saved.includes('保存中の設定'));
assert.equal(c.normalizeAttackDpsState({motionProfile:'form353'}).motionProfile,'form353');
assert.equal((c.attackDpsMotionOptionsHtml('form477').match(/<option /g)||[]).length,11);
console.log('Ten motion options, saved out-of-list and legacy profile preservation passed');

const autoCfg={...cfg,weaponCategory:'auto',motionProfile:'fastest',weaponDelaySource:'currentWeapon'};
function withWeapon(id,criticalCancel=true,currentWeaponDelay=150){
 return c.calculateAttackDps({cfg:{...autoCfg,criticalCancel},weapon:{catalogId:'official-weapon-'+id},currentWeaponDelay});
}
const types=[[4057,1],[412,2],[432,3],[519,4],[292,5],[282,6],[452,7],[332,8],[392,9],[362,10],[566,12],[590,13],[1797,15],[472,18],[7117,19]];
for(const [id,key] of types){
 assert.equal(withWeapon(id).category,key);
 assert.equal(withWeapon(id).supported,true);
 assert.ok(Number.isFinite(withWeapon(id).motionLockSec));
 assert.equal(withWeapon(id,false).motion.label,'通常人型');
}
assert.equal(withWeapon(566).motionLockSec,.768);
assert.equal(withWeapon(590).motionLockSec,.8);
assert.equal(withWeapon(7117).motionLockSec,.9440000000000001);
assert.equal(withWeapon(566,true,300).periodSec,1.552);
assert.equal(withWeapon(999999).supported,false);
assert.equal(c.normalizeAttackDpsState({motionProfile:'fastest'}).motionProfile,'fastest');

const pendant={officialId:17369,slot:'装飾: 胸',equipBuffEnabled:true,equipBuffTechnicId:7872};
const tackle={officialId:18635,slot:'防具: 胴',equipBuffEnabled:true,equipBuffTechnicId:9200};
function withGear(items,overrides={},category='12',motionWorld=0,motionBuffs=null){
 return c.calculateAttackDps({cfg:{...autoCfg,gearMotion:true,weaponCategory:category,...overrides},
   currentWeaponDelay:150,motionEquipment:items,motionWorld,motionBuffs});
}
assert.equal(withGear([]).motion.label,'通常人型');
assert.equal(withGear([pendant]).motionLockSec,.768);
assert.equal(withGear([pendant]).motionProvider.name,'ねこまたのペンダント');
assert.equal(withGear([{...pendant,enabled:false}]).motion.label,'通常人型');
assert.equal(withGear([{...pendant,equipBuffEnabled:false}]).motion.label,'通常人型');
assert.equal(withGear([],{motionProfile:'form477'}).supported,false);
assert.equal(withGear([pendant],{},'12',0,[]).supported,false);
assert.equal(withGear([pendant],{},'12',0,[{enabled:true,clientBuffDefinitionId:7872}]).supported,true);
assert.equal(withGear([pendant,tackle]).supported,false);
assert.equal(withGear([tackle],{},'19').motionProvider.name,'アメフト ユニフォーム');
assert.equal(withGear([tackle],{},'19',1).motion.label,'通常人型');
