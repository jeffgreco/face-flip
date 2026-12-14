const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {fixture,setup,png}=require('./test-picker.cjs');
const playtime='b41ae2ea-e158-4f5f-98ae-2bf919355402';
const ids=[1,2,3,4].map(n=>'00000000-0000-4000-8000-00000000000'+n);
const faces=[playtime,...ids,fixture(0)].map((id,i)=>({id,name:['Playtime','Chalk','Icon','Missing','Denied','Bundled'][i]}));
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try {
  const p=await b.newPage({viewport:{width:390,height:844}});
  const requests=[];
  p.on('pageerror',err=>console.error(err));
  p.on('console',msg=>{if(msg.type()==='error') console.error(msg.text())});
  await p.addInitScript(faces=>{
    window.Pebble={addEventListener:(n,fn)=>fn({target:'pkjs'}),sendMessage:async()=>({faces,selected:faces})};
  },faces);
  const base='https://assets.repebble.com/';
  const headers={'Access-Control-Allow-Origin':'*'};
  await p.route(/^https:/,route=>{
    const url=route.request().url();
    requests.push(url);
    if(url.includes(playtime)||url.includes('d2e8cdffa67e43a985d3ddf7')) return route.continue();
    if(url.startsWith(base)) {
      if(url.endsWith('broken.png')) return route.fulfill({status:404,headers});
      return route.fulfill({contentType:'image/png',headers,body:png});
    }
    const id=ids.find(id=>url.includes(id));
    if(!id||id===ids[3]) return route.abort();
    if(id===ids[2] || (id===ids[0] && url.endsWith('gabbro'))) return route.fulfill({status:404,headers});
    const platform=id===ids[0]?'chalk':'gabbro';
    const images={screenshot:base+(platform==='chalk'?'old.png':'broken.png'),icon:base+'icon.png'};
    return route.fulfill({headers,json:{data:[{type:'watchface',uuid:id,hardware_platforms:[{name:platform,images}]}]}});
  });
  await setup(p,[faces[5]]);
  await p.waitForFunction(()=>document.images.length===4 && [...document.images].every(i=>i.naturalWidth>0),null,{timeout:11000}).catch(async err=>{console.log(requests,await p.locator('i').allTextContents());throw err});
  assert(requests.some(u=>u.includes('/gabbro/')));
  assert(requests.includes(base+'old.png')&&requests.includes(base+'icon.png'));
  assert(!requests.some(u=>u.includes(faces[5].id)));
  assert.deepEqual(await p.locator('i').allTextContents(),['','','','MI','DE','']);
  requests.length=0;
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForFunction(()=>document.images.length===4,null,{timeout:3000});
  assert(requests.every(u=>u.includes(ids[3])));
  console.log('Passed live Playtime UUID and screenshot, Chalk, broken screenshot to icon, missing and denied, bundled bypass and offline cache.');
 } finally { await b.close() }
})();
