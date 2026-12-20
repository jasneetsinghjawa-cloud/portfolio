(function(){
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var cB=document.getElementById('spaceBack'),cF=document.getElementById('spaceFront');
var xB=cB.getContext('2d'),xF=cF.getContext('2d');
var W=0,H=0,dpr=1,isMob=false,on=true,raf=0,last=0,t=0;
var px=0,py=0,tx=0,ty=0,nx=0,ny=0,cx=0,cy=0,mx=-999,my=-999;
var liqTurb=document.getElementById('liqTurb'),liqDisp=document.getElementById('liqDisp');
var activeCard=null,liqScale=0,liqTarget=0,resizeTimer=0;
var stars=[],belt=[],passers=[],meteors=[],dust=[],sunCanvas=null,sunSize=0;

function rnd(a,b){return a+Math.random()*(b-a)}

/* Planet definitions: orbit radius factor (relative to maxDim), speed (rad/s), size, colors, features */
var planets=[
  {name:'Mercury',rf:0.12,sp:0.42,r:4.5,a0:0.8,c1:'#b8b2a8',c2:'#6e6a64',glow:'rgba(184,178,168,.18)'},
  {name:'Venus',rf:0.175,sp:0.29,r:7.5,a0:2.4,c1:'#f2d399',c2:'#b88348',glow:'rgba(242,211,153,.26)'},
  {name:'Earth',rf:0.24,sp:0.21,r:8.8,a0:4.1,c1:'#4fa3ff',c2:'#194b8c',land:'#4ea86b',moon:true,glow:'rgba(79,163,255,.35)'},
  {name:'Mars',rf:0.31,sp:0.16,r:6.6,a0:5.5,c1:'#e27b58',c2:'#8f3822',cap:'#f3ebe6',glow:'rgba(226,123,88,.28)'},
  {name:'Jupiter',rf:0.45,sp:0.095,r:18,a0:1.3,c1:'#e3c096',c2:'#9e6b43',bands:['#c98c5b','#f0dec2','#b07248'],spot:true,glow:'rgba(227,192,150,.24)'},
  {name:'Saturn',rf:0.57,sp:0.068,r:14.5,a0:3.5,c1:'#ebd5a7',c2:'#a88d59',bands:['#d6bc8b','#f3e4bf'],ring:true,glow:'rgba(235,213,167,.25)'},
  {name:'Uranus',rf:0.68,sp:0.048,r:10.5,a0:0.2,c1:'#9be2eb',c2:'#4b94a3',thinRing:true,glow:'rgba(155,226,235,.22)'},
  {name:'Neptune',rf:0.78,sp:0.036,r:10,a0:4.8,c1:'#4e7dff',c2:'#1c398f',glow:'rgba(78,125,255,.28)'}
];

function makeRock(minR,maxR,verts){
  var pts=[];
  for(var i=0;i<verts;i++){
    var ang=(i/verts)*Math.PI*2;
    var rad=rnd(minR,maxR);
    pts.push({a:ang,r:rad});
  }
  return pts;
}

function spawnPasser(initial){
  var fromLeft=Math.random()<0.5;
  var speed=rnd(38,95);
  var angle=fromLeft?rnd(-0.35,0.45):Math.PI+rnd(-0.45,0.35);
  var size=rnd(4,12);
  return {
    x:initial?rnd(0,W):(fromLeft?-40:W+40),
    y:rnd(H*0.06,H*0.94),
    vx:Math.cos(angle)*speed,
    vy:Math.sin(angle)*speed,
    rot:rnd(0,6.28),
    vr:rnd(-1.4,1.4),
    s:size,
    pts:makeRock(size*0.65,size*1.15,Math.floor(rnd(6,10))),
    col:Math.random()<0.5?'#9b948c':'#78757a',
    hi:Math.random()<0.5?'#cfc7bc':'#a6a2a8',
    alpha:rnd(0.55,0.92),
    front:Math.random()<0.25
  };
}

function spawnMeteor(){
  var x=rnd(W*0.1,W*0.95);
  var y=rnd(-20,H*0.45);
  var ang=rnd(2.2,2.75);
  var sp=rnd(420,760);
  return {x:x,y:y,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,len:rnd(55,115),life:0,max:rnd(0.55,1.05)};
}

function buildSunSprite(sr){
  var pad=Math.ceil(sr*4.6);
  var dim=pad*2;
  var sc=document.createElement('canvas');
  sc.width=dim*dpr;sc.height=dim*dpr;
  var ctx=sc.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  var corona=ctx.createRadialGradient(pad,pad,sr*0.3,pad,pad,sr*4.6);
  corona.addColorStop(0,'rgba(255,238,195,.95)');
  corona.addColorStop(0.22,'rgba(240,178,94,.48)');
  corona.addColorStop(0.55,'rgba(224,130,60,.12)');
  corona.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=corona;ctx.beginPath();ctx.arc(pad,pad,sr*4.6,0,6.283);ctx.fill();
  var core=ctx.createRadialGradient(pad-sr*0.2,pad-sr*0.2,sr*0.1,pad,pad,sr);
  core.addColorStop(0,'#fff8e7');core.addColorStop(0.75,'#f5b95b');core.addColorStop(1,'#d97a32');
  ctx.fillStyle=core;ctx.beginPath();ctx.arc(pad,pad,sr,0,6.283);ctx.fill();
  sunCanvas=sc;sunSize=dim;
}

function build(){
  isMob=W<768;
  var nStars=isMob?75:Math.max(140,Math.min(280,Math.round(W*H/5200)));
  stars=[];
  for(var i=0;i<nStars;i++){
    var tint=Math.random();
    stars.push({
      x:rnd(0,W),y:rnd(0,H),
      r:rnd(0.6,1.8),
      a:rnd(0.25,0.95),
      sp:rnd(0.8,2.8),
      ph:rnd(0,6.28),
      c:tint<0.15?'#ffd8a8':(tint<0.3?'#b8d4ff':'#f4f6fa')
    });
  }

  /* Asteroid belt between Mars (0.31) and Jupiter (0.45) */
  var nBelt=isMob?42:95;
  belt=[];
  for(var j=0;j<nBelt;j++){
    var sz=rnd(1.1,2.9);
    belt.push({
      rf:rnd(0.355,0.405),
      a:rnd(0,6.283),
      sp:rnd(0.11,0.145),
      rot:rnd(0,6.28),
      vr:rnd(-1.8,1.8),
      pts:makeRock(sz*0.7,sz*1.2,5),
      c:Math.random()<0.5?'rgba(175,165,155,.75)':'rgba(130,126,134,.65)'
    });
  }

  var nPass=isMob?6:12;
  passers=[];
  for(var k=0;k<nPass;k++) passers.push(spawnPasser(true));

  var nDust=isMob?10:22;
  dust=[];
  for(var d=0;d<nDust;d++){
    dust.push({x:rnd(0,W),y:rnd(0,H),vx:rnd(-16,16),vy:rnd(6,18),r:rnd(0.8,2.2),a:rnd(0.08,0.22)});
  }

  buildSunSprite(Math.min(34,Math.max(20,W*0.026)));
}

function size(){
  W=innerWidth;H=innerHeight;
  dpr=Math.min(window.devicePixelRatio||1,W<768?1.25:2);
  [cB,cF].forEach(function(c){c.width=W*dpr;c.height=H*dpr});
  xB.setTransform(dpr,0,0,dpr,0,0);xF.setTransform(dpr,0,0,dpr,0,0);
  build();draw(0);
}

function orbitPos(cx,cy,rx,ry,tilt,ang){
  var lx=Math.cos(ang)*rx;
  var ly=Math.sin(ang)*ry;
  var cosT=Math.cos(tilt),sinT=Math.sin(tilt);
  return {
    x:cx+lx*cosT-ly*sinT,
    y:cy+lx*sinT+ly*cosT,
    depth:Math.sin(ang) /* -1 far, +1 near */
  };
}

function drawRock(ctx,x,y,rot,pts,fill,stroke,alpha){
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(rot);
  ctx.globalAlpha=alpha;
  ctx.beginPath();
  for(var i=0;i<pts.length;i++){
    var px=Math.cos(pts[i].a)*pts[i].r;
    var py=Math.sin(pts[i].a)*pts[i].r;
    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
  }
  ctx.closePath();
  ctx.fillStyle=fill;
  ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=0.8;ctx.stroke();}
  ctx.restore();
}

function drawPlanet(ctx,p,pos,sunX,sunY,scale){
  var r=p.r*scale;
  var x=pos.x,y=pos.y;
  var sunAng=Math.atan2(sunY-y,sunX-x);

  /* Soft atmospheric glow */
  var ag=ctx.createRadialGradient(x,y,r*0.6,x,y,r*2.2);
  ag.addColorStop(0,p.glow);ag.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=ag;ctx.beginPath();ctx.arc(x,y,r*2.2,0,6.283);ctx.fill();

  /* Back half of rings (Saturn / Uranus) */
  if(p.ring||p.thinRing){
    drawRingHalf(ctx,x,y,r,p.ring,true);
  }

  /* Planet body */
  ctx.save();
  ctx.beginPath();ctx.arc(x,y,r,0,6.283);ctx.clip();

  /* Base lit-to-shadow gradient oriented toward Sun */
  var lx=x+Math.cos(sunAng)*r*0.45;
  var ly=y+Math.sin(sunAng)*r*0.45;
  var bg=ctx.createRadialGradient(lx,ly,r*0.15,x,y,r*1.15);
  bg.addColorStop(0,p.c1);bg.addColorStop(0.68,p.c2);bg.addColorStop(1,'#090b12');
  ctx.fillStyle=bg;ctx.fillRect(x-r,y-r,r*2,r*2);

  /* Planetary surface details */
  if(p.bands){
    ctx.globalAlpha=0.38;
    for(var b=0;b<p.bands.length;b++){
      var by=y-r*0.55+b*(r*0.52);
      ctx.fillStyle=p.bands[b];
      ctx.fillRect(x-r,by,r*2,r*0.24);
    }
    ctx.globalAlpha=1;
  }
  if(p.spot){
    ctx.fillStyle='rgba(196,88,58,.65)';
    ctx.beginPath();ctx.ellipse(x+r*0.26,y+r*0.22,r*0.24,r*0.14,-0.15,0,6.283);ctx.fill();
  }
  if(p.land){
    ctx.fillStyle=p.land;ctx.globalAlpha=0.72;
    ctx.beginPath();ctx.ellipse(x-r*0.25,y-r*0.18,r*0.36,r*0.24,0.4,0,6.283);ctx.fill();
    ctx.beginPath();ctx.ellipse(x+r*0.3,y+r*0.24,r*0.28,r*0.22,-0.3,0,6.283);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.35)';
    ctx.beginPath();ctx.ellipse(x+r*0.1,y-r*0.42,r*0.45,r*0.1,0.15,0,6.283);ctx.fill();
    ctx.globalAlpha=1;
  }
  if(p.cap){
    ctx.fillStyle=p.cap;ctx.globalAlpha=0.8;
    ctx.beginPath();ctx.ellipse(x,y-r*0.86,r*0.38,r*0.14,0,0,6.283);ctx.fill();
    ctx.globalAlpha=1;
  }

  /* Crescent night shadow away from Sun */
  var sx=x-Math.cos(sunAng)*r*0.55;
  var sy=y-Math.sin(sunAng)*r*0.55;
  var sh=ctx.createRadialGradient(x+Math.cos(sunAng)*r*0.45,y+Math.sin(sunAng)*r*0.45,r*0.35,sx,sy,r*1.35);
  sh.addColorStop(0,'rgba(4,5,10,0)');sh.addColorStop(1,'rgba(4,5,10,.82)');
  ctx.fillStyle=sh;ctx.fillRect(x-r,y-r,r*2,r*2);
  ctx.restore();

  /* Front half of rings */
  if(p.ring||p.thinRing){
    drawRingHalf(ctx,x,y,r,p.ring,false);
  }

  /* Earth's Moon */
  if(p.moon){
    var ma=t*1.6;
    var mx=x+Math.cos(ma)*(r*2.1);
    var my=y+Math.sin(ma)*(r*1.05);
    ctx.fillStyle='#d8dde6';
    ctx.beginPath();ctx.arc(mx,my,Math.max(1.8,r*0.24),0,6.283);ctx.fill();
  }
}

