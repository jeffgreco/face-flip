// Runs only inside the bundled phone settings page.
const thumbs = (() => {
  const prefix = 'faceflip.thumbnail.1.';
  const day = 86400000;
  const pending = new Map(), queue = [];
  let active = 0;
  function pump() {
    while (active < 3 && queue.length) {
      active++;
      queue.shift()().finally(() => { active--; pump() });
    }
  }
  function cached(id) {
    try { return JSON.parse(localStorage.getItem(prefix+id)) } catch { return null }
  }
  function cache(id,src) {
    try {
      localStorage.setItem(prefix+id,JSON.stringify({src,until:Date.now()+(src?7:1)*day}));
    } catch { /* Private browsing and full storage still allow in-memory previews. */ }
  }
  async function listing(id,hardware) {
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),6000);
    try {
      const url='https://appstore-api.repebble.com/api/v1/apps/uuid/'+id+'?hardware='+hardware;
      const res=await fetch(url,{signal:ctrl.signal,credentials:'omit',redirect:'error'});
      if(res.status===404) return null;
      if(!res.ok) throw Error('Store unavailable');
      const body=await res.json();
      return body.data.find(a=>a.type==='watchface' && a.uuid.toLowerCase()===id);
    } finally { clearTimeout(timer) }
  }
  function resize(url) {
    return new Promise((resolve,reject)=>{
      const image=new Image();
      const timer=setTimeout(()=>{image.src='';reject()},6000);
      image.crossOrigin='anonymous';
      image.referrerPolicy='no-referrer';
      image.onerror=()=>{clearTimeout(timer);reject()};
      image.onload=()=>{
        clearTimeout(timer);
        try {
          const canvas=document.createElement('canvas');
          canvas.width=canvas.height=112;
          const ctx=canvas.getContext('2d');
          ctx.imageSmoothingQuality='high';
          ctx.drawImage(image,0,0,112,112);
          resolve(canvas.toDataURL('image/png'));
        } catch (error) { reject(error) }
      };
      image.src=url;
    });
  }
  async function lookup(id) {
    const tried=new Set(), icons=[];
    async function first(urls) {
      for(const url of urls) {
        if(typeof url!=='string'||!url.startsWith('https://assets.repebble.com/')||tried.has(url)) continue;
        tried.add(url);
        try { return await resize(url) } catch { /* try next candidate */ }
      }
    }
    let found=false;
    for(const hardware of ['gabbro','chalk']) {
      let app;
      try { app=await listing(id,hardware) }
      catch(error) {
        if(hardware==='chalk' && icons.some(Boolean)) break;
        throw error;
      }
      if(!app) continue;
      found=true;
      const platforms=app.hardware_platforms||[];
      const shots=[];
      for(const name of hardware==='gabbro'?['gabbro','chalk']:['chalk']) {
        const platform=platforms.find(p=>p.name===name);
        const art=platform && platform.images || {};
        shots.push(art.screenshot);
        for(const entry of app.screenshot_images||[]) {
          shots.push(...Object.values(entry).filter(url=>typeof url==='string'&&url.includes('/'+name+'/')));
        }
        icons.push(art.list,art.icon);
      }
      icons.push(...Object.values(app.list_image||{}));
      const src=await first(shots);
      if(src) return src;
      if(platforms.some(p=>p.name==='chalk')) break;
    }
    const src=await first(icons);
    if(!src && found && tried.size) throw Error('Images unavailable');
    return src||null;
  }
  function attach(face) {
    const id=face.id.toLowerCase();
    const node=document.createElement('i');
    node.setAttribute('aria-hidden','true');
    node.textContent=face.name.slice(0,2).toUpperCase();
    function show(src) {
      if(!src) return;
      const img=new Image();
      img.alt='';
      img.src=src;
      node.replaceChildren(img);
    }
    if(Object.prototype.hasOwnProperty.call(images,id)) { show(images[id]); return node }
    if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return node;
    const old=cached(id);
    if(old) {
      show(old.src);
      if(old.until>Date.now()) return node;
    }
    if(!pending.has(id)) {
      pending.set(id,new Promise(resolve=>{
        queue.push(async()=>{
          try {
            const src=await lookup(id);
            cache(id,src);
            resolve(src);
          } catch { resolve(null) }
        });
        pump();
      }));
    }
    pending.get(id).then(show);
    return node;
  }
  return {attach};
})();
