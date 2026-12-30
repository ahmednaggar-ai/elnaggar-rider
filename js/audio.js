/* ========== SOUND ==========
   Nothing plays until the visitor presses the button.
   Music: the file named in PROFILE.music (script.js). If it is empty or missing, an original slowed funk loop made here plays instead.
   Engine: follows the bike section through window.rideSound(speed, volume, pan, mode). */
(()=>{
const btn=document.getElementById('sound');
const AC=window.AudioContext||window.webkitAudioContext;
if(!btn||!AC)return;
const RATE=32000,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
let ctx,music,engine,file,on=false,last=[0,0,0,'coast'];

/* ---------- built-in track: slowed funk, F minor, 104 bpm ---------- */
const BEAT=60/104,BARS=8,LOOP=BARS*4*BEAT,TAIL=1.8;
const curve=k=>{const c=new Float32Array(2048);for(let i=0;i<2048;i++)c[i]=Math.tanh(k*(i/1023.5-1))/Math.tanh(k);return c};
const noiseBuf=(c,s=1)=>{const b=c.createBuffer(1,c.sampleRate*s,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b};
const room=(c,s,k)=>{const b=c.createBuffer(2,c.sampleRate*s,c.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let y=0;for(let i=0;i<d.length;i++){y+=((Math.random()*2-1)-y)*.45;d[i]=y*Math.pow(1-i/d.length,k)}}const v=c.createConvolver();v.buffer=b;return v};
async function compose(rate=RATE){
  const c=new OfflineAudioContext(2,Math.ceil((LOOP+TAIL)*rate),rate),nz=noiseBuf(c),S=BEAT/4;
  const G=(v,to)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g};
  const out=G(.8,c.destination),tape=c.createBiquadFilter(),glue=c.createDynamicsCompressor(),bite=c.createWaveShaper();
  tape.type='lowpass';tape.frequency.value=9500;glue.threshold.value=-12;glue.ratio.value=6;glue.attack.value=.003;glue.release.value=.12;bite.curve=curve(1.7);
  glue.connect(bite).connect(tape).connect(out);
  const pump=G(1,glue),hall=room(c,.9,3),send=G(.32,hall);hall.connect(pump);
  const sub=c.createWaveShaper();sub.curve=curve(4);const subLp=c.createBiquadFilter();subLp.type='lowpass';subLp.frequency.value=900;sub.connect(subLp).connect(G(.5,pump));
  const bell=c.createBiquadFilter();bell.type='bandpass';bell.frequency.value=1500;bell.Q.value=.6;const bd=c.createWaveShaper();bd.curve=curve(3);const bg=G(.5,pump);bell.connect(bd).connect(bg);bd.connect(send);
  const osc=(type,f,t,len,vol,to,f2)=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+Math.min(len,.12));g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(to);o.start(t);o.stop(t+len+.02)};
  const hit=(t,len,vol,type,f,to=glue)=>{const s=c.createBufferSource(),q=c.createBiquadFilter(),g=c.createGain();s.buffer=nz;s.loop=true;q.type=type;q.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(q).connect(g).connect(to);s.start(t,Math.random()*.6);s.stop(t+len+.02)};
  const F=349.23,note=n=>F*Math.pow(2,n/12),roots=[43.65,43.65,51.91,38.89,43.65,43.65,34.65,38.89];
  const riffs=[[[0,0],[3,0],[6,7],[8,5],[11,3],[14,0]],[[0,0],[3,0],[6,3],[8,5],[10,3],[12,-2],[14,-4]]];
  const play=bar=>{const T=bar*4*BEAT,at=i=>T+i*S,drop=bar%8===7;
    for(const i of [0,3,6,10])if(!(drop&&i>6)){const t=at(i);osc('sine',170,t,.3,1,glue,48);osc('sine',roots[bar]*1.5,t,i===10?.85:.42,.95,sub,roots[bar]);
      pump.gain.setValueAtTime(.35,t);pump.gain.linearRampToValueAtTime(1,t+S*1.6)}
    for(const i of [4,12]){hit(at(i),.2,.75,'bandpass',1700);hit(at(i)+.012,.13,.5,'highpass',2600,send)}
    for(const i of [2,7,9,14])osc('triangle',i%2?620:470,at(i),.09,.38,glue,i%2?410:300);
    for(let i=0;i<16;i+=2)hit(at(i)+(i%4?S*.12:0),i%8===6?.16:.045,i%4?.2:.12,'highpass',7600);
    if(drop)for(let i=8;i<16;i++)hit(at(i),.08,.15+(i-8)*.06,'bandpass',1500+i*60);
    if(bar%4===0)hit(T,1.6,.3,'highpass',5000,send);
    for(const [i,n] of riffs[bar%2]){const lift=bar>=4&&i>=8?12:0;for(const [m,v] of [[1,.5],[1.482,.34],[2.01,.12]])osc('square',note(n+lift)*m,at(i),.34,v,bell)}
    for(const m of [2,3,4.757])osc('sawtooth',roots[bar]*2*m,T,4*BEAT,.055,send);
  };
  /* add each bar's notes just before they sound: far cheaper than holding the whole song in memory (Firefox cannot pause a render, so it gets them all) */
  play(0);
  for(let bar=1;bar<BARS;bar++){if(c.suspend)c.suspend(bar*4*BEAT-.05).then(()=>{play(bar);c.resume()});else play(bar)}
  const full=await c.startRendering(),len=Math.round(LOOP*rate),loop=new AudioBuffer({numberOfChannels:2,length:len,sampleRate:rate});
  /* fold the tail past the last bar back onto the start, so it loops cleanly */
  for(let ch=0;ch<2;ch++){const a=full.getChannelData(ch),o=loop.getChannelData(ch);o.set(a.subarray(0,len));for(let i=len;i<a.length;i++)o[i-len]+=a[i]}
  return loop;
}

