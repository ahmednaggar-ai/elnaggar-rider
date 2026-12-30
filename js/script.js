/* ========== HERO: layout, helmet reveal, intro ========== */
(()=>{
const W=1440,H=900;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const root=document.documentElement, stage=document.getElementById('stage'), frame=document.getElementById('frame');
const $=id=>document.getElementById(id);

/* wordmark: 6 horizontal bands (for the slice-glitch reveal) */
const wm=$('wm'), WORD='ELNAGGAR', NB=6;
/* the name splits around the helmet: ELNA ends at frame x=557, GGAR starts at x=850 (widths in em at 62% stretch) */
const WM={l:'ELNA',r:'GGAR',lw:1.894,rw:2.077,x0:557,x1:850,max:255};
/* band 0 is the solid wordmark; bands 1..NB are clipped copies used only for the intro glitch, then removed */
for(let i=0;i<=NB;i++){const b=document.createElement('div');b.className='band';b.innerHTML=`<span class="wl">${WM.l}</span><i class="gap"></i><span class="wr">${WM.r}</span>`;
  if(i){const j=i-1;b.style.clipPath=`inset(${(j/NB*100).toFixed(2)}% 0 ${(100-(j+1)/NB*100).toFixed(2)}% 0)`;b.classList.add('slice')}
  wm.appendChild(b)}
const dropSlices=()=>wm.querySelectorAll('.slice').forEach(b=>b.remove());
const g1=document.createElement('div');g1.className='glass g1 rv';wm.appendChild(g1);
const g2=document.createElement('div');g2.className='glass g2 rv';g2.innerHTML='<span class="hatch"></span>';wm.appendChild(g2);

/* ---------- layout ---------- */
let L={s:1,fx:0,fy:0,mode:'l'};
function layout(){
  const vw=document.documentElement.clientWidth, vh=innerHeight, ar=vw/vh;
  let mode=ar<1.05?'p':(vh<560?'s':'l'), s, fx, fy, k, wmf=WM.max;
  root.classList.remove('mode-p','mode-s','mode-l','notags'); root.classList.add('mode-'+mode);
  if(mode==='l'){
    /* frame spans the viewport width; wide screens crop the bottom, squarer ones leave flat bg on top */
    s=vw/W; fx=0; fy=ar>W/H?0:vh-H*s; k=Math.min(vw/W,vh/H);
  }else if(mode==='s'){
    s=vh/H; fx=vw*0.64-700*s; fy=0; k=s;
    const colw=Math.max(190,Math.min(330,fx+300*s-32)); root.style.setProperty('--colw',colw+'px');
  }else{
    k=Math.min(1,vw/900); root.style.setProperty('--k',k); /* set before measuring the card and hint below */
    const card=document.querySelector('.card'), hint=document.querySelector('.hint');
    root.style.setProperty('--pcTop','64px');
    const ch=card.offsetHeight; root.style.setProperty('--phTop',(64+ch+10)+'px');
    const stackBottom=64+ch+10+hint.offsetHeight+12;
    /* crop in on the model: as large as the space under the HUD allows, head always in view */
    s=Math.min(vw/420,(vh-stackBottom)/(H-62),vw/900*1.9);
    fx=vw/2-705*s; fy=vh-H*s;
    if(vw<640) root.classList.add('notags');
  }
  if(mode!=='l'){ /* fit the wordmark inside the visible window of the frame (beside the column in short landscape) */
    const colR=mode==='s'?16+parseFloat(getComputedStyle(root).getPropertyValue('--colw')):0;
    const winL=(colR-fx)/s, winR=(vw-fx)/s, pad=16/s;
    wmf=Math.max(24,Math.min(WM.max,(WM.x0-winL-pad)/WM.lw,(winR-pad-WM.x1)/WM.rw));
    root.style.setProperty('--clx',(-fx/s)+'px'); root.style.setProperty('--crx',(winR-W)+'px');
    root.style.setProperty('--tagx',Math.max(0,(colR-fx)/s+16/s-255)+'px');
  }else{root.style.setProperty('--clx','0px');root.style.setProperty('--crx','0px');root.style.setProperty('--tagx','0px')}
  if(mode==='s' && vw<700) root.classList.add('notags');
  const wmx=WM.x0-WM.lw*wmf, wmy=262-.49*wmf; /* letters stay centred on the visor */
  L={s,fx,fy,mode};
  const st=root.style;
  st.setProperty('--s',s); st.setProperty('--k',k);
  st.setProperty('--fx',fx+'px'); st.setProperty('--fy',fy+'px');
  st.setProperty('--wmx',wmx+'px'); st.setProperty('--wmy',wmy+'px'); st.setProperty('--wmf',wmf+'px');
  const tf=Math.max(11,11/s), th=Math.max(21,22/s);
  st.setProperty('--tf',tf+'px'); st.setProperty('--th',th+'px');
  resizeGL();
}

/* ---------- WebGL unmask ---------- */
const model=$('model'), cv=$('gl'), imgA=$('imgA');
imgA.src=SRC_A;
let gl=null, prog, texA, texB, texT, uTime, ready=false, tc, tctx;
const TW=360, TH=239;   /* trail buffer, model-canvas aspect (1440x956) */
function resizeGL(){
  if(!gl) return;
  const dpr=Math.min(devicePixelRatio||1,2);
  const w=Math.min(2048,Math.round(1440*L.s*dpr)), h=Math.round(w*956/1440);
  if(cv.width!==w){cv.width=w;cv.height=h;gl.viewport(0,0,w,h);draw()}
}
function sh(type,src){const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(o);return o}
function tex(img){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if(img)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);return t}
const FS=`precision mediump float;
varying vec2 v;uniform sampler2D A,B,T;uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec4 a=texture2D(A,v),b=texture2D(B,v);
  float nz=n(v*vec2(14.,9.3)+vec2(t*.35,-t*.2))*.55+n(v*vec2(34.,22.)-t*.5)*.45;
  float tr=texture2D(T,v).r+(nz-.5)*.16;
  float m=smoothstep(.40,.47,tr);
  vec2 ex=vec2(1.6/360.,0.),ey=vec2(0.,1.6/239.);
  float grad=length(vec2(texture2D(T,v+ex).r-texture2D(T,v-ex).r,texture2D(T,v+ey).r-texture2D(T,v-ey).r));
  float edge=smoothstep(.012,.07,grad);            /* rim only where the trail changes, never a flat fill */
  float glow=edge*(1.-smoothstep(0.,.2,abs(tr-.43)));
  float line=edge*smoothstep(.405,.43,tr)*(1.-smoothstep(.43,.455,tr));
  vec4 c=mix(a,b,m);
  vec3 red=vec3(.878,.192,.247);
  c.rgb=mix(c.rgb,red,glow*.78);
  c.rgb=mix(c.rgb,vec3(1.,.86,.87),line*.9);
  c.rgb+=red*glow*glow*.25;
  gl_FragColor=vec4(c.rgb*c.a,c.a);
}`;
function initGL(ia,ib){
  try{
    gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:false});
    if(!gl) return false;
    prog=gl.createProgram();
    gl.attachShader(prog,sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}'));
    gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.activeTexture(gl.TEXTURE0);texA=tex(ia);gl.activeTexture(gl.TEXTURE1);texB=tex(ib);
    tc=document.createElement('canvas');tc.width=TW;tc.height=TH;tctx=tc.getContext('2d');tctx.fillStyle='#000';tctx.fillRect(0,0,TW,TH);
    gl.activeTexture(gl.TEXTURE2);texT=tex(tc);
    gl.uniform1i(gl.getUniformLocation(prog,'A'),0);gl.uniform1i(gl.getUniformLocation(prog,'B'),1);gl.uniform1i(gl.getUniformLocation(prog,'T'),2);
    uTime=gl.getUniformLocation(prog,'t');
    gl.clearColor(0,0,0,0);
    ready=true;resizeGL();draw();model.classList.add('gl');return true;
  }catch(e){console.warn(e);gl=null;return false}
}
function draw(){if(!ready)return;gl.uniform1f(uTime,performance.now()/1000);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}

