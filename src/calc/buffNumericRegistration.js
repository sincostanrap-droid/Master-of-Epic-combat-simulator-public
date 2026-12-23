(function(root){'use strict';
 const common=typeof module!=='undefined'&&module.exports;
 const meanings=common?require('../data/generated/catalogEffectNames.generated.js'):root.MOE_CATALOG_EFFECT_NAMES;
 const formulaDefinitions=common?require('./combatEffectFormulas.js'):root.MOE_COMBAT_EFFECT_FORMULAS;
 const nonQuantity=new Set(meanings?.descriptionOnlyKinds||[]);
 const areaChild=Object.freeze({5825:5826,5829:5830,8428:8432,8429:8433,8431:8435,9213:9214,10517:10518,13479:13480});
 function connect(bundle,numeric,input,old,skillNames){
  bundle=numeric.chargedBundle?numeric.chargedBundle(bundle,{...(input.combatTrialSource?.inputs||{}),...input}):bundle;
  // Same declared starting conditions as the combat-trial UI, not guessed coefficients.
  const params=structuredClone({skill:100,magic:100,world:0,seed:10,targetDefense:100,resistance:50,targetAmplificationAllowed:true,...(input.combatTrialSource?.inputs||{}),...input});
  if(params.targetAmplificationAllowed==='yes'||params.targetAmplificationAllowed==='no')params.targetAmplificationAllowed=params.targetAmplificationAllowed==='yes';delete params.combatTrialSource;
  const result=numeric.evaluate(bundle,params,skillNames);
  // Keep the numerical result, not the equipment list, in the cast snapshot.
  delete params.equipmentBuffRows;
  const output={...old},values=[],pending=[],seen=new Set(),applied=[],fields=new Map(),skillEffects=[],childIds=new Set(),estimatedFields=new Set(),timeNames=new Map([bundle.row.definition,...bundle.row.dependencies||[]].filter(Boolean).map(d=>[d.id,d.name]));
  const rootId=bundle.row.internalId,fieldMath=formulaDefinitions.create(skillNames);
  for(const e of result.effects)if(e.definitionId===rootId&&e.supported!==true&&[41,147].includes(e.kind)){const raw=bundle.row.definition.effects.find(q=>q.index===e.index);if(raw)for(const field of fieldMath.effectFields(raw))delete output[field];}
  function visit(e,path='',canApply=false){
   if(!e||seen.has(e.id+'|'+path))return;seen.add(e.id+'|'+path);
   const children=[e.selectedChild,e.guardChild,e.reactionChild,e.bladeFollowup,...(e.magicReplay?.emitted?[{...e.magicReplay,name:'反射された魔法'}]:[]),...e.additionalChildren||[]].filter(Boolean);
   const quantity=e.supported===true&&Number.isFinite(e.value)&&!e.timeOnly&&!e.nonNumerical&&!nonQuantity.has(e.kind)&&e.quantityRole!=='auxiliary'&&!e.diagnosticOnly&&![8,9,94,169].includes(e.kind);
   if(quantity){
    const label=String(e.name||'効果量').replace(/技能/g,'スキル').replace(/要求量/g,'量').replace(/内部単位|内部描画値/g,'値');
    const record={id:e.id,name:label.replace(/内部/g,'').replace(/要求/g,''),value:e.value,unit:String(e.unit||'').replace(/(?:高度|距離|耐久|描画)?内部(?:単位|値|距離)?/g,''),scope:path||'本体',estimated:!!e.estimated,
      ...(Number.isFinite(e.count)?{count:e.count}:{}),...(Number.isFinite(e.total)?{total:e.total}:{}),...(Number.isFinite(e.intervalSeconds)?{intervalSeconds:e.intervalSeconds}:{})};
    if(e.kind===2&&bundle.row.isAttack&&!/回復/.test(record.name))record.name='ダメージ（指定したばらつき）';
    values.push(record);
    // These selectors have no generic stat field. Preserve the distinction
    // between percentage points (41), percentages (147) and factors (108).
    if(canApply && e.definitionId===rootId && [16,17].includes(e.selector) &&
       ((e.kind===41 && e.unit==='ポイント') || (e.kind===147 && e.unit==='%'))){
      const field=(e.selector===17?'extraAttackDelay':'extraMagicDelay')+(e.kind===147?'Pct':'');
      fields.set(field,(fields.get(field)||0)+e.value);
      applied.push(e.id);
    }
    if(canApply && e.definitionId===rootId && e.kind===47 && e.unit==='%' &&
       ((rootId===3980 && e.selector===18) || (params.buffReflectionOnly===true && e.buffReflection?.outcome))){
      fields.set('extraDamageReducePct',e.value);
      applied.push(e.id);
    }
    if(canApply&&rootId===9509&&e.kind===244&&e.selector===5&&e.unit==='倍'&&e.value>1){
      output.special=e.value;output.specialTarget='chaos';applied.push(e.id);
    }
    if(canApply&&e.kind===247&&e.selector===0&&e.unit==='%'){fields.set('dmgPct',(fields.get('dmgPct')||0)+e.value);applied.push(e.id);}
    if((canApply||e.definitionId===rootId&&bundle.row.prior&&e.fields?.every(field=>Number.isFinite(old[field])&&old[field]!==0))&&[41,147].includes(e.kind)&&Array.isArray(e.fields)&&e.fields.length){for(const field of e.fields){if(Number.isFinite(e.value)){fields.set(field,(fields.get(field)||0)+e.value);applied.push(e.id);}}}
    if((canApply||e.definitionId===rootId&&bundle.row.prior&&Number.isFinite(old.extraCritRatePct))&&e.kind===112&&e.selector===1){fields.set('extraCritRatePct',(fields.get('extraCritRatePct')||0)+e.value);applied.push(e.id);}
    for(const [kind,field]of [[108,'extraAttackDelayPct'],[109,'extraMagicDelayPct']])if(e.definitionId===rootId&&e.kind===kind&&Number.isFinite(old[field])&&e.unit==='倍'){
      fields.set(field,(e.value-1)*100);applied.push(e.id);
    }
    if(canApply && e.active!==false && e.value && e.unit==='%' && (e.kind===274||e.kind===275)){
      const element=({2:'無',3:'火',4:'水',5:'風',6:'地'})[e.selector];
      const spell=e.kind===274 && e.selector===0;
      if((spell && (rootId!==14390 || input.singleStrike)) || (e.kind===275 && element)){
        skillEffects.push({key:spell?'custom':'elementDamagePct',name:spell?'魔法与ダメージ':element+'属性',value:e.value,scope:'display',unit:'%'});
        applied.push(e.id);
      }
    }
    if(canApply&&[167,196].includes(e.kind)&&skillNames[e.selector]){
      const name=skillNames[e.selector]+(e.kind===167?'命中用技能':'固定威力用技能');
      skillEffects.push({key:'custom',name,value:e.value,scope:'display',unit:''});applied.push(e.id);
    }
    if(canApply&&e.kind===109&&e.unit==='倍'&&!Number.isFinite(old.extraMagicDelayPct)){
      fields.set('extraMagicDelayPct',(e.value-1)*100);applied.push(e.id);
    }
    if(canApply&&e.kind===108&&e.unit==='倍'&&!Number.isFinite(old.extraAttackDelayPct)&&e.value>0&&e.value<1){
      skillEffects.push({key:'attackDelayB',name:'全武器',value:(1-e.value)*100,scope:'display',unit:'%'});applied.push(e.id);
    }
    if(canApply&&e.kind===235&&skillNames[e.selector]){skillEffects.push({key:'skillPlus',name:skillNames[e.selector],value:e.value,scope:'both',unit:''});applied.push(e.id);}
    if(canApply&&e.naturalRecovery&&Number.isFinite(e.naturalRecovery.perMinute)){
      const field={HP:'hpRegenPerMinute',MP:'mpRegenPerMinute',ST:'stRegenPerMinute'}[e.naturalRecovery.resource];
      if(field){fields.set(field,(fields.get(field)||0)+(e.active===false?0:e.naturalRecovery.perMinute));if(e.estimated)estimatedFields.add(field);applied.push(e.id);}
    }
   }
   const projections=[
    ['guard.magic.uniformBytePercent','魔法防御の一次抽選率','%'],['guard.magic.blocked','魔法防御による軽減量','HP'],['guard.magic.remaining','魔法防御後のダメージ','HP'],['guard.magic.refund.amount','魔法防御時のMP回復量','MP'],
    ['guard.outcome.blocked','物理防御による軽減量','HP'],['guard.outcome.remaining','物理防御後のダメージ','HP'],['buffReflection.outcome.remaining','Buff軽減後のダメージ','HP'],['buffReflection.outcome.reflected','反射ダメージ','HP'],
    ['carnivalDamage.amount','置き換え後の攻撃ダメージ','HP'],['interruption.percent','条件付きの詠唱中断率','%'],['movement.initialMagnitude','吹き飛ばしの初期値',''],['movement.totalMagnitude','吹き飛ばしの累計値（衝突なし）',''],
    ['jump.initial','ジャンプの初期値',''],['itemDelay.counter','アイテム使用の待ち値（秒数とは別）',''],['stConsumption.projection.request','補正後のST消費量','ST'],['resourceCostProjection.request','補正後のST消費量','ST'],
    ['npcArmorProjection.after.effectiveDefense','NPC攻撃に対する補正後の防御力',''],['npcArmorProjection.hit.after','同じNPC攻撃の補正後ダメージ','HP'],['dirt.after','髪・顔の汚れ（効果後）',''],['petExperience.after','効果中のペット経験値倍率','倍'],['petExperience.request','補正後の経験値（レベル上昇量とは別）',''],['actionWait.after','敵の行動待ち値（秒数とは別）',''],['wear.displayAfter','装備の残り耐久',''],['critical.after','条件指定後のクリティカル率','倍'],['gaugeSlip.slip','生産ゲージ停止時の滑り','マス'],['gaugeSlip.uniformMean','生産ゲージ停止時の滑り（平均）','マス'],['gaugeSpeed.factor','生産ゲージ速度（通常比）','倍'],
   ];
   for(const [key,name,unit]of projections){let value=e;for(const part of key.split('.'))value=value?.[part];if(Number.isFinite(value)&&!(['movement.initialMagnitude','carnivalDamage.amount'].includes(key)&&quantity&&value===e.value))values.push({id:e.id+':'+key,name,value,unit,scope:path||'指定した条件',estimated:false});}
   if(e.absorption?.requested&&Number.isFinite(e.absorption.amount))values.push({id:e.id+':absorption',name:e.absorption.resource+'吸収回復量',value:e.absorption.amount,unit:e.absorption.resource,scope:path||'指定した条件',estimated:false});
   if(quantity&&Number.isFinite(e.initialValue)&&e.initialValue!==e.value)values.push({id:e.id+':initial',name:e.name+'（初回1回分）',value:e.initialValue,unit:e.unit||'',scope:path||'本体',estimated:!!e.estimated});
   if(!e.supported&&!e.resolved&&!e.nonNumerical&&!nonQuantity.has(e.kind)&&!e.coveredByAttack&&!children.length){
     const names=meanings?.rows?.[bundle.row.id]?.effectNames;
     if(!(names&&Object.hasOwn(names,e.id)&&names[e.id]===null)){
      const name=e.name==='付随効果'?(names?.[e.id]||'効果量（作用名未確認）'):/^(?:効果\d+|内部)/.test(e.name||'')?(meanings?.kindLabels?.[e.kind]||'効果量（名称未確認）'):e.name||'効果量';
      pending.push({id:e.id,name:name.replace(/技能/g,'スキル'),reason:e.reason||'追加条件または式が不足',category:e.category||'未確定'});
     }
   }
   for(const child of children){childIds.add(child.id);timeNames.set(child.id,child.name);const area=e.kind===9&&e.selectedChild===child&&(child.recipient==='陣内PC'||e.areaBindingConfirmed===true&&/PC|術者|使用者|プレイヤー/.test(child.recipient||''));for(const q of child.effects||[])visit(q,(e.generatedActionBinding?.candidateOnly?'候補（選択条件未確定）：':'')+(child.name||'付与効果'),area);}
  }
  // Some reviewed self-casts were unresolved in the generic recipient
  // import. Do not extend this to enemy, pet or on-hit transfers.
  const self=bundle.row.recipient==='player'||[83,504,1633,3980,5087,9008,10061,13605,9509].includes(rootId)||
    (input.assumeActivation===true&&[1570,14487,1632,347].includes(rootId))||
    (input.singleStrike===true&&[11268,11025,13084].includes(rootId));
  for(const e of result.effects)if(e.definitionId===rootId||!childIds.has(e.definitionId))visit(e,'',e.definitionId===rootId&&self&&!e.conditional);
  for(const physical of result.physicalResults||[])if(Number.isFinite(physical.value))values.push({id:physical.definitionId+':physical',name:'物理ダメージ（指定したばらつき）',value:physical.value,unit:'HP',scope:physical.definitionId===rootId?'本体':physical.name||'追加の攻撃',estimated:false});
  for(const range of result.rangeProjection||[])if(Number.isFinite(range.after))values.push({id:range.kind+':range',name:range.kind===245?'補正後の範囲半径':'補正後の射程',value:range.after,unit:'',scope:'指定した条件',estimated:false});
  if(Number.isFinite(result.attack?.average))values.push({id:'attack:average',name:'平均ダメージ',value:result.attack.average,unit:'HP',scope:'本体',estimated:false});
  for(const [field,value]of fields)output[field]=value;
  // No evaluated condition, result, or unsupported item is represented by zero.
  output.catalogNumeric={version:1,key:bundle.row.key,values,pending,applied,estimatedFields:[...estimatedFields],times:result.times.filter(t=>t.supported&&Number.isFinite(t.seconds)).map(t=>({definitionId:t.definitionId,name:timeNames.get(t.definitionId)||'付与された効果',seconds:t.seconds,conditional:!!t.conditional})),inputs:params};
  // Record the cast that produced these values, not the user's current build.
  // Numerical controls contain the equipment adjustment already used by the engine.
  const primary=bundle.row.definition?.primary_raw;
  const base=result.controls?.skill;
  if(primary>0 && Number.isFinite(base)){
    const name=skillNames[primary]||'';
    const bonus=result.controls.equipmentSkillBonuses?.[name]||0;
    output.catalogNumeric.activationSkill={name,base,bonus,value:base+bonus};
  }else if(bundle.row.definition)output.catalogNumeric.activationSkill=null;
  const rootTime=output.catalogNumeric.times.find(t=>t.definitionId===rootId);if(rootTime)output.durationSeconds=rootTime.seconds;
  output.extraEffects=[...(old.extraEffects||[]).filter(e=>!(e.key==='custom'&&/^(?:計算未対応[:：]|効果量 )/.test(e.name||''))&&!skillEffects.some(q=>q.key===e.key&&q.name===e.name)),...skillEffects];
  // Values are displayed from structured records. HP damage/healing and conditional
  // children are never turned into permanent character-stat bonuses.
  // Gun skill reuse is distinct from flat attack delay. Keep the skill
  // restriction for the existing non-additive shortening selector.
  if (rootId===2429 || rootId===1570 && input.assumeActivation===true) {
    const factor=values.find(v=>v.id===rootId+':0')?.value;
    if (factor>0 && factor<1) {
      output.extraEffects.push({key:'attackDelayB',name:'銃器',value:Math.round((1-factor)*1e5)/1e3,unit:'%',scope:'display'});
      applied.push(rootId+':0');
    }
  }
  // Only the explicitly selected received state, never the whole dance,
  // contributes. One child snapshot per recipient, irrespective of pulses.
  const childId=areaChild[rootId]||({511:1103,513:1104,509:1101,395:1490})[rootId];
  if (childId && input.receivedEffect===true) {
    const time=output.catalogNumeric.times.find(t=>t.definitionId===childId);
    const read=index=>{
      const id=childId+':'+index,record=values.find(v=>v.id===id);
      if (!Number.isFinite(record?.value)) throw Error('付与効果の量が未確定です');
      applied.push(id);
      return record.value;
    };
    if (!(time?.seconds>0)) throw Error('付与効果の時間が未確定です');
    if (childId===1103) {
      output.extraCritRatePct=read(0);output.extraHit=read(1);
    } else if (childId===1104) output.extraAttackDelay=read(0);
    else if (childId===1101) output.extraMagicDelayPct=(read(0)-1)*100;
    else if(childId===1490){output.extraHit=read(1);output.flatSpeed=read(4);}
    else if(childId===13480){output.attackPct=read(0);output.extraHitPct=read(1);output.extraACPct=read(2);}
    else if(childId===9214){output.magicPct=read(0);output.extraMagicDelayPct=(read(1)-1)*100;}
    else if(childId===10518){
      output.extraAttackDelay=read(0);
      ['hpRegenPerMinute','mpRegenPerMinute','stRegenPerMinute'].forEach((field,i)=>{
        output[field]=read(i+1);estimatedFields.add(field);
      });
      output.catalogNumeric.estimatedFields=[...estimatedFields];
    }
    else if(childId===5830){output.extraAvoid=read(0)+read(2);output.extraAttackDelay=read(1);}
    else if(childId===5826){output.flatMagic=read(0);output.mpRegenPerMinute=read(1);}
    else if(childId===8432)output.flatMagic=read(0);
    else if(childId===8433){output.extraAvoid=read(0);output.flatSpeed=read(1);}
    else if(childId===8435)output.flatAttack=read(0);
    output.durationSeconds=time.seconds;
    if(areaChild[rootId])output.catalogNumeric.placementSeconds=rootTime?.seconds;
    output.catalogNumeric.applied=[...new Set(applied)];
    output.catalogNumeric.times=[{...time,conditional:false}];
    output.catalogNumeric.pending=pending.filter(p=>p.id!==(rootId+':'+(rootId===395?1:0)));
    output.clientBuffDefinitionId=String(childId);
    output.note=childId===1490?'しゃがみ撃ち中のみ。ジャンプ・持ち替えなし。':'支援を受けた直後の1回分。連続受理は加算しません。';
  }
  return output;
 }
 function install(){
  const catalog=root.MOE_REVIEWED_BUFF_CATALOG_MANUAL,index=root.MOE_COMBAT_CATALOG_INDEX,numeric=root.MOE_COMBAT_NUMERICS;
  if(!catalog||!index||!numeric)return;
  const entries=new Map(index.entries.map(e=>[e.key,e])),pages=new Map(),pending=new Map(),failed=new Map();let queue=Promise.resolve();
  const get=rule=>{const entry=entries.get(rule.wikiPlayerKey);return entry&&pages.get(entry.page)?.rows.find(b=>b.row.key===entry.key);};
  function configure(rule,page){const entry=entries.get(rule.wikiPlayerKey);if(!entry)return;const bundle=page.rows.find(b=>b.row.key===entry.key);if(!bundle)throw Error('対象の計算データを確認できません');const basic=root.MOE_COMBAT_CONDITION_INPUTS?.basicForBundle(bundle);if(basic){rule.inputKind=basic.has('Skill')?(basic.has('Magic')?'skillMagic':'skill'):(basic.has('Magic')?'magic':'none');rule.skillLabel=page.skillNames[bundle?.row.definition?.primary_raw]||rule.skillLabel;
      const relevant=root.MOE_COMBAT_CONDITION_INPUTS.forBundle(bundle,numeric);
      const options=[['World','world','世界条件（0:通常、1:War Age）',0],['Defense','targetDefense','対象防御力',100],['Resistance','resistance','対象の該当属性耐性',50],['Seed','seed','効果量のばらつき指定（標準値10）',10]];
      rule.catalogOptions=rule.catalogOptions||[];
      if([1,4].includes(bundle.row.definition?.action_type) && !(bundle.row.definition.flags&4096) &&
          !bundle.row.isAttack && !rule.catalogOptions.some(o=>o.key==='casterEquipment')){
        rule.catalogOptions.push({key:'casterEquipment',type:'select',label:'詠唱時の装備補正',
          defaultValue:'own',values:[{value:'own',label:'現在の装備'},{value:'external',label:'外部支援（補正なし）'}]});
      }
      const stages=numeric.chargeDefinitions?.[bundle.row.internalId];
      if(stages&&!rule.catalogOptions.some(o=>o.key==='chargeStage'))rule.catalogOptions.push({key:'chargeStage',type:'select',label:'チャージ段階',defaultValue:'1',values:stages.map((id,i)=>({value:String(i+1),label:(i+1)+'段階'}))});
      for(const [key,name,label,value]of options)if((basic.has(key)||relevant.has(key))&&!rule.catalogOptions.some(o=>o.key===name))rule.catalogOptions.push({key:name,label,type:'number',defaultValue:value,min:0,step:key==='Seed'||key==='World'?1:'any',...(key==='World'?{max:1}:key==='Seed'?{max:4294967295}:{})});
      if(relevant.has('Amplification')&&!rule.catalogOptions.some(o=>o.key==='targetAmplificationAllowed'))rule.catalogOptions.push({key:'targetAmplificationAllowed',label:'スキル・魔力補正',type:'select',defaultValue:'yes',values:[{value:'yes',label:'補正あり'},{value:'no',label:'補正なし（基礎量）'}]});
     }}
  async function requestPage(number){
   const response=await fetch('src/data/generated/combatNumericPages/'+String(number).padStart(3,'0')+'.json?v='+encodeURIComponent(index.numericRevision||index.date)+'-numerics');
   if(!response.ok)throw Error('計算データを読み込めませんでした');
   return response;
  }
  async function prepare(rule,read=requestPage){
   const entry=entries.get(rule?.wikiPlayerKey);
   if(!entry)return false;
   if(failed.has(entry.page))throw failed.get(entry.page);
   if(pages.has(entry.page)){configure(rule,pages.get(entry.page));return true;}
   if(pending.has(entry.page))return pending.get(entry.page);
   const job=queue.then(async()=>{
    const response=await read(entry.page);
    const page=await response.json();
    pages.set(entry.page,page);
    configure(rule,page);
    while(pages.size>2)pages.delete(pages.keys().next().value);
    return true;
   });
   queue=job.catch(()=>{});
   pending.set(entry.page,job);
   try{return await job;}
   catch(error){if(read===requestPage)failed.set(entry.page,error);throw error;}
   finally{pending.delete(entry.page);}
  }
  // The optimizer visits rules in page order. Overlap just the downloads,
  // keeping JSON decoding, registration and the two parsed pages serial.
  function prepareSequence(rules){
   const order=[...new Set(rules.map(r=>entries.get(r.wikiPlayerKey)?.page).filter(Number.isInteger))];
   const buffer=new Map();
   async function read(number){
    const start=order.indexOf(number);
    if(start<0)return requestPage(number);
    for(const id of buffer.keys())if(id<number)buffer.delete(id);
    for(const id of order.slice(start,start+6)){
     if(buffer.has(id))continue;
     // A later request can fail before the current page has been read.
     buffer.set(id,requestPage(id).then(response=>({response}),error=>({error})));
    }
    const result=await buffer.get(number);
    buffer.delete(number);
    if('error' in result)throw result.error;
    return result.response;
   }
   return rule=>prepare(rule,read);
  }
  const originals=new WeakMap();
  for(const rule of catalog){if(!entries.has(rule.wikiPlayerKey))continue;const original=rule.evaluate;originals.set(rule,original);rule.evaluate=function(input={}){const old=original.call(this,input),bundle=get(rule);if(!bundle)return {...old,catalogNumericDeferred:true};try{const value=connect(bundle,numeric,input,old,pages.get(entries.get(rule.wikiPlayerKey).page).skillNames);rule.numericRegistrationAvailable=value.catalogNumeric.values.length>0;return value;}catch(error){return {...old,catalogNumericError:'追加の計算条件を戦闘試行αで指定してください。'};}};}
  // Capture just this rule's bundle before the two-page cache evicts it.
  function bindCast(rule){
    const bundle=get(rule);
    if(!bundle || ![1,4].includes(bundle.row.definition?.action_type) ||
       bundle.row.definition.flags&4096 || bundle.row.isAttack)return null;
    const names=pages.get(entries.get(rule.wikiPlayerKey).page).skillNames;
    const base=originals.get(rule);
    return inputs=>connect(bundle,numeric,inputs,base.call(rule,inputs),names);
  }
  root.MOE_BUFF_NUMERIC_REGISTRATION={areaChild,bindCast,prepare:rule=>prepare(rule),prepareSequence,ready:rule=>{const entry=entries.get(rule?.wikiPlayerKey);if(!entry)return true;const page=pages.get(entry.page);if(page&&get(rule))configure(rule,page);return !!get(rule);}};
 }
 const api={connect,install};if(common)module.exports=api;else{root.MOE_BUFF_NUMERIC_REGISTRATION_CORE=api;install();}
})(globalThis);
