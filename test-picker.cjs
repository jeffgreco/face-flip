// Use a tiny embedded PNG so browser tests never need personal watchfaces.
const fs = require('node:fs');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const fixture = i => '10000000-0000-4000-8000-00000000000'+i;
async function setup(page, faces) {
  const images = Object.fromEntries(faces.map(f=>[f.id,'data:image/png;base64,'+png.toString('base64')]));
  const body = fs.readFileSync('settings.html','utf8').replace(/^const images=.*;$/m,
    ()=>'const images='+JSON.stringify(images)+';');
  const url = 'https://picker.test/index.html';
  await page.route(url,route=>route.fulfill({contentType:'text/html',body}));
  await page.goto(url);
}
module.exports = {fixture,setup,png};
