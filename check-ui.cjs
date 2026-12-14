const {chromium}=require('playwright');
const {fixture,setup}=require('./test-picker.cjs');
const assert=require('node:assert/strict');
const faces=Array.from({length:6},(_,i)=>({id:fixture(i),name:'Face '+(i+1)}));
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
  const page=await b.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(faces=>{
    window.Pebble={
      addEventListener:(n,fn)=>fn({target:'pkjs'}),
      sendMessage:async(t,m)=>{
        if(m.type==='preview')return {shown:true};
        if(m.type==='save'){window.saved=m.order;return {saved:true}}
        return {faces,selected:faces.slice(0,4),auto:false};
      }
    };
  },faces);
  await setup(page,faces);
  await page.waitForSelector('img');
  assert.equal(await page.evaluate(()=>Array.from(document.images).filter(i=>i.naturalWidth>0).length),6);
  await page.screenshot({path:'picker.png',fullPage:true});
  await page.click('#none');
  assert(await page.isDisabled('#save'));
  await page.locator('img').first().click();
  await page.locator('.show').nth(1).click();
  assert.equal(await page.locator('output').textContent(),'1 of 6');
  await page.locator('input').nth(1).check();
  await page.click('[aria-label="Move Face 2 up"]');
  await page.click('#save');
  assert.deepEqual(await page.evaluate(()=>window.saved),[faces[1].id,faces[0].id]);
  await page.setViewportSize({width:320,height:650});
  assert.equal(await page.evaluate(()=>document.body.scrollWidth<=320),true);
  console.log('All previews loaded. Toggling, showing, reordering and saving passed.');
 }finally{await b.close()}
})();