function drawRingHalf(ctx,x,y,r,isSaturn,back){
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(isSaturn?-0.32:1.25);
  var start=back?Math.PI:0;
  var end=back?Math.PI*2:Math.PI;
  if(isSaturn){
    ctx.strokeStyle='rgba(232,208,162,.58)';ctx.lineWidth=r*0.28;
    ctx.beginPath();ctx.ellipse(0,0,r*2.15,r*0.58,0,start,end);ctx.stroke();
    ctx.strokeStyle='rgba(196,172,130,.32)';ctx.lineWidth=r*0.14;
    ctx.beginPath();ctx.ellipse(0,0,r*2.55,r*0.68,0,start,end);ctx.stroke();
  }else{
    ctx.strokeStyle='rgba(165,230,238,.36)';ctx.lineWidth=Math.max(1.2,r*0.12);
    ctx.beginPath();ctx.ellipse(0,0,r*1.85,r*0.42,0,start,end);ctx.stroke();
  }
  ctx.restore();
}

function clamp01(v){return v<0?0:(v>1?1:v)}
function easeOutCubic(x){return 1-Math.pow(1-x,3)}
function easeOutBack(x){var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)}

function draw(dt){
  xB.clearRect(0,0,W,H);xF.clearRect(0,0,W,H);
  px+=(tx-px)*Math.min(1,dt*3);
  py+=(ty-py)*Math.min(1,dt*3);
  cx+=(nx-cx)*Math.min(1,dt*3.5);
  cy+=(ny-cy)*Math.min(1,dt*3.5);

  /* Update liquid card distortion filter */
  if(!reduce&&liqDisp&&liqTurb){
    liqScale+=(liqTarget-liqScale)*Math.min(1,dt*9);
    if(liqScale>0.12){
      var bfX=(0.015+Math.sin(t*2.4)*0.004).toFixed(4);
      var bfY=(0.024+Math.cos(t*1.9)*0.005).toFixed(4);
      liqTurb.setAttribute('baseFrequency',bfX+' '+bfY);
      liqDisp.setAttribute('scale',liqScale.toFixed(2));
    }else if(activeCard&&liqTarget===0){
      liqDisp.setAttribute('scale','0');
      activeCard.classList.remove('liq');
      activeCard=null;
    }
  }

  /* 3-second intro timeline: Sun (0-0.6s) -> Orbits (0.55-1.25s) -> Planets (1.15-1.85s) -> Asteroids (1.75-2.3s) -> Content (2.2-3.0s) */
  var it=reduce?10:t;
  var starFade=clamp01(it/0.5);
  var sunFade=clamp01(it/0.6);
  var sunScale=easeOutBack(sunFade);
  var astFade=easeOutCubic(clamp01((it-1.75)/0.55));
  var dustFade=clamp01((it-1.9)/0.5);

  /* 1. Twinkling Stars (fillRect is fast on mobile GPUs) */
  for(var i=0;i<stars.length;i++){
    var s=stars[i];
    var twk=0.55+0.45*Math.sin(t*s.sp+s.ph);
    xB.globalAlpha=s.a*twk*starFade;
    xB.fillStyle=s.c;
    var sz=s.r*1.5;
    xB.fillRect(s.x+px*0.15-sz*0.5,s.y+py*0.15-sz*0.5,sz,sz);
  }
  xB.globalAlpha=1;

  /* Occasional shooting star / meteor */
  if(on&&!reduce&&it>2.0&&Math.random()<dt*0.45&&meteors.length<2){
    meteors.push(spawnMeteor());
  }
  for(var m=meteors.length-1;m>=0;m--){
    var mt=meteors[m];
    mt.x+=mt.vx*dt;mt.y+=mt.vy*dt;mt.life+=dt;
    var prog=mt.life/mt.max;
    if(prog>=1){meteors.splice(m,1);continue;}
    var alpha=Math.sin(prog*Math.PI)*0.85;
    var mag=Math.hypot(mt.vx,mt.vy)||1;
    var dx=(mt.vx/mag)*mt.len,dy=(mt.vy/mag)*mt.len;
    var mg=xB.createLinearGradient(mt.x,mt.y,mt.x-dx,mt.y-dy);
    mg.addColorStop(0,'rgba(244,246,250,'+alpha+')');
    mg.addColorStop(1,'rgba(244,246,250,0)');
    xB.strokeStyle=mg;xB.lineWidth=1.6;xB.lineCap='round';
    xB.beginPath();xB.moveTo(mt.x,mt.y);xB.lineTo(mt.x-dx,mt.y-dy);xB.stroke();
  }

  /* 2. Solar System Geometry (capped reference CSS size so browser Cmd-/+ zoom scales background proportionally with content) */
  var refW=Math.min(W,1500);
  var refMax=Math.min(Math.max(W,H),1500);
  var sunX=W*0.5+refW*0.2+cx*48;
  var sunY=H*0.42+cy*36;
  var baseDim=refMax*0.68;
  var tilt=-0.24+cx*0.22;
  var flat=0.46+cy*0.26;

  /* Draw Orbit Paths (sweeping in 0.55s - 1.25s) */
  xB.save();
  xB.translate(sunX,sunY);
  xB.rotate(tilt);
  for(var o=0;o<planets.length;o++){
    var oProg=easeOutCubic(clamp01((it-(0.55+o*0.055))/0.35));
    if(oProg<=0)continue;
    var rx=baseDim*planets[o].rf;
    var ry=rx*flat;
    xB.strokeStyle='rgba(244,246,250,'+(0.065*oProg)+')';
    xB.lineWidth=1;
    xB.beginPath();xB.ellipse(0,0,rx,ry,0,-Math.PI/2,-Math.PI/2+6.283*oProg);xB.stroke();
  }
  xB.restore();

  /* Gather depth-sorted bodies: Sun + Planets + Belt Asteroids */
  var bodies=[];
  if(sunFade>0.001) bodies.push({type:'sun',depth:0,x:sunX,y:sunY});

  for(var pIdx=0;pIdx<planets.length;pIdx++){
    var pStart=1.15+pIdx*0.06;
    var pRaw=clamp01((it-pStart)/0.32);
    if(pRaw<=0)continue;
    var pl=planets[pIdx];
    var ang=pl.a0+t*pl.sp;
    var rx=baseDim*pl.rf;
    var pos=orbitPos(sunX,sunY,rx,rx*flat,tilt,ang);
    /* 3D depth parallax + cursor proximity magnification */
    pos.x+=pos.depth*cx*34;
    pos.y+=pos.depth*cy*24;
    var dist=Math.hypot(pos.x-mx,pos.y-my);
    var prox=dist<170?(1-dist/170):0;
    bodies.push({type:'planet',p:pl,pos:pos,depth:pos.depth,prox:prox,introScale:easeOutBack(pRaw),introAlpha:clamp01(pRaw*1.6)});
  }

  if(astFade>0.001){
    for(var bIdx=0;bIdx<belt.length;bIdx++){
      var bt=belt[bIdx];
      var bang=bt.a+t*bt.sp;
      var brx=baseDim*bt.rf;
      var bpos=orbitPos(sunX,sunY,brx,brx*flat,tilt,bang);
      bpos.x+=bpos.depth*cx*28;
      bpos.y+=bpos.depth*cy*20;
      bt.rot+=bt.vr*dt;
      bodies.push({type:'belt',bt:bt,pos:bpos,depth:bpos.depth});
    }
  }

  bodies.sort(function(a,b){return a.depth-b.depth});

  for(var iB=0;iB<bodies.length;iB++){
    var item=bodies[iB];
    if(item.type==='sun'){
      if(sunCanvas){
        var sDim=sunSize*Math.max(0.01,sunScale);
        xB.save();
        xB.globalAlpha=sunFade;
        xB.drawImage(sunCanvas,sunX-sDim*0.5,sunY-sDim*0.5,sDim,sDim);
        xB.restore();
      }
    }else if(item.type==='belt'){
      drawRock(xB,item.pos.x,item.pos.y,item.bt.rot,item.bt.pts,item.bt.c,null,(0.75+item.depth*0.2)*astFade);
    }else{
      var sc=(0.88+item.depth*0.16+item.prox*0.26)*Math.max(0.01,item.introScale);
      xB.save();
      xB.globalAlpha=item.introAlpha;
      drawPlanet(xB,item.p,item.pos,sunX,sunY,sc);
      xB.restore();
    }
  }

  /* 3. Passing Asteroids between orbits (1.75s - 2.3s fade-in) */
  if(astFade>0.001){
    for(var k=0;k<passers.length;k++){
      var ast=passers[k];
      ast.x+=ast.vx*dt;ast.y+=ast.vy*dt;ast.rot+=ast.vr*dt;
      if(ast.x<-80||ast.x>W+80||ast.y<-80||ast.y>H+80){
        passers[k]=spawnPasser(false);
        continue;
      }
      var targetCtx=ast.front?xF:xB;
      var aAlpha=(ast.front?ast.alpha*0.28:ast.alpha)*astFade;
      drawRock(targetCtx,ast.x+px*0.9,ast.y+py*0.9,ast.rot,ast.pts,ast.col,ast.hi,aAlpha);
    }
  }

  /* 4. Subtle foreground cosmic dust */
  if(dustFade>0.001){
    for(var d=0;d<dust.length;d++){
      var ds=dust[d];
      ds.x+=ds.vx*dt;ds.y+=ds.vy*dt;
      if(ds.y>H+10){ds.y=-10;ds.x=rnd(0,W)}
      if(ds.x>W+10)ds.x=-10;if(ds.x<-10)ds.x=W+10;
      xF.fillStyle='rgba(244,246,250,'+(ds.a*dustFade)+')';
      xF.beginPath();xF.arc(ds.x,ds.y,ds.r,0,6.283);xF.fill();
    }
  }
}

