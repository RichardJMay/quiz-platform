/* Stage 2 core: three levels, one myth pigeon each, reached through a gap. Runs in browser and node. */
(function(root){
const SUB=1000/120, GS=0.0007;
const WD={W:420,H:340,GY:312,SX:98,SY:236,PULL:84,K:0.16,R:9,SUB,G:GS*SUB*SUB,FA:0.002};
// wall(x-centre, base height, w, h)
const Wl=(x,base,w,h)=>({x,y:WD.GY-base-h/2,w,h});
const LEVELS=[
{name:"The shutter",myth:"Satiation is extinction",tip:"Pull the + down and left. Hold your aim and release as the shutter rises.",period:2900,shutter:true,pigeon:{x:350},walls:[Wl(292,0,14,32),Wl(292,96,14,68),Wl(348,164,126,12),Wl(404,0,14,164)]},
{name:"The pendulum",myth:"Establishing = more behavior",tip:"Aim through the gap. Release as the weight swings up and away.",period:3400,pend:{px:200,py:138,len:100,amp:.83,period:3400},pigeon:{x:350},walls:[Wl(292,0,14,34),Wl(292,86,14,48),Wl(348,134,126,12),Wl(404,0,14,134)]},
{name:"The lift",myth:"MOs only affect food and drink",tip:"Choose either window. Release just before the pigeon reaches it.",period:4600,lift:14,pigeon:{x:350},walls:[Wl(292,0,14,30),Wl(292,76,14,32),Wl(292,152,14,29),Wl(348,181,126,12),Wl(404,0,14,181)]}
];
function makeLevel(M,idx,hooks){
  hooks=hooks||{};
  const L=LEVELS[idx], E=M.Engine.create({positionIterations:10,velocityIterations:8}), w=E.world;
  E.gravity.scale=GS;
  const st={isStatic:true,friction:.6,restitution:.35};
  M.Composite.add(w,M.Bodies.rectangle(WD.W/2,WD.GY+40,WD.W*4,80,Object.assign({label:"ground"},st)));
  const walls=L.walls.map(s=>{const b=M.Bodies.rectangle(s.x,s.y,s.w,s.h,Object.assign({label:"wall"},st)); b.plugin={kind:"wall",w:s.w,h:s.h}; return b;});
  M.Composite.add(w,walls);
  const pig=M.Bodies.rectangle(L.pigeon.x,WD.GY-22-(L.lift||0),32,44,{density:.0012,friction:.8,frictionStatic:1,restitution:.2,chamfer:{radius:10},label:"pigeon"});
  pig.plugin={kind:"pigeon",hx:L.pigeon.x,hy:WD.GY-22-(L.lift||0)};
  M.Composite.add(w,pig);
  let pend=null;
  if(L.pend){ pend=M.Bodies.rectangle(L.pend.px,L.pend.py+L.pend.len,26,26,{isStatic:true,label:"weight",restitution:.4,chamfer:{radius:4}}); pend.plugin={kind:"weight"}; M.Composite.add(w,pend); }
  let moving=null;
  if(L.shutter||L.lift){
   moving=L.shutter?M.Bodies.rectangle(278,248,10,64,{...st,label:"shutter"}):M.Bodies.rectangle(349,303,88,10,{...st,label:"platform"});
   M.Composite.add(w,moving);
   if(L.lift)M.Body.setStatic(pig,true);
  }
  const cap=L.lift?M.Bodies.rectangle(349,232,88,7,{...st,label:"platform"}):null;
  if(cap)M.Composite.add(w,cap);
  const g={cap,moving,E,w,L,idx,walls,pig,pend,ball:null,left:3,phase:"aim",shot:0,flyT:0,settleT:0,hitstop:0,t:0,busted:false};
  M.Events.on(E,"collisionStart",ev=>ev.pairs.forEach(p=>{
    const a=p.bodyA,b=p.bodyB, rv=Math.hypot(a.velocity.x-b.velocity.x,a.velocity.y-b.velocity.y);
    const pt=(p.collision&&p.collision.supports&&p.collision.supports[0])||a.position;
    const hasBall=a.label==="ball"||b.label==="ball", hasPig=a.label==="pigeon"||b.label==="pigeon";
    if(hasBall&&hasPig&&!g.busted){ g.busted=true; g.when=g.flyT;if(L.lift)M.Body.setStatic(pig,false);const ball=a.label==="ball"?a:b;
      M.Body.setVelocity(pig,{x:ball.velocity.x*1.6+1.5,y:Math.min(-3,ball.velocity.y*1.2-3)}); M.Body.setAngularVelocity(pig,.25);
      if(hooks.bust) hooks.bust(pt); }
    if(rv>.8&&hooks.impact) hooks.impact(a,b,rv,{x:pt.x,y:pt.y});
  }));
  g.launch=function(px,py){
    if(g.phase!=="aim"||g.left<=0) return false;
    const b=M.Bodies.circle(px,py,WD.R,{density:.002,restitution:.55,friction:.05,frictionAir:WD.FA,label:"ball"});
    M.Composite.add(w,b); M.Body.setVelocity(b,{x:(WD.SX-px)*WD.K,y:(WD.SY-py)*WD.K});
    g.blocked=null;g.ball=b; g.left--; g.phase="fly"; g.shot++; g.flyT=0; g.settleT=0; return true;
  };
  g.step=function(){
    if(g.hitstop>0){g.hitstop--; return;}
    g.t+=SUB*E.timing.timeScale;
    if(pend){ const a=L.pend.amp*Math.sin(g.t/L.pend.period*2*Math.PI);
      M.Body.setPosition(pend,{x:L.pend.px+Math.sin(a)*L.pend.len,y:L.pend.py+Math.cos(a)*L.pend.len}); M.Body.setAngle(pend,-a); }
    if(moving&&!g.busted){
      const c=Math.cos(2*Math.PI*g.t/L.period);
      if(L.shutter){
        const ms=g.t%L.period;
        // Closed 1100 ms, rise 700 ms, open 400 ms, accelerating drop 700 ms.
        const drop=ms<1100?1:ms<1800?(1+Math.cos(Math.PI*(ms-1100)/700))/2:
          ms<2200?0:((ms-2200)/700)**2;
        M.Body.setPosition(moving,{x:278,y:184+64*drop},true);
      }
      else{
       const y=298-43*(1-c);
       M.Body.setPosition(moving,{x:349,y:y+5},true);
       M.Body.setPosition(cap,{x:349,y:y-68},true);M.Body.setPosition(pig,{x:350,y:y-22},true);
      }
    }
    M.Engine.update(E,SUB);
    if(g.phase==="fly"){
      g.flyT+=SUB;
      const b=g.ball, gone=!b||b.position.x>WD.W+30||b.position.x<-40||b.position.y>WD.H+40;
      const still=b&&b.speed<.06;
      g.settleT=(gone||still)?g.settleT+SUB:0;
      if(g.busted&&g.flyT>300){ if(g.flyT-g.when>1420) end(); }
      else if(!g.busted&&(gone||g.settleT>130||g.flyT>2200||(b.position.x<270&&b.velocity.x<0&&g.flyT>610)||(b.position.y>297&&b.position.x<276&&g.flyT>890&&Math.abs(b.velocity.y)<2))) end();
    }
  };
  function end(){ if(g.ball){M.Composite.remove(w,g.ball); g.ball=null;}
    g.phase=g.busted?"clear":(g.left>0?"aim":"over"); if(hooks.settled) hooks.settled(g); }
  return g;
}
function preview(px,py,n){
  const r=SUB/(1000/60), fa=WD.FA*r; let x=px,y=py,vx=(WD.SX-px)*WD.K*r,vy=(WD.SY-py)*WD.K*r; const out=[];
  for(let i=0;i<n*7;i++){vx*=1-fa; vy=vy*(1-fa)+WD.G; x+=vx; y+=vy; if(i%7===6) out.push({x,y});}
  return out;
}
root.Sling2={WD,LEVELS,makeLevel,preview};
if(typeof module!=="undefined") module.exports=root.Sling2;
})(typeof window!=="undefined"?window:globalThis);