/* ---------- engine: 999 cc inline four ----------
   Each layer is a loop of real firing events (four per two crank turns, every cylinder slightly different) ringing through fixed exhaust resonances.
   Layers recorded at different revs are crossfaded, so the pipe keeps its tone while the note climbs. */
const LAYERS=[1500,2900,5600,10400],IDLE=1350,LIMIT=13200;
const PIPES=[[92,3,.9],[185,4,1],[390,4.5,.85],[830,4,.6],[1620,3,.42],[3300,2,.26]];
function layer(rpm,rate=RATE){
  const cycles=Math.max(12,Math.round(1.7*rpm/120)),n=Math.round(cycles*120/rpm*rate),fire=n/(cycles*4),x=new Float32Array(n),hot=rpm/LIMIT;
  const cyl=[1,.8,.93,.72],late=[0,.018,-.012,.022];
  for(let k=0;k<cycles*4;k++){const a=cyl[k%4]*(1+(Math.random()-.5)*(.34-.2*hot)),p=(k+late[k%4]+(Math.random()-.5)*(.05-.03*hot))*fire,w=rate*(.0011-.0006*hot),end=Math.min(fire*1.6,w*9);
    for(let i=0;i<end;i++){const e=Math.exp(-i/w),j=((Math.floor(p)+i)%n+n)%n;x[j]+=a*(e*(1-i/(w*2.4))+(Math.random()*2-1)*Math.exp(-i/(w*3.2))*(.2+.22*hot))}}
  const y=new Float32Array(n);
  for(const [f,Q,g] of PIPES){const w=2*Math.PI*f/rate,al=Math.sin(w)/(2*Q),a0=1+al,b0=al/a0,a1=-2*Math.cos(w)/a0,a2=(1-al)/a0;let x1=0,x2=0,y1=0,y2=0;
    /* two laps: the first settles the filter so the loop point is seamless */
    for(let lap=0;lap<2;lap++)for(let i=0;i<n;i++){const v=b0*(x[i]-x2)-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;if(lap)y[i]+=v*g*3}}
  let mean=0,q=0;for(let i=0;i<n;i++){y[i]+=x[i]*.22;mean+=y[i]/n}for(let i=0;i<n;i++){y[i]-=mean;q+=y[i]*y[i]}
  const k=.34/Math.sqrt(q/n);for(let i=0;i<n;i++)y[i]=Math.tanh(y[i]*k*1.5)*.6;
  const b=new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:1});b.copyToChannel(y,0);return b;
}
function makeEngine(){
  const tone=ctx.createBiquadFilter(),out=ctx.createGain(),cut=ctx.createGain(),pan=ctx.createStereoPanner(),street=room(ctx,.45,4),wet=ctx.createGain(),nz=noiseBuf(ctx);
  tone.type='lowpass';tone.Q.value=.5;out.gain.value=0;wet.gain.value=.22;
  cut.connect(tone).connect(out);out.connect(pan);out.connect(street).connect(wet).connect(pan);pan.connect(ctx.destination);
  const layers=LAYERS.map(r=>{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=layer(r);s.loop=true;g.gain.value=0;s.connect(g).connect(cut);s.start();return{r,s,g}});
  const pop=(d=0,v=1)=>{const t=ctx.currentTime+d,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=nz;f.type='bandpass';f.frequency.value=260+Math.random()*900;f.Q.value=.8;g.gain.setValueAtTime(v*(1.4+Math.random()*1.6),t);g.gain.exponentialRampToValueAtTime(.001,t+.05+Math.random()*.06);s.connect(f).connect(g).connect(out);s.start(t,Math.random()*.8,.14)};
  let rpm=IDLE,load=0,prev=0,blip=0,cutFor=0,gearT=0,mode0='coast',before=0;
  function step(){const now=ctx.currentTime,dt=clamp(now-before,.001,.08);before=now;const [speed,vol,p,mode]=last;
    if(mode!==mode0){if(mode==='launch')gearT=0;if(mode0==='burn'&&mode==='coast')for(let i=0;i<4;i++)pop(.05+i*.07,.8);mode0=mode}
    let want=IDLE+Math.sin(now*7.1)*35+Math.sin(now*2.3)*30,thr=.12,rate=5;
    if(mode==='burn'){want=LIMIT+900;thr=1;rate=4.5}
    else if(mode==='launch'){gearT+=dt;const g=gearT%.62;want=9000+4200*(g/.62);thr=1;rate=16;if(gearT>.62&&g<dt){cutFor=.055;pop(.02,.7)}}
    else{want+=speed*9800;rate=9;
      /* rolling off: auto-blip on each downshift, with a crackle on the overrun */
      if(speed<prev)for(const s of [.72,.5,.3,.15])if(prev>s&&speed<=s){blip=2600;pop(.04,.7);pop(.1+Math.random()*.06,.5)}
      thr=speed>prev+.004?.8:.22+blip/4000}
    prev=speed;blip*=Math.exp(-dt/.11);
    rpm+=(want+blip-rpm)*(1-Math.exp(-dt*rate));
    if(rpm>LIMIT){rpm=LIMIT-650;cutFor=.034}   /* rev limiter */
    cutFor-=dt;load+=(thr-load)*(1-Math.exp(-dt*14));
    const L=Math.log(rpm);layers.forEach((l,i)=>{const a=Math.log(LAYERS[i-1]||1),b=Math.log(l.r),c=Math.log(LAYERS[i+1]||1e9);
      let w=L<b?(i?clamp((L-a)/(b-a)):1):(i<LAYERS.length-1?clamp((c-L)/(c-b)):1);
      l.g.gain.setTargetAtTime(Math.sin(w*Math.PI/2),now,.02);l.s.playbackRate.setTargetAtTime(rpm/l.r,now,.02)});
    cut.gain.setTargetAtTime(cutFor>0?.16:1,now,.006);
    tone.frequency.setTargetAtTime(900+load*7600+rpm*.12,now,.03);
    out.gain.setTargetAtTime(vol*(.2+.26*load+.1*rpm/LIMIT),now,.05);pan.pan.setTargetAtTime(clamp(p,-1,1)*.8,now,.05)}
  let timer=0;
  return{out,get rpm(){return Math.round(rpm)},start(){clearInterval(timer);before=ctx.currentTime;timer=setInterval(step,25)},stop(){clearInterval(timer);out.gain.setTargetAtTime(0,ctx.currentTime,.05)}};
}

