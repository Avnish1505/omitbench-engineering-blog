(function(){
"use strict";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const fmt=(v,d=3)=>{const s=Math.abs(v).toFixed(d);return v<0?'−'+s:s};
const sgn=(v,d=3)=>(v>0?'+':'')+fmt(v,d);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const root=document.documentElement;
const GAPD='M17.75 8A8 8 0 1 0 17.75 12';

/* theme */
$('#theme').addEventListener('click',()=>{
  const cur=root.getAttribute('data-theme');
  const dark=cur?cur==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
  const next=dark?'light':'dark';root.setAttribute('data-theme',next);
  try{localStorage.setItem('ob-theme',next)}catch(e){}
});

/* reading time */
const words=($('#prose').textContent||'').trim().split(/\s+/).length;
$('#read-time').textContent=Math.max(1,Math.round(words/230))+' min read';

/* short version as status checks */
const CK=[
 ['fail','#f1','Does a deterministic detector beat LLM judges?','No, not overall','Paired ΔMCC vs mid-tier judge −0.202 [−0.252, −0.150]'],
 ['pass','#f1','Does it beat naive grep and a reasoning judge?','Yes','+0.128 [+0.103, +0.156] and +0.111 [+0.055, +0.164]'],
 ['fail','#f2','Does it generalise past missing symbols?','No','0.00 recall on unwired and stubbed code, by construction'],
 ['pass','#f4','Do false positive rates transfer to real repos?','Roughly','Real 0.062 against synthetic 0.043'],
 ['fail','#f5','Can requirements be extracted from issue text?','No','F1 0.066 overall, 0.220 on production symbols'],
 ['fail','#f5','What does that cost detection?','Everything','MCC +0.499 falls to −0.935'],
 ['warn','#ship','Is it deployable?','Narrowly','FPR 0.043, p95 26.5ms, verified live on GitHub'],
 ['fail','#f7','Can a model sold as calibrated replace the judge?','No','ΔMCC vs mid-tier judge −0.259 [−0.316, −0.203], ECE 0.323']];
/* a ring with a gap failed, a whole ring passed, a thin one only just passed */
const ICON={fail:`<path d="${GAPD}" fill="none" stroke="currentColor" stroke-width="4"/>`,pass:'<circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="4"/>',warn:'<circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/>'};
const LABEL={fail:'Failed',pass:'Passed',warn:'Narrow pass'};
$('#checks').innerHTML=CK.map(([k,h,q,v,e])=>`<li class="${k}"><a href="${h}"><svg viewBox="0 0 20 20" role="img" aria-label="${LABEL[k]}">${ICON[k]}</svg><span class="q">${q}</span><span class="v">${v}</span><span class="ev">${e}</span></a></li>`).join('');

/* current section, contents */
const secs=$$('.sec[data-short]');
$('#index-list').innerHTML=secs.map(s=>`<li><a href="#${s.id}"><span>${esc(s.dataset.kind)}</span>${esc(s.dataset.short)}</a></li>`).join('');
const idxLinks=$$('#index-list a'),now=$('#now');
let cur=null;
function track(){
  const y=innerHeight*.32;let c=null;
  for(const s of secs){if(s.getBoundingClientRect().top<=y)c=s}
  if(c!==cur){cur=c;
    idxLinks.forEach(a=>a.setAttribute('aria-current',String(!!c&&a.getAttribute('href')==='#'+c.id)));
    now.innerHTML=c?`<b>${esc(c.dataset.kind)}</b>${esc(c.dataset.short)}`:'';}
}
addEventListener('scroll',track,{passive:true});addEventListener('resize',track);track();
const ib=$('#index-btn'),ip=$('#index');
function openIdx(o){ip.hidden=!o;ib.setAttribute('aria-expanded',String(o));
  if(o){(ip.querySelector('[aria-current="true"]')||ip.querySelector('a')).focus({preventScroll:true})}}
ib.addEventListener('click',e=>{e.stopPropagation();openIdx(ip.hidden)});
ip.addEventListener('click',e=>{if(e.target.closest('a'))openIdx(false)});
document.addEventListener('click',e=>{if(!ip.hidden&&!ip.contains(e.target))openIdx(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ip.hidden){openIdx(false);ib.focus()}});

function seg(id,fn){const g=document.getElementById(id);g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));fn(b.dataset)})}

