(function(root){'use strict';
 const data={
  "date": "2026-12-08",
  "equipment": [
    {
      "catalogId": "official-weapon-23563",
      "id": "official-weapon-23563",
      "officialId": 23563,
      "category": "weapon",
      "categoryLabel": "武器",
      "name": "フォトン ブレード",
      "info": "染色可能。12月8日配布のユニーク ウェポン カタログに掲載。鍛冶90で作成。",
      "slot": "武器: 右手",
      "equip": "右手 1HAND",
      "equipGender": "",
      "equipRace": "",
      "itemType": "",
      "requiredSkill": "刀剣",
      "needLevel": 91,
      "armorClass": 0,
      "weight": 3.5,
      "canMithrilEnhance": true,
      "weaponDamage": 68,
      "weaponAttackInterval": 280,
      "weaponRange": 4.8,
      "weaponType": "刀剣",
      "weaponHand": "1HAND",
      "requirements": [
        {
          "name": "刀剣",
          "required": 91
        }
      ],
      "weaponReq": [
        {
          "name": "刀剣",
          "required": 91
        }
      ],
      "technicId": 0,
      "addStatuses": [
        {
          "statusId": "",
          "name": "命中",
          "normalizedName": "命中",
          "statKey": "extraHit",
          "statLabel": "命中",
          "value": 5,
          "mapped": true,
          "ignored": false
        }
      ],
      "addStatusText": "",
      "unmappedAddStatuses": [],
      "extraStats": {
        "extraHit": 5
      },
      "buffRefs": [],
      "equipBuff": null,
      "source": "reviewed-20261208",
      "sourceUrl": "https://moepic.com/top/news_detail.php?hidden_key=25460454e28dddeb8b4cb6917ab7023a1e2447778495e5e7e4a7a4796b87037417a8e4870606dc7b7aac682cf0a324a162",
      "sourceSheetUrl": "",
      "fetchedAt": "",
      "updatedAt": "",
      "verified": true
    }
  ],
  "mithrilWeaponIds": [
    23563
  ],
  "buffs": [],
  "records": [],
  "rules": {}
};
 root.MOE_CATALOG_UPDATE_20261211=data;
 if(Array.isArray(root.MOE_EQUIPMENT_CATALOG_GENERATED)){
  const ids=new Set(data.equipment.map(item=>item.catalogId));
  root.MOE_EQUIPMENT_CATALOG_GENERATED=root.MOE_EQUIPMENT_CATALOG_GENERATED.filter(item=>!ids.has(item.catalogId)).concat(data.equipment);
 }
 for(const key of ['MOE_EQUIPMENT_CATALOG_META','MOE_BUFF_CATALOG_META'])if(root[key])root[key]={...root[key],gameUpdateDate:data.date,...(Array.isArray(root.MOE_EQUIPMENT_CATALOG_GENERATED)?{equipmentCount:root.MOE_EQUIPMENT_CATALOG_GENERATED.length}:{})};
 if(typeof module!=='undefined'&&module.exports)module.exports=data;
})(globalThis);
