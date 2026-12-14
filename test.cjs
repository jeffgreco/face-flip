// Exercise the bundled companion in a simulated Pebble phone runtime.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const storage = new Map(), handlers = {}, launches = [], messages = [];
let ids = ['A','B','C'], ok = true;
const Pebble = {
  addEventListener(name, handler) { handlers[name] = handler; },
  sendAppMessage(msg) { messages.push(msg); },
  subscribeToSource(req) {
    assert.equal(req.category, 'watch');
    assert.equal(req.item, 'app');
    const instances = ['App', ...ids].map(instanceId=>({instanceId, properties:{
      type:{shortText:{text:instanceId==='App'?'watchapp':'watchface'}},
      name:{shortText:{text:instanceId}}
    }}));
    queueMicrotask(()=>req.onData({instances,pluginUuid:'watch-state'}));
    return {unsubscribe(){}};
  },
  async invokeAction(req) {
    assert.equal(req.plugin, 'watch-state');
    assert.equal(req.action,'launch_app');
    assert.equal(req.args.uuid, req.args.instanceId);
    launches.push(req.args.uuid);
    return {ok};
  }
};
vm.runInNewContext(fs.readFileSync('build/pebble-js-app.js','utf8'),{
  Pebble,clearTimeout,setTimeout,localStorage:{
    getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)
  }
});
function config(message) {
  return new Promise(respond=>handlers.configmessage({message,respond}));
}
async function press(Direction,expected) {
  const before=launches.length;
  handlers.appmessage({payload:{Direction}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(launches.slice(before), expected?[expected]:[]);
}
(async()=>{
  handlers.ready();
  assert.equal(messages.pop().Ready,1);
  assert.equal((await config({type:'load'})).faces.length,3);
  async function browse(payload) {
    handlers.appmessage({payload});
    await new Promise(resolve=>setImmediate(resolve));
    return messages.pop();
  }
  assert.equal((await browse({Browse:0})).Entry,'1 / 3\nA');
  assert.equal((await browse({Toggle:1})).Included,0);
  assert.equal((await browse({Browse:-1})).Entry,'3 / 3\nC');
  assert.equal((await browse({Toggle:1})).Included,0);
  await browse({Browse:-1});
  assert.match((await browse({Toggle:1})).Status,/Keep/);
  assert.equal((await config({type:'preview',id:'A'})).shown,true);
  assert.equal((await config({type:'load'})).selected.length,1);
  assert.match((await config({type:'preview',id:'App'})).error,/installed/);
  assert.deepEqual(launches,['A']);
  await config({type:'save',order:null});
  await press(-1,'C'); await press(1,'A'); await press(1,'B'); await press(-1,'A');
  assert.equal((await config({type:'save',order:['C','A']})).saved,true);
  await press(1,'C');
  ok=false; await press(1,'A');
  assert.match(messages.pop().Status,/failed/);
  ok=true; await press(1,'A');
  ids=['B']; await press(-1,null);
  assert.match(messages.pop().Status,/selection/);
  await config({type:'save',order:null});
  await press(1,'B');
  ids=[]; await press(1,null);
  assert.match(messages.pop().Status,/No watchfaces/);
  console.log('Passed locker filtering, wraparound, both directions, order, removal, reset, empty locker and launch rollback');
})();