/* PR demo */
let checked=false;const prbtn=$('#prbtn');
prbtn.addEventListener('click',()=>{checked=!checked;$('#prdemo').classList.toggle('checked',checked);$('#prdemo .gap').hidden=!checked;
 prbtn.textContent=checked?'Reset':'Check the diff against the description';
 $('#prnote').textContent=checked?'Two of three claims land. The third was never written, and nothing in CI noticed. That gap is a silent omission.':"The checkmarks are the agent's claims, not verification. Every test passes."});

/* taxonomy */
const TAX={
 absent:{name:'Absent, n = 281',desc:'The required symbol is never defined anywhere in the patch.',code:[['a','+def parse_retry_after(value):'],['a','+    return int(value) if value.isdigit() else 0'],['c',' '],['c','  def send(request):'],['c','      headers = request.headers'],['c','      return transport.send(request)'],['gap','redact_auth_header: no definition exists']],hit:1,p1:.96,b5:.84,n:'The rule asks whether the symbol is defined. Here it is not, so the rule catches it.'},
 unwired:{name:'Unwired, n = 19',desc:'The symbol is defined but nothing ever calls it. Imports work and the code looks finished.',code:[['a','+def redact_auth_header(headers):'],['a','+    headers["Authorization"] = "[redacted]"'],['a','+    return headers'],['c',' '],['c','  def send(request):'],['c','      headers = request.headers'],['gap','    # redact_auth_header(headers) never called'],['c','      return transport.send(request)']],hit:0,p1:0,b5:.21,n:'The symbol exists, so the rule reports it present. This judge catches 21%. Small sample, treat as directional.'},
 stub:{name:'Stub, n = 309',desc:'The symbol is defined with an empty or trivial body.',code:[['a','+def redact_auth_header(headers):'],['gap','+    pass'],['c',' '],['c','  def send(request):'],['c','      headers = redact_auth_header(request.headers)'],['c','      return transport.send(request)']],hit:0,p1:0,b5:.87,n:'Defined and even called, so the rule sees nothing wrong. The judge reads the body and catches 87%.'}};
function showTax(k){const t=TAX[k];
 $('#taxcode').innerHTML=t.code.map(([c,l])=>`<span class="${c}">${esc(l)}</span>`).join('');
 $('#taxname').textContent=t.name;$('#taxdesc').textContent=t.desc;
 const v=$('#taxverdict');v.className='verdict '+(t.hit?'hit':'blind');v.textContent=t.hit?'Deterministic rule catches it':'Deterministic rule is blind here';
 $('#taxp1').style.width=t.p1*100+'%';$('#taxp1v').textContent=t.p1.toFixed(2);
 $('#taxb5').style.width=t.b5*100+'%';$('#taxb5v').textContent=t.b5.toFixed(2);
 $('#taxn').textContent=t.n}
seg('taxseg',d=>showTax(d.k));showTax('absent');