;
{
const {tokens,truths,myths,bank,bonus}=JSON.parse(document.getElementById("game-data").textContent);
const {WD,LEVELS,makeLevel,preview}=Sling2, M=Matter;
const INK="#141414", Y="#f5c842", PAPER="#fafaf7";
const $=s=>document.querySelector(s);
const cv=$("#cv"), ctx=cv.getContext("2d"), wrap=$("#wrap");
const pigImg=new Image(); pigImg.src=PIGEON;
let S=1,dpr=1,g=null,idx=0,drag=null,fx=[],pops=[],shake=0,slowT=0,acc=0,lastT=0,bg=null,ended=false,bustAt=0;
let marks=[],finished=false;const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;let stars=[0,0,0];


/* sound */
let ac=null,muted=false,po=null,pg=null;
function audio(){ if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}} if(ac&&ac.state==="suspended") ac.resume(); }
function tone(f,d,type,vol,f2,delay){ if(muted||!ac) return; const t=ac.currentTime+(delay||0), o=ac.createOscillator(), v=ac.createGain();
  o.type=type||"triangle"; o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+d);
  v.gain.setValueAtTime(0.0001,t); v.gain.exponentialRampToValueAtTime(vol||.12,t+.01); v.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(v).connect(ac.destination); o.start(t); o.stop(t+d+.05); }
