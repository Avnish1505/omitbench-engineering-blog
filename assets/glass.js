/* The glass. Two WebGL canvases share one shader:
   #wall  fixed behind the page, coloured panes seen through fluted glass
   #lens  the first screen, 2,184 real requirements behind the same glass, with a clear lens you can move */
(function(){
"use strict";
const $=s=>document.querySelector(s),root=document.documentElement;
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDark=()=>{const t=root.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};

const VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS=`precision highp float;
uniform vec2 uRes;uniform float uDpr,uDark,uFlute,uMood;uniform vec4 uD[4];uniform vec3 uGround,uInk;
#ifdef HERO
uniform sampler2D uPlain,uTruth;uniform vec3 uLens,uTint;uniform float uText;
#endif
vec3 tint(int i){return i==0?vec3(.20,.84,.91):i==1?vec3(1.,.82,.20):i==2?vec3(1.,.38,.42):vec3(.42,.90,.94);}
vec3 scene(vec2 p,float soft){
  vec3 c=uGround;
  for(int i=0;i<4;i++){
    vec2 v=p-uD[i].xy;float r=uD[i].z,d=length(v)-r,m=1.-smoothstep(-soft,soft,d);
    float dens=clamp(.74+.34*dot(v/r,vec2(-.6,.8)),.3,1.)*uD[i].w;
    float rim=exp(-abs(d+3.)/(3.+soft*.4))*step(d,soft);
    vec3 t=mix(tint(i),vec3(1.,.38,.42),uMood);
    vec3 lit=c*mix(vec3(1.),t,m*dens)*(1.-.10*rim*uD[i].w);
    vec3 drk=1.-(1.-c)*(1.-t*(m*dens*.52+rim*.16*uD[i].w));
    c=mix(lit,drk,uDark);
  }
  return c;
}
float ch(vec3 c,int i){return i==0?c.r:i==1?c.g:c.b;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  float w=uFlute,id=floor(p.x/w),u=fract(p.x/w)*2.-1.,cx=(id+.5)*w;
  vec3 col=vec3(0.);float ring=0.;
  for(int k=0;k<3;k++){
    float g=1.55+.16*float(k);float acc=0.;
    for(int j=0;j<3;j++){
      float q=u+(float(j)-1.)*.16;
      vec2 s=vec2(cx+q*w*g,p.y+q*q*5.);
      acc+=ch(scene(s,3.),k);
      #ifdef HERO
      ring+=texture2D(uPlain,vec2(cx+(u+(float(j)-1.)*.035)*w*(.56+.012*float(k)),p.y)/uRes).r;
      #endif
    }
    if(k==0)col.r=acc/3.;else if(k==1)col.g=acc/3.;else col.b=acc/3.;
  }
  ring/=9.;
  float a=abs(u);
  float glint=smoothstep(.50,.66,-u)*smoothstep(.92,.74,-u);
  #ifdef HERO
  col=mix(col,uInk,ring*.30);
  #endif
  col*=1.-.16*pow(a,5.)-.05*smoothstep(.2,1.,u);
  col+=glint*mix(.20,.075,uDark);
  #ifdef HERO
  vec2 v=p-uLens.xy;float R=uLens.z,d=length(v)/R;vec2 n=v/(length(v)+1e-3);
  vec2 sv=p-(uLens.xy+vec2(R*.10,R*.22));float sd=length(sv)/R;
  col*=1.-mix(.30,.5,uDark)*smoothstep(1.22,.72,sd);
  float ca=smoothstep(1.14,.98,sd)*smoothstep(.70,1.0,sd)*max(0.,dot(sv/(length(sv)+1e-3),vec2(.42,.9)));
  col=mix(col,mix(uTint,vec3(1.),.35),ca*.75);
  float txt=texture2D(uPlain,p/uRes).g*uText;
  col=mix(col,uInk,txt);
  float aa=1.2/R;
  if(d<1.+aa){
    float e=pow(d,5.);vec3 o=vec3(0.);
    for(int k=0;k<3;k++){
      float m=.70+.46*e+(float(k)-1.)*(.004+.05*e);
      vec2 s=uLens.xy+v*m;
      vec3 b=mix(scene(s,2.),mix(vec3(1.),uGround,uDark),mix(.80,.62,uDark));
      vec4 t=texture2D(uTruth,s/uRes);
      b=b*(1.-t.a)+t.rgb;
      b=mix(b,uInk,texture2D(uPlain,s/uRes).g*uText);
      if(k==0)o.r=b.r;else if(k==1)o.g=b.g;else o.b=b.b;
    }
    o=mix(o,o*mix(vec3(1.),uTint,.55)+uTint*.06*uDark,smoothstep(.45,1.,d)*.75);
    vec3 bent=scene(uLens.xy-v*1.5,30.);
    o=mix(o,bent,smoothstep(.90,1.,d)*.55);
    float l=dot(n,normalize(vec2(-.6,-.8)));
    o+=pow(max(l,0.),3.)*smoothstep(.86,.95,d)*smoothstep(1.,.965,d)*.85;
    o+=pow(max(-l,0.),5.)*smoothstep(.90,.97,d)*smoothstep(1.,.98,d)*.6;
    o+=smoothstep(.34,.0,length((v/R-vec2(-.42,-.62))*mat2(.8,-.6,.6,.8)*vec2(1.,3.4)))*.34*(1.-uDark*.6);
    o*=1.-.42*smoothstep(.975,1.,d);
    col=mix(col,o,1.-smoothstep(1.-aa,1.+aa,d));
  }
  #endif
  gl_FragColor=vec4(col,1.);
}`;

/* The first screen's canvas is marked translucent on purpose. Chrome skips the part of #wall that an opaque
   layer hides, and can skip the wrong (vertically mirrored) part of a WebGL canvas. Same reason the footer is 99.6%. */
function make(cv,hero){
  const gl=cv.getContext('webgl',{alpha:hero,antialias:false,powerPreference:'low-power'});if(!gl)return null;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,(hero?'#define HERO\n':'')+FS));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error('link');
  gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  const cache={},u=n=>n in cache?cache[n]:(cache[n]=gl.getUniformLocation(pr,n));
  function tex(unit,name){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.uniform1i(u(name),unit);
    return c=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)}}
  return{gl,u,tex,W:0,H:0,
    size(w,h,dpr){this.W=w;this.H=h;const W=Math.round(w*dpr),H=Math.round(h*dpr);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}gl.viewport(0,0,W,H);gl.uniform2f(u('uRes'),w,h);gl.uniform1f(u('uDpr'),dpr)},
    common(discs,mood){const k=isDark();gl.uniform1f(u('uDark'),k?1:0);gl.uniform1f(u('uMood'),mood);gl.uniform1f(u('uFlute'),Math.max(26,Math.min(54,this.W/26)));
      gl.uniform3fv(u('uGround'),k?[.02,.086,.106]:[.965,.985,.98]);gl.uniform3fv(u('uInk'),k?[.92,.96,.96]:[.04,.12,.15]);gl.uniform4fv(u('uD'),new Float32Array(discs.flat()))},
    draw(){gl.drawArrays(gl.TRIANGLES,0,3)}};
}