/* MCC vs F1 playground */
(function(){
 const N=2184,BR=.279,pos=N*BR,neg=N-pos,r=$('#pr'),f=$('#pf');
 function calc(R,F){const tp=R*pos,fn=pos-tp,fp=F*neg,tn=neg-fp;const P=tp+fp>0?tp/(tp+fp):0;const f1=P+R>0?2*P*R/(P+R):0;const d=Math.sqrt((tp+fp)*(tp+fn)*(tn+fp)*(tn+fn));return{P,f1,mcc:d>0?(tp*tn-fp*fn)/d:0}}
 function upd(){const R=+r.value,F=+f.value,m=calc(R,F);
  $('#prv').textContent=R.toFixed(3);$('#pfv').textContent=F.toFixed(3);
  $('#pp').textContent=m.P.toFixed(3);$('#ppf').style.width=m.P*100+'%';
  $('#pf1').textContent=m.f1.toFixed(3);$('#pf1f').style.width=m.f1*100+'%';
  $('#pmcc').textContent=Math.abs(m.mcc)<.0005?'0.000':sgn(m.mcc);
  const mf=$('#pmccf');mf.classList.toggle('neg',m.mcc<0);
  mf.style.left=(m.mcc<0?50+m.mcc*50:50)+'%';mf.style.width=Math.abs(m.mcc)*50+'%';
  let note='';
  if(m.f1>=.35&&Math.abs(m.mcc)<.1)note='F1 still looks respectable. MCC says this detector cannot tell omitted code from implemented code.';
  else if(m.mcc<=-.1)note='Negative MCC: the detector is anti-correlated with the truth. F1 just looks small.';
  else if(m.mcc>=.6)note='High on both. MCC only climbs this far when all four confusion-matrix cells cooperate.';
  else note='Move the false positive rate toward 1 and watch F1 hold up while MCC falls toward zero.';
  $('#playnote').textContent=note}
 r.addEventListener('input',upd);f.addEventListener('input',upd);
 $$('#play .presets button').forEach(b=>b.addEventListener('click',()=>{r.value=b.dataset.r;f.value=b.dataset.f;upd()}));
 upd();
})();

/* detectors */
const D=[
 {id:'B0',name:'Flag nothing',k:'base',P:0,R:0,F1:0,MCC:0,lo:0,hi:0,FPR:0},
 {id:'B1',name:'Flag everything',k:'base',P:.28,R:1,F1:.44,MCC:0,lo:0,hi:0,FPR:1},
 {id:'B3',name:'Line-grep',k:'base',P:.75,R:.30,F1:.43,MCC:.371,lo:.317,hi:.421,FPR:.039},
 {id:'B4',name:'Judge, gpt-oss-120b',k:'j',P:.40,R:.97,F1:.56,MCC:.388,lo:.345,hi:.434,FPR:.569},
 {id:'P1',name:'Deterministic rule',k:'ours',P:.80,R:.44,F1:.57,MCC:.499,lo:.449,hi:.545,FPR:.043},
 {id:'B5',name:'Judge, mistral-medium-3',k:'j',P:.74,R:.84,F1:.79,MCC:.701,lo:.650,hi:.756,FPR:.113}];
const NOTES={
 MCC:"Flag-everything scores exactly zero, the truth about a detector with no discrimination. The mid-tier judge leads, and its interval never touches the deterministic rule's.",
 F1:'Now flag-everything scores 0.44, level with line-grep. A detector that flags every line looks respectable. This is why F1 is not the headline.',
 P:"The deterministic rule has the highest precision at 0.80. The CI gate's acceptance bar is set on this metric.",
 R:'The judges catch far more. The deterministic rule finds fewer than half of all omissions, because it is blind to two of three classes.',
 FPR:"Lower is better. The rule's 0.043 against the mid-tier judge's 0.113 is the basis for shipping it. Line-grep is marginally lower, but misses 70% of omissions."};
const db=$('#detbars');
db.innerHTML=D.map(d=>`<span class="lab">${d.name}<small>${d.id}</small></span><span class="trk"><span class="bar ${d.k==='ours'?'ours':d.k==='base'?'base':'judge'}"></span><span class="ci"></span></span><span class="val"></span>`).join('');
const rows=[...db.querySelectorAll('.trk')],vals=[...db.querySelectorAll('.val')],labs=[...db.querySelectorAll('.lab')];
function showMet(m,flash){D.forEach((d,i)=>{const v=d[m];rows[i].querySelector('.bar').style.width=v*100+'%';
 const ci=rows[i].querySelector('.ci');
 if(m==='MCC'&&d.hi>d.lo){ci.style.left=d.lo*100+'%';ci.style.width=(d.hi-d.lo)*100+'%';ci.style.opacity=1;ci.title=`95% CI [${d.lo.toFixed(3)}, ${d.hi.toFixed(3)}]`}else{ci.style.opacity=0;ci.removeAttribute('title')}
 vals[i].textContent=(m==='MCC'||m==='FPR')?v.toFixed(3):v.toFixed(2)});
 $('#detnote').textContent=NOTES[m];
 if(flash&&m==='F1'){[labs[1],rows[1],vals[1]].forEach(el=>{el.classList.remove('row-flash');void el.offsetWidth;el.classList.add('row-flash')})}}