function noise(d,vol,hp,lp){ if(muted||!ac) return; const n=ac.createBufferSource(), b=ac.createBuffer(1,Math.ceil(ac.sampleRate*d),ac.sampleRate), c=b.getChannelData(0);
  for(let i=0;i<c.length;i++) c[i]=(Math.random()*2-1)*Math.pow(1-i/c.length,2);
  const h=ac.createBiquadFilter(); h.type="highpass"; h.frequency.value=hp||600; const l=ac.createBiquadFilter(); l.type="lowpass"; l.frequency.value=lp||9000;
  const v=ac.createGain(); v.gain.value=vol||.15; n.buffer=b; n.connect(h).connect(l).connect(v).connect(ac.destination); n.start(); }
function coo(){ if(muted||!ac) return; [0,.22].forEach((d,k)=>{ const t=ac.currentTime+d, o=ac.createOscillator(), v=ac.createGain(), lfo=ac.createOscillator(), lg=ac.createGain();
  o.type="sine"; o.frequency.setValueAtTime(k?300:360,t); o.frequency.exponentialRampToValueAtTime(k?230:270,t+.25);
  lfo.frequency.value=28; lg.gain.value=18; lfo.connect(lg).connect(o.frequency);
  v.gain.setValueAtTime(.0001,t); v.gain.exponentialRampToValueAtTime(.05,t+.03); v.gain.exponentialRampToValueAtTime(.0001,t+.28);
  o.connect(v).connect(ac.destination); o.start(t); lfo.start(t); o.stop(t+.3); lfo.stop(t+.3); }); }
function pullStart(){ if(muted||!ac) return; po=ac.createOscillator(); pg=ac.createGain(); po.type="sine"; po.frequency.value=160; pg.gain.value=.0001; po.connect(pg).connect(ac.destination); po.start(); }
function pullSet(t){ if(po){ po.frequency.setTargetAtTime(160+420*t*t,ac.currentTime,.03); pg.gain.setTargetAtTime(.006+.012*t,ac.currentTime,.05);} }
function pullStop(){ if(po){ try{pg.gain.setTargetAtTime(.0001,ac.currentTime,.02); po.stop(ac.currentTime+.12);}catch(e){} po=null; } }
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};

/* layout */
function resize(){ const w=Math.min(wrap.clientWidth||350,620); S=w/WD.W; dpr=Math.min(3,Math.max(2,window.devicePixelRatio||1));
  cv.style.width=w+"px"; cv.style.height=WD.H*S+"px"; cv.width=Math.round(w*dpr); cv.height=Math.round(WD.H*S*dpr); if(g) drawBg(); }
addEventListener("resize",resize);