function loop(ts){
  if(!on)return;
  var dt=Math.min(.05,(ts-last)/1000||0);last=ts;t+=dt;draw(dt);raf=requestAnimationFrame(loop);
}
function start(){cancelAnimationFrame(raf);if(reduce){draw(0);return}last=performance.now();raf=requestAnimationFrame(loop)}
function stop(){cancelAnimationFrame(raf)}
size();start();
addEventListener('resize',function(){
  if(W&&innerWidth===W&&Math.abs(innerHeight-H)<160)return;
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(size,120);
});
addEventListener('pointermove',function(e){
  if(e.pointerType==='touch')return;
  mx=e.clientX;my=e.clientY;
  nx=mx/Math.max(1,W)-.5;
  ny=my/Math.max(1,H)-.5;
  tx=nx*36;
  ty=ny*24;
  var c=e.target.closest&&e.target.closest('.card');
  if(c){
    var r=c.getBoundingClientRect();
    c.style.setProperty('--mx',(e.clientX-r.left)+'px');
    c.style.setProperty('--my',(e.clientY-r.top)+'px');
    if(activeCard!==c){
      if(activeCard)activeCard.classList.remove('liq');
      activeCard=c;
      if(!reduce)c.classList.add('liq');
    }
    liqTarget=9;
  }else if(activeCard){
    liqTarget=0;
  }
},{passive:true});
var btn=document.getElementById('spaceBtn');
btn.addEventListener('click',function(){
  on=!on;btn.setAttribute('aria-pressed',String(on));
  btn.textContent='Space: '+(on?'on':'off');
  if(on)start();else stop();
});