/* trail: soft blobs along the pointer path, decaying back to the mask */
let px=null,py=null,energy=0,running=false,lastT=0;
const pts=[];
function addPoint(fxp,fyp){ /* frame coords -> trail coords */
  const x=fxp/1440*TW, y=(fyp+28)/956*TH;
  if(px!==null&&Math.hypot(x-px,y-py)>70)px=null;   /* a jump (pointer re-entering) starts a new trail */
  if(px!==null){
    const dx=x-px,dy=y-py,d=Math.hypot(dx,dy), sp=Math.min(1,d/18);
    const r=24+sp*10, steps=Math.max(1,Math.ceil(d/(r*.25)));
    for(let i=1;i<=steps;i++)pts.push([px+dx*i/steps,py+dy*i/steps,r]);
  }else pts.push([x,y,26]);
  px=x;py=y;energy=1;kick();
}
function stamp(){
  tctx.globalCompositeOperation='lighter';
  for(const [x,y,r] of pts){const g=tctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.6,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
    tctx.fillStyle=g;tctx.beginPath();tctx.arc(x,y,r,0,7);tctx.fill()}
  pts.length=0;tctx.globalCompositeOperation='source-over';
}
function kick(){if(!running&&ready){running=true;lastT=performance.now();requestAnimationFrame(loop)}}
function loop(now){
  const dt=Math.min(50,now-lastT);lastT=now;
  /* exponential decay: ~0.7s back to masked */
  tctx.fillStyle=`rgba(0,0,0,${(1-Math.pow(0.05,dt/850)).toFixed(4)})`;tctx.fillRect(0,0,TW,TH);
  stamp();
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tc);
  draw();
  energy*=Math.pow(0.05,dt/900);
  if(energy>0.004){requestAnimationFrame(loop)}else{tctx.fillStyle='#000';tctx.fillRect(0,0,TW,TH);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tc);draw();running=false;px=null}
}