/* hand-drawn static scene, drawn once per level */
function drawBg(){
  bg=document.createElement("canvas"); bg.width=cv.width; bg.height=cv.height;
  const c=bg.getContext("2d"); c.setTransform(dpr*S,0,0,dpr*S,0,0); const rc=rough.canvas(bg); const o=(x)=>Object.assign({stroke:INK,strokeWidth:1.6,roughness:1.1,seed:7},x);
  c.fillStyle=PAPER; c.fillRect(0,0,WD.W,WD.H);
  // sun with rays, like the lever light on the landing page
  rc.circle(63,59,30,o({fill:Y,fillStyle:"solid",seed:3}));
  for(let k=0;k<8;k++){const a=k*Math.PI/4, r1=22, r2=31; rc.line(63+Math.cos(a)*r1,59+Math.sin(a)*r1,63+Math.cos(a)*r2,59+Math.sin(a)*r2,o({seed:20+k,strokeWidth:2}));}
  // clouds
  [[140,64,.85]].forEach(([x,y,s],k)=>rc.path(`M${x} ${y} q${8*s} ${-16*s} ${24*s} ${-8*s} q${10*s} ${-14*s} ${28*s} ${-2*s} q${16*s} ${-2*s} ${12*s} ${12*s} z`,o({seed:40+k,strokeWidth:1.3,roughness:1.4})));
  // ground and grass
  rc.line(-10,WD.GY,WD.W+10,WD.GY,o({strokeWidth:2.4,seed:9}));
  for(let x=14;x<WD.W;x+=23+((x*7)%13)){ rc.line(x,WD.GY,x-3,WD.GY-7,o({seed:x,strokeWidth:1.1})); rc.line(x+4,WD.GY,x+6,WD.GY-6,o({seed:x+1,strokeWidth:1.1})); }
  rc.line(30,WD.GY+12,90,WD.GY+12,o({seed:61,strokeWidth:1.2})); rc.line(250,WD.GY+14,320,WD.GY+14,o({seed:62,strokeWidth:1.2}));
  // walls
  g.walls.forEach((b,k)=>{ const p=b.plugin; rc.rectangle(b.position.x-p.w/2,b.position.y-p.h/2,p.w,p.h,o({fill:"#d8d3c6",fillStyle:"hachure",hachureGap:4,hachureAngle:-41+k*7,fillWeight:1,seed:80+k,strokeWidth:2})); });
  if(g.L.lift)for(let x of [313,386])rc.line(x,133,x,310,o({stroke:"#bcb8ab",strokeWidth:1,seed:x}));
  // pendulum pivot
  if(g.L.pend){ const P=g.L.pend; rc.line(P.px-18,P.py,P.px+18,P.py,o({strokeWidth:2.4,seed:91})); for(let k=0;k<4;k++) rc.line(P.px-15+k*10,P.py,P.px-21+k*10,P.py-7,o({seed:95+k,strokeWidth:1.1})); }
  // sling post (back)
  rc.line(WD.SX,WD.GY,WD.SX,WD.SY+14,o({strokeWidth:5,stroke:"#6b4a2b",seed:71,roughness:.6}));
  rc.line(WD.SX,WD.SY+14,WD.SX+12,WD.SY-10,o({strokeWidth:5,stroke:"#6b4a2b",seed:72,roughness:.6}));
}
function slingFront(){ const rc=rough.canvas(cv); rc.line(WD.SX,WD.SY+14,WD.SX-12,WD.SY-10,{stroke:"#6b4a2b",strokeWidth:5,roughness:.6,seed:73}); }

/* level control */
function start(i){window.scrollTo(0,0);active=null;
  $("#wrap").hidden=false;marks=[];finished=false;pullStop();$("#tip").hidden=false;idx=i; ended=false; fx=[]; pops=[]; slowT=0; drag=null; bustAt=0; $("#card").hidden=true;
  g=makeLevel(M,i,{
    impact(a,b,rv,pt){
      const ball=a.label==="ball"||b.label==="ball", other=a.label==="ball"?b:a;
      if(ball&&["shutter","weight","platform"].includes(other.label))g.blocked=other.label;
      if(ball&&other.label==="wall"&&!g.busted&&!marks.some(q=>q.shot===g.shot))marks.push({...pt,shot:g.shot}); if(ball&&rv>2.2&&!g.busted&&!reduced){ g.hitstop=Math.min(6,Math.round(rv)); shake=Math.min(6,rv*.9); }
      if(rv>1.4){ dust(pt.x,pt.y,Math.min(8,rv*1.4));
        if(other.label==="wall"||["weight","shutter","platform"].includes(other.label)) tone(120+Math.random()*40,.08,"triangle",Math.min(.2,rv*.04),70);
        else if(other.label==="ground") tone(90,.06,"sine",Math.min(.12,rv*.03),60); }
    },
    bust(pt){
      g.when=g.flyT;bustAt=performance.now(); g.hitstop=reduced?0:8; shake=reduced?0:4; buzz([20,40,30]);
      noise(.18,.038,750,4100);coo();[293.66,440,659.25].forEach((f,i)=>tone(f,.8,"sine",.063,0,.08+i*.14));
      if(!reduced)
      for(let k=0;k<18;k++) fx.push({t:"feather",x:pt.x,y:pt.y,vx:(Math.random()-.3)*4,vy:-Math.random()*4-1,r:Math.random()*6,vr:(Math.random()-.5)*.2,l:1+Math.random()*.6});
      for(let k=0;k<10;k++){const a=k/10*Math.PI*2; fx.push({t:"ray",x:pt.x,y:pt.y,a,d:6,l:1});}
      pops.push({x:pt.x,y:pt.y-34,txt:"BUSTED!",l:1});
      if(!reduced){g.E.timing.timeScale=.4;slowT=820;}
    },
    settled(){ hud(); if(g.phase==="clear"||g.phase==="over") card(); }
  });
  for(let k=0;k<60;k++) g.step();
  resize(); hud();
}

