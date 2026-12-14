var busy = false;
function readFaces(callback) {
  var done = false, subscription;
  var timer = setTimeout(function () { finish("Locker timed out. Try again."); }, 6500);
  function finish(error, faces, plugin) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (subscription) subscription.unsubscribe();
    callback(error, faces, plugin);
  }
  function field(p) {
    return p && ((p.shortText || p.longText || {}).text || p.value || p);
  }
  try {
    subscription = Pebble.subscribeToSource({
      category:"watch", item:"app", limit:200,
      onData:function (data) {
        var faces = [];
        data.instances.forEach(function (item) {
          var props = item.properties || {};
          if (field(props.type) === "watchface" && item.instanceId)
            faces.push({id:item.instanceId, name:field(props.name) || item.instanceId});
        });
        finish(faces.length ? null : "No watchfaces found", faces, data.pluginUuid);
      },
      onError:function () { finish("Allow ReadApps in Pebble."); }
    });
  } catch (e) { finish("Update Pebble to 2.0 and enable plugins."); }
}

function rotation(faces) {
  var saved = JSON.parse(localStorage.getItem("order") || "null");
  if (!saved) return faces;
  return saved.map(function (id) {
    return faces.filter(function (f) { return f.id === id; })[0];
  }).filter(Boolean);
}

function launch(plugin, id) {
  return Pebble.invokeAction({plugin:plugin, action:"launch_app",
    args:{item:"app",instanceId:id,uuid:id}});
}

function flip(step) {
  if (busy) return;
  busy = true;
  function fail(text) {
    busy = false;
    Pebble.sendAppMessage({Status:text});
  }
  readFaces(function (error, faces, plugin) {
    if (error) return fail(error);
    var list = rotation(faces);
    if (!list.length) return fail("Update your Face Flip selection.");
    var last = localStorage.getItem("last");
    var index = list.map(function (f) { return f.id; }).indexOf(last);
    if (index < 0 && step < 0) index = 0;
    var id = list[(index + step + list.length) % list.length].id;
    // A successful switch can terminate PKJS before the promise resolves.
    localStorage.setItem("last", id);
    function rollback() {
      if (last) localStorage.setItem("last", last);
      else localStorage.removeItem("last");
      fail("Launch failed. Check LaunchApps access.");
    }
    try {
      launch(plugin,id).then(function (reply) {
          if (!reply || !reply.ok) return rollback();
          busy = false;
        }, rollback);
    } catch (e) { rollback(); }
  });
}

// The on-watch picker keeps a stable list while the user navigates.
var locker = [], cursor = 0;
function browse(step, toggle) {
  function display() {
    var face = locker[cursor];
    var ids = rotation(locker).map(function (f) { return f.id; });
    var index = ids.indexOf(face.id);
    if (toggle) {
      if (index !== -1 && ids.length === 1) {
        Pebble.sendAppMessage({Status:"Keep at least one face. Pick another first."});
        return;
      }
      if (index === -1) ids.push(face.id);
      else ids.splice(index,1);
      localStorage.setItem("order",JSON.stringify(ids));
    }
    Pebble.sendAppMessage({
      Entry:(cursor+1)+" / "+locker.length+"\n"+face.name.slice(0,32),
      Included:ids.indexOf(face.id) !== -1 ? 1 : 0
    });
  }
  if (!locker.length) {
    return readFaces(function (error, faces) {
      if (error) return Pebble.sendAppMessage({Status:error});
      locker=faces;
      toggle=false;
      display();
    });
  }
  cursor=(cursor+step+locker.length)%locker.length;
  display();
}

Pebble.addEventListener("appmessage",function (e) {
  if (e.payload.Toggle) return browse(0,true);
  if (typeof e.payload.Browse === "number") return browse(e.payload.Browse,false);
  var step = e.payload.Direction;
  if (step === 1 || step === -1) flip(step);
});
Pebble.addEventListener("ready",function () {
  Pebble.sendAppMessage({Ready:1});
});
Pebble.addEventListener("configmessage",function (e) {
  var request = e.message || e.data || e.payload || e;
  if (request.type === "save" && (request.order === null ||
      (Array.isArray(request.order) && request.order.length))) {
    localStorage.setItem("order", JSON.stringify(request.order));
    return e.respond({saved:true});
  }
  readFaces(function (error, faces, plugin) {
    if (error) return e.respond({error:error});
    if (request.type === "preview") {
      if (!faces.some(function (f) { return f.id === request.id; }))
        return e.respond({error:"Face no longer installed."});
      function failed() { e.respond({error:"Check LaunchApps access and watch connection."}); }
      try {
        launch(plugin,request.id).then(function (reply) {
          if (reply && reply.ok) e.respond({shown:true});
          else failed();
        },failed);
      } catch (err) { failed(); }
      return;
    }
    e.respond({faces:faces, selected:rotation(faces), auto:!JSON.parse(localStorage.getItem("order") || "null")});
  });
});