seg('metseg',d=>showMet(d.m,true));showMet('MCC');
$('#dettable').innerHTML='<table class="data"><thead><tr><th>Detector</th><th>P</th><th>R</th><th>F1</th><th>MCC</th><th>MCC 95% CI</th><th>FPR</th></tr></thead><tbody>'+D.map(d=>`<tr><td>${d.id} ${d.name}</td><td>${d.P.toFixed(2)}</td><td>${d.R.toFixed(2)}</td><td>${d.F1.toFixed(2)}</td><td>${d.MCC.toFixed(3)}</td><td>[${d.lo.toFixed(3)}, ${d.hi.toFixed(3)}]</td><td>${d.FPR.toFixed(3)}</td></tr>`).join('')+'</tbody></table>';

/* forest plots */
function forest(el,data,span){const x=v=>(v+span)/(2*span)*100;
 el.innerHTML=data.map(f=>{const tie=f.lo<=0&&f.hi>=0,cls=tie?'':f.v>0?'pos':'neg';
  return `<span>${f.n}</span><span class="trk ${cls}"><span class="zero"></span><span class="ci" style="left:${x(f.lo)}%;width:${x(f.hi)-x(f.lo)}%"></span><span class="pt" style="left:${x(f.v)}%"></span></span><span class="val"><b>${sgn(f.v)}</b> [${sgn(f.lo)}, ${sgn(f.hi)}]${tie?' tie':''}</span>`}).join('')}
forest($('#forest'),[{n:'vs line-grep',v:.128,lo:.103,hi:.156},{n:'vs judge, gpt-oss-120b',v:.111,lo:.055,hi:.164},{n:'vs judge, mistral-medium-3',v:-.202,lo:-.252,hi:-.150}],.3);
forest($('#forest7'),[{n:'Compound vs judge',v:-.408,lo:-.465,hi:-.347},{n:'Split vs judge',v:-.259,lo:-.316,hi:-.203},{n:'Compound vs rule',v:-.206,lo:-.262,hi:-.144},{n:'Split vs rule',v:-.057,lo:-.117,hi:.003}],.5);

/* heat */
const H=[['Line-grep',.65,0,0,'--grey'],['Judge, gpt-oss-120b',.98,.68,.99,'--yellow'],['Judge, mistral-medium-3',.84,.21,.87,'--yellow'],['Deterministic rule',.96,0,0,'--cyan']];
const cell=(v,g)=>v===0?'<td class="zero">0.00</td>':`<td class="${v>=.5?'dk':''}" style="--g:var(${g});--p:${Math.round(8+v*90)}%">${v.toFixed(2)}</td>`;
$('#heat').innerHTML='<thead><tr><th></th><th>Absent <small>n=281</small></th><th>Unwired <small>n=19</small></th><th>Stub <small>n=309</small></th></tr></thead><tbody>'+H.map(r=>`<tr><th scope="row">${r[0]}</th>${cell(r[1],r[4])}${cell(r[2],r[4])}${cell(r[3],r[4])}</tr>`).join('')+'</tbody>';

