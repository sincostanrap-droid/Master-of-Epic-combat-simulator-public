// Resolve bundled scripts and numeric pages relative to the Pages application.
'use strict';
self.window = self;
const appRoot = new URL('../../',self.location.href);
const fetchPage = self.fetch.bind(self);
self.fetch = (input,options) => fetchPage(typeof input==='string'?new URL(input,appRoot):input,options);
let initialized = false;
function loadRuntime(scripts) {
  // Use the same ordered, versioned calculation scripts as the application.
  // Only bundled, same-directory JS modules are accepted, never a remote URL.
  const base = appRoot;
  const modules = [];
  for (const src of scripts) {
    const url = new URL(src, base);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) continue;
    const path = url.pathname.slice(base.pathname.length);
    if (/^src\/(?:(?:data\/(?:manual|generated|reference)|calc|domain)\/[\w.-]+|data\/skillSimKnowledge|ui\/(?:attackTechniqueControls|combatConditionInputs)|main)\.js$/.test(path)) {
      modules.push(url.href);
    }
  }
  importScripts(...new Set(modules));
  importScripts(...CATALOG_SCRIPT_URLS.map(path=>new URL(path,appRoot).href));
  importScripts(...['core','catalogCandidates','catalogProposals','catalogSearch']
    .map(name=>'./'+name+'.js?v=20261225-skillbudget1'));
  MOECatalogCandidates.initialize();
  initialized = true;
}

self.onmessage = async ({data}) => {
  const {id, type} = data;
  const send = (type, payload) => self.postMessage({id, type, ...payload});
  try {
    if (type === 'init') {
      if (!initialized) loadRuntime(data.scripts);
      let indexed=false;
      try {
        const response=await fetch('src/data/generated/catalogOptimizerHints.json?v=20261225-movement1');
        indexed=response.ok && MOECatalogCandidates.useIndex(await response.json());
      } catch { /* The live catalog can always regenerate the hints. */ }
      send('ready', {...MOECatalogCandidates.inventory(),indexed,example:MOECatalogCandidates.exampleEquipment()});
      return;
    }
    if (type==='choices' && initialized) {
      send('choices',{choices:MOECatalogCandidates.choices()});
      return;
    }
    if (type !== 'run' || !initialized) throw Error('検索の初期化が完了していません。');
    const result = await MOECatalogSearch.search(data.request, progress => send('progress', progress));
    send('result', result);
  } catch (error) {
    send('error', {message:error.message || String(error),initialized});
  }
};