document.querySelectorAll('[data-go]').forEach(function(a){a.addEventListener('click',function(e){
e.preventDefault();var id=a.getAttribute('href').slice(1);var el=document.getElementById(id);
if(el)el.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});});});

var links=document.querySelectorAll('.links a');
var secs=['about','skills','projects','beyond','contact'].map(function(id){return document.getElementById(id)});
if('IntersectionObserver' in window){
var so=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){links.forEach(function(l){l.classList.toggle('on',l.getAttribute('href')==='#'+en.target.id)})}})},{rootMargin:'-45% 0px -50% 0px'});
secs.forEach(function(s){so.observe(s)});
var ro=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){var el=en.target;var d=el.getAttribute('data-d')||0;setTimeout(function(){el.classList.add('in');setTimeout(function(){el.classList.remove('pre','in')},1300)},d);ro.unobserve(el)}})},{rootMargin:'0px 0px -8% 0px'});
document.querySelectorAll('[data-r]').forEach(function(el,i){
var r=el.getBoundingClientRect();
if(r.top>innerHeight*.92){el.setAttribute('data-d',(i%3)*110)}else{el.classList.remove('pre');return}
ro.observe(el);});
}else{document.querySelectorAll('.pre').forEach(function(el){el.classList.remove('pre')})}
})();
