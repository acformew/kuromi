(()=>{
'use strict';
function setupNavigation(signal) {
  const root = document.documentElement;
  const nav = document.querySelector('nav');
  const links = Array.from(nav.querySelectorAll('a'));
  const sections = Array.from(document.querySelectorAll('.view'));
  const pageTitle = document.title;
  let active, onChange = () => {};

  function position() {
    const label = active.querySelector('span').getBoundingClientRect();
    nav.style.setProperty('--x', (label.left - nav.getBoundingClientRect().left) + 'px');
    nav.style.setProperty('--length', label.width + 'px');
  }
  function update(event) {
    const link = links.find(a => a.hash === location.hash) || links[0];
    const page = link.hash.slice(1);
    root.dataset.view = page;
    for (const a of links) {
      if (a === link) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    active = link;
    for (const section of sections) {
      const current = page === section.id;
      section.classList.toggle('current',current);
      section.inert = !current;
      section.setAttribute('aria-hidden',String(!current));
      if(current) {
        section.scrollTop=0;
        if(event) section.querySelector('h1,h2').focus({preventScroll:true});
      }
    }
    position();
    document.title = page === 'home' ? pageTitle : link.textContent + ' — ' + pageTitle;
    onChange(page);
  }
  addEventListener('hashchange',update,{signal});
  addEventListener('resize',position,{signal});
  document.addEventListener('keydown',e => {
    if (e.key === 'Escape' && active !== links[0]) location.hash='home';
  }, {signal});
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(position);
    observer.observe(nav);
    signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  }
  update();
  return {position,listen(fn) {onChange=fn;}};
}

function setupCopy(signal) {
  const button = document.getElementById('copy');
  const host = document.getElementById('host');
  const feedback = document.getElementById('feedback');
  let timer, busy=false;
  function reset() {
    clearTimeout(timer);
    button.classList.remove('done');
    feedback.textContent='';
  }
  function manual() {
    const selection = getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(host);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    feedback.textContent=feedback.dataset.manual;
  }
  button.addEventListener('click',async ()=>{
    if (busy) return;
    busy=true;
    button.setAttribute('aria-busy','true');
    reset();
    try {
      await navigator.clipboard.writeText(host.textContent);
      button.classList.add('done');
      feedback.textContent=feedback.dataset.done;
      timer=setTimeout(reset,2200);
    } catch { manual(); }
    finally { busy=false; button.removeAttribute('aria-busy'); }
  },{signal});
  addEventListener('hashchange',reset,{signal});
  signal.addEventListener('abort',reset,{once:true});
}


// All light positions are measured in the original 1678 × 937 plate.
// Projection is recomputed only when the viewport/safe area changes.
const clamp = (lo,x,hi) => Math.min(hi,Math.max(lo,x));
function camera(stage,wall) {
  const frame = document.getElementById('frame');
  const picture = wall.parentElement;
  const width = Math.max(1,stage.clientWidth);
  const height = Math.max(1,stage.clientHeight);
  const ratio = width / height;
  const portrait = ratio <= .8;
  const cropped = wall.naturalWidth===980 && wall.naturalHeight===937;
  picture.classList.toggle('cropped',cropped);
  // A taller portrait shot leaves room below the pool of light, and keeps
  // both the candle and tree clear of the horizontal navigation.
  let x=0, y=0, sx, sy;
  if (portrait) {
    const safe = getComputedStyle(document.documentElement);
    const top = parseFloat(safe.getPropertyValue('--top')) || 0;
    const bottom = parseFloat(safe.getPropertyValue('--bottom')) || 0;
    const foot = clamp(98,height*.14,154) + bottom;
    y = clamp(26,height*.046,60) + top;
    const poolLimit=(document.getElementById('home').offsetTop-4-y)/885;
    sy = Math.max(Math.min((height-y-foot)/937,poolLimit),width/978);
    if (sy*937+y>height) y=height-sy*937;
    sx=sy;
    const anchor = clamp(.57,.663-(ratio-.46)*.26,.69);
    x=clamp(width-1320*sx,width*anchor-929*sx,-340*sx);
  } else {
    y=clamp(0,49-height*.079,28);
    sy=(height-y)/937;
    sx=Math.max(sy,width/1678);
    // Expand only the unlit sides on cinema displays.
    const extra = Math.max(0, width - 1678*sy);
    const anchor=clamp(.53,.53+(1.79-ratio)*.097,.63);
    x=(width-1678*sx)*anchor;
    if(extra>0) {
      sx=Math.min(sx,sy*1.10);
      x=(width-1678*sx)*.55;
    }
  }
  Object.assign(frame.style,{width:(1678*sx)+'px',height:(937*sy)+'px',
    top:y+'px',left:x+'px'});
  stage.classList.add('framed');
  fillSides(stage,wall,x,y,sx,width,height);
  return {width,height,portrait,x,y,sx,sy,left:-x/sx,right:(width-x)/sx};
}

// Copy only windowless wall strips on unusually wide displays. The optical
// scale of the window, ornaments and snow remains the same as on a laptop.
function fillSides(stage,wall,x,y,sx,width,height) {
  const frame = document.getElementById('frame');
  for(const side of ['left','right']) {
    const left=side==='left';
    const gap=left ? x : width-(x+1678*sx);
    let strip=stage.querySelector('.'+side);
    if(gap<=.5 || !wall.naturalWidth) {
      strip?.remove();
      continue;
    }
    if(!strip) {
      strip=document.createElement('canvas');
      strip.className=side;
      strip.style.cssText='position:absolute;top:0;height:100%;'+side+':0';
      stage.insertBefore(strip,frame);
    }
    strip.width=Math.min(900,Math.ceil(gap)+2);
    strip.height=Math.min(937,height-y);
    strip.style.top=y+'px';
    strip.style.height=(height-y)+'px';
    strip.style.width=Math.ceil(gap+2)+'px';
    const ctx=strip.getContext('2d');
    if(!ctx) continue;
    const u=wall.naturalWidth/1678;
    const w=left?182:80;
    ctx.translate(strip.width,0); ctx.scale(-1,1);
    const edge=left?0:Math.min(strip.width,Math.ceil(43*sx*strip.width/(gap+2)));
    if(edge>0) ctx.drawImage(wall,(1678-edge/sx)*u,0,edge*u/sx,wall.naturalHeight,
      strip.width-edge,0,edge,strip.height);
    if(strip.width>edge) ctx.drawImage(wall,(left?0:1510)*u,0,w*u,wall.naturalHeight,0,0,strip.width-edge,strip.height);
    const shade=ctx.createLinearGradient(0,0,strip.width,0);
    shade.addColorStop(0,left?'transparent':'#000b16aa');
    shade.addColorStop(1,left?'#000b16aa':'transparent');
    ctx.fillStyle=shade; ctx.fillRect(0,0,strip.width,strip.height);
  }
}


// Coordinates are attached to the glass, not to the viewport. Keep a few
// permanently lit beads in each strand. The original, unlit frames stay intact.
function makeLanterns() {
  const tones = {
    honey: [255,173,53], white:[255,231,143], red:[255,57,23],
    mint:[154,231,159], dark:[13,11,15]
  };
  const sprites = {};
  for(const [name,rgb] of Object.entries(tones)) {
    const lamp=document.createElement('canvas');
    lamp.width=lamp.height=64;
    const c=lamp.getContext('2d');
    if(!c) return ()=>{};
    const color=(alpha)=>'rgba('+rgb.join(',')+','+alpha+')';
    const gradient=c.createRadialGradient(32,32,0,32,32,32);
    if(name==='dark') {
      gradient.addColorStop(0,color(1));
      gradient.addColorStop(.24,color(.87));
      gradient.addColorStop(.57,color(.25));
    } else {
      gradient.addColorStop(0,'rgba(255,255,225,1)');
      gradient.addColorStop(.10,color(.97));
      gradient.addColorStop(.2,color(.57));
      gradient.addColorStop(.45,color(.27));
      gradient.addColorStop(.73,color(.07));
    }
    gradient.addColorStop(1,color(0));
    c.fillStyle=gradient;
    c.fillRect(0,0,64,64);
    sprites[name]=lamp;
  }

  const lamps=[];
  function strand(group, points, colors, radius, speed) {
    points.forEach(([x,y],i)=>{
      if((i+group*2)%7===0) return;
      lamps.push({x,y, radius:radius*(1+.16*Math.sin(i*9)), tone:colors[i%colors.length],
        phase:i*2.39+group*1.1, group, speed:speed*(1+.16*Math.sin(i*21+group))});
    });
  }
  strand(0,[[897,141],[895,148],[900,150],[892,155],[902,159],[889,163],
    [896,162],[906,165],[887,172],[894,170],[903,171],[885,181],[892,181],[899,181],
    [909,180],[902,176]],['honey','white','white'],7.8,1.3);
  strand(1,[[1384,134],[1394,141],[1402,145],[1410,148],[1433,148],[1443,144],
    [1455,139],[1463,133],[1464,148],[1455,156],[1442,161],[1433,160],
    [1412,160],[1403,161],[1396,157],[1388,153]],
    ['red','white','mint','honey','honey','red','mint','white'],10.2,1.6);
  strand(2,[[1385,366],[1396,365],[1407,365],[1384,378],[1384,390],[1384,404],
    [1384,415],[1384,427],[1384,442],[1385,454],[1402,456]],
    ['red','honey','mint','white','honey','mint'],10,1.48);
  strand(3,[[1426,362],[1436,362],[1447,362],[1457,362],[1466,365],[1466,377],
    [1466,387],[1466,400],[1466,414],[1466,427],[1466,444],[1466,454]],
    ['white','honey','red','white','honey','mint'],9.6,1.35);
  strand(4,[[1444,408],[1441,416],[1446,419],[1439,422],[1449,425],[1436,429],
    [1444,430],[1453,433],[1432,436],[1437,435],[1447,440],[1452,440],[1433,442],
    [1441,446],[1430,448],[1448,448],[1456,448]],['white','honey','honey'],7.1,1.09);

  return function illuminate(ctx,t,view) {
    function spot(tone,x,y,r,strength) {
      ctx.globalAlpha=strength;
      ctx.drawImage(sprites[tone],x-r,y-r,2*r,2*r);
    }
    const {sin}=Math;
    for(const light of lamps) {
      const {x,y,radius,phase,group,speed,tone}=light;
      if(x<view.left-14||x>view.right+14) continue;
      const p=sin(t*speed+phase)*.48 + sin(t*.92+group*1.8+phase*.14)*.3
        + sin(t*2.7+phase*.4)*.22;
      // Occlude the baked highlight locally on the low half-wave.
      if(p<0) spot('dark',x,y,radius*.78,-p*.85);
      else {
        spot(tone,x,y,radius,p*.85);
        spot(tone,x,y,radius*1.55,p*.27);
      }
    }
    const flame=.55+.19*sin(4.5*t)+.12*sin(8*t+.75)+.085*sin(13*t);
    spot('honey',970.4,176.8,18,.30*flame);
    spot('white',970.4+.22*sin(t*4.2),173.6+.45*sin(t*6.8),3.3,flame);
    spot('white',962.6,118.6,14,.18+.14*sin(t*1.8+.4));
    spot('honey',918,606,20,.17+.08*sin(.9*t+2));
    spot('honey',919,669,15,.14+.06*sin(1.1*t));
    if(view.right>1380) {
      spot('honey',1448,180,17,.19+.15*sin(t*1.5+3));
      spot('honey',1446,673,25,.085+.045*sin(t*1.3));
    }
    ctx.globalAlpha=1;
  };
}


// Two low-resolution irradiance fields in scene coordinates. The narrow
// lobe follows the shaft, the wide one is indirect light against the side
// wall. The field moves through the snow volume with depth, not with time.
function makeLightMap() {
  const stride=212, rows=119;
  const light=new Float32Array(stride*rows*2);
  const gaussian = (x,y) => Math.exp(-x*x-y*y);
  for(let j=0;j<rows;j++) {
    const y=j*8;
    const center=912-.84*(y-402);
    const spread=76+Math.max(0,y-330)*.255;
    for(let i=0;i<stride;i++) {
      const x=i*8, index=(j*stride+i)*2;
      const cone=gaussian((x-center)/spread,(y-547)/249);
      const window=gaussian((x-908)/117,(y-407)/83);
      const pool=gaussian((x-579)/219,(y-824)/78);
      const bounce=gaussian((x-506)/334,(y-577)/127);
      const edge=gaussian((x-690)/148,(y-545)/132);
      const halo=gaussian((x-920)/103,(y-150)/85)+gaussian((x-1422)/87,(y-410)/91);
      const beam=(.81*cone+.31*window)*clamp(0,(y-306)/102,1)+.33*pool;
      light[index]=beam+.46*bounce+.265*edge+.069*halo;
      light[index+1]=Math.min(1,beam*.97+.11*edge+.16*pool);
    }
  }
  return light;
}

function makeSnow() {
  const field=makeLightMap();
  const max=7600;
  let seed=1271;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const particles=[];
  // Most of the sample budget goes to the illuminated volume. A sparse
  // second domain continues across the frame. Both wrap outside the light.
  for(let i=0;i<max;i++) {
    const wide=i%15===0;
    const depth=random();
    const z=depth*depth;
    const speed=(151+z*181)*(.86+.33*random());
    const range=wide?1718:1120;
    const bottom=833+z*52+random()*11;
    const top=wide?-16:228;
    particles.push({
      left:wide?-20:-18,range,top,bottom,
      x:random()*range-18, y:top+random()*(bottom-top), z,wide,
      speed,slant:.26+.20*random(), phase:random()*6.28,
      shutter:(.015+.014*random())*speed, glitter:.26+random()*.7,
      width:z<.27?0:z<.72?1:2, offset:114*(z-.35)
    });
  }
  // Quantize stroke thickness and exposure so the entire flurry takes
  // only a few dozen paths. Reuse buffers, with no objects per particle/frame.
  const strokes=[], paths=new Float32Array(max*4), next=new Int32Array(max);
  const colors=['179,206,228','223,222,215','255,227,181'];
  const opacity=[.021,.038,.058,.084,.117,.157,.216,.29,.385,.48];
  for (const color of colors) for(const w of [.76,1.03,1.29]) {
    for(const alpha of opacity) strokes.push({head:-1,w,style:'rgba('+color+','+alpha+')'});
  }
  let density=0;
  function snow(ctx,delta,time,view,target) {
    if(!density || !delta) density=target;
    else density+=clamp(-delta*990,(target-density)*delta*2,delta*990);
    const count=Math.ceil(density);
    const {sin}=Math;
    const wind=.061*sin(time*.8)+.039*sin(time*1.34+.8)+.026*sin(time*2.2);
    const widthFactor=clamp(1,1/Math.sqrt(view.sx),1.35);
    const boost=clamp(.97,Math.sqrt(max/count),1.46);
    const left=view.left-12,right=view.right+12;
    for(let i=0;i<count;i++) {
      const p=particles[i];
      const wobble=sin(p.phase+time*(1.9+p.z)+p.y*.005);
      const slope=p.slant+wind+.133*wobble+.072*sin(time*1.41+p.x*.03+p.y*.009);
      const fall=p.speed*(1+.066*wobble)*delta;
      p.x+=slope*fall;
      p.y+=fall;
      if(p.y>p.bottom) {
        p.y-=p.bottom-p.top;
        p.x=p.left+random()*p.range;
      }
      if(p.x>p.left+p.range) p.x-=p.range;
      const x=p.x,y=p.y;
      if(x<left || x>right || x<0 || x>1676 || y<0) continue;
      const mx=clamp(0,x+p.offset,1676)*.125, my=y*.125;
      const ix=mx|0, iy=my|0, fx=mx-ix, fy=my-iy;
      const k=(iy*212+ix)*2;
      const light=(field[k]*(1-fx)+field[k+2]*fx)*(1-fy)
        +(field[k+424]*(1-fx)+field[k+426]*fx)*fy;
      const warmth=field[k+1];
      const fade=Math.min(1,(p.bottom-y)/32,(y-p.top)/86,(density-i)/128);
      const angle=.85+.15*sin(p.phase*2.3+time*(3.25+3*p.z));
      const alpha=fade*angle*p.glitter*boost*(light*(.48+p.z*.29)+(p.wide ? .06 : .006));
      if(alpha<.015) continue;
      const color=warmth>.52 ? 2 : warmth>.105 ? 1 : 0;
      const level=alpha<.036?0:alpha<.058?1:alpha<.088?2:alpha<.127?3:
        alpha<.18?4:alpha<.245?5:alpha<.33?6:alpha<.441?7:alpha<.58?8:9;
      const batch=strokes[color*30+p.width*10+level];
      const l=p.shutter*(.95+.13*wobble);
      const at=i*4;
      paths[at]=x; paths[at+1]=y;
      paths[at+2]=x-slope*l; paths[at+3]=y-l;
      next[i]=batch.head;
      batch.head=i;
    }
    ctx.lineCap='round';
    for(const stroke of strokes) {
      if(stroke.head<0) continue;
      ctx.strokeStyle=stroke.style;
      ctx.lineWidth=stroke.w*widthFactor;
      ctx.beginPath();
      for(let i=stroke.head;i>=0;i=next[i]) {
        const k=i*4;
        ctx.moveTo(paths[k],paths[k+1]);
        ctx.lineTo(paths[k+2],paths[k+3]);
      }
      ctx.stroke();
      stroke.head=-1;
    }
  }
  return snow;
}


// One animation clock for all windows and all snow planes. The large
// background photograph never passes through the render loop.
function startScene(stage,wall,signal) {
  const canvas=document.getElementById('air');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const small=matchMedia('(max-width: 700px), (pointer: coarse) and (max-width: 1080px)');
  const constrained=(navigator.hardwareConcurrency<=4 || navigator.deviceMemory<=3);
  const ceiling=constrained?1:2;
  let tier=ceiling;
  let ctx=canvas.getContext('2d',{alpha:true});
  let visible=true, frozen=false, lost=false, home=document.documentElement.dataset.view==='home';
  let cam, flakes, lights, particles;
  let handle=0, deferred=0, last=0, next=0, time=0;
  let samples=0, misses=0, elapsed=0, steady=0, slow=0;
  let targetFps;
  function fit() {
    cam=camera(stage,wall);
    const phone=small.matches || cam.portrait;
    const dpr=window.devicePixelRatio || 1;
    const cap=(phone?[.92,1.26,1.65]:[.72,.89,1.24])[tier];
    const budget=(phone?[.45,.64,1.02]:[.95,1.52,2.38])[tier]*1e6;
    const scale=Math.min(dpr===1 ? .94 : dpr,cap,Math.sqrt(budget/(cam.width*cam.height)));
    const width=Math.ceil(cam.width*scale),height=Math.ceil(cam.height*scale);
    if(canvas.width!==width) canvas.width=width;
    if(canvas.height!==height) canvas.height=height;
    particles=(phone?[1950,3350,4700]:[3000,4850,7600])[tier];
    targetFps=tier===0 || (phone && tier===1) ? 30 : 60;
    if(ctx && !lost && wall.naturalWidth) {
      flakes??=makeSnow();
      lights??=makeLanterns();
      paint(0);
    }
  }
  function paint(delta) {
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const dx=canvas.width/cam.width,dy=canvas.height/cam.height;
    ctx.setTransform(dx*cam.sx,0,0,dy*cam.sy,cam.x*dx,cam.y*dy);
    lights(ctx,time,cam);
    flakes(ctx,delta,time,cam,particles);
  }
  // Look at missed deadlines over several seconds. Dropping quality is fast,
  // recovering is deliberately slow, and the light field never re-seeds.
  function sample(ms) {
    if(!home || ms>260 || time<.85) return;
    samples++; elapsed+=ms;
    if(ms>1450/targetFps) misses++;
    if(elapsed<1800) return;
    const average=elapsed/samples;
    const struggling=average>1270/targetFps || misses/samples>.21;
    const healthy=average<1080/targetFps && misses/samples<.045;
    slow=struggling?slow+1:0;
    steady=healthy?steady+1:0;
    samples=misses=elapsed=0;
    if(slow>=2 && tier>0) {
      tier--; slow=steady=0; fit(); next=0;
    } else if(steady>=12 && tier<ceiling) {
      tier++; slow=steady=0; fit(); next=0;
    }
  }
  function schedule() {
    if(!ctx || !flakes || signal.aborted || motion.matches || document.hidden || frozen || !visible || lost) return;
    if(!home) deferred=setTimeout(()=>{handle=requestAnimationFrame(tick);},70);
    else handle=requestAnimationFrame(tick);
  }
  function tick(now) {
    if(document.hidden || frozen || !visible || lost || signal.aborted) return;
    if(now+.9 >= next) {
      const ms=last?now-last:0;
      const interval=1000/(home?targetFps:12);
      next=next && now-next<interval ? next+interval : now+interval;
      last=now;
      const delta=Math.min(home ? .052 : .12,ms*.001);
      time+=delta;
      paint(delta);
      if(ms>0) sample(ms);
    }
    schedule();
  }
  function stop() {
    cancelAnimationFrame(handle);
    clearTimeout(deferred);
    last=next=0;
  }
  function resume() {
    stop();
    schedule();
  }
  function resize() {
    stop();
    fit();
    schedule();
  }
  function view(page) {
    home=page==='home';
    samples=misses=elapsed=0;
    resume();
  }

  window.addEventListener('resize',resize,{signal});
  wall.addEventListener('load',resize,{signal});
  document.addEventListener('visibilitychange',resume,{signal});
  document.addEventListener('freeze',()=>{frozen=true; stop();},{signal});
  document.addEventListener('resume',()=>{frozen=false; resume();},{signal});
  window.addEventListener('pagehide',stop,{signal});
  window.addEventListener('pageshow',resume,{signal});
  motion.addEventListener('change',resume,{signal});
  canvas.addEventListener('contextlost',()=>{
    lost=true; stop(); canvas.hidden=true;
  },{signal});
  canvas.addEventListener('contextrestored',()=>{
    ctx=canvas.getContext('2d'); lost=false; canvas.hidden=false; resize();
  },{signal});
  let observer;
  if(window.IntersectionObserver) {
    observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      resume();
    });
    observer.observe(stage);
  }
  signal.addEventListener('abort',()=>{
    stop(); observer?.disconnect();
    canvas.width=canvas.height=0;
    ctx=lights=flakes=null;
  },{once:true});
  resize();
  return {view};
}