let wall,lens;
try{wall=make($('#wall'),false);lens=wall&&make($('#lens'),true)}catch(e){console.warn('Glass is off:',e.message);wall=lens=null}
if(!wall||!lens||!window.OMIT){root.classList.add('no-gl');return}

/* ---------- the wall ---------- */
let mood=0,moodTo=0,wallBusy=false;
function drawWall(){
  const w=innerWidth,h=innerHeight,s=scrollY/h,m=Math.max(w,h*.8);
  const f=(a,b,v)=>Math.sin(s*a+b)*v;
  wall.size(w,h,Math.min(1.5,devicePixelRatio||1));
  wall.common([[w*(.04+f(.42,0,.10)),h*(.62+f(.55,1,.34)),m*.27,.95],[w*(.95+f(.37,2,.09)),h*(.30+f(.48,.4,.36)),m*.24,.95],[w*(.90+f(.31,4,.13)),h*(.92+f(.6,2.2,.4)),m*.17,.9],[w*(.14+f(.33,3,.16)),h*(.06+f(.5,5,.4)),m*.15,.8]],mood);
  wall.draw();
}
function wallTick(){wallBusy=false;if(Math.abs(moodTo-mood)>.004){mood=calm?moodTo:mood+(moodTo-mood)*.08;askWall()}drawWall()}
function askWall(){if(!wallBusy){wallBusy=true;requestAnimationFrame(wallTick)}}
addEventListener('scroll',askWall,{passive:true});
window.glassMood=v=>{moodTo=v;askWall()};

