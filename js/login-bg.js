/* Animated AC background behind the manager login card. Visual only. */
(function(){
const ls=document.getElementById('loginScreen');if(!ls)return;
const c=document.createElement('canvas');c.id='loginBg';c.setAttribute('aria-hidden','true');ls.prepend(c);
const g=c.getContext('2d'),TAU=Math.PI*2,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const flakes=Array.from({length:55},(_,i)=>({x:(i*0.618)%1,y:(i*0.377)%1,r:3+i%6,v:.02+(i%7)*.007}));
function flake(x,y,r,a){g.save();g.translate(x,y);g.rotate(a);g.beginPath();
 for(let i=0;i<6;i++){g.rotate(TAU/6);g.moveTo(0,0);g.lineTo(0,r);g.moveTo(0,r*.55);g.lineTo(r*.3,r*.82);g.moveTo(0,r*.55);g.lineTo(-r*.3,r*.82)}
 g.stroke();g.restore()}
function fan(x,y,r,a){g.save();g.translate(x,y);g.rotate(a);g.fillStyle='rgba(94,234,212,.22)';
 for(let i=0;i<5;i++){g.rotate(TAU/5);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(r,-r*.65,r*.9,r*.12);g.quadraticCurveTo(r*.5,r*.35,0,0);g.fill()}
 g.strokeStyle='rgba(94,234,212,.4)';g.lineWidth=2;g.beginPath();g.arc(0,0,r*1.05,0,TAU);g.stroke();g.restore()}
function draw(now){
 requestAnimationFrame(draw);
 const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
 const d=Math.min(devicePixelRatio||1,2),t=now/1000*(calm?.25:1);
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=w*d;c.height=h*d}
 g.setTransform(d,0,0,d,0,0);
 const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#06243d');bg.addColorStop(.5,'#063b46');bg.addColorStop(1,'#020c12');
 g.fillStyle=bg;g.fillRect(0,0,w,h);
 fan(w*.04,h*.08,70,t*2.2);fan(w*.97,h*.9,95,-t*1.6);
 /* cool air waves */
 g.lineWidth=2.5;
 for(let k=0;k<7;k++){g.strokeStyle=`rgba(125,226,255,${.16+.05*(k%3)})`;g.beginPath();
  for(let x=0;x<=w+8;x+=8){const y=h*(.06+k*.15)+Math.sin(x/55-t*2.4+k)*14+Math.sin(x/130-t+k*2)*18;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}
 g.strokeStyle='rgba(225,248,255,.75)';g.lineWidth=1.2;
 for(const f of flakes){const y=((f.y+t*f.v)%1)*(h+40)-20,x=f.x*w+Math.sin(t*.8+f.y*9)*16;flake(x,y,f.r,t*.6+f.x*6)}
}
requestAnimationFrame(draw);
})();
