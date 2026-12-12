/* BuildCost Premium 3D: a city that extrudes from flat 2D plan footprints into 3D */
(()=>{
document.documentElement.classList.add('js3d');
const c=document.createElement('canvas');c.id='bc3d';document.body.prepend(c);
const x=c.getContext('2d');let W,H,D;
const rs=()=>{D=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;c.width=W*D;c.height=H*D;x.setTransform(D,0,0,D,0,0)};
addEventListener('resize',rs);rs();
const B=[],N=7;
for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){
  if(Math.random()<.3)continue;const d=Math.hypot(i,j)/N;
  B.push({x:i*1.6,z:j*1.6,w:.45+Math.random()*.45,h:(.5+Math.random()*3)*Math.max(.25,1.3-d),p:Math.random()*.6+d*.8,d})}
let t0=performance.now(),mx=0,my=0,sc=0,smx=0,smy=0,ssc=0;
addEventListener('pointermove',e=>{mx=e.clientX/W-.5;my=e.clientY/H-.5});
addEventListener('scroll',()=>{sc=scrollY/Math.max(1,document.documentElement.scrollHeight-H)},{passive:true});
window.bc3dRise=()=>{t0=performance.now()};
const ease=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
function proj(X,Y,Z,a,tl){const ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(tl),st=Math.sin(tl);
  const u=X*ca-Z*sa,v=X*sa+Z*ca,y=Y*ct-v*st,z=Y*st+v*ct+17,f=H*1.25/z;
  return[W/2+u*f,H*.58-y*f,z]}
function frame(now){
  smx+=(mx-smx)*.05;smy+=(my-smy)*.05;ssc+=(sc-ssc)*.06;
  const dk=document.body.classList.contains('dark-theme'),cv=dk?'241,239,233':'19,20,23',el=(now-t0)/1000,a=el*.03+ssc*1.2+smx*.25,tl=.95-smy*.08-ssc*.15;
  x.clearRect(0,0,W,H);
  const L=B.map(b=>{const p=proj(b.x,0,b.z,a,tl);return{b,z:p[2]}}).sort((p,q)=>q.z-p.z);
  for(const{b}of L){
    const k=ease((el-.3-b.p)/1.8),h=b.h*k,s=b.w,fade=Math.max(.08,1-b.d*.9);
    const cs=[[-s,-s],[s,-s],[s,s],[-s,s]];
    const bot=cs.map(q=>proj(b.x+q[0],0,b.z+q[1],a,tl)),top=cs.map(q=>proj(b.x+q[0],h,b.z+q[1],a,tl));
    x.globalAlpha=fade;
    if(k<.02){x.strokeStyle='rgba(47,143,119,.6)';x.lineWidth=1;x.beginPath();bot.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.stroke();continue}
    const sides=[0,1,2,3].map(i=>({i,z:(bot[i][2]+bot[(i+1)%4][2])/2})).sort((p,q)=>q.z-p.z);
    sides.forEach((sd,n)=>{const i=sd.i,j=(i+1)%4;
      x.fillStyle=dk?`rgba(${22+n*5},${24+n*5},${27+n*5},.94)`:`rgba(${250-n*5},${248-n*5},${243-n*5},.95)`;x.strokeStyle=`rgba(${cv},.12)`;
      x.beginPath();x.moveTo(bot[i][0],bot[i][1]);x.lineTo(bot[j][0],bot[j][1]);x.lineTo(top[j][0],top[j][1]);x.lineTo(top[i][0],top[i][1]);x.closePath();x.fill();x.stroke()});
    x.fillStyle=dk?'rgba(241,239,233,.05)':'rgba(19,20,23,.04)';x.strokeStyle='rgba(47,143,119,.55)';
    x.beginPath();top.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fill();x.stroke()}
  x.globalAlpha=1;requestAnimationFrame(frame)}
if(matchMedia('(prefers-reduced-motion:reduce)').matches){t0=-1e5}
requestAnimationFrame(frame);
/* scroll reveal: sections tilt up out of the page */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in3d');io.unobserve(e.target)}}),{threshold:.04});
addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('section:not(.login-screen)').forEach(s=>io.observe(s));
  const ls=document.getElementById('login-screen'),pn=document.querySelector('.login-panel');
  if(ls&&pn){const tb=document.createElement('button');tb.id='login-theme';tb.type='button';tb.textContent='THEME';tb.onclick=()=>document.getElementById('theme-toggle')?.click();ls.appendChild(tb);
    document.getElementById('login-form')?.addEventListener('submit',()=>setTimeout(window.bc3dRise,150))}
});
})();