/* ---------- the first screen ---------- */
const hero=$('.hero'),h1=$('.hero h1'),grip=$('.grip'),{repos,names,rows}=window.OMIT,N=rows.length;
const VAR=['clean','absent','unwired','stub'],GAP=[0,0,-Math.PI/2,Math.PI/2];
const DET={P1:{bit:1,name:'The rule',css:'--cyan',mcc:'+0.499'},B5:{bit:2,name:'This judge',css:'--yellow',mcc:'+0.701'},B4:{bit:4,name:'This judge',css:'--orange',mcc:'+0.388'},B3:{bit:3,name:'Grep',css:'--grey',mcc:'+0.371'}};
const plain=document.createElement('canvas'),truth=document.createElement('canvas');
const upPlain=lens.tex(0,'uPlain'),upTruth=lens.tex(1,'uTruth');
let homeY=300,W=0,H=0,cols=1,cw=1,chh=1,R=150,det='P1',L={x:0,y:0},T={x:0,y:0},auto=!calm,moved=false,visible=true,busy=false,t0=performance.now(),inText=false;
const at=i=>[(i%cols+.5)*cw,(Math.floor(i/cols)+.5)*chh];
const css=v=>getComputedStyle(root).getPropertyValue(v).trim();
const rgb=c=>{const x=document.createElement('canvas').getContext('2d');x.fillStyle=c;x.fillRect(0,0,1,1);return[...x.getImageData(0,0,1,1).data].slice(0,3).map(v=>v/255)};