function hud(){
 const earned=Math.floor((tokens+2-idx)/3);
 $("#title").textContent=g.L.name;
 $("#pips").innerHTML=LEVELS.map((L,k)=>`<button aria-label="Play ${L.name}" aria-pressed="${k===idx}" class="pip ${stars[k]?"done":""} ${k===idx?"cur":""}">${k+1}</button>`).join("");
 [...$("#pips").children].forEach((b,i)=>b.onclick=()=>start(i));
 $("#balls").innerHTML=[0,1,2].map(k=>`<i class="${k<3-g.left?"":k<earned?"on":"practice"}"></i>`).join("");
 $("#balls").setAttribute("aria-label",g.left+" shots remaining");
 $("#count").textContent="Myth "+(idx+1)+" of 3";
 cv.setAttribute("aria-label",g.L.name+". Myth: "+g.L.myth+". "+g.left+" shots remaining.");
 $("#tip").textContent=g.phase==="fly"?"":g.shot?({shutter:"The shutter caught it. Try releasing a little earlier as it opens.",weight:"The weight caught it. Keep your aim and try a different moment.",platform:"You caught the lift. Wait until the pigeon is approaching your window."}[g.blocked]||g.L.tip):g.L.tip;
}
function card(){
 if(ended||finished)return;ended=true;
 const hit=g.busted,n=hit?g.left+1:0;
 stars[idx]=Math.max(stars[idx],n);
 $("#tip").hidden=true;const c=$("#card");c.hidden=false;
 c.innerHTML=`<h2>${hit?"Myth busted":"Out of shots"} <span class="stars">${[1,2,3].map(i=>'<span class="'+(i<=n?'on':'')+'" style="animation-delay:'+i*.1+'s">★</span>').join('')}</span></h2><p>${hit?truths[idx]:"Try again or move on. You can review every myth at the end."}</p><div class="row"><button class="btn alt" id="again">${hit?"Replay":"Try again"}</button><button class="btn" id="next">${idx===2?"Review myths":"Next myth →"}</button></div>`;
 c.scrollIntoView?.({block:"nearest"});
 $("#again").onclick=()=>start(idx);$("#next").onclick=()=>idx===2?review():start(idx+1);
}
$("#skip").onclick=()=>{$("details").open=false;review()};function review(){window.scrollTo(0,0);active=null;
 finished=true;drag=null;pullStop();$("#tip").hidden=true;
 $("#wrap").hidden=true;$("#title").textContent="Myth review";$("#card").hidden=false;
 $("#count").textContent="Best • "+stars.reduce((a,b)=>a+b,0)+" / 9 stars";$("#balls").innerHTML="";
 $("#card").innerHTML=LEVELS.map((L,i)=>`<p><b>Myth ${i+1} · ${L.myth}</b></p><p>${truths[i]}</p>`).join("")+'<button class="btn" id="restart">Play from the start</button>';
 $("#restart").onclick=()=>start(0);
}

function dust(x,y,n){ for(let k=0;k<n;k++) fx.push({t:"dust",x,y,vx:(Math.random()-.5)*2.4,vy:-Math.random()*1.8,r:1.5+Math.random()*2.5,l:1}); }