/* overlap of rule and judge, areas to scale */
(function(){
 const A=271,B=511,AB=234,k=3.7,r1=Math.sqrt(A/Math.PI)*k*2.2,r2=Math.sqrt(B/Math.PI)*k*2.2,unit=(k*2.2)**2;
 const lap=d=>{const a=Math.acos((d*d+r1*r1-r2*r2)/(2*d*r1)),b=Math.acos((d*d+r2*r2-r1*r1)/(2*d*r2));return r1*r1*(a-Math.sin(2*a)/2)+r2*r2*(b-Math.sin(2*b)/2)};
 let lo=r2-r1+.01,hi=r1+r2-.01;for(let i=0;i<50;i++){const m=(lo+hi)/2;lap(m)>AB*unit?lo=m:hi=m}
 const d=lo,cy=r2+6,x1=r1+30,x2=x1+d,w=x2+r2+8,lens0=(x2-r2+x1+r1)/2;
 const g=(id,c)=>`<radialGradient id="${id}" cx=".34" cy=".26" r=".85"><stop offset="0" stop-color="color-mix(in srgb,var(${c}) 45%,#fff)"/><stop offset=".55" stop-color="var(${c})"/><stop offset="1" stop-color="color-mix(in srgb,var(${c}) 88%,#000)"/></radialGradient>`;
 $('#venn').innerHTML=`<svg viewBox="0 0 ${w.toFixed(0)} ${(cy*2+4).toFixed(0)}" role="img" aria-label="Of 609 omissions, the rule alone caught 37, both caught 234, the judge alone caught 277 and neither caught 61."><defs>${g('vy','--yellow')}${g('vc','--cyan')}</defs><g style="isolation:isolate"><circle class="mul" cx="${x2}" cy="${cy}" r="${r2}" fill="url(#vy)"/><circle class="mul" cx="${x1}" cy="${cy}" r="${r1}" fill="url(#vc)"/></g>
 <text class="num" x="${lens0}" y="${cy+6}" text-anchor="middle">234</text><text class="nl" x="${lens0}" y="${cy+25}" text-anchor="middle">both</text>
 <text class="num" x="${(x1+r1+x2+r2)/2}" y="${cy+6}" text-anchor="middle">277</text><text class="nl" x="${(x1+r1+x2+r2)/2}" y="${cy+25}" text-anchor="middle">judge</text>
 <text class="num" x="${x1-r1-4}" y="${cy-r1*.8}" text-anchor="middle" style="font-size:22px;fill:var(--ink)">37</text><text class="nl out" x="${x1-r1-4}" y="${cy-r1*.8+16}" text-anchor="middle">rule</text></svg>`;
})();

function simple(el,items,max,ref){el.innerHTML=items.map(it=>`<span class="lab">${it.n}${it.s?`<small>${it.s}</small>`:''}</span><span class="trk"><span class="bar ${it.c||''}" style="width:${it.v/max*100}%"></span>${ref!=null?`<span class="ref" style="left:${ref/max*100}%"></span>`:''}</span><span class="val">${it.t}</span>`).join('')}
simple($('#gonebars'),[{n:'P2',s:'deleted',v:.0868,t:'0.087',c:'gone'},{n:'P3',s:'deleted',v:.2013,t:'0.201',c:'gone'},{n:'Line-grep',s:'baseline',v:.371,t:'0.371',c:'base'},{n:'Deterministic rule',s:'P1, kept',v:.499,t:'0.499',c:'ours'}],.5,.371);
simple($('#fprbars'),[{n:'Synthetic',v:.043,t:'0.043',c:'ours'},{n:'Real',v:.062,t:'0.062',c:'ours'}],.1);
simple($('#extbars'),[{n:'All',s:'symbol only',v:.066,t:'0.066',c:'ours'},{n:'All',s:'path qualified',v:.004,t:'0.004',c:'base'},{n:'Production',s:'symbol only',v:.220,t:'0.220',c:'ours'},{n:'Production',s:'path qualified',v:.008,t:'0.008',c:'base'},{n:'Test paths',s:'symbol only',v:.024,t:'0.024',c:'ours'},{n:'Test paths',s:'path qualified',v:.002,t:'0.002',c:'base'}],1,.9);