function layout(){
  const r=hero.getBoundingClientRect();W=r.width;H=r.height;
  const c=Math.sqrt(W*H/N);cols=Math.max(1,Math.floor(W/c));cw=W/cols;chh=H/Math.ceil(N/cols);
  const small=W<=820,top=h1.getBoundingClientRect().bottom-r.top,bot=$('.dock').getBoundingClientRect().top-r.top;
  homeY=small?(top+bot)/2:H*.42;R=small?Math.max(80,Math.min(170,W*.27,(bot-top)*.44)):Math.max(110,Math.min(190,W*.27,H*.25));
  const s=Math.min((devicePixelRatio||1)*1.35,2.6,4096/Math.max(W,H));
  for(const cv of [plain,truth]){cv.width=Math.round(W*s);cv.height=Math.round(H*s);cv.getContext('2d').setTransform(s,0,0,s,0,0)}
  const g=plain.getContext('2d'),q=Math.min(cw,chh)*.62;
  g.fillStyle='#000';g.fillRect(0,0,W,H);g.globalCompositeOperation='lighter';
  g.strokeStyle='#f00';g.lineWidth=q/5;
  for(let i=0;i<N;i++){const[x,y]=at(i);g.beginPath();g.arc(x,y,q*.4,0,7);g.stroke()}
  /* the headline goes into the texture too, so the lens bends it like everything else */
  inText='fontStretch' in g&&document.fonts.check('800 40px "Mona Sans"');
  if(inText){const st=getComputedStyle(h1);g.font=`${st.fontWeight} ${st.fontSize} "Mona Sans"`;g.fontStretch='expanded';g.letterSpacing=st.letterSpacing;g.wordSpacing=st.wordSpacing;g.fillStyle='#0f0';g.textBaseline='alphabetic';
    for(const sp of h1.children){const b=sp.getBoundingClientRect(),m=g.measureText(sp.textContent),fs=parseFloat(st.fontSize);
      const base=b.top-r.top+b.height/2+(m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2;g.fillText(sp.textContent,b.left-r.left,base)}}
  hero.classList.toggle('drawn',inText);
  upPlain(plain);paintTruth();
  lens.size(W,H,Math.min(2,devicePixelRatio||1));
}
function paintTruth(){
  const g=truth.getContext('2d'),q=Math.min(cw,chh)*.72,D=DET[det],fill=css(D.css),ink=css('--ink'),red=css('--red');
  g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,truth.width,truth.height);g.restore();
  g.lineWidth=q/5;
  for(let i=0;i<N;i++){const[x,y]=at(i),f=rows[i][3],om=f&1,hit=f>>D.bit&1;
    if(hit){g.globalAlpha=1;g.fillStyle=fill;g.beginPath();g.arc(x,y,q*.62,0,7);g.fill()}
    g.globalAlpha=om||hit?1:.32;g.strokeStyle=om&&!hit?red:ink;g.beginPath();
    if(om){const a=GAP[rows[i][2]],k=.36;g.arc(x,y,q*.4,a+k,a+Math.PI*2-k)}else g.arc(x,y,q*.4,0,7);
    g.stroke()}
  g.globalAlpha=1;upTruth(truth);
}
function frame(now){
  busy=false;if(!visible)return;
  if(auto){const t=(now-t0)/1000;const sm=W<=820;T.x=W*(sm?.52+.24*Math.sin(t*.31):.70+.19*Math.sin(t*.31));T.y=sm?homeY+8*Math.sin(t*.47):H*(.40+.15*Math.sin(t*.47+1))}
  const k=calm?1:auto?.06:.2;L.x+=(T.x-L.x)*k;L.y+=(T.y-L.y)*k;
  const m=Math.max(W,H*.95),z=calm?0:Math.sin(now/9000)*.02;
  lens.common([[W*(.66+z),H*.60,m*.255,.95],[W*(.93-z),H*.22,m*.235,.95],[W*(1.0+z),H*.74,m*.20,.92],[W*(.03-z),H*.98,m*.22,.75]],0);
  const g=lens.gl;g.uniform3f(lens.u('uLens'),L.x,L.y,R);g.uniform3fv(lens.u('uTint'),tintNow);g.uniform1f(lens.u('uText'),inText?1:0);
  lens.draw();read();
  if(auto||Math.abs(T.x-L.x)+Math.abs(T.y-L.y)>.3)ask();
}
function ask(){if(!busy){busy=true;requestAnimationFrame(frame)}}
let tintNow=[.1,.7,.8],lastRead=0,lastKey='';
const under=$('#under'),tot=$('#total');
function read(){
  const n=performance.now();if(n-lastRead<120&&auto)return;lastRead=n;
  const i=Math.min(N-1,Math.max(0,Math.floor(L.y/chh)*cols+Math.min(cols-1,Math.floor(L.x/cw))));
  const r=rows[i],om=r[3]&1,hit=r[3]>>DET[det].bit&1;
  const say=om?(hit?'omitted, caught':'omitted, missed'):(hit?'present, false alarm':'present');
  const key=i+det;if(key===lastKey)return;lastKey=key;
  under.textContent=`${say}: ${repos[r[0]]} ${names[r[1]].split('/').pop()}`;
  grip.style.transform=`translate(${L.x}px,${L.y}px)`;
}
function pick(d){
  det=d;const D=DET[d];let tp=0,fp=0,all=0;for(const r of rows){const o=r[3]&1,h=r[3]>>D.bit&1;all+=o;tp+=o&h;fp+=h&!o}
  document.querySelectorAll('.pick button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.d===d)));
  tot.innerHTML=`${D.name} catches <b>${tp}</b> of <b>${all}</b> omissions and raises <b>${fp}</b> false alarms. MCC <b>${D.mcc}</b>.`;
  hero.style.setProperty('--now',`var(${D.css})`);tintNow=rgb(css(D.css));lastKey='';if(W)paintTruth();ask();
}
document.querySelectorAll('.pick button').forEach(b=>{b.style.setProperty('--c',`var(${DET[b.dataset.d].css})`);b.addEventListener('click',()=>pick(b.dataset.d))});
function move(e){if(e.target.closest('.dock')||e.type==='pointermove'&&!e.movementX&&!e.movementY)return; /* browsers fire an empty move when a page loads under a resting pointer */
  const r=hero.getBoundingClientRect();auto=false;moved=true;T.x=e.clientX-r.left;T.y=e.clientY-r.top;ask()}
hero.addEventListener('pointermove',move);hero.addEventListener('pointerdown',move);
grip.addEventListener('keydown',e=>{const s=e.shiftKey?60:20,d={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];if(!d)return;e.preventDefault();auto=false;moved=true;T.x=Math.min(W,Math.max(0,T.x+d[0]));T.y=Math.min(H,Math.max(0,T.y+d[1]));ask()});
const seen=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)ask()});seen.observe(hero);

function all(){layout();if(auto||calm&&!moved){L.x=T.x=W*(W<=820?.52:.72);L.y=T.y=homeY}else{T.x=Math.min(T.x,W);T.y=Math.min(T.y,H)}ask();askWall()}
let lw=0,lh=0;const ro=new ResizeObserver(()=>{const r=hero.getBoundingClientRect();if(Math.abs(r.width-lw)>1||Math.abs(r.height-lh)>1){lw=r.width;lh=r.height;all()}});
pick('P1');ro.observe(hero);
document.fonts.load('800 40px "Mona Sans"').then(()=>{all()});
const skin=()=>{pick(det);all()};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',skin);
new MutationObserver(skin).observe(root,{attributes:true,attributeFilter:['data-theme']});
for(const cv of [$('#wall'),$('#lens')])cv.addEventListener('webglcontextlost',()=>{root.classList.add('no-gl');hero.classList.remove('drawn')});
})();