/* ---------- kit pieces: hover tag + click spec ---------- */
const PIECES=[
  {id:'visor',name:'DARK VISOR',test:(x,y)=>x>544&&x<862&&y>190&&y<345&&Math.hypot((x-705)/166,(y-265)/205)<1,specs:['Dark smoked tint','Wide field of view','Closed for the ride']},
  {id:'helmet',name:'AGV PISTA',test:(x,y)=>Math.hypot((x-705)/166,(y-265)/205)<1,specs:['Full-face race helmet','Carbon-weave finish','Front air vents']},
  {id:'tee',name:'BLACK TEE',test:(x,y)=>x>655&&x<772&&y>490,specs:['Plain black','Crew neck','Worn under the open jacket']},
  {id:'jacket',name:'ALPINESTARS JACKET',test:(x,y)=>y>432&&Math.abs(x-705)<Math.min(397,110+(y-432)*1.9),specs:['White with black panels','Shoulder protectors','Zipped cuffs']}
];
const tip=$('tip'),tipName=$('tipName'),spec=$('spec');let cur=null;
function hit(cx,cy){const x=(cx-L.fx)/L.s,y=(cy-L.fy)/L.s;for(const p of PIECES)if(p.test(x,y))return p;return null}
function moveTip(cx,cy){const w=tip.offsetWidth,h=tip.offsetHeight;let x=cx+18,y=cy+16;if(x+w>innerWidth-8)x=cx-w-14;if(y+h>innerHeight-8)y=cy-h-12;tip.style.transform=`translate(${x}px,${y}px)`}
function openSpec(p,cx,cy){
  $('specT').textContent=p.name;$('specL').innerHTML=p.specs.map(s=>'<li>'+s+'</li>').join('');
  spec.classList.add('on');const w=spec.offsetWidth,h=spec.offsetHeight;
  let x=Math.min(Math.max(8,cx+20),innerWidth-w-8),y=Math.min(Math.max(8,cy-h/2),innerHeight-h-8);
  if(innerWidth<640){x=(innerWidth-w)/2;y=Math.max(8,innerHeight-h-16)}
  spec.style.left=x+'px';spec.style.top=y+'px';tip.classList.remove('on');
}
function closeSpec(){spec.classList.remove('on')}
spec.querySelector('button').addEventListener('click',e=>{e.stopPropagation();closeSpec()});
addEventListener('keydown',e=>{if(e.key==='Escape')closeSpec()});

let down=false;
stage.addEventListener('pointermove',e=>{
  const x=(e.clientX-L.fx)/L.s,y=(e.clientY-L.fy)/L.s;
  if(!reduce&&(e.pointerType==='mouse'||down))addPoint(x,y);
  if(e.pointerType==='mouse'){const p=hit(e.clientX,e.clientY);
    if(p!==cur){cur=p;if(p){tipName.textContent=p.name;tip.classList.add('on')}else tip.classList.remove('on')}
    stage.style.cursor=p?'pointer':'crosshair';if(p)moveTip(e.clientX,e.clientY)}
});
stage.addEventListener('pointerdown',e=>{down=true;if(e.pointerType!=='mouse'){px=null;addPoint((e.clientX-L.fx)/L.s,(e.clientY-L.fy)/L.s)}});
for(const t of ['pointerup','pointercancel'])addEventListener(t,()=>{down=false});
addEventListener('scroll',()=>{closeSpec();tip.classList.remove('on');cur=null},{passive:true});
stage.addEventListener('pointerleave',()=>{cur=null;tip.classList.remove('on')});
stage.addEventListener('click',e=>{if(e.target.closest('a,nav,.logo'))return;const p=hit(e.clientX,e.clientY);if(p)openSpec(p,e.clientX,e.clientY);else closeSpec()});

