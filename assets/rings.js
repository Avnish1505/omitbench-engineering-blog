/* Find the broken ring. Then the 60 rings stand for 60 planted omissions:
   the rule caught 271 of 609 (27 in 60), the mid-tier judge B5 caught 511 of 609 (50 in 60). */
(function(){
const box=document.getElementById('rings'),say=document.getElementById('say'),show=document.getElementById('show'),who=document.getElementById('who');
const N=60,TOTAL=609,D=[{n:271,name:'My rule'},{n:511,name:'The LLM judge'}];
const odd=8+Math.floor(Math.random()*44),turn=45*Math.floor(Math.random()*8);
box.innerHTML=Array.from({length:N},(_,i)=>`<i data-i="${i}"${i===odd?' class="odd"':''}><svg viewBox="0 0 20 20"${i===odd?` style="rotate:${turn}deg"`:''}><circle cx="10" cy="10" r="8" pathLength="100"/></svg></i>`).join('');
const rings=[...box.children];
let done=false;
function tell(k,first){
  const d=D[k],hit=Math.round(d.n/TOTAL*N);
  box.classList.toggle('judge',k===1);
  rings.forEach((e,i)=>e.classList.toggle('hit',i<hit));
  say.innerHTML=`${first?'There it is. That gap is a silent omission. ':''}${d.name} caught about ${hit} in every ${N}.<span>${d.n} of the ${TOTAL} omissions I planted. Red ones got through.</span>`;
}
function reveal(){
  if(done)return;done=true;
  const o=rings[odd].getBoundingClientRect();
  rings.forEach(e=>{const r=e.getBoundingClientRect();e.style.setProperty('--d',Math.round(Math.hypot(r.x-o.x,r.y-o.y)*.9))});
  const back=document.activeElement===show;
  show.hidden=true;who.hidden=false;box.classList.add('done');tell(0,true);
  if(back)who.firstElementChild.focus();
  setTimeout(()=>rings.forEach((e,i)=>e.style.setProperty('--d',i*6)),1600);
}
box.addEventListener('click',e=>{
  const r=e.target.closest('i');if(!r||done)return;
  if(+r.dataset.i===odd)return reveal();
  r.classList.remove('no');void r.offsetWidth;r.classList.add('no');
  say.textContent='That one is whole. Keep looking.';
});
show.addEventListener('click',reveal);
who.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  for(const x of who.children)x.setAttribute('aria-pressed',String(x===b));tell(+b.dataset.n)});
})();
