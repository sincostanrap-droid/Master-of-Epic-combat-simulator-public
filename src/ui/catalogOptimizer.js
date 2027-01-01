/* Disposable worker, immutable run snapshot and non-destructive JSON export. */
(function(g) {
  'use strict';
  function resultConfig(snapshot,result) {
    const config=structuredClone({inputs:snapshot.inputs,state:snapshot.state});
    const st=config.state, s=snapshot.settings;
    CATALOG_BUILD.applyTarget(config.inputs,s);
    const {sustained,dps}=CATALOG_BUILD.mode(s.objectives);
    if(s.action&&(s.objectives.includes('damage')||s.conditions?.some(c=>c.key==='damage')))config.inputs.attackType=s.action;
    if(s.skillBudget && result.skillPlan){
      for(const e of result.skillPlan.entries){
        if(e.value!==st.skillSim.skills[e.skill]){
          if(e.skill==='筋力')config.inputs.str=e.value;
          if(e.skill==='精神力')config.inputs.spirit=e.value;
          st.skillSim.skills[e.skill]=e.value;
        }
      }
    }
    st.equipment=st.equipment.map(r=>({...r,enabled:false}));
    st.composite=st.composite.map(r=>({...r,enabled:false}));
    for (const entry of result.gear) {
      if (entry.index!=null) st.equipment[entry.index].enabled=true;
      else st.equipment.push({...structuredClone(entry.row),enabled:true});
    }
    for (const unit of result.buffs) unit.rows.forEach((row,i)=>{
      const index=unit.indexes?.[i];
      if (index==null) st.composite.push({...structuredClone(row),enabled:true});
      else {
        const saved=st.composite[index];
        saved.enabled=true;
        if (sustained) {
          saved.sustainMode=row.sustainMode;
          saved.sustainDowntimeSeconds=row.sustainDowntimeSeconds;
        }
      }
    });
    if (dps) {
      config.inputs.attackType='attack';
      st.attackDps=CATALOG_BUILD.attackDps(st.attackDps,s);
    }
    return config;
  }
  // Both workers use the same exact, lexicographic ranking. A duplicate
  // reached from another seed must never occupy a second result slot.
  function mergeResults(items) {
    const {compare}=CATALOG_BUILD;
    const unique=new Map();
    for (const item of items) if (item) {
      const old=unique.get(item.key);
      if(!old||compare(item,old)<0)unique.set(item.key,item);
    }
    return [...unique.values()].sort(compare).slice(0,3);
  }
  function variableCastEffects(evaluate,definitionId) {
    if (!evaluate) return [];
    const prefix=String(definitionId)+':';
    const read=(skill,magic,resolvedCastElementPercents)=>{
      try{
        const n=evaluate({skill,magic,world:0,casterEquipment:'own',resolvedCastElementPercents})?.catalogNumeric;
        const applied=new Set(n?.applied||[]);
        const rows=(n?.values||[]).filter(v=>!v.estimated && Number.isFinite(v.value) && v.value>=0 &&
          String(v.id).startsWith(prefix) && applied.has(v.id));
        const duration=n?.times?.find(t=>Number(t.definitionId)===Number(definitionId) && !t.conditional &&
          Number.isFinite(t.seconds) && t.seconds>0);
        if (duration) rows.push({id:prefix+'duration',name:'効果時間',unit:'秒',value:duration.seconds});
        return rows;
      }catch{return [];}
    };
    const base=read(100,100), variants=[read(50,100),read(140,100),read(100,25),read(100,250),read(100,100,{2:10,3:10,4:10,5:10,6:10})];
    return base.filter(v=>variants.some(list=>list.some(w=>w.id===v.id && w.unit===v.unit &&
      Math.abs(w.value-v.value)>1e-6)));
  }
  function activationSkillText(kind,row,rule) {
    if (kind!=='tech') return '';
    const numeric=row.catalogNumeric, cast=numeric?.activationSkill;
    const name=cast?.name || rule?.skillLabel || rule?.wikiRow?.requirements?.[0]?.skill || 'スキル';
    if (Number.isFinite(cast?.value)) {
      const bonus=cast.bonus ? '（入力 '+cast.base.toFixed(1)+'、装備補正 '+(cast.bonus>0?'+':'')+cast.bonus.toFixed(1)+'）' : '';
      return '発動時：'+name+' '+cast.value.toFixed(1)+bonus;
    }
    // An older registered row may only remember the raw input, not the effective skill.
    if (cast===null || rule && !/skill/i.test(rule.inputKind||'')) return '';
    const base=numeric?.inputs?.skill ?? row.catalogInputs?.skill;
    return Number.isFinite(base) ? '発動時：'+name+' '+base.toFixed(1)+'（記録された入力値）' : '発動スキル：記録なし';
  }
  g.MOECatalogOptimizerConfig=Object.freeze({resultConfig,mergeResults,variableCastEffects,activationSkillText});
  if (typeof document==='undefined') return;
  const root=document.getElementById('catalogOptimizer');
  if (!root) return;
  const find=id=>document.getElementById('co'+id);
  const val=id=>find(id).value;
  const num=id=>val(id)===''?null:Number(val(id));
  const checked=id=>find(id).checked;
  const targetAmount=id=>{
    const option=find(id).selectedOptions[0];
    return !option?.value ? null : Number(option.dataset.amount??option.value);
  };
  const esc=value=>escapeHtml(String(value??''));
  const labels={attack:'攻撃力',damage:'1回のダメージ',castEffect:'指定Buffの効果量',petExp:'ペット経験値倍率',...Object.fromEntries([... '火水風地無'].map(x=>['element:'+x+'属性',x+'属性強化'])),attackDps:'アタックDPS',sustainedDps:'更新込みDPS',battleDamage:'戦闘時間内の総ダメージ',
    magic:'魔力',hp:'最大HP',mp:'最大MP',st:'最大ST',weight:'最大所持重量',ac:'AC',hit:'命中',avoid:'回避',crit:'クリ率上昇量',delay:'攻撃ディレイ（有効補正）',
    shortening:'スキル・アタック短縮',cast:'魔法ディレイ固定補正',castPct:'魔法ディレイ割合補正',speed:'移動速度',swimSpeed:'水中移動速度',swimBonus:'泳ぎ速度補正',castMoveSpeed:'詠唱移動速度',reduction:'被ダメージ軽減補正',fire:'耐火属性',water:'耐水属性',earth:'耐地属性',
    wind:'耐風属性',neutral:'耐無属性',slots:'Buff枠',pets:'自分のペット',hitRate:'命中率'};
  const direction=k=>['slots','pets','delay','cast','castPct'].includes(k)?-1:1;
  const objectives=()=>['Primary','Secondary','Third'].map(val).filter(Boolean);
  const label=k=>labels[k] || (k.startsWith('skill:')?k.slice(6)+'強化':k);
  const stat=(o,k)=>k.startsWith('skill:') ? (o?.[k] || 0) : o?.[k];
  const unit=k=>k==='swimBonus'?' pt':k==='petExp'?'倍':k.startsWith('element:') ? '%' : ['crit','shortening','reduction','hitRate','castPct'].includes(k)?'%':'';
  const digits=k=>k==='petExp'?2:['hp','mp','st','slots','pets'].includes(k)?0:1;
  const format=(k,n)=>Number.isFinite(n)?(k==='petExp'?n.toFixed(2):fmt(n,digits(k)))+unit(k):'—';
  const elapsed=ms=>ms<60000?(ms/1000).toFixed(1)+'秒':Math.floor(ms/60000)+'分'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'秒';
  const seconds=ms=>Number.isFinite(ms)?(ms/1000).toFixed(2)+'秒':'—';
  const opt=(key,name)=>`<option value="${esc(key)}">${esc(name)}</option>`;
  const text=(id,content)=>{find(id).textContent=content;};
  const exclusions=new Map(), pins=new Map();
  const sourceFields=new Map();
  let choices=null, source='current', imported=null, importId=0;
  let worker=null, ready=false, pending=null, serial=0, busy=false, initialized=false, timer, runStart, request,
    found=[], upgrades=[], current, currentElements, active=0, stopTime=0;
  function metricOptions(goal) {
    const keys=Object.keys(labels).filter(k=>!['pets','swimBonus'].includes(k) && (goal || k!=='castEffect') && (goal || !['slots','attackDps','sustainedDps','battleDamage'].includes(k)));
    return keys.map(k=>opt(k,label(k)+(goal ? direction(k)<0?' 最小':' 最大':''))).join('')+
      '<optgroup label="スキル強化">'+SKILL_SIM_ALL.map(k=>opt('skill:'+k,k+'強化')).join('')+'</optgroup>';
  }
  function addCondition(key='hp',op='gte',value='') {
    const row=document.createElement('div');
    row.className='coCondition';
    row.innerHTML='<select aria-label="条件の項目">'+metricOptions(false)+'</select>'+
      '<select aria-label="比較条件"><option value="gte">以上</option><option value="lte">以下</option><option value="eq">一致</option></select>'+
      '<input aria-label="条件値" type="number" step="any" required placeholder="数値"><button type="button" aria-label="条件を削除">×</button>';
    const [metric,comparison,input,remove]=row.children;
    metric.value=key;comparison.value=op;input.value=value;
    metric.onchange=()=>{comparison.value=direction(metric.value)<0?'lte':'gte';};
    remove.onclick=()=>{row.remove();markStale();refreshControls();};
    find('Conditions').append(row);
    markStale();
    if (value==='') input.focus();
  }
  function readConditions() {
    return Array.from(find('Conditions').children,row=>({
      key:row.children[0].value,op:row.children[1].value,value:row.children[2].valueAsNumber
    }));
  }
  function settings() {
    const equipment=val('Equipment'), tech=val('Tech'), goals=objectives();
    const all=equipment==='all', currentOnly=equipment==='current';
    const own=['all','mixed','own'].includes(tech);
    const strictActivation=checked('StrictActivation') && (tech!=='none' || goals.includes('castEffect'));
    const goldLimit=all?num('GoldLimit'):null, battleSeconds=num('BattleSeconds');
    return {
      objectives:goals,conditions:readConditions(),budget:num('Budget'),
      equipment,food:val('Food'),tech:strictActivation&&tech==='all'?'mixed':tech,pets:val('Pets'),
      maxSlots:num('Slots'),maxPets:num('PetsMax'),minDuration:num('Duration'),
      excluded:[...exclusions.keys()],pins:Array.from(pins,([key,name])=>({key,name})),
      gender:val('Gender'),weapon:val('Weapon'),quality:val('Quality'),
      enhancement:num('Enhancement'),mithrilElement:+val('MithrilElement'),
      changeLimit:currentOnly?null:num('ChangeLimit'),availability:all?val('Availability'):'',
      goldLimit,priceList:goldLimit!=null?val('PriceList'):'',
      planCasts:true,strictActivation,autoMagic:own&&checked('AutoMagic'),
      swapGear:own&&!currentOnly&&checked('SwapGear'),castGap:own?num('CastGap'):0,
      cast:val('Cast'),castMetric:val('CastMetric'),castLabel,
      ownMagic:num('OwnMagic'),casterMagic:num('Magic'),
      skillProfiles:skillProfiles(),castElements:castElements(),
      boostStage:num('BoostStage'),manaStage:num('ManaStage'),
      petLevel:num('Level'),petSand:checked('PetSand'),petAll:checked('PetAll'),
      petLove:checked('PetLove'),petDX:checked('PetDX'),
      skillBudget:checked('SkillBudget'),completeOnly:checked('Complete'),strictGear:checked('StrictGear'),
      receivedEffects:checked('Received'),singleStrike:checked('SingleStrike'),
      targetCrit:targetAmount('TargetCrit'),targetTaken:targetAmount('TargetTaken'),
      targetTakenOnce:val('TargetTaken').startsWith('once:'),action:val('Action'),swimMap:val('SwimMap'),
      motion:checked('Motion'),motionCategory:val('MotionCategory'),motionProfile:val('MotionProfile'),
      stDelayBonus:num('StDelay'),critical:val('Critical')==='crit',renew:val('Renew'),
      normalCast:checked('NormalCast'),battleSeconds,downtime:num('Downtime')
    };
  }
  function snapshot(options=settings()) {
    if (val('Source')==='import') {
      if (!imported) throw Error('比較する構成JSON・TSVを選択してください。');
      return {...structuredClone(imported),policy:{},npc:{},settings:options};
    }
    const cfg=collectConfig();
    const policy=typeof catalogCandidatePolicy!=='undefined'?catalogCandidatePolicy.snapshot():{};
    return {...cfg,policy,npc:optimizerRuntimeSnapshot().npc,settings:options};
  }
  // The export retains the complete snapshot. Neither search lane uses the
  // independent combat-trial editor or the display name of the target metric.
  function workerRequest(laneSettings) {
    const {state,settings,inputs,policy,npc}=request;
    const {castLabel,...options}=settings;
    return {state:{...state,combatTrial:null},settings:{...options,...laneSettings},inputs,policy,npc};
  }
  function switchSource() {
    const next=val('Source');
    const controls=Array.from(find('Options').querySelectorAll('select[id],input[id],textarea[id]')).filter(el=>el.id!=='coFind');
    const get=el=>el.type==='checkbox'?el.checked:el.value;
    sourceFields.set(source,{controls:controls.map(get),conditions:readConditions(),pins:[...pins],exclusions:[...exclusions]});
    source=next;
    const originalFields=sourceFields.get(source) || sourceFields.get('current');
    if (originalFields) {
      controls.forEach((el,i)=>{el[el.type==='checkbox'?'checked':'value']=originalFields.controls[i];});
      find('Conditions').replaceChildren();pins.clear();exclusions.clear();
      originalFields.conditions.forEach(c=>addCondition(c.key,c.op,Number.isFinite(c.value)?c.value:''));
      if (sourceFields.has(source)) {
        originalFields.pins.forEach(([key,name])=>pins.set(key,name));
        originalFields.exclusions.forEach(([key,name])=>exclusions.set(key,name));
      }
    }
    resetComparison();
  }
  function resetComparison() {
    request=null;found=[];current=null;currentElements=null;
    find('Coverage').hidden=true;
    text('Status','条件を選んで「構成を探す」を押してください。');
    find('Status').classList.remove('coError');text('Clock','');text('Diagnostics','');
    find('Stale').hidden=true;find('Find').value='';find('Matches').replaceChildren();
    drawExcluded();refreshControls();displayProfile();resting();
  }
  // Parse into a separate snapshot. Never call applyConfig, renderAll or
  // the preset/autosave functions for a comparison-only file.
  function parseBuild(value) {
    const data=value.replace(/^\uFEFF/,'').trimStart();
    const fullTsv=/^\[inputs\]\s*$/m.test(data) && /^\[(?:skillSim|equipment|composite)\]\s*$/m.test(data);
    const cfg=fullTsv?parseConfigFromTsv(data):normalizeImportedConfig(JSON.parse(data));
    const raw=cfg?.state;
    if (!raw || !cfg.inputs || !(raw.skillSim || Array.isArray(raw.equipment) || Array.isArray(raw.composite)))
      throw Error('構成全体のデータが必要です。');
    const st=DEFAULT_STATE();
    st.weaponReq=normalizeWeaponReqRows(raw.weaponReq,cfg.inputs);
    st.skillSim=normalizeSkillSim(raw.skillSim);
    st.attackDps=normalizeAttackDpsState(raw.attackDps);
    st.petParty=MOE_PET_PARTY.normalize(raw.petParty);
    st.combatTrial=raw.combatTrial?.version===1?structuredClone(raw.combatTrial):null;
    st.equipment=normalizeEquipmentRows(raw.equipment);
    st.composite=normalizeCompositeRows(raw.composite).filter(r=>r.catalogSource!=='skillSimMastery');
    for (const k of ['pct','flat','conv','dmg','special','post','other']) st[k]=sanitizeImportedRows(raw[k]);
    st.conv=st.conv.map(r=>({...r,baseOffset:r.baseOffset??(r.offset!=null?0:inferConversionBaseOffset(r)),offset:r.offset??0}));
    return {state:st,inputs:standardCalculationInputs(cfg.inputs)};
  }
  async function importBuild(file=null) {
    const id=++importId;
    imported=null;
    sourceFields.delete('import');
    pins.clear();exclusions.clear();
    text('ImportStatus','構成を読み込んでいます…');
    find('ImportStatus').classList.remove('coError');
    resetComparison();
    try {
      let data=find('Paste').value;
      if (file) {
        const bytes=await file.arrayBuffer();
        if (id!==importId) return;
        try {data=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
        catch {data=new TextDecoder('shift_jis').decode(bytes);}
      }
      const cfg=parseBuild(data);
      imported=cfg;
      find('Paste').value='';
      find('File').value='';
      text('ImportStatus','読込済み　装備 '+cfg.state.equipment.filter(equipmentCandidateHasData).length+'件 ／ Buff '+cfg.state.composite.length+'件');
    } catch {
      text('ImportStatus','構成を読み込めません。「保存・読込」の構成全体のJSONまたはTSVを指定してください。');
      find('ImportStatus').classList.add('coError');
    }
    if (source==='import') resetComparison();
  }
  function markStale() {if (request && !busy) find('Stale').hidden=false;}
  function refreshActionSkills(s,damageGoal) {
    if (!damageGoal)return;
    const api=MOE_TECHNIQUE_DAMAGE;
    const profile=source==='import'?(imported?{skills:imported.state.skillSim.skills,action:imported.inputs.attackType}:null):
      {skills:state?.skillSim?.skills||{},action:byId('attackType')?.value};
    for (const option of find('Action').options) {
      if (!option.dataset.actionLabel)option.dataset.actionLabel=option.textContent;
      const unavailable=profile && api.skillEligibility(option.value||profile.action,profile.skills).missing.length>0;
      const label=option.dataset.actionLabel+(unavailable?(s.skillBudget?' 【配分で補う】':' 【スキル不足】'):'');
      if(option.textContent!==label)option.textContent=label;
    }
    const panel=find('ActionSkills');
    const selected=profile&&api.skillEligibility(s.action||profile.action,profile.skills);
    panel.classList.toggle('coError',!s.skillBudget && !!selected?.missing.length);
    panel.textContent=!profile?'比較元の構成を読み込むと、必要スキルを確認できます。':
      selected.requirements.length?(selected.missing.length?(s.skillBudget?'検索で補う最低条件：':'必要スキル未達：'):'スキル条件：')+selected.detail:
      '必要スキルの指定なし。';
  }
  function refreshControls() {
    const tieLabels=['Secondary','Third'].map(id=>find(id)).filter(el=>el.value)
      .map(el=>el.selectedOptions[0].textContent);
    text('TieSummary',tieLabels.length?'同点時の優先順位：'+tieLabels.join(' → '):'同点時の優先順位（指定なし）');
    const s=settings(), {sustained:sustain,dps}=CATALOG_BUILD.mode(s.objectives);
    find('Dps').hidden=!dps;
    find('Sustain').hidden=!sustain;
    find('BattleSeconds').disabled=!sustain;
    find('Upgrades').hidden=s.equipment==='current';
    find('Availability').disabled=find('GoldLimit').disabled=s.equipment!=='all';
    find('ChangeLimit').disabled=s.equipment==='current';
    find('PriceBox').hidden=find('PriceList').disabled=s.goldLimit==null;
    const limits=[s.availability&&find('Availability').selectedOptions[0].textContent,
      s.changeLimit!=null?s.changeLimit+'部位以内':'',s.goldLimit!=null?s.goldLimit.toLocaleString()+'G':''].filter(Boolean);
    text('UpgradeSummary','装備更新・入手経路'+(limits.length?'（'+limits.join(' / ')+'）':''));
    find('DowntimeLabel').hidden=!sustain || s.renew!=='refresh';
    find('Downtime').disabled=find('NormalCastLabel').hidden=find('DowntimeLabel').hidden;
    find('Complete').disabled=dps;
    find('SingleStrike').disabled=dps;
    find('Quality').disabled=find('Enhancement').disabled=find('MithrilElement').disabled=s.equipment!=='all';
    const goals=[...s.objectives,...s.conditions.map(c=>c.key)];
    find('SwimBox').hidden=!goals.includes('swimSpeed');
    const damageGoal=goals.includes('damage');
    find('ActionBox').hidden=!damageGoal;
    refreshActionSkills(s,damageGoal);
    const activeAttack=s.action||(source==='import'?imported?.inputs.attackType:byId('attackType')?.value);
    const heavy=damageGoal && activeAttack==='heavy';
    find('Weapon').disabled=heavy;
    find('TargetDebuffs').hidden=!goals.some(key=>['damage','attackDps','sustainedDps','battleDamage'].includes(key));
    const allowOnce=goals.includes('damage') && !dps;
    find('TargetTakenOnceOptions').disabled=!allowOnce;
    if (!allowOnce && s.targetTakenOnce)find('TargetTaken').value='0';
    const enemyInputs=['TargetCrit','TargetTaken'].map(id=>find(id));
    const selectedDebuffs=enemyInputs.filter(el=>el.value!==''&&el.value!=='0')
      .map(el=>el.selectedOptions[0].textContent);
    const enemySummary=selectedDebuffs.length?selectedDebuffs.join(' ／ '):
      enemyInputs.some(el=>el.value==='')?'比較元の設定を使用':'なし';
    text('TargetDebuffsSummary','敵にかけるデバフ：'+enemySummary);
    find('CastBox').hidden=!goals.includes('castEffect');
    find('CastQuery').disabled=find('CastBox').hidden;
    const own=['all','own','mixed'].includes(s.tech), external=['all','mixed'].includes(s.tech);
    find('CasterProfiles').hidden=!own&&!external;
    find('CastOwnFields').hidden=!own;
    find('CastExternalCard').hidden=!external;
    let strengths=0;
    for(const [role,enabled] of [['Own',own],['External',external]]){
      const section=find(role==='Own'?'CastOwnFields':'CastExternalCard');
      for(const field of section.querySelectorAll('input,select,button')) field.disabled=!enabled;
      const count=[...find('CastElements'+role).querySelectorAll('input')].filter(field=>enabled&&field.value!=='').length;
      strengths+=count;
      text('CastElementsSummary'+role,'発動時の属性強化（'+(count?count+'項目を設定':'任意')+'）');
    }
    text('ConditionsSummary',s.conditions.length?'必須条件・Buff枠・ペット数（条件 '+s.conditions.length+'件）':'必須条件・Buff枠・ペット数（任意）');
    find('OwnMagicLabel').hidden=find('OwnMagic').disabled=!own||s.autoMagic;
    find('SwapGear').disabled=!own||s.equipment==='current';
    find('StrictLabel').hidden=s.tech==='none'&&!goals.includes('castEffect');
    find('Tech').options[0].textContent=s.strictActivation?'発動条件内（支援あり）':'全候補（支援あり・理論値）';
    const changed=s.swapGear||s.castGap||own&&!s.autoMagic||strengths||Object.keys(s.skillProfiles).length||
      external&&s.casterMagic!==100;
    text('CasterSummary',changed?'Buffをかけるときの能力（設定あり）':'Buffをかけるときの能力（任意）');
    find('BoostStage').disabled=find('ManaStage').disabled=!['own','all','mixed'].includes(s.tech);
    find('Level').disabled=s.pets!=='all';
    const parts=[];
    find('PetBoosts').hidden=!goals.includes('petExp');
    if (goals.includes('swimSpeed')) parts.push('水中移動速度は現在の水泳スキル・移動速度・泳ぎ速度補正から推定します。完全に潜った通常遊泳が対象。泳ぎ能力は基礎100込み500（補正+400）まで。水面・特殊移動は対象外です。War Ageは通常マップ扱いです。');
    if (goals.includes('delay')) parts.push('装備とBuffの有効な攻撃ディレイ補正を比較します。装備・Buff枠は−60まで。武器ごとの短縮・モーションはDPSで別に計算します。');
    if (goals.includes('crit')) parts.push('Buff・装備のクリ率上昇を最大100ポイントまで比較します。素のクリ率と対象側の補正は含みません。');
    if (goals.includes('castMoveSpeed')) parts.push('詠唱移動が可能な通常詠唱を想定。移動速度、現在の集中力、確認済みの詠唱移動倍率で比較します。移動不可の魔法・特殊動作は対象外です。');
    if (goals.includes('petExp')) parts.push('競合しない装備とBREを乗算。必須条件は倍率で入力。基礎経験値10・取得上限200を想定し、20.00倍までで比較します。');
    if (goals.includes('castEffect')) parts.push('指定Buffは現在のスキルと候補構成の魔力・有効な属性強化で評価します。スキル別の付与条件は、別途探索するBuff候補に使います');
    if (damageGoal && s.action) parts.push(find('Action').selectedOptions[0].dataset.actionLabel+' の1回分');
    text('GoalNote',parts.join(' ／ '));find('GoalNote').hidden=!parts.length;
    if(own)parts.push(s.autoMagic?'自己Buffは付与順に魔力を計算':'自己Buffの付与魔力 '+s.ownMagic);
    if (external) parts.push('他者から受けられるBuffは外部支援扱い。スキルは指定がなければ100、魔力は '+s.casterMagic+'。本人のスキル枠外');
    if (s.tech==='all') parts.push('現在のスキルが足りない自己Buffも、必要スキルを満たす前提で比較');
    if (s.pets==='all') parts.push('新規ペット Lv'+s.petLevel);
    if (['own','all','mixed'].includes(s.tech) && (s.boostStage>1 || s.manaStage>1))
      parts.push('Boost '+s.boostStage+'段階・アクムレイト マナ '+s.manaStage+'段階を仮定');
    if (s.minDuration>0) parts.push('時間不明は除外');
    if (Object.keys(s.skillProfiles).length) parts.push('スキル別の付与値で上書き '+Object.keys(s.skillProfiles).length+'種');
    text('Assumptions',parts.join(' ／ '));
  }
  function drawExcluded() {
    const target=find('Exclusions');
    target.replaceChildren();
    for (const list of [pins,exclusions]) if (list.size) {
      const title=document.createElement('p');title.textContent=(list===pins?'今回の固定':'今回の除外')+'（押すと解除）';target.append(title);
      list.forEach((name,key)=>{
        const btn=document.createElement('button');btn.type='button';btn.textContent=name+' ×';
        btn.onclick=()=>{list.delete(key);drawExcluded();markStale();if (found.length) drawResult();};target.append(btn);
      });
    }
  }
  function selectPolicy(fix,key,name,banKey) {
    if (busy) return;
    if (fix) {
      exclusions.delete(banKey);
      pins.set(key,name);
    } else {
      pins.delete(key);
      if (banKey.startsWith('item:')) {
        for (const pin of pins.keys()) if (pin.startsWith('c:'+banKey.slice(5)+':')) pins.delete(pin);
      }
      exclusions.set(banKey,name);
    }
    drawExcluded();markStale();
    if (found.length) drawResult();
    text('Status',name+' を'+(fix?'固定':'除外')+'しました。「構成を探す」で反映します。');
  }
  function manualChoices() {
    const st=source==='current'?state:source==='import'?imported?.state:null;
    const records=[];
    if (!st) return records;
    st.equipment.forEach((row,i)=>{
      if (row.catalogId || !row.name) return;
      const slot=EQUIPMENT_SLOTS.findIndex(e=>e.slot===row.slot);
      if (slot!==-1) records.push(['e:'+i+':'+slot+':'+encodeURIComponent(row.name),row.name,'登録 '+row.slot]);
    });
    st.composite.forEach((row,i)=>{
      if (!row.name || row.catalogRuleId || MOE_PET_PARTY.isPet(row)) return;
      records.push(['b:'+i+':'+encodeURIComponent(row.name),row.name,'登録Buff '+(i+1)]);
    });
    return records;
  }
  function castRoleEnabled(mode,role){return ['all','mixed'].includes(mode)||mode==='own'&&role==='own';}
  function castElements(){
    const result={},mode=val('Tech');
    for(const role of ['own','external']){
      if(!castRoleEnabled(mode,role))continue;
      const values={};
      for(const field of find(role==='own'?'CastElementsOwn':'CastElementsExternal').querySelectorAll('input')){
        if(field.value!==''&&field.validity.valid)values[field.dataset.castElement]=field.valueAsNumber;
      }
      if(Object.keys(values).length)result[role]=values;
    }
    return result;
  }
  function skillProfiles() {
    const result=Object.create(null), mode=val('Tech');
    for(const [role,suffix] of [['own','Own'],['external','External']]){
      if(!castRoleEnabled(mode,role))continue;
      for(const row of find('SkillProfiles'+suffix).children){
        const skill=row.querySelector('select').value, input=row.querySelector('input');
        if(skill&&input.value!==''&&input.validity.valid) (result[skill]??={})[role]=input.valueAsNumber;
      }
    }
    return result;
  }
  function addSkillProfile(suffix) {
    const host=find('SkillProfiles'+suffix), row=document.createElement('div'), name=document.createElement('label');
    const select=document.createElement('select');row.className='coPair';name.textContent='スキル';
    const names=new Set(REVIEWED_BUFF_CATALOG_PHASE1.filter(rule=>rule.category!=='食べ物Buff' && !rule.wikiRow?.isAttack && rule.wikiTimeStatus?.kind!=='instant')
      .map(rule=>rule.skillLabel||rule.wikiRow?.requirements?.[0]?.skill).filter(Boolean));
    select.innerHTML=opt('','スキルを選ぶ')+[...names].sort((a,b)=>a.localeCompare(b,'ja')).map(skill=>opt(skill,skill)).join('');
    const updateChoices=()=>{
      const all=[...host.querySelectorAll('select')];
      for(const el of all) for(const option of el.options)
        option.disabled=!!option.value && all.some(other=>other!==el && other.value===option.value);
    };
    select.onchange=updateChoices;
    name.append(select);row.append(name);
    const wrap=document.createElement('label'), input=document.createElement('input');
    wrap.textContent=suffix==='Own'?'持ち替え後のスキル':'付与者のスキル';
    input.type='number';input.min='0';input.max='214748.3647';input.step='any';input.inputMode='decimal';
    input.placeholder=suffix==='Own'?'現在のスキル':'100';
    wrap.append(input);row.append(wrap);
    const remove=document.createElement('button');remove.type='button';remove.textContent='設定を削除';
    remove.onclick=()=>{row.remove();updateChoices();markStale();refreshControls();};
    row.append(remove);host.append(row);updateChoices();refreshControls();select.focus();
  }

  function findCandidates(offset=0) {
    const holder=find('Matches'), needle=catalogNorm(val('Find'));
    holder.replaceChildren();
    if (!needle) return;
    if (!choices) {
      holder.textContent='候補名を準備中…';
      if (!worker) {try {startWorker();} catch (error) {fail(error.message);} }
      else if (ready) worker.postMessage({type:'choices',id:serial});
      return;
    }
    const exact=[],partial=[];
    for (const choice of [...manualChoices(),...choices]) {
      const name=catalogNorm(choice[1]);
      if (name===needle) exact.push(choice);
      else if (name.includes(needle)) partial.push(choice);
    }
    const matching=exact.concat(partial);
    const p=document.createElement('p');
    p.textContent=matching.length+'件'+(matching.length>15?'（'+(offset+1)+'～'+Math.min(offset+15,matching.length)+'件）':'');
    holder.scrollTop=0;
    holder.append(p);
    for (const [key,name,kind,banKey=key] of matching.slice(offset,offset+15)) {
      const el=document.createElement('div'), title=document.createElement('span');
      title.textContent=name+'　'+kind; el.append(title);
      for (const fix of [true,false]) {
        const btn=document.createElement('button');btn.type='button';btn.textContent=fix?'固定':'除外';
        btn.onclick=()=>selectPolicy(fix,key,fix?title.textContent:name,banKey);
        el.append(btn);
      }
      holder.append(el);
    }
    for (const move of [-15,15]) {
      if (offset+move<0 || offset+move>=matching.length) continue;
      const btn=document.createElement('button');btn.type='button';btn.textContent=move<0?'前の15件':'次の15件';
      btn.onclick=()=>findCandidates(offset+move);holder.append(btn);
    }
  }
  function displayProfile() {
    find('Import').hidden=source!=='import';
    find('Advice').disabled=find('Run').disabled=source==='import' && !imported;
    if (source==='import') {
      text('Profile',imported?'読込構成　'+imported.state.skillSim.weaponSkill+' '+fmt(+imported.state.skillSim.skills[imported.state.skillSim.weaponSkill]||0,1):'構成の読込待ち');
      text('SourceNote','ファイル内の固定・除外と保存時の入力値を使用。現在のカタログ指定やNPC補正は引き継ぎません。');
      return;
    }
    const st=state.skillSim;
    text('SourceNote',Object.values(st.skills).some(v=>+v>0)?'':'スキルは未設定です。スキルシミュレータで設定してください。');
    const fixed=state.equipment.filter(r=>r.optimizerFixed).length+state.composite.filter(r=>r.fixed && r.enabled).length;
    const policy=typeof catalogCandidatePolicy!=='undefined'?catalogCandidatePolicy.snapshot():{};
    const excluded=state.equipment.filter(r=>r.optimizerExcluded).length+state.composite.filter(r=>r.excluded || r.fixed && !r.enabled).length;
    text('Profile', '現在の武器スキル　'+st.weaponSkill+' '+fmt(+st.skills[st.weaponSkill]||0,1)+
      '　／　登録の固定 '+fixed+'・除外 '+excluded+'　／　カタログ指定 '+Object.keys(policy).length);
  }
  function delta(key,old,newValue) {
    if (!Number.isFinite(old) || !Number.isFinite(newValue)) return '';
    const n=newValue-old;
    if (Math.abs(n)<1e-6 || format(key,old)===format(key,newValue)) return '<span class="coSame">±0</span>';
    return `<span class="${direction(key)*n>0?'coBetter':'coWorse'}">${n>0?'+':''}${format(key,n)}</span>`;
  }
  const metrics=['attack','damage','magic','hp','mp','st','hit','avoid','ac','crit','delay','slots'];
  function metricGrid(before,after,keys) {
    return '<div class="coMetrics">'+keys.map(k=>{
      const b=stat(before,k), a=stat(after,k);
      const small=after && Number.isFinite(b) && Number.isFinite(a) && format(k,a)===format(k,b);
      return `<div><span>${esc(label(k))}</span><strong>${small?fmt(a,6)+unit(k):after?format(k,a):format(k,b)}</strong>${small?'<span>'+((a-b)>0?'+':'')+fmt(a-b,6)+unit(k)+'</span>':after?delta(k,b,a):''}</div>`;
    }).join('')+'</div>';
  }
  function resting() {
    if (source==='import' && !imported) {
      find('Results').innerHTML='<section class="coPanel coGuide"><h3>比較する構成を選択</h3><p>構成全体のファイルを選ぶか、JSON・TSVを貼り付けて「比較元にする」を押してください。現在の構成はそのまま残ります。</p></section>';
      return;
    }
    let overview='';
    try {
      const cfg=source==='current'?{state:clone(state),inputs:collectInputs()}:snapshot();
      const m=computeMetrics(cfg.state,cfg.inputs);
      const summary={attack:m.atk,damage:m.finalDamage,magic:m.stats.magic,hp:m.totalStats.hp,mp:m.totalStats.mp,st:m.totalStats.st,weight:m.totalStats.weight,speed:m.stats.speed,
        hit:m.playerHit,avoid:m.forcedEvasion??m.totalStats.avoid,ac:m.defense,crit:m.extraStats.extraCritRatePct,delay:m.extraStats.extraAttackDelay,slots:m.slots.total};
      overview=metricGrid(summary,null,metrics);
    } catch {overview='<p>計算タブの入力を確認してください。</p>';}
    find('Results').innerHTML=`<section class="coPanel"><div class="coRow"><h3>現在の構成</h3><span class="coBadge">比較元</span></div>${overview}</section>
      <section class="coPanel coGuide"><h3>条件を決めて構成を比較</h3>
      <p>第1目標が同じときだけ、次の目標を優先します。最大3案について、現在の構成から変わる数値や装備、Buffを確認できます。</p>
      <p>たとえば「命中160以上」「攻撃ディレイ−60以下」を追加して、条件を満たす中で攻撃力が高い構成を探せます。</p></section>`;
  }
  function compareChoices(first,other) {
    const a=new Map(first.gear.map(e=>[e.slot,e])), b=new Map(other.gear.map(e=>[e.slot,e]));
    const slots=[...new Set([...a.keys(),...b.keys()])].filter(k=>a.get(k)?.key!==b.get(k)?.key);
    const changes=slots.map(k=>k+'　'+(a.get(k)?.row.name||'なし')+' → '+(b.get(k)?.row.name||'なし'));
    const added=other.buffs.filter(u=>!first.buffs.some(v=>u.key===v.key));
    const removed=first.buffs.filter(u=>!other.buffs.some(v=>u.key===v.key));
    for (const u of added) changes.push('追加　'+u.rows[0].name);
    for (const u of removed) changes.push('解除　'+u.rows[0].name);
    const summary=[slots.length?'装備 '+slots.length+'部位':'',added.length?'Buff ＋'+added.length:'',removed.length?'Buff −'+removed.length:''];
    return {text:summary.filter(Boolean).join(' · '),changes};
  }
  function upgradeDetails(result,s,primary){
    if(!result.ok||s.changeLimit==null&&s.goldLimit==null)return '';
    const changes=result.changes||[];
    const cash=n=>Number(n).toLocaleString('ja-JP')+' G';
    const money=s.goldLimit!=null?' · '+cash(result.cost)+' / '+cash(s.goldLimit):'';
    const base=stat(current,primary);
    const list=gear=>gear.map(g=>'<li>'+esc(g.slot+'　'+(g.from||'なし')+' → '+(g.to||'なし')+
      (g.price?'　'+cash(g.price):''))+'</li>').join('');
    const change=v=>{
      if(!Number.isFinite(base)||!base||!Number.isFinite(v))return '—';
      const pct=(v-base)/Math.abs(base)*100;
      return (pct>0?'+':'')+fmt(pct,1)+'%';
    };
    const groups=new Map();
    for(const proposal of upgrades){
      const id=proposal.unrestricted?'reference':proposal.changes;
      const old=groups.get(id);
      if(!old||direction(primary)*(stat(proposal.stats,primary)-stat(old.stats,primary))>0)groups.set(id,proposal);
    }
    const rows=Array.from(groups.values()).sort((a,b)=>a.changes-b.changes).map(p=>{
      const v=stat(p.stats,primary);
      const title=p.unrestricted?'上限外の参考案（'+p.changes+'部位）':p.changes+'部位';
      const first=p.gear.length?'<details><summary>'+title+'</summary><ul>'+list(p.gear)+'</ul></details>':title;
      return '<tr><td>'+first+'</td><td>'+format(primary,v)+'</td><td>'+change(v)+'</td></tr>';
    }).join('');
    const extra=(result.extra||[]).map(e=>'<li>'+esc('付与用　'+e.name+'　'+cash(e.price))+'</li>').join('');
    return '<section class="coPanel coReview"><details><summary>装備更新　'+changes.length+'部位'+money+'</summary>'+
      (rows?'<table><thead><tr><th>装備の変更</th><th>'+esc(label(primary))+'</th><th>増減</th></tr></thead><tbody>'+
        '<tr><td>現在</td><td>'+format(primary,base)+'</td><td>—</td></tr>'+rows+'</tbody></table>':'')+
      (changes.length||extra?'<h4>選択中の案</h4><ul>'+list(changes)+extra+'</ul>':'')+'</details></section>';
  }
  function castDetails(result,s){
    const steps=result.buffs.filter(u=>u.step);
    if(!steps.length)return '';
    let last=new Map();
    function changes(swaps){
      const next=new Map((swaps||[]).map(e=>[e.slot,e]));
      const items=[];
      for(const slot of new Set([...last.keys(),...next.keys()])){
        const prev=last.get(slot),now=next.get(slot);
        if(prev&&now&&prev.id===now.id&&prev.name===now.name)continue;
        items.push(slot+'　'+((now?now.name:prev.back)||'外す'));
      }
      last=next;
      return items.length?'<div class="coSwap">'+items.map(esc).join('<br>')+'</div>':'';
    }
    const order=steps.map(u=>{
      const swap=changes(u.swap);
      const magic=Number.isFinite(u.basis?.magic)?'魔力 '+fmt(u.basis.magic,1):'';
      const time=Number.isFinite(u.timed[0])?'残り '+fmt(u.timed[0],1)+'秒':'';
      const basis=[magic,time].filter(Boolean).join(' · ');
      return '<li>'+swap+'<b>'+esc(u.rows[0].name)+'</b>'+(basis?'<small>'+basis+'</small>':'')+'</li>';
    }).join('');
    const back=changes([]);
    const start=steps.length>1&&s.castGap?' · '+fmt((steps.length-1)*s.castGap,1)+'秒':'';
    return '<section class="coPanel coReview"><details><summary>自己Buffの付与順　'+steps.length+'件'+start+'</summary>'+
      '<ol>'+order+'</ol>'+(back?'<b>戦闘装備に戻す</b>'+back:'')+'</details></section>';
  }
  function battleDetails(stats){
    if(!Number.isFinite(stats.battleDamage))return '';
    const count=stats.refreshes.reduce((a,b)=>a+b.count,0);
    return '<details class="coEffect coBattle"><summary>'+fmt(stats.seconds,1)+'秒間の総ダメージ　'+
      fmt(stats.battleDamage,1)+'</summary><p>攻撃 '+fmt(stats.attackSeconds,1)+'秒　更新 '+count+'回　停止 '+
      fmt(stats.downtime,1)+'秒</p>'+stats.refreshes.filter(r=>r.count).map(r=>'<p>'+esc(r.name)+'　'+r.count+'回</p>').join('')+'</details>';
  }
  function drawResult() {
    const result=found[active];
    if (!result) return;
    const s=request.settings,primary=s.objectives[0],stats=result.stats,ok=result.ok;
    const comparisons=found.map(entry=>compareChoices(found[0],entry));
    const selections=found.map((entry,i)=>{
      const description=i===0?'':`<small>1との差　${esc(comparisons[i].text)}</small>`;
      return `<button type="button" data-index="${i}" aria-pressed="${i===active}">${ok?'候補 '+(i+1):'条件に近い案'}<strong>${format(primary,stat(entry.stats,primary))}</strong>${delta(primary,stat(current,primary),stat(entry.stats,primary))}<small>Buff枠 ${entry.stats.slots} / ${s.maxSlots}</small>${description}</button>`;
    }).join('');
    const missing=result.missing.map(c=>{
      const near=c.distance<10**-digits(c.key);
      const distance=near?format(c.key,10**-digits(c.key))+'未満の':format(c.key,c.distance);
      const target=String(c.value)+unit(c.key);
      return `<li>${esc(label(c.key))}　${format(c.key,c.actual)} ／ 条件 ${target}${{gte:'以上',lte:'以下',eq:'と一致'}[c.op]}${Number.isFinite(c.distance)?'（'+distance+(c.actual<c.value?'不足':'超過')+'）':''}</li>`;
    });
    const reasons=missing.concat(result.reasons.map(reason=>'<li>'+esc(reason)+'</li>'));
    const elementKeys=values=>Object.fromEntries(Object.entries(values||{}).map(([code,v])=>['element:'+MOE_EQUIPMENT_BUFF_NUMERICS.elementNames[code]+'属性',v]));
    const beforeStats={...current,...elementKeys(currentElements)}, afterStats={...stats,...elementKeys(result.elements)};
    const names=[...new Set([...Object.keys(labels),...Object.keys(beforeStats),...Object.keys(afterStats)])].filter(key=>{
      if (key==='slots'||key==='castEffect'||(!Object.hasOwn(labels,key)&&!key.startsWith('skill:'))) return false;
      const a=stat(afterStats,key),b=stat(beforeStats,key);
      return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b)>1e-6;
    });
    const before=new Map(request.state.equipment.filter(r=>r.enabled&&r.name).map(r=>[r.slot,r.name]));
    const exclude=(kind,index,item)=>{
      const key=item.id?'item:'+item.id:item.key;
      if (exclusions.has(key)) return '<span class="coFixed">除外予定</span>';
      if (pins.has(item.key)) return '<span class="coFixed">固定中</span>';
      if (item.fixed && !request.settings.pins.some(p=>p.key===item.key)) return '<span class="coFixed">固定</span>';
      return '<div class="coPolicyActions">'+['固定','除外'].map((name,i)=>
        `<button class="${i?'coExclude':'coPin'}" type="button" data-kind="${kind}" data-place="${index}" ${busy?'disabled':''}>${name}</button>`).join('')+'</div>';
    };
    const detail=(title,lines)=>lines.some(Boolean)
      ?'<details class="coEffect"><summary>'+esc(title)+'</summary>'+lines.filter(Boolean).map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':'';
    const equipment=result.gear.map((item,i)=>{
      const prior=before.get(item.slot), row=item.row;
      const txt=prior && prior!==row.name ? '変更前　'+esc(prior) : '';
      const bonus=row.equipBuffEnabled && row.equipBuffName ? '装備Buff　'+esc(row.equipBuffName) : '';
      const conflict=item.duplicate?'<small class="coConflict">同じ装備Buffは '+esc(item.duplicate)+' の分のみ採用</small>':'';
      const details=detail('性能・効果',[item.info.effects,item.info.bonus && '装備Buff　'+item.info.bonus,
        result.suppressed.includes(row.equipBuffName)&&'競合で無効　'+row.equipBuffName,
        item.route&&['','生産','ドロップ候補','生産・ドロップ候補'][item.route],
        item.id&&'ID '+item.id,item.price&&item.price.toLocaleString()+' G']);
      return `<li><div><span>${esc(item.slot)}${prior===row.name?' · 継続':''}</span><b>${esc(row.name || '空欄')}</b>${bonus?'<small>'+bonus+'</small>':''}${conflict}${txt?'<small>'+txt+'</small>':''}${details}</div>${exclude('gear',i,item)}</li>`;
    });
    const removed=[...before].filter(([slot])=>!result.gear.some(e=>e.slot===slot)).map(([,name])=>name);
    function setupLabel(u){
      if(!u)return '';
      const groups=u.setupSetSlots?.length?u.setupSetSlots.map(slot=>u.setupGear.filter(e=>e.slot===slot)):[u.setupGear];
      return u.setupGear?.length?'<small class="coActivationSkill">'+esc(
        (u.castRole==='external'?'支援者の発動用装備：':u.keepSetupGear?'発動用（構成に残す）：':u.setupAssumed?'発動用の持ち替え：':'発動時だけ装備：')+
        groups.map(group=>group.map(e=>e.name+'（'+e.slot+'）').join(' または ')).join(' ＋ ')+
        (u.keepSetupGear||u.castRole==='external'?'':u.setupAssumed?' → 最終装備へ戻す想定（維持は実機未確認）':' → 発動後に最終装備へ戻す')
      )+'</small>':u.setupGear?'<small>発動用の装備名は未確認</small>':'';
    }
    const buffs=result.buffs.map((u,i)=>{
      const names=u.rows.map((r,j)=>{
        const rule=r.catalogRuleId ? REVIEWED_BUFF_CATALOG_PHASE1.find(q=>q.id===r.catalogRuleId) : null;
        const skill=activationSkillText(u.kind,r,rule);
        const inputs=r.catalogInputs, element=rule?.wikiRow?.definition?.element;
        const configured=inputs?.casterElementStrengthByElement?.[element];
        const elementNote=Number.isFinite(configured)?'付与者の属性強化入力：'+MOE_EQUIPMENT_BUFF_NUMERICS.elementNames[element]+' '+(configured>0?'+':'')+fmt(configured,1)+'%':'';
        const n=r.catalogNumeric;
        const magic=u.basis?.magic??n?.inputs?.magic??inputs?.magic;
        const constant=u.basis?.constant||!!(rule?.wikiRow?.definition?.flags&4096);
        const power=u.kind==='tech'&&!constant&&Number.isFinite(magic)?
          '付与魔力 '+fmt(magic,1)+(u.indexes?'（登録値）':u.basis?.automatic?'（自動）':'（指定値）'):'';
        const effects=u.info[j]||'';
        const details=[power,elementNote||u.basis?.elemental&&MOE_EQUIPMENT_BUFF_NUMERICS.elementNames[element]+'属性 '+fmt(u.basis.elemental,1)+'%',
          effects,u.step&&r.sustainInitialSeconds!=null&&'付与時 '+fmt(r.durationSeconds,1)+'秒',
          u.basis?.skillPinned&&'スキルは補正込みの指定値',u.indexes&&'登録時の効果量',
          result.suppressed.includes(r.name)&&'競合で無効'];
        return `<b>${esc(r.name)}</b><small>${Number.isFinite(u.timed[j])?fmt(u.timed[j],1)+'秒':'時間不明'}${r.slot===false?' · 枠外':''}${u.incomplete?' · 一部未計算':''}</small>${skill?'<small class="coActivationSkill">'+esc(skill)+'</small>':''}${detail('効果・計算根拠',details)}`;
      }).join('');
      const setup=setupLabel(u);
      const role=u.indexes?'<small>登録済み</small>':u.castRole==='external'?'<small>'+(u.onlyOther?'外部支援のみ（自己付与不可）':'外部支援として計算')+'</small>':u.castRole==='self'?'<small>'+(s.tech==='all'?'自力発動と仮定':'自力発動')+'</small>':'';
      return `<li><div><span>${{food:'食べ物',pets:'ペット支援',tech:'技・魔法など'}[u.kind]}</span>${names}${role}${setup}${u.note?'<small>'+esc(u.note)+'</small>':''}</div>${exclude('buffs',i,u)}</li>`;
    });
    const removedBuffs=request.state.composite.filter((r,i)=>r.enabled&&!r.excluded&&!result.buffs.some(b=>b.indexes?.includes(i))).map(r=>r.name);
    const notes=[];
    if (s.objectives.includes('castEffect') && s.castLabel){
      const v=result.castBasis;
      notes.push([s.castLabel,v?.skill?.name&&v.skill.name+' '+fmt(v.skill.value,1)+(v.skill.bonus?'（補正 '+fmt(v.skill.bonus,1)+'）':''),
        v&&'魔力 '+fmt(v.magic,1),Number.isFinite(v?.duration)&&fmt(v.duration,1)+'秒'].filter(Boolean).join(' ／ '));
    }
    const castSetup=setupLabel(result.castGear);
    if(result.targetOtherOnly)notes.push('比較対象の効果量は他者に付与する場合の値です。自己付与はできません。');
    if (Number.isFinite(stats.petExp) && (s.objectives.includes('petExp')||s.conditions.some(c=>c.key==='petExp')))
      notes.push('ペット経験値　装備・BRE '+stats.petOwner.toFixed(2)+'倍 × 一時補正 '+stats.petTemporary.toFixed(2)+'倍 × ペット側 '+stats.petDirect.toFixed(2)+'倍 → '+stats.petRaw.toFixed(2)+'倍'+(stats.petRaw>=20?'（上限到達・評価は20.00倍）':'')+'。表示前の倍率で計算。');
    if (stats.shorteningSource) notes.push('スキル・アタック短縮　'+format('shortening',stats.shortening)+'　'+stats.shorteningSource+' を採用（同種の最大値）');
    const targetCrit=s.targetCrit??Number(request.inputs.targetCritBonusPct||0);
    const targetTaken=s.targetTaken??Number(request.inputs.targetDamageTakenPct||0);
    if(targetCrit>0 || targetTaken>0) notes.push('対象へのデバフ（適用済み前提）：'+[targetCrit>0?'被クリ率 +'+targetCrit+'ポイント（アタックのみ）':'',targetTaken>0?'被ダメージ +'+targetTaken+'%'+((s.targetTaken==null?request.inputs.targetDamageTakenOnce:s.targetTakenOnce)?'（次の1ヒットのみ）':''):''].filter(Boolean).join(' ／ '));
    if (s.critical && CATALOG_BUILD.mode(s.objectives).dps && current.crit+targetCrit<100-1e-6)
      notes.push('比較元は対象への補正を含めてもクリ率100%に届かないため、クリティカル連打でのダメージとDPSは未表示です。');
    if (result.suppressed.length) notes.push('競合で無効　'+result.conflicts.map(c=>c.name+
      (c.winners.length?'（'+c.winners.join('・')+' を採用）':'')).join('、'));
    if (result.warnings.length) notes.push('一部の効果が未計算　'+result.warnings.join('、'));
    if (removed.length) notes.push('外す装備　'+removed.join('、'));
    if (removedBuffs.length) notes.push('外すBuff　'+removedBuffs.join('、'));
    const plan=result.skillPlan;
    const planText=plan?plan.entries.map(e=>e.skill+' '+fmt(e.value,1)+(e.value>e.current?'（現在 '+fmt(e.current,1)+'）':'')+
      (e.sources.length?'：'+e.sources.join('、'):'')).map(t=>'<li>'+esc(t)+'</li>').join(''):'';
    const planHtml=plan?`<section class="coPanel coNotes"><details ${s.skillBudget||plan.excess||plan.conflicts.length?'open':''}>
      <summary>必要スキル構成：${fmt(plan.total,1)} / ${fmt(plan.cap,1)}${plan.excess?'（'+fmt(plan.excess,1)+' 超過）':'（残り '+fmt(plan.cap-plan.total,1)+'）'}</summary>
      <p>現在の素スキルを残した配分案です。${s.skillBudget?'上限を守る候補を優先します。':'理論値から逆算しています。上限内の候補を探すには検索条件で「スキル上限内で探す」を選んでください。'}</p>
      ${plan.conflicts.length?'<p>'+esc('両立不可：'+plan.conflicts.map(e=>e.skill+' '+e.min+'以上 / '+e.max+'以下').join('、'))+'</p>':''}
      ${planText?'<ul>'+planText+'</ul>':''}
      ${plan.castAdjustments?.length?'<details><summary>発動時のスキル補正（850枠に含めない）</summary><ul>'+
        plan.castAdjustments.map(row=>'<li>'+esc(row.name+'：'+row.skill+' '+fmt(row.effective,1)+'（素スキル '+fmt(row.native,1)+' ＋ 発動時補正 '+fmt(row.bonus,1)+'）')+'</li>').join('')+
        '</ul><p>表示した補正を実際に用意できるかは別途確認してください。</p></details>':''}
      ${plan.external.length?'<p>外部支援・食べ物・ペット（本人のスキル枠外）：'+esc(plan.external.join('、'))+'</p>':''}
      ${plan.unknown.length?'<p>必要条件未確認：'+esc(plan.unknown.join('、'))+'</p>':''}
      <p>防具・装飾の着こなしは、ACが目標または条件のときだけ算入します。発動成功率は含みません。</p>
      </details></section>`:'';
    const resultHtml=`<section class="coPanel coRanking">
      <div class="coRow"><h3>${esc(label(primary))}${direction(primary)<0?'が低い順':'が高い順'}</h3><span class="coBadge ${ok?'':'coNear'}">${ok?'条件達成':'条件未達'}</span></div>
      <div class="coChoices">${selections}</div>
      ${active?'<div class="coDifference"><b>候補1との違い</b>'+comparisons[active].changes.map(line=>'<div>'+esc(line)+'</div>').join('')+'</div>':''}
      ${stats.attackDpsMotion ? '<p class="coNote"><b>使用モーション：</b>'+esc(stats.attackDpsMotion.label.split(' / ')[0])+
        (stats.attackDpsMotion.provider?'（常時装備：'+esc(stats.attackDpsMotion.provider)+'）':'')+' ／ 動作待ち '+stats.attackDpsMotion.lock.toFixed(3)+'秒 ／ 短縮後ディレイ '+stats.attackDpsMotion.delay.toFixed(3)+'秒 ／ 攻撃周期 '+stats.attackDpsMotion.period.toFixed(3)+'秒'+
        (Number.isFinite(stats.attackDpsMotion.requiredShortening)?' ／ 現在の装備・Buff補正とST条件で動作待ちに届くスキル短縮：'+stats.attackDpsMotion.requiredShortening.toFixed(1)+'%':'')+'</p>':''}
      <p class="coNote">比較元の${esc(label(primary))}：${format(primary,stat(current,primary))}</p>
      ${battleDetails(stats)}
      ${reasons.length?'<ul class="coReasons">'+reasons.join('')+'</ul>':''}
      ${names.length?metricGrid(beforeStats,afterStats,names):'<p class="coNote">追加の変動項目はありません。</p>'}
      <div class="coRow coFooter"><span>差分は検索開始時の構成との比較です。</span>
      ${ok?'<button id="coDownload" type="button">構成JSONを保存</button>':''}</div>
      </section>
      ${notes.length?'<div class="coPanel coNotes">'+notes.map(n=>'<p>'+esc(n)+'</p>').join('')+'</div>':''}
      ${castSetup?'<div class="coPanel coNotes"><b>比較対象の発動用装備</b><p>'+castSetup+'</p></div>':''}
      ${upgradeDetails(result,s,primary)}
      ${castDetails(result,s)}
      ${planHtml}
      <div class="coLists">
        <section class="coPanel"><h3>装備 <span>${result.gear.length}部位</span></h3><ul>${equipment.join('') || '<li>装備なし</li>'}</ul></section>
        <section class="coPanel"><h3>Buff <span>${buffs.length}組</span></h3><ul>${buffs.join('') || '<li>Buffなし</li>'}</ul></section>
      </div>`;
    find('Results').innerHTML=resultHtml;
  }
  function save() {
    const selected=found[active];
    if (!selected?.ok) return;
    const cfg=resultConfig(request,selected);
    const url=URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;a.download='MoE_全カタログ最適化_案'+(active+1)+'_'+Date.now()+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function setBusy(on) {
    busy=on;
    find('Fields').disabled=on;
    find('Budget').disabled=on;
    find('Advice').hidden=find('Run').hidden=on;
    find('Stop').hidden=!on;
    find('Progress').hidden=!on;
    clearInterval(timer);
    if (on) {
      runStart=performance.now();stopTime=0;text('Clock','0.0秒');
      find('Progress').removeAttribute('value');
      timer=setInterval(()=>{
        const now=performance.now();
        text('Clock',elapsed(now-runStart));
        if (stopTime) find('Progress').value=Math.max(0,100-(stopTime-now)/(10*request.settings.budget));
      },120);
    } else if (runStart) text('Clock',elapsed(performance.now()-runStart));
  }
  // Optional second search on a different seed schedule. The first worker
  // owns the deadline. Startup, failure and teardown never block its answer.
  let peer=null,parallel=null;
  const workerURL=()=>new URL('src/optimizer/catalog-optimizer.worker.js?v=20270101-advice',document.baseURI);
  const scripts=()=>Array.from(document.body.querySelectorAll('script[src]'),s=>s.src);
  function closePeer() {
    if (peer) peer.terminate();
    peer=null;
  }
  function showBest(preview) {
    const top=mergeResults([found[0],preview])[0];
    if (top && top!==found[0]) {found=[top];active=0;drawResult();}
  }
  function startPeer(data) {
    if (parallel || !data.large || !checked('Parallel')) return;
    const cores=navigator.hardwareConcurrency || 2;
    if (cores<4 || navigator.deviceMemory && navigator.deviceMemory<4) return;
    const id=serial,deadline=request.settings.budget===-1?Infinity:Date.now()+request.settings.budget*1000-data.searchMs-120;
    const extra=parallel={results:[],evaluated:0,firstMs:null};
    try {
      const instance=peer=new Worker(workerURL());
      const stop=()=>{if (peer===instance) closePeer();};
      instance.onerror=e=>{e.preventDefault();stop();};
      instance.onmessageerror=stop;
      instance.onmessage=({data:m})=>{
        if (peer!==instance || id!==serial || m.id!==id || !busy) return;
        if (m.type==='ready') {
          if (deadline-Date.now()<250) {stop();return;}
          instance.postMessage({id,type:'run',request:workerRequest({lane:1,deadline})});
        } else if (m.type==='error') stop();
        else {
          if (m.evaluated!=null) extra.evaluated=m.evaluated;
          if(m.comparison)extra.comparison=m.comparison;
          const added=m.results?.length?m.results:[m.preview||m.closest];
          if (added[0]) {
            extra.results=mergeResults([...extra.results,...added]);
            if (added[0].ok && extra.firstMs===null) extra.firstMs=performance.now()-runStart;
            showBest(extra.results[0]);
          }
          if (m.type==='result') stop();
        }
      };
      instance.postMessage({type:'init',id,scripts:scripts()});
    } catch {closePeer();}
  }
  function clearWorker() {
    closePeer();parallel=null;
    if (worker) worker.terminate();
    worker=null;ready=false;pending=null;serial++;
  }
  function finish(message,error=false) {
    closePeer();parallel=null;
    setBusy(false);
    text('Status',message);
    find('Status').classList.toggle('coError',error);
    if (found.length) drawResult();
    else resting();
  }
  function fail(message) {
    clearWorker();
    text('Inventory','データの準備を中断しました。再検索で読み直します。');
    finish(message,true);
  }
  function send() {
    if (!ready || !pending) return;
    const task=pending;pending=null;
    worker.postMessage(task);
  }
  function onWorker({data}) {
    if (data.type==='choices') {choices=data.choices;findCandidates();return;}
    if (data.type==='ready') {
      ready=true;
      text('Inventory', '装備・弾 '+data.equipment.toLocaleString()+'件　食べ物 '+data.foods+'件　技・魔法等 '+data.techniques.toLocaleString()+'件　ペット '+data.pets+'種'+(data.indexed?'':'　初回に索引を生成'));
      if (val('Find') && !choices) findCandidates();
      send();return;
    }
    if (data.type==='error') {
      if (data.initialized) {text('Diagnostics','');finish(data.message,true);}
      else fail(data.message);
      return;
    }
    if (data.id!==serial || !busy) return;
    if (data.advice) {
      finish('構成改善提案の比較が完了しました。');
      text('Diagnostics','Buff・スキルの評価 '+data.advice.evaluated.toLocaleString()+'回 ／ 各種最大5案・最適性は未確定');
      drawAdvice(data.advice,data.current);
      if(JSON.stringify(snapshot())!==JSON.stringify(request))markStale();
      return;
    }
    if (data.current) current=data.current;
    if (data.currentElements) currentElements=data.currentElements;
    if (data.type==='progress' && data.counts) startPeer(data);
    if (data.counts) {
      const n=data.counts;
      const info=['装備 '+n.equipment.toLocaleString()+'候補（左右別）','食べ物 '+n.food,'技等 '+n.tech,'ペット '+n.pets,
        '評価 '+(data.evaluated+(parallel?.evaluated||0)).toLocaleString()+'回','準備 '+seconds(data.preparationMs)];
      if (parallel?.evaluated) info.push('2並列');
      if (data.steps?.restarts) info.push('主探索の再スタート '+data.steps.restarts+'回');
      const first=Math.min(data.firstMs??Infinity,parallel?.firstMs??Infinity);
      if (Number.isFinite(first)) info.push('条件達成まで '+seconds(first));
      text('Diagnostics',info.join(' ／ '));
      if (find('Coverage').hidden) {
        const reasons=Object.entries(n.excludedByReason).sort((a,b)=>b[1]-a[1]).map(([reason,count])=>reason.replace(/。$/,'')+' '+count+'件');
        text('CoverageText','新規候補 '+(n.buffs-n.registered)+'件、登録分 '+n.registered+'件。カタログから外れた '+n.skipped+'件の内訳　'+reasons.join(' ／ '));
        find('Coverage').hidden=false;
      }
      if (!stopTime && request.settings.budget>0) stopTime=performance.now()+request.settings.budget*1000-data.searchMs;
    }
    if (data.type==='progress') {
      text('Status',data.phase+(data.total?'　'+data.count.toLocaleString()+' / '+data.total.toLocaleString():''));
      if (data.preview) showBest(data.preview);
      return;
    }
    if (data.type!=='result') return;
    upgrades=[...(data.comparison||[]),...(parallel?.comparison||[])];
    const combined=mergeResults([...data.results,data.closest,...(parallel?.results||[])]);
    found=combined[0]?.ok ? combined.filter(r=>r.ok) : combined.slice(0,1);
    if(request.settings.changeLimit!=null)for(const result of found)if(result.ok)
      upgrades.push({changes:result.changes.length,gear:result.changes,cost:result.cost,stats:result.stats});
    active=0;
    const mode=data.boundedComplete?'分枝限定で上位候補を確定':data.smallComplete?'小規模な組み合わせの確認を完了':data.expired?'指定時間で探索を終了':'候補の比較を終了';
    if (!found.length) finish(data.failure||'組み合わせを作れませんでした。固定・装備枠・性別・武器種・弾の指定を確認してください。',true);
    else if (!found[0].ok) finish(mode+'。条件を満たす構成は見つかりませんでした。',true);
    else finish(mode+'　条件達成 '+found.length+'案'+(data.smallComplete || data.boundedComplete?'':'（最適性は未確定）'));
    if (JSON.stringify(snapshot())!==JSON.stringify(request)) markStale();
  }
  function startWorker() {
    if (worker) return;
    if (location.protocol==='file:') throw Error('ファイルの直接表示では検索できません。ブラウザ版を開いてください。');
    if (typeof Worker==='undefined') throw Error('このブラウザではWorkerを使用できません。');
    const instance=new Worker(workerURL());
    worker=instance;
    instance.onmessage=e=>{if (instance===worker) onWorker(e);};
    instance.onerror=e=>{if (instance===worker) fail('検索処理を開始できませんでした。'+(e.message||'配信ファイルを確認してください。'));};
    instance.onmessageerror=()=>{if (instance===worker) fail('計算結果を受け取れませんでした。');};
    // Static scripts live in the body. Lazy catalog scripts inserted into the
    // head must not change registration order after a visit to another tab.
    instance.postMessage({id:serial,type:'init',scripts:scripts()});
  }
  function drawAdvice(a,before) {
    const k=a.key,base=stat(before,k), f=v=>format(k,v);
    const signed=(key,v)=>(v>0?'+':'')+format(key,v);
    const card=r=>{
      const move=r.gear?r.gear.length+'部位　'+r.gear.map(x=>x.slot+'　'+(x.from||'空き')+' → '+(x.to||'外す')).join(' ／ '):
        (r.remove.join(' ＋ ')||'空き枠')+' → '+(r.add.join(' ＋ ')||'外す');
      const edits=r.edits?.map(e=>e.skill+' '+fmt(e.from,1)+' → '+fmt(e.to,1)).join(' ／ ');
      if(!r.stats)return '<div class="coChange">'+esc(move)+'<div>目標の計算条件を満たさなくなります</div></div>';
      const now=stat(r.stats,k), diff=now-base;
      const pct=base && Math.abs(diff)>1e-6?'（'+(diff>0?'+':'')+(diff/Math.abs(base)*100).toFixed(2)+'%）':'';
      const side=['hp','mp','st','attack','magic','hit','avoid','ac','crit','delay','shortening','slots']
        .filter(x=>x!==k&&Number.isFinite(r.stats[x])&&Number.isFinite(before[x])&&format(x,r.stats[x])!==format(x,before[x]))
        .map(x=>label(x)+' '+signed(x,r.stats[x]-before[x]));
      return '<div class="coChange"><div><b>'+esc(move)+'</b>'+
        (edits?'<div>'+esc(edits)+'</div>':'')+
        (r.notes?.length?'<div class="coNote">'+esc(r.notes.join(' ／ '))+'</div>':'')+
        (side.length?'<div class="coNote">'+esc(side.join(' ／ '))+'</div>':'')+
        (r.invalid?'<div>必須条件または発動条件を満たしません</div>':'')+
        '</div><div class="coGain"><b>'+esc(f(now))+'</b><br>'+
        (Math.abs(diff)<1e-6?'目標値は同じ':esc(signed(k,diff)+pct))+'</div></div>';
    };
    const section=(title,rows,empty)=>'<section class="coPanel"><h3>'+title+'</h3>'+
      (rows.length?rows.map(card).join(''):'<p class="coNote">'+empty+'</p>')+'</section>';
    const none='確認した範囲では、条件を満たして第1目標が改善する案はありません。';
    const notes=[...a.diagnostics,...a.warnings];
    find('Results').innerHTML='<section class="coPanel coAdviceSummary"><h3>構成改善提案</h3><div class="coFocus"><div>現在の'+esc(label(k))+
      '　<strong>'+esc(f(base))+'</strong></div><div>素スキル '+fmt(a.total,1)+' / '+a.cap+'　Buff '+before.slots+'枠</div></div>'+
      '<p>各案は比較元からの差です。増減は合算できません。装備は部位数別、Buffの2件交換は有望な候補に絞って比較します。</p>'+
      (notes.length?'<ul>'+notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'')+'</section>'+
      section('自己Buffだけ変更',a.single,none)+section('Buffを2つ入れ替え',a.pair,none)+
      section('今のBuffを1つ外した場合',a.loss,'外せる技・魔法のBuffがありません。')+
      section('装備だけ変更（変更部位数別）',a.equipment,a.gearOff?'現在の設定では装備変更なしです。':none)+
      section('素スキルを10ポイント以内で変更',a.training,none)+
      '<section class="coPanel coNote">新しい自己Buffは現在装備での発動を確認し、発動時の魔力を自動計算します。使用中のBuffは保存時の効果量を維持します。食べ物・ペット・外部専用支援は交換しません。スキルは空きから優先し、不足分は持久力・知能・生命力・着こなし・攻撃回避・呪文抵抗力のいずれかから移します。技の習得や消耗品の所持は確認できません。<p>装備や支援をまとめて変更したい場合は、変更上限を空欄にして「構成を探す」を実行してください。</p></section>';
  }
  function run(event,advice=false) {
    event.preventDefault();
    if (busy) return;
    try {
      const s=settings();
      if ((s.objectives.includes('castEffect') || s.conditions.some(c=>c.key==='castEffect')) && !s.cast) {
        find('CastPicker').open=true;find('CastQuery').focus();
        throw Error('比較するBuffと効果を選んでください。');
      }
      const nextRequest=snapshot(s);
      if(s.objectives.includes('damage') || s.conditions.some(c=>c.key==='damage')){
        const attack=s.action||nextRequest.inputs.attackType;
        const detail=MOE_TECHNIQUE_DAMAGE.skillEligibility(attack,nextRequest.state.skillSim.skills);
        if(detail.error&&!s.skillBudget)throw Error(detail.error);
      }
      request=nextRequest;
      found=[];upgrades=[];active=0;current=null;currentElements=null;
      find('Coverage').hidden=true;
      find('Stale').hidden=true;find('Status').classList.remove('coError');
      text('Diagnostics',advice?'第1目標で比較します。探索は最大30秒＋準備時間です。':'条件を満たした案は探索中にも表示します。');
      text('Status',ready?'候補を準備中…':'計算データを読み込み中…');
      setBusy(true);
      resting();
      pending={type:'run',id:++serial,request:workerRequest(advice?{advice:true,skillBudget:false}:undefined)};
      startWorker();send();
      const panel=root.querySelector('.coStatusPanel'), top=panel.getBoundingClientRect().top;
      if (top<88 || top>innerHeight-140) panel.scrollIntoView({block:'start'});
    } catch(error) {fail(error.message);}
  }
  let castGeneration=0,castTimer=0,castLabel='';
  const castCache=new Map();
  function queueCastSearch() {
    clearTimeout(castTimer);
    const generation=++castGeneration;
    find('CastMatches').replaceChildren();
    if (!val('CastQuery').trim()) {text('CastHelp','名前などを入力してください。値が変わる効果だけ表示します。');return;}
    text('CastHelp','比較できる効果を確認中…');
    castTimer=setTimeout(()=>searchCast(generation),160);
  }
  async function searchCast(generation,offset=0) {
    const box=find('CastMatches'), needle=catalogNorm(val('CastQuery'));
    if (!needle || generation!==castGeneration) return;
    box.replaceChildren();text('CastHelp','比較できる効果を確認中…');
    const items=REVIEWED_BUFF_CATALOG_PHASE1.filter(r=>r.category!=='食べ物Buff' && r.wikiPlayerKey &&
      r.wikiRow?.internalId && !r.wikiRow.isAttack && r.wikiTimeStatus?.kind!=='instant' &&
      catalogNorm([r.name,r.skillLabel,r.category,r.wikiRow.info].filter(Boolean).join(' ')).includes(needle))
      .sort((a,b)=>+(catalogNorm(b.name)===needle)-+(catalogNorm(a.name)===needle) ||
        +catalogNorm(b.name).includes(needle)-+catalogNorm(a.name).includes(needle) || a.name.localeCompare(b.name,'ja'));
    const numeric=MOE_BUFF_NUMERIC_REGISTRATION, limit=12, end=Math.min(offset+limit,items.length);
    let found=0, failed=0;
    for (const rule of items.slice(offset,end)) {
      let entries=castCache.get(rule.id);
      if (!entries) {
        try {
          if (!numeric.ready(rule)) await numeric.prepare(rule);
          if (generation!==castGeneration) return;
          if (!numeric.ready(rule)) {failed++;continue;}
          entries=variableCastEffects(numeric.bindCast(rule),rule.wikiRow.internalId);
          castCache.set(rule.id,entries);
        } catch {failed++;continue;}
      }
      if (generation!==castGeneration) return;
      if (!entries.length) continue;
      found++;
      const row=document.createElement('div'), name=document.createElement('strong');
      name.textContent=rule.name+(rule.skillLabel?'　'+rule.skillLabel:'');row.append(name);
      for(const entry of entries){
        const b=document.createElement('button');b.type='button';b.dataset.castRule=rule.id;b.dataset.castEffect=entry.id;
        const label=entry.name+(entry.unit?'（'+entry.unit+'）':'');
        b.textContent=label;
        b.onclick=()=>{
          find('Cast').value='numeric:'+rule.id;find('CastMetric').value=entry.id;
          castLabel=rule.name+'・'+label;text('CastSelection','選択中：'+castLabel);
          find('CastPicker').open=false;markStale();
        };
        row.append(b);
      }
      box.append(row);
    }
    text('CastHelp',(found?found+'件のBuffで比較できます。':'この範囲に比較できる効果はありません。')+
      (items.length?'（検索候補 '+(offset+1)+'～'+end+' / '+items.length+'件を確認）':'')+
      (failed?' 一部のデータを読み込めませんでした。':''));
    for (const [next,label] of [[offset-limit,'前へ'],[offset+limit,'次へ']]){
      if(next<0||next>=items.length)continue;
      const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>searchCast(++castGeneration,next);box.append(b);
    }
  }

  function init() {
    const template=find('Template');
    root.append(template.content.cloneNode(true));
    for(const role of ['Own','External']){
      const host=find('CastElements'+role);
      const fields=Object.entries(MOE_EQUIPMENT_BUFF_NUMERICS.elementNames).map(([id,name])=>
        '<label>'+esc(name)+'（%）<input type="number" id="coCastElement'+role+id+'" data-cast-element="'+id+'" min="-100" max="1000" step="any" inputmode="decimal" placeholder="'+(role==='Own'?'自動':'0')+'"></label>').join('');
      host.insertAdjacentHTML('beforeend','<div class="coElementGrid">'+fields+'</div>');
    }
    initialized=true;
    find('Primary').innerHTML=metricOptions(true);
    find('Action').insertAdjacentHTML('beforeend',MOE_TECHNIQUE_DAMAGE.selectionRecords.filter(t=>t.calculationSupported!==false).map(t=>opt(t.key,MOE_TECHNIQUE_DAMAGE.optionLabel(t))).join(''));
    for (const id of ['Secondary','Third']) {
      find(id).innerHTML=opt('','指定なし')+metricOptions(true);
      find(id).value='';
    }
    find('Weapon').insertAdjacentHTML('beforeend',OPTIMIZER_MAIN_WEAPON_SKILLS.map(n=>opt(n,n)).join(''));
    find('MotionProfile').innerHTML=opt('fastest','装備込みで自動比較')+opt('auto','変身・モーション変更なし')+
      ATTACK_DPS_GEAR_PROVIDERS.map(p=>opt(p.profile,p.name+'を常時装備')).join('');
    find('MotionCategory').insertAdjacentHTML('beforeend',Object.entries(ATTACK_DPS_WEAPON_CATEGORIES)
      .filter(([key])=>key!=='15').map(([key,name])=>opt(key,name)).join(''));
    for (const key of ['Pets','Food','Tech']) find(key).insertAdjacentHTML('beforeend',
      opt('registered','登録済みのみ')+opt('current','現在ONを固定')+opt('none','使わない'));
    find('Enhancement').innerHTML=Array.from({length:8},(_,i)=>opt(i,i?'＋'+i:'なし')).join('');
    find('MithrilElement').innerHTML=opt('0','なし')+Object.entries(MOE_EQUIPMENT_BUFF_NUMERICS.elementNames)
      .flatMap(([id,name])=>Array.from({length:5},(_,i)=>opt(Number(id)*10+i+1,name+' +'+(i+1)+'（+'+2*(i+1)+'%）'))).join('');
    find('CastQuery').oninput=queueCastSearch;
    find('Form').onsubmit=run;
    find('Advice').onclick=e=>run(e,true);
    find('TimePresets').onclick=e=>{
      const seconds=e.target.dataset.seconds;
      if(!seconds)return;
      find('BattleSeconds').value=seconds;
      markStale();refreshControls();
    };
    find('Source').onchange=switchSource;
    find('File').onchange=()=>{const file=find('File').files[0];if (file) importBuild(file);};
    find('Read').onclick=()=>importBuild();
    find('Find').oninput=()=>findCandidates();
    find('Form').addEventListener('input',event=>{if (event.target!==find('Find')) {markStale();refreshControls();}});
    find('Form').addEventListener('change',refreshControls);
    find('Add').onclick=()=>addCondition();
    for(const role of ['Own','External']) find('AddSkillProfile'+role).onclick=()=>addSkillProfile(role);
    find('Stop').onclick=()=>{
      clearWorker();
      text('Inventory','次の検索時にカタログを再読み込みします。');
      finish(found.length?'探索を停止しました。途中の参考結果です。':'探索を停止しました。');
    };
    root.querySelectorAll('[data-quick]').forEach(button=>button.onclick=()=>{
      const k=button.dataset.quick;
      const existing=[...find('Conditions').children].find(row=>row.children[0].value===k);
      if (existing) {existing.children[2].focus();return;}
      addCondition(k,k==='delay'?'lte':'gte',{hp:400,hit:160,delay:-60,crit:100,shortening:20}[k]);
    });
    find('Results').onclick=event=>{
      const b=event.target.closest('button');if (!b) return;
      if (b.id==='coDownload') return save();
      if (b.dataset.index!=null) {active=Number(b.dataset.index);drawResult();return;}
      if (b.dataset.kind && !busy) {
        const e=found[active][b.dataset.kind][Number(b.dataset.place)];
        const key=e.id?'item:'+e.id:e.key;
        selectPolicy(b.classList.contains('coPin'),e.key,e.row?.name || e.rows[0].name,key);
      }
    };
    refreshControls();
  }
  function show() {
    if (!initialized) init();
    displayProfile();
    refreshControls();
    if (!found.length && !busy && !find('Results').querySelector('.coAdviceSummary')) resting();
    if (!busy && request && JSON.stringify(request)!==JSON.stringify(snapshot())) markStale();
    if (!worker && !request) {
      try { startWorker(); } catch(error) { fail(error.message); }
    }
  }
  document.addEventListener('moe:main-tab-activated',event=>{if (event.detail?.id==='catalogOptimizer') show();});
  if (location.hash==='#catalogOptimizer' && root.closest('[data-tab-panel="catalogOptimizer"]')) activateMainTab('catalogOptimizer');
  else if (root.closest('[data-tab-panel="catalogOptimizer"]')?.hidden===false) show();
})(globalThis);