/* input */
let active=null;
function position(e){
 const r=cv.getBoundingClientRect();
 return {x:(e.clientX-r.left)*WD.W/r.width,y:(e.clientY-r.top)*WD.H/r.height};
}
function grab(e,id){
 if(active||finished||!g||g.phase!=="aim"||!g.left)return false;
 const p=position(e);
 if(Math.hypot(p.x-WD.SX,p.y-WD.SY)>76)return false;
 active={id,...p};drag={x:WD.SX,y:WD.SY,t:0};
 try{audio();pullStart()}catch{}
 return true;
}
function pull(e){
 if(!active)return;
 const p=position(e),dx=p.x-active.x,dy=p.y-active.y,d=Math.hypot(dx,dy),r=Math.min(1,WD.PULL/(d||1));
 drag={x:WD.SX+dx*r,y:WD.SY+dy*r,t:Math.min(1,d/WD.PULL)};
 pullSet(drag.t);
}
function shoot(){
 active=null;const shot=drag;drag=null;pullStop();
 if(shot&&shot.t>.12&&g.launch(shot.x,shot.y)){
 hud();try{noise(.1,.036,1500);tone(380,.1,"triangle",.035,140)}catch{}
 }
}
function cancel(){active=null;drag=null;pullStop()}
function stop(e){if(e.cancelable)e.preventDefault()}
cv.addEventListener('touchstart',e=>{
 if(active){stop(e);return}
 const t=e.changedTouches[0];if(t&&grab(t,'t'+t.identifier))stop(e);
},{passive:false});
for(const type of ['touchmove','touchend','touchcancel'])window.addEventListener(type,e=>{
 if(!active)return;
 const t=Array.from(e.changedTouches).find(t=>'t'+t.identifier===active.id);
 if(!t)return;
 stop(e);
 if(type==='touchcancel'){cancel();return}
 pull(t);if(type==='touchend')shoot();
},{passive:false,capture:true});
cv.onpointerdown=e=>{
 if(e.pointerType==='touch'||e.button!==0)return;
 if(grab(e,e.pointerId)){stop(e);try{cv.setPointerCapture(e.pointerId)}catch{}}
};
window.addEventListener('pointermove',e=>{if(active?.id===e.pointerId)pull(e)});
window.addEventListener('pointerup',e=>{if(active?.id===e.pointerId){pull(e);shoot()}});
window.addEventListener('pointercancel',e=>{if(active?.id===e.pointerId)cancel()});
window.addEventListener('blur',cancel);
cv.oncontextmenu=e=>e.preventDefault();
$("#snd").onclick=()=>{muted=!muted;$("#snd").textContent=muted?"Sound off":"Sound on";$("#snd").setAttribute("aria-pressed",String(!muted));if(muted)pullStop()};
let angle=25,power=60;
cv.onkeydown=e=>{
 if(finished||g.phase!=="aim"||!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," ","Enter","Escape"].includes(e.key))return;
 e.preventDefault();audio();
 if(e.key==="Escape"){drag=null;pullStop();hud();return}
 if(e.key===" "||e.key==="Enter"){shoot();return}
 if(!drag)pullStart();
 angle=Math.max(0,Math.min(85,angle+(e.key==="ArrowUp"?1:e.key==="ArrowDown"?-1:0)));
 power=Math.max(12,Math.min(84,power+(e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0)));
 drag={x:WD.SX-power*Math.cos(angle*Math.PI/180),y:WD.SY+power*Math.sin(angle*Math.PI/180),t:power/84};pullSet(drag.t);
 $("#tip").textContent=angle+"° · "+Math.round(power/84*100)+"% power · Space to release";
};
/* drawing */
function token(x,y,a,r){ ctx.save(); ctx.translate(x,y); ctx.rotate(a||0); r=r||WD.R;
  ctx.fillStyle=Y; ctx.strokeStyle=INK; ctx.lineWidth=1.8; ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.fill(); ctx.stroke();
  ctx.fillStyle=INK; const t=r*.34, l=r*.66; ctx.fillRect(-t/2,-l,t,l*2); ctx.fillRect(-l,-t/2,l*2,t); ctx.restore(); }