/* ---------- wiring ---------- */
const level=()=>.5-.22*last[1]*(last[3]==='coast'?last[0]:1);
window.rideSound=(speed,vol,pan,mode)=>{last=[speed,vol,pan,mode||'coast'];if(!on||!ctx)return;if(music)music.gain.setTargetAtTime(level(),ctx.currentTime,.12);if(file)file.volume=clamp(level()*1.3)};
let track=null;const prepare=()=>track||(track=compose());
function builtIn(){file=null;if(!ctx||music)return;music=ctx.createGain();music.gain.value=0;music.connect(ctx.destination);
  prepare().then(b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.connect(music);s.start();if(on)music.gain.setTargetAtTime(level(),ctx.currentTime,.25)})}
/* get things ready as soon as the visitor reaches for the button */
let ready=false;
function getReady(){if(ready)return;ready=true;const own=typeof PROFILE!=='undefined'&&PROFILE.music;
  if(!own){prepare();return}
  file=new Audio(own);file.loop=true;file.preload='auto';file.addEventListener('error',()=>{prepare();builtIn()},{once:true})}
for(const t of ['pointerenter','focus','touchstart'])btn.addEventListener(t,getReady,{once:true,passive:true});

const show=()=>{btn.setAttribute('aria-pressed',on);btn.setAttribute('aria-label',on?'Turn sound off':'Turn sound on');btn.title=btn.getAttribute('aria-label')};
let stopping=0;
function apply(){clearTimeout(stopping);
  if(on&&!document.hidden){ctx.resume();engine.start();
    if(file){file.volume=clamp(level()*1.3);file.play().catch(()=>{})}else builtIn();
    if(music)music.gain.setTargetAtTime(level(),ctx.currentTime,.25)}
  else{if(file)file.pause();engine.stop();if(music)music.gain.setTargetAtTime(0,ctx.currentTime,.05);stopping=setTimeout(()=>ctx.suspend(),220)}}
btn.addEventListener('click',()=>{on=!on;show();getReady();if(!ctx){ctx=new AC();engine=makeEngine()}apply()});
document.addEventListener('visibilitychange',()=>{if(ctx)apply()});
show();
window.siteSound={compose,layer,get state(){return{on,ctx:ctx&&ctx.state,source:file?'file':music?'built-in':null,music:music&&+music.gain.value.toFixed(2),rpm:engine&&engine.rpm,engine:engine&&+engine.out.gain.value.toFixed(2),mode:last[3]}}};
})();