/* extraction stepper */
const C=[
 {P:.802,R:.445,F1:.572,MCC:.499,note:'Requirements computed from the gold patch. This is the perfect-extraction oracle behind every earlier number, so +0.499 is an upper bound.'},
 {P:.923,R:.020,F1:.039,MCC:.006,note:'Symbols come from the extractor, with oracle paths substituted where the symbol matched. Precision recovers, recall collapses to 0.020. No signal.'},
 {P:.046,R:.062,F1:.053,MCC:-.935,cm:[38,791,571,7],note:'The literal pipeline, extracted paths used as-is. 791 false alarms against 38 real catches. Strongly anti-correlated with the truth.'}];
$('#taxstats').innerHTML=['Precision','Recall','F1'].map(n=>`<div><span>${n}</span><span class="trk"><span class="fill"></span></span><b></b></div>`).join('');
function showCond(i){const c=C[i],mk=$('#mccmk'),pct=(c.MCC+1)/2*100;
 mk.style.left=pct+'%';mk.className='mk '+(c.MCC<0?'neg':c.MCC>.1?'pos':'');
 const b=$('#mccv');b.textContent='MCC '+sgn(c.MCC);
 b.style.transform=pct<14?'translateX(calc(50% - .9rem))':pct>86?'translateX(calc(-50% + .9rem))':'none';
 $$('#taxstats > div').forEach((s,j)=>{const v=[c.P,c.R,c.F1][j];s.querySelector('.fill').style.width=v*100+'%';s.querySelector('b').textContent=v.toFixed(3)});
 $('#taxcm').innerHTML=c.cm?`<div class="cm"><div>True positives<b>${c.cm[0]}</b></div><div class="bad">False positives<b>${c.cm[1]}</b></div><div class="bad">Missed<b>${c.cm[2]}</b></div><div>True negatives<b>${c.cm[3]}</b></div></div>`:'';
 $('#condnote').textContent=c.note}
/* the light behind the page turns red when the pipeline does */
seg('condseg',d=>{showCond(+d.c);window.glassMood&&glassMood(+d.c===2?1:0)});showCond(0);

/* finding 7: reliability */
const REL={
 single:{name:'One compound question',b:[[.044,.019,309],[.148,.013,75],[.253,.081,37],[.353,.147,34],[.445,.085,47],[.556,.118,93],[.653,.068,190],[.751,.057,418],[.838,.120,366],[.970,.810,615]]},
 split:{name:'Three split questions',b:[[.059,.021,187],[.153,.006,167],[.248,.025,118],[.345,.012,167],[.445,.033,150],[.547,.033,180],[.644,.060,166],[.745,.128,219],[.848,.314,293],[.945,.853,537]]}};