/* ---------- magnetic repel parallax: every layer except the model drifts away from the cursor ---------- */
/* depth = max shift in px at the frame edge (frame units for frame layers, viewport px*k for HUD) */
const PLX=[
  ['.tex',8,'k'],['#chevTR',24,'f'],['#chevL',24,'f'],['#wm',14,'f'],['.g1',9,'f'],['.g2',9,'f'],
  ['#deco',18,'f'],['#tags',20,'f'],['.card',7,'k'],['.hint',7,'k']
].map(([sel,d,u])=>({els:[...document.querySelectorAll(sel)],d,u}));
let tx=0,ty=0,cx=0,cy=0,plxRun=false,plxT=0;
function plxTarget(x,y){tx=Math.max(-1,Math.min(1,(x/innerWidth-.5)*2));ty=Math.max(-1,Math.min(1,(y/innerHeight-.5)*2));
  if(!plxRun&&!reduce){plxRun=true;plxT=performance.now();requestAnimationFrame(plxLoop)}}
function plxLoop(now){
  const dt=Math.min(64,now-plxT);plxT=now;const a=1-Math.exp(-dt/220);   /* soft follow, ~0.6 s settle */
  cx+=(tx-cx)*a;cy+=(ty-cy)*a;
  const k=parseFloat(getComputedStyle(root).getPropertyValue('--k'))||1;
  for(const L of PLX){const m=L.u==='k'?k:1;const x=(-cx*L.d*m).toFixed(2),y=(-cy*L.d*.7*m).toFixed(2);
    for(const el of L.els)el.style.translate=`${x}px ${y}px`}
  if(Math.abs(tx-cx)>.0005||Math.abs(ty-cy)>.0005)requestAnimationFrame(plxLoop);else plxRun=false;
}
stage.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||down)plxTarget(e.clientX,e.clientY)});
stage.addEventListener('pointerleave',()=>plxTarget(innerWidth/2,innerHeight/2));
addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')plxTarget(innerWidth/2,innerHeight/2)});

/* ---------- load + loader + entrance ---------- */
addEventListener('resize',layout);
layout();
function loadImg(src){return new Promise(r=>{const i=new Image();i.crossOrigin='anonymous';i.decoding='async';i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src})}
const fontsP=document.fonts?document.fonts.load('900 100px "Archivo X"').then(()=>document.fonts.load('400 40px "Silk"')).catch(()=>{}):Promise.resolve();
const imgsP=Promise.all([loadImg(SRC_A),loadImg(SRC_B)]);

const ldw=$('ldw'),ldb=$('ldb'),ld=$('ld');
const NS=10;const strips=[];
for(let i=0;i<NS;i++){const s=document.createElement('div');s.className='strip';s.style.top=(i/NS*100)+'%';s.style.height=(100/NS+.2)+'%';ld.insertBefore(s,ldw);strips.push(s)}
[...WORD].forEach((c,i)=>{const sp=document.createElement('span');sp.textContent=c;sp.dataset.c=c;if(i===0)sp.className='g';ldw.appendChild(sp)});

function finish(){root.classList.add('done');dropSlices();ld.remove()}
const failsafe=setTimeout(()=>{if(!root.classList.contains('done')){finish()}},5000);