const root=document.documentElement;
const lifetime=new AbortController();
const signal=lifetime.signal;
const wall=document.getElementById('wall');
const stage=document.getElementById('stage');
const navigation=setupNavigation(signal);
setupCopy(signal);
const progress=document.getElementById('progress');
let prepared=0;
function ready() {
  progress.style.transform='scaleX('+(++prepared/5)+')';
}
function fallback() {
  if(wall.getAttribute('src')==='./assets/still.webp') {
    if(wall.complete && !wall.naturalWidth) wall.style.opacity='0';
    return;
  }
  for(const source of wall.parentNode.querySelectorAll('source')) source.remove();
  wall.src='./assets/still.webp';
}
wall.addEventListener('error',fallback,{signal});

async function boot() {
  const frame = () => new Promise(resolve=>requestAnimationFrame(resolve));
  let alarm;
  const load = async () => {
    if(wall.complete && !wall.naturalWidth) fallback();
    try { await wall.decode(); }
    catch {
      if(!wall.naturalWidth) {
        fallback();
        try { await wall.decode(); } catch {}
      }
    }
  };
  const decode=load().finally(ready);
  const fonts=['1em Kuromi','1em Onest'].map(f=>document.fonts.load(f).catch(()=>{}).finally(ready));
  await Promise.race([Promise.allSettled([decode,...fonts]),
    new Promise(resolve=>{alarm=setTimeout(resolve,4800);})]);
  clearTimeout(alarm);
  if (!wall.naturalWidth) {
    fallback();
    await Promise.race([wall.decode().catch(()=>{}),new Promise(resolve=>{alarm=setTimeout(resolve,520);})]);
    clearTimeout(alarm);
  }
  navigation.position();
  const scene=startScene(stage,wall,signal);
  navigation.listen(scene.view);
  ready();
  await frame();
  ready();
  await frame();
}
boot().catch(()=>{camera(stage,wall);}).finally(()=>{
  clearTimeout(window.kuromiWatch);
  root.classList.add('live');
  root.classList.remove('loading');
  performance.mark('kuromi-ready');
});
addEventListener('pagehide',e=>{
  if(!e.persisted) lifetime.abort();
},{signal});


})();
