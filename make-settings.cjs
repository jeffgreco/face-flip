const fs = require('node:fs');
const path = require('node:path');
const config = path.join(__dirname,'previews.local.json');
const map = fs.existsSync(config) ? JSON.parse(fs.readFileSync(config,'utf8')) : {};
for (const id of Object.keys(map)) {
  const file = path.resolve(__dirname,map[id]);
  map[id] = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
}
fs.writeFileSync(path.join(__dirname,'settings.html'),
  fs.readFileSync(path.join(__dirname,'settings.template.html'),'utf8').replace('/* images */{}',JSON.stringify(map))
    .replace('/* thumbnail code */',()=>fs.readFileSync(path.join(__dirname,'thumbnails.js'),'utf8')));