async function run(){
  if(reduce){await fontsP;layout();finish();return}
  /* 0.00-0.40 pixel wordmark flickers in, progress line fills */
  const letters=[...ldw.children];
  letters.forEach((sp,i)=>sp.animate([{opacity:0},{opacity:1,offset:.3},{opacity:.2,offset:.5},{opacity:1}],{duration:200,delay:40+i*32,fill:'forwards',easing:'steps(4,end)'}));
  letters[0].animate([{transform:'translate(0,0)'},{transform:'translate(-6px,-4px)'},{transform:'translate(0,0)'}],{duration:120,delay:300,easing:'steps(2,end)'});
  const bar=ldb.animate([{transform:'scaleX(0)'},{transform:'scaleX(.8)'}],{duration:420,fill:'forwards',easing:'cubic-bezier(.3,.6,.3,1)'});
  const [[ia,ib]]=await Promise.all([imgsP,fontsP,new Promise(r=>setTimeout(r,420))]);
  layout();
  if(ia&&ib&&initGL(ia,ib)){}
  ldb.animate([{transform:'scaleX(.8)'},{transform:'scaleX(1)'}],{duration:90,fill:'forwards'});
  await new Promise(r=>setTimeout(r,90));
  clearTimeout(failsafe);

  /* ~0.45-0.75 slice-glitch wipe */
  ldw.animate([{opacity:1},{opacity:0}],{duration:60,fill:'forwards'});
  ldb.animate([{opacity:1},{opacity:0}],{duration:80,fill:'forwards'});
  strips.forEach((s,i)=>{const d=Math.random()*170;s.animate([{transform:'translateX(0)'},{transform:`translateX(${i%2?'':'-'}104%)`}],{duration:260,delay:d,fill:'forwards',easing:'cubic-bezier(.7,0,.3,1)'})});
  wm.querySelector('.band').animate([{opacity:0},{opacity:1}],{duration:1,delay:440,fill:'backwards'});
  wm.querySelectorAll('.slice').forEach((b,i)=>{const o=(i%2?1:-1)*(40+Math.random()*90);
    b.animate([{transform:`translateX(${o}px)`,opacity:0},{transform:`translateX(${-o*.25}px)`,opacity:1,offset:.6},{transform:'translateX(0)',opacity:1}],{duration:360,delay:60+Math.random()*20*i,fill:'backwards',easing:'steps(5,end)'})});
  setTimeout(dropSlices,520);
  model.animate([{opacity:0,filter:'brightness(1.9) contrast(.6)'},{opacity:1,filter:'brightness(1) contrast(1)'}],{duration:420,delay:120,fill:'backwards',easing:'cubic-bezier(.2,.7,.2,1)'});
  $('chevL').animate([{translate:'-420px 0'},{translate:'0 0'}],{duration:520,delay:180,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'});
  $('chevTR').animate([{translate:'420px 0'},{translate:'0 0'}],{duration:520,delay:240,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'});

  /* 0.80-1.6 HUD settles in, staggered, once */
  const order=['.logo','nav','#deco','.g1','.g2','#t1','#t2','.brk','.card','.hint'];
  let i=0;root.classList.add('done');
  order.forEach(sel=>document.querySelectorAll(sel).forEach(el=>{
    const y=el.matches('.card,.hint')?14:8;
    const kf=el.matches('nav')?[{opacity:0},{opacity:1}]:[{opacity:0,translate:`0 ${y}px`},{opacity:1,translate:'0 0'}];
    el.animate(kf,{duration:900,delay:360+i*55,fill:'backwards',easing:'cubic-bezier(.16,.84,.24,1)'});i++}));
  setTimeout(()=>ld.remove(),700);
  setTimeout(demo,1500);
}
/* one unmask sweep over the visor so the effect is discovered, skipped once the visitor moves or scrolls */
let touched=false;
for(const t of ['pointermove','pointerdown','wheel','keydown'])addEventListener(t,()=>{touched=true},{once:true,passive:true});
function demo(){
  if(!ready||touched||scrollY>40)return;
  const t0=performance.now(),D=1700;px=null;
  (function step(now){const u=Math.min(1,Math.max(0,(now-t0)/D));if(touched)return;
    addPoint(705+115*Math.sin(u*Math.PI*3),200+210*u);if(u<1)requestAnimationFrame(step)})(t0);
}
run();
})();

/* ========== PORTFOLIO SECTIONS ========== */
/* ---------- EDIT ME: your own details ---------- */
const PROFILE={
  /* fill in what you want to show; empty ones stay hidden */
  links:{Instagram:'',YouTube:'',Email:''},   /* e.g. Instagram:'https://instagram.com/yourname', Email:'mailto:you@example.com' */
  /* the Race results section appears once you add a real result, e.g. {name:'Event name',place:'Circuit',date:'2026',result:'P3'} */
  races:[],
  /* put your song at this path and it plays; until then the built-in track does. Publish only music you have the rights to */
  music:'assets/music.mp3',
  tracks:[
    {name:'Mugello',place:'Italy',km:5.245,turns:15},
    {name:'Assen',place:'Netherlands',km:4.542,turns:18},
    {name:'Phillip Island',place:'Australia',km:4.448,turns:12},
    {name:'Jerez',place:'Spain',km:4.423,turns:13},
    {name:'Lusail',place:'Qatar',km:5.380,turns:16}
  ]
};
(()=>{
const $=id=>document.getElementById(id);
const row=(ul,name,place,a,b)=>{const li=document.createElement('li'),h=document.createElement('b'),s=document.createElement('small');h.textContent=name;
  const w=document.createElement('div');s.textContent=place;w.append(h,s);li.append(w);for(const t of [a,b]){const e=document.createElement('span');e.textContent=t;li.append(e)}ul.append(li)};
PROFILE.tracks.forEach(t=>row($('trackRows'),t.name,t.place,t.km.toFixed(3)+' km',t.turns+' turns'));
PROFILE.races.forEach(r=>row($('raceRows'),r.name,r.place,r.date,r.result));
$('season').hidden=!PROFILE.races.length;
const links=Object.entries(PROFILE.links).filter(([,u])=>u);
links.forEach(([n,u])=>{const a=document.createElement('a');a.href=u;a.textContent=n;$('contactLinks').append(a)});
if(links.length)$('contactLead').textContent='Track days, sponsorships or just a good road. Get in touch.';

/* corner diagram: the dot rides the racing line to the chosen step */
const line=$('line'),dot=$('dot'),len=line.getTotalLength(),btns=[...document.querySelectorAll('#steps button')];
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;let pos=.06,goal=.06,run=false,last=0;
line.style.strokeDasharray=len;
const put=()=>{line.style.strokeDashoffset=len*(1-pos);const p=line.getPointAtLength(pos*len);dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y)};
function move(now){const dt=Math.min(50,now-last);last=now;pos+=(goal-pos)*(1-Math.exp(-dt/170));if(Math.abs(goal-pos)<.001){pos=goal;run=false}else requestAnimationFrame(move);put()}
function pick(b,t){btns.forEach(x=>x.setAttribute('aria-pressed',x===b));goal=t??+b.dataset.t;if(still){pos=goal;put()}else if(!run){run=true;last=performance.now();requestAnimationFrame(move)}}
btns.forEach(b=>{b.addEventListener('click',()=>pick(b));b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')pick(b)})});
pick(btns[0]);put();

/* ---------- scroll motion ---------- */
if(!still){
  const root=document.documentElement;
  document.querySelectorAll('#page h2').forEach(h=>{const ws=h.textContent.trim().split(/\s+/);h.textContent='';
    ws.forEach((t,i)=>{const w=document.createElement('span'),n=document.createElement('i');w.className='w';n.textContent=t;n.style.setProperty('--i',i);w.append(n);h.append(w,' ')})});
  root.classList.add('motion');
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);e.target.classList.add('in');setTimeout(()=>e.target.classList.add('set'),900)}),{rootMargin:'0px 0px -12% 0px'});
  document.querySelectorAll('#page h2,.front,.kit article,.rows li').forEach(e=>io.observe(e));
  /* ---------- bike ----------
     front: scroll pushes the camera into a headlight until its light floods the screen red
     side:  rides in, brakes to a stop, burns out on the rear wheel, launches. Blur, dive and smoke follow the real motion */
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(dt,t)=>1-Math.exp(-dt/t);
  const pinWrap=document.querySelector('.front'),pin=pinWrap.querySelector('.pin'),shot=pin.querySelector('.shot'),cam=pin.querySelector('.cam');
  const runEl=$('run'),stick=runEl.querySelector('.stick'),bike=$('bikeSide'),sheen=$('sheen'),smoke=$('smoke');
  const sx=sheen.getContext('2d'),kx=smoke.getContext('2d'),body=bike.querySelector('img');
  const LAMP=[.561,.41],HOLD=.42,BURN=.7,GO=.8;
  let fq=0,fw=0,cur=0,want=0,bx=null,v=0,dive=0,mx=0,my=0,tmx=0,tmy=0,sweep=null,on=false,bt=0,lastScroll=0,puffs=[],debt=0;

  const drawFront=()=>{const z=clamp((fq-.12)/.88),w=shot.offsetWidth,h=shot.offsetHeight,W=pin.offsetWidth,H=pin.offsetHeight;
    const lx=shot.offsetLeft-w/2+w*LAMP[0],ly=shot.offsetTop-h/2+h*LAMP[1],e=z*z*(3-2*z),dx=(W/2-lx)*e,dy=(H/2-ly)*e;
    cam.style.transform=`translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) perspective(1400px) rotateY(${(mx*5*(1-e)).toFixed(2)}deg) rotateX(${(-my*3*(1-e)).toFixed(2)}deg) scale(${(1.03+4.2*Math.pow(z,2.4)).toFixed(3)})`;
    /* the lamp glows outward, washes the screen white, then cools to the red of the next scene */
    const P=pin.style,R=Math.hypot(W,H)*1.5;P.setProperty('--lx',(lx+dx).toFixed(0)+'px');P.setProperty('--ly',(ly+dy).toFixed(0)+'px');
    P.setProperty('--glow',(R*Math.pow(clamp((z-.3)/.5),2.2)).toFixed(0)+'px');P.setProperty('--red-in',clamp((z-.76)/.2).toFixed(3));
    pin.style.setProperty('--copy',(1-clamp(z/.3)).toFixed(3))};

  const place=p=>{const far=innerWidth/2+bike.offsetWidth/2+60;
    if(p<HOLD)return -far*Math.pow(1-p/HOLD,2);if(p>GO)return far*Math.pow((p-GO)/(1-GO),2);return 0};

  /* light band over the bodywork, clipped to the bike's own shape */
  function drawSheen(pos,a){const w=sheen.width,h=sheen.height;sx.globalCompositeOperation='source-over';sx.clearRect(0,0,w,h);if(a<.01||!body.complete)return;
    const c=pos*w*1.5-w*.25,g=sx.createLinearGradient(c-w*.09,0,c+w*.09,h*.22);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,'+(.36*a).toFixed(3)+')');g.addColorStop(1,'rgba(255,255,255,0)');
    sx.fillStyle=g;sx.fillRect(0,0,w,h);sx.globalCompositeOperation='destination-in';sx.drawImage(body,0,0,w,h)}

  const puff=document.createElement('canvas');puff.width=puff.height=128;{const p=puff.getContext('2d');
    for(let i=0;i<16;i++){const A=i*2.4,d=6+i*1.9,r=16+(i*7%13),X=64+Math.cos(A)*d,Y=64+Math.sin(A)*d,g=p.createRadialGradient(X,Y,0,X,Y,r);
      g.addColorStop(0,'rgba(255,248,248,.17)');g.addColorStop(1,'rgba(255,248,248,0)');p.fillStyle=g;p.fillRect(0,0,128,128)}}
  function drawSmoke(dt,rate,x){const w=smoke.offsetWidth,h=smoke.offsetHeight;if(smoke.width!==w||smoke.height!==h){smoke.width=w;smoke.height=h}
    const bw=bike.offsetWidth,wx=w/2+x-bw/2+bw*.16,wy=bike.offsetTop+bike.offsetHeight*.98,u=bw/1000;
    debt=rate?debt+rate*dt:0;while(debt>1){debt--;if(puffs.length<150)puffs.push({x:wx+(Math.random()-.3)*40*u,y:wy-Math.random()*14*u,vx:-(60+Math.random()*620)*u,vy:-(10+Math.random()*190)*u,r:(14+Math.random()*34)*u,t:0,l:.8+Math.random()*1.5,a:Math.random()*6.3,w:(Math.random()-.5)*2.4})}
    kx.clearRect(0,0,w,h);puffs=puffs.filter(p=>(p.t+=dt)<p.l);
    for(const p of puffs){const q=p.t/p.l;p.vx*=1-1.5*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;const r=p.r*(1+q*4);kx.globalAlpha=Math.min(1,q*10)*(1-q)*.75;kx.setTransform(1,0,0,1,p.x,Math.min(p.y,wy-r*.35));kx.rotate(p.a+p.w*p.t);kx.drawImage(puff,-r,-r,r*2,r*2)}kx.setTransform(1,0,0,1,0,0);kx.globalAlpha=1}

  function ride(now){const dt=clamp(now-bt,1,50)/1000;bt=now;
    mx+=(tmx-mx)*lerp(dt,.14);my+=(tmy-my)*lerp(dt,.14);
    fq+=(fw-fq)*lerp(dt,.09);if(Math.abs(fw-fq)<.0004)fq=fw;drawFront();
    cur+=(want-cur)*lerp(dt,.16);if(Math.abs(want-cur)<.0004)cur=want;
    const x=place(cur),nv=bx===null?0:(x-bx)/dt,acc=(nv-v)/dt;bx=x;v+=(nv-v)*Math.min(1,dt*12);
    dive+=(clamp(-acc/2600,-1.6,1.6)-dive)*Math.min(1,dt*9);
    const spin=clamp(Math.abs(v)/(innerWidth*.45)),fresh=now-lastScroll<2500;
    const burn=fresh?clamp((cur-BURN)/.04)*(cur<GO+.1?1:0):0,launch=cur>GO&&v>0?clamp(1-(cur-GO)/.16):0;
    const S=stick.style,shake=burn&&cur<=GO?(Math.random()-.5)*2.4*burn:0;
    S.setProperty('--x',(x+shake).toFixed(1)+'px');S.setProperty('--spin',spin.toFixed(3));S.setProperty('--spin-r',Math.max(spin,burn).toFixed(3));S.setProperty('--dive',dive.toFixed(3)+'deg');
    S.setProperty('--mx',mx.toFixed(3));S.setProperty('--my',my.toFixed(3));
    const stopped=cur>.38&&cur<BURN+.02;if(stopped!==stick.classList.contains('stop')){stick.classList.toggle('stop',stopped);if(stopped)sweep=now+150}
    let band=(mx+1)/2,a=stopped?.8:0;if(sweep){const q=(now-sweep)/1100;if(q<0)a=0;else if(q<1){band=q;a=1}else sweep=null}
    drawSheen(band,a);drawSmoke(dt,Math.max(burn*(cur<=GO?1:0),launch)*62,x);
    if(window.rideSound){const here=cur>.03&&cur<.97?1:0;window.rideSound(spin,here*(1-clamp(Math.abs(x)/innerWidth-.3)),x/innerWidth*1.3,launch>.02?'launch':burn>.3&&cur<=GO?'burn':'coast')}
    const busy=fw!==fq||cur!==want||sweep||puffs.length||burn||Math.abs(v)>2||Math.abs(dive)>.01||Math.abs(tmx-mx)+Math.abs(tmy-my)>.004;
    if(busy)requestAnimationFrame(ride);else{on=false;v=dive=0;if(window.rideSound)window.rideSound(0,cur>.03&&cur<.97?1:0,0);S.setProperty('--spin',0);S.setProperty('--spin-r',0);S.setProperty('--dive','0deg')}}
  const wake=()=>{if(!on){on=true;bt=performance.now();requestAnimationFrame(ride)}};
  const bikeScroll=()=>{const vh=innerHeight,f=pinWrap.getBoundingClientRect(),r=runEl.getBoundingClientRect();
    const q=clamp(-f.top/(f.height-vh)),p=clamp((vh*.1-r.top)/(r.height-vh*.9));lastScroll=performance.now();
    if(q!==fw||p!==want||bx===null){fw=q;want=p;wake()}};
  addEventListener('scroll',bikeScroll,{passive:true});addEventListener('resize',()=>{bx=null;bikeScroll()});bikeScroll();
  $('bike').addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;tmx=e.clientX/innerWidth*2-1;tmy=e.clientY/innerHeight*2-1;wake()});
  $('bike').addEventListener('pointerleave',()=>{tmx=tmy=0;wake()});
  const svg=line.ownerSVGElement;let tick=false;
  const onScroll=()=>{tick=false;const vh=innerHeight;
    if(scrollY<vh*1.1)root.style.setProperty('--split',(Math.min(1,scrollY/vh)*420).toFixed(1));
    const r=svg.getBoundingClientRect();if(r.bottom<0||r.top>vh)return;
    const t=Math.max(.06,Math.min(1,(vh*.8-r.top)/(vh*.8)));
    pick(btns[t<.13?0:t<.3?1:t<.56?2:3],t)};
  addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(onScroll)}},{passive:true});
}

/* gear close-ups are cropped from the hero portrait */
const img=$('imgA'),crop=()=>document.querySelectorAll('.kit canvas').forEach(c=>{const x=c.getContext('2d');x.imageSmoothingQuality='high';x.clearRect(0,0,c.width,c.height);x.drawImage(img,...c.dataset.crop.split(' ').map(Number),0,0,c.width,c.height)});
if(img.complete&&img.naturalWidth)crop();else img.addEventListener('load',crop,{once:true});
})();