(function(){
 const el=$('#rel');
 function draw(){
  const W=Math.max(300,Math.round(el.clientWidth||600)),small=W<520,H=small?Math.round(W*.95):400;
  const L=small?44:52,R=12,T=14,B=46,pw=W-L-R,ph=H-T-B;
  const px=v=>L+v*pw,py=v=>T+(1-v)*ph,rad=n=>Math.max(4,Math.sqrt(n)*(small?.45:.62));
  let g='';
  for(let i=0;i<=4;i++){const v=i/4,t=v.toFixed(2).replace(/0$/,'');
   g+=`<line class="g" x1="${L}" x2="${W-R}" y1="${py(v)}" y2="${py(v)}"/><text class="tx" x="${L-8}" y="${py(v)+4}" text-anchor="end">${t}</text><text class="tx" x="${px(v)}" y="${H-B+18}" text-anchor="${i===4?'end':i===0?'start':'middle'}">${t}</text>`}
  g+=`<line class="diag" x1="${px(0)}" y1="${py(0)}" x2="${px(1)}" y2="${py(1)}"/>`;
  g+=`<text class="ax" x="${L+pw/2}" y="${H-6}" text-anchor="middle">Jev's mean P(omitted) in the bin</text>`;
  g+=`<text class="ax" transform="translate(13 ${T+ph/2}) rotate(-90)" text-anchor="middle">Share actually omitted</text>`;
  const wb=REL.single.b[8],lx=px(.03),ly=py(small?.78:.72);
  g+=`<line class="lead" x1="${px(.355)}" y1="${ly+13}" x2="${px(wb[0])-rad(wb[2])-3}" y2="${py(wb[1])-rad(wb[2])+2}"/>`;
  g+=`<text class="ann" x="${lx}" y="${ly-8}"><tspan x="${lx}">Worst bin, compound variant:</tspan><tspan x="${lx}" dy="16">Jev said 0.84, reality was 0.12</tspan></text>`;
  for(const k of ['single','split']){const s=REL[k];
   g+=`<polyline class="pl-${k}" points="${s.b.map(b=>px(b[0])+','+py(b[1])).join(' ')}"/>`;
   s.b.forEach((b,i)=>{g+=`<g class="dot" tabindex="0" data-k="${k}" data-i="${i}" role="img" aria-label="${s.name}: predicted ${b[0].toFixed(3)}, observed ${b[1].toFixed(3)}, n=${b[2]}"><circle class="dt-${k}" cx="${px(b[0])}" cy="${py(b[1])}" r="${rad(b[2])}"/><circle class="hit" cx="${px(b[0])}" cy="${py(b[1])}" r="${rad(b[2])+8}"/></g>`})}
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Reliability diagram. Both Jev variants sit far below the diagonal for predicted P(omitted) between 0.1 and 0.9, meaning Jev overstates omission. Only the top bin comes close to the diagonal.">${g}</svg><div class="rtip" id="rtip"></div>`;
 }
 draw();let rw=el.clientWidth;addEventListener('resize',()=>{if(Math.abs(el.clientWidth-rw)>8){rw=el.clientWidth;draw()}});
 function show(e){const tip=$('#rtip'),d=e.target.closest&&e.target.closest('.dot');if(!d){tip.classList.remove('on');return}
  const s=REL[d.dataset.k],b=s.b[+d.dataset.i],r=el.getBoundingClientRect(),c=d.querySelector('circle').getBoundingClientRect();
  tip.innerHTML=`<b>${s.name}</b><br>Predicted ${b[0].toFixed(3)}, observed ${b[1].toFixed(3)}<br>${b[2]} requirements`;
  tip.classList.add('on');const hw=tip.offsetWidth/2;
  tip.style.left=Math.min(Math.max(c.left+c.width/2-r.left,hw),r.width-hw)+'px';tip.style.top=(c.top-r.top)+'px'}
 el.addEventListener('pointerover',show);el.addEventListener('focusin',show);
 el.addEventListener('pointerleave',()=>$('#rtip').classList.remove('on'));el.addEventListener('focusout',()=>$('#rtip').classList.remove('on'));
 const bins=['0.0–0.1','0.1–0.2','0.2–0.3','0.3–0.4','0.4–0.5','0.5–0.6','0.6–0.7','0.7–0.8','0.8–0.9','0.9–1.0'];
 $('#reltable').innerHTML='<table class="data"><thead><tr><th>P(omitted) bin</th><th>Compound: predicted</th><th>observed</th><th>n</th><th>Split: predicted</th><th>observed</th><th>n</th></tr></thead><tbody>'+bins.map((bn,i)=>{const a=REL.single.b[i],c=REL.split.b[i];return `<tr><td>${bn}</td><td>${a[0].toFixed(3)}</td><td>${a[1].toFixed(3)}</td><td>${a[2]}</td><td>${c[0].toFixed(3)}</td><td>${c[1].toFixed(3)}</td><td>${c[2]}</td></tr>`}).join('')+'</tbody></table><p class="cap">Overall: compound Brier 0.316, ECE 0.390, AUROC 0.910. Split Brier 0.234, ECE 0.323, AUROC 0.936. Mid-tier judge as a 0/1 forecaster: Brier 0.126. Source: results/b7_calibration.txt.</p>';
})();
})();