function wrapLines(t,maxW){ const out=[]; let line=""; t.split(" ").forEach(w=>{const tt=line?line+" "+w:w; if(ctx.measureText(tt).width>maxW&&line){out.push(line);line=w}else line=tt}); out.push(line); return out; }
function bubble(){
  const pig=g.pig, L=g.L, top=Math.min(...g.walls.map(b=>b.position.y-b.plugin.h/2));
  const bx=Math.min(WD.W-82,Math.max(160,pig.plugin.hx-10)), by=top-53;
  ctx.font="600 14px Outfit,system-ui,sans-serif"; const lines=wrapLines(L.myth,136), h=lines.length*15+16, w=154;
  const rc=rough.canvas(cv), o={stroke:INK,strokeWidth:1.6,roughness:1,seed:300+idx,fill:"#fff",fillStyle:"solid"};
  ctx.save(); ctx.setTransform(dpr*S,0,0,dpr*S,0,0);
  rc.path(`M${bx-w/2+8} ${by-h/2} H${bx+w/2-8} Q${bx+w/2} ${by-h/2} ${bx+w/2} ${by-h/2+8} V${by+h/2-8} Q${bx+w/2} ${by+h/2} ${bx+w/2-8} ${by+h/2} H${bx+14} L${bx+4} ${by+h/2+12} L${bx+2} ${by+h/2} H${bx-w/2+8} Q${bx-w/2} ${by+h/2} ${bx-w/2} ${by+h/2-8} V${by-h/2+8} Q${bx-w/2} ${by-h/2} ${bx-w/2+8} ${by-h/2} Z`,o);
  ctx.fillStyle=INK; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font="600 14px Outfit,system-ui,sans-serif";
  lines.forEach((l,k)=>ctx.fillText(l,bx,by-(lines.length-1)*7.5+k*15));
  if(g.busted){ const p=Math.min(1,(performance.now()-bustAt)/350);
    lines.forEach((l,k)=>{ const lw=ctx.measureText(l).width, yy=by-(lines.length-1)*7.5+k*15; ctx.strokeStyle=Y; ctx.lineWidth=5; ctx.globalAlpha=.85; ctx.beginPath(); ctx.moveTo(bx-lw/2-3,yy+1); ctx.lineTo(bx-lw/2-3+(lw+6)*p,yy-1); ctx.stroke(); ctx.globalAlpha=1; });
    if(p>=1){ ctx.save(); ctx.translate(bx+w/2-26,by-h/2-2); ctx.rotate(-.18); ctx.fillStyle=INK; ctx.fillRect(-34,-10,68,20); ctx.fillStyle=Y; ctx.font="800 12px Outfit,sans-serif"; ctx.fillText("BUSTED",0,1); ctx.restore(); } }
  ctx.restore();
}
function draw(){
  ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
  const sx=shake>.3?(Math.random()-.5)*shake*dpr*S:0, sy=shake>.3?(Math.random()-.5)*shake*dpr*S:0;
  ctx.setTransform(1,0,0,1,sx,sy); if(bg) ctx.drawImage(bg,0,0);
  ctx.setTransform(dpr*S,0,0,dpr*S,sx,sy);
  // pendulum
  if(g.pend){ const P=g.L.pend, b=g.pend, rc=rough.canvas(cv);
    ctx.strokeStyle=INK; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(P.px,P.py); ctx.lineTo(b.position.x,b.position.y); ctx.stroke();
    ctx.save(); ctx.translate(b.position.x,b.position.y); ctx.rotate(b.angle); ctx.fillStyle=INK; ctx.beginPath(); ctx.roundRect(-13,-13,26,26,4); ctx.fill();
    ctx.strokeStyle=Y; ctx.lineWidth=2; ctx.strokeRect(-7,-7,14,14); ctx.restore(); }
  if(g.moving){
    const {x,y}=g.moving.position;
    ctx.save();ctx.translate(x,y);ctx.strokeStyle=INK;ctx.lineWidth=1.6;
    if(g.L.shutter){
      ctx.fillStyle=PAPER;ctx.fillRect(-5,-32,10,64);ctx.strokeRect(-5,-32,10,64);
      ctx.beginPath();for(let j=-28;j<28;j+=6){ctx.moveTo(-4,j);ctx.lineTo(4,j+3)}ctx.stroke();
      ctx.fillStyle=Y;ctx.fillRect(-7,27,14,5);ctx.strokeRect(-7,27,14,5);
    }else{
      ctx.fillStyle=INK;ctx.fillRect(-44,-76.5,88,7);ctx.fillRect(-44,-5,88,10);ctx.fillStyle=Y;ctx.fillRect(-41,-2,82,3);
    }
    ctx.restore();
  }
  for(const q of marks){ctx.save();ctx.translate(q.x,q.y);ctx.strokeStyle="#514839";ctx.lineWidth=1.45;ctx.beginPath();ctx.moveTo(-3,-3);ctx.lineTo(3,3);ctx.moveTo(3,-3);ctx.lineTo(-3,3);ctx.stroke();ctx.restore()}
  // pigeon
  const p=g.pig; if(pigImg.complete){ ctx.save(); ctx.translate(p.position.x,p.position.y); ctx.rotate(p.angle);
    const s=64, bob=g.busted||reduced?0:Math.sin(performance.now()/380)*1.2; if(!g.busted&&!reduced) ctx.scale(1,1+Math.sin(performance.now()/380)*.012);
    if(drag&&!reduced)ctx.rotate(-.045*drag.t);ctx.drawImage(pigImg,-s/2-3,23-s+bob*.3,s,s); ctx.restore(); }
  // band back, sling, ball
  const fy=WD.SY-10, lx=WD.SX-12, rx=WD.SX+12, t=drag?drag.t:0, band=t>.85?"#b5321f":INK;
  if(drag){ ctx.strokeStyle=band; ctx.lineCap="round"; ctx.lineWidth=4.5-2.5*t; ctx.beginPath(); ctx.moveTo(rx,fy); ctx.lineTo(drag.x,drag.y); ctx.stroke(); }
  if(drag&&drag.t>.12){ preview(drag.x,drag.y,7).forEach((q,k)=>{ ctx.globalAlpha=.6*(1-k/7); ctx.fillStyle=INK; ctx.beginPath(); ctx.arc(q.x,q.y,2.6-k*.2,0,7); ctx.fill(); }); ctx.globalAlpha=1; }
  if(drag){ const j=!reduced&&t>.97?(Math.random()-.5)*1.4:0; token(drag.x+j,drag.y+j,0); }
  else if(g.phase==="aim"&&g.left>0){ ctx.strokeStyle=INK; ctx.lineWidth=4; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(lx,fy); ctx.quadraticCurveTo(WD.SX,fy+5,rx,fy); ctx.stroke(); token(WD.SX,WD.SY,0,11); }
  if(g.ball) token(g.ball.position.x,g.ball.position.y,g.ball.angle);
  if(drag){ ctx.strokeStyle=band; ctx.lineWidth=4.5-2.5*t; ctx.beginPath(); ctx.moveTo(lx,fy); ctx.lineTo(drag.x,drag.y); ctx.stroke(); }
  ctx.save(); ctx.setTransform(dpr*S,0,0,dpr*S,sx,sy); slingFront(); ctx.restore();
  // effects
  fx.forEach(f=>{ ctx.globalAlpha=Math.max(0,Math.min(1,f.l));
    if(f.t==="dust"){ ctx.fillStyle="rgba(20,20,20,.35)"; ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,7); ctx.fill(); }
    else if(f.t==="ray"){ ctx.strokeStyle=Y; ctx.lineWidth=3; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(f.x+Math.cos(f.a)*f.d,f.y+Math.sin(f.a)*f.d); ctx.lineTo(f.x+Math.cos(f.a)*(f.d+12),f.y+Math.sin(f.a)*(f.d+12)); ctx.stroke(); }
    else { ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.r); ctx.strokeStyle="#7d8088"; ctx.fillStyle="#c9ccd3"; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(0,-7); ctx.quadraticCurveTo(5,0,0,7); ctx.quadraticCurveTo(-3,0,0,-7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(0,9); ctx.stroke(); ctx.restore(); } });
  ctx.globalAlpha=1;
  if(g.busted||(!drag&&g.phase!=="fly"))bubble();
  pops.forEach(q=>{ ctx.globalAlpha=Math.min(1,q.l*2); const s=1+(q.l>.8?(q.l-.8)*2.5:0); ctx.save(); ctx.translate(q.x,q.y); ctx.scale(s,s); ctx.rotate(-.08);
    ctx.font="900 24px Outfit,sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=6; ctx.strokeStyle=PAPER; ctx.strokeText(q.txt,0,0); ctx.fillStyle=INK; ctx.fillText(q.txt,0,0); ctx.restore(); });
  ctx.globalAlpha=1;
}
function loop(ts){
  const dt=Math.min(50,ts-(lastT||ts)); lastT=ts; acc+=dt;
  while(acc>=WD.SUB){ if(!finished) g.step(); acc-=WD.SUB; }
  if(slowT>0){ slowT-=dt; if(slowT<=0) g.E.timing.timeScale=1; }
  shake*=.85;
  fx.forEach(f=>{ if(f.t==="ray"){f.d+=1.6; f.l-=.05;} else if(f.t==="feather"){f.x+=f.vx; f.y+=f.vy; f.vy=Math.min(f.vy+.06,.9); f.vx*=.97; f.x+=Math.sin(f.l*9)*.5; f.r+=f.vr; f.l-=.008;} else {f.x+=f.vx; f.y+=f.vy; f.r+=.08; f.l-=.04;} });
  fx=fx.filter(f=>f.l>0); pops.forEach(q=>{q.y-=.35; q.l-=.012;}); pops=pops.filter(q=>q.l>0);
  draw(); requestAnimationFrame(loop);
}
resize(); start(0);$("#loading").remove();document.fonts.ready.then(drawBg); requestAnimationFrame(loop);

}
