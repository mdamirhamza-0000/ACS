/* AVROK 3D opening + animated service showcase. Visual only: login and role logic stay in index.html. */
(function(){
const gate=document.getElementById('roleGate'),splash=document.getElementById('avrokSplash');
if(!gate)return;
if(splash)splash.innerHTML='<canvas id="vx"></canvas><div class="name"><b aria-label="AVROK"><i style="animation-delay:2.7s">A</i><i style="animation-delay:2.9s">V</i><i style="animation-delay:3.1s">R</i><i style="animation-delay:3.3s">O</i><i style="animation-delay:3.5s">K</i></b><span>COOLING SYSTEM</span><small>Cooler Today\u2026 Healthier Tomorrow</small></div>';
gate.classList.add('av-show');
gate.insertAdjacentHTML('afterbegin','<canvas id="bg" aria-hidden="true"></canvas><div class="av-head"><div class="sign"><span>AVROK</span><small>COOLING SYSTEM</small></div><img src="avrok-logo.jpg" alt="AVROK logo"></div><canvas id="sim" aria-label="Animated AC service demonstration"></canvas><div class="info" id="info"><h2 id="h"></h2><p id="d"></p></div><div class="dots" id="dots"></div>');
const $=i=>document.getElementById(i),TAU=Math.PI*2,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function fit(c){const r=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=w*r;c.height=h*r}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);return[x,w,h]}
const S=[
['AVROK Cooling System','Complete AC care in one place: fast cooling, reliable service, energy saving and healthy air.'],
['AC Installation','Secure mounting, piping and testing to get your new AC running.'],
['AC Repair','Low cooling, noise or water leakage: we find the fault and fix it.'],
['Deep Cleaning','Filter, coil and blower cleaning for fresher air and faster cooling.'],
['Gas Filling & Leak Repair','We find and seal the leak, then refill the right amount of gas.'],
['Annual Maintenance (AMC)','Scheduled servicing all year round, for fewer surprises.'],
['Uninstall & Shifting','Safe removal and reinstallation when you move home or office.']];
let cur=0,since=performance.now(),spin=0,drag=null;
S.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',s[0]);b.onclick=()=>show(i);$('dots').appendChild(b)});
function text(){$('h').textContent=S[cur][0];$('d').textContent=S[cur][1];[...$('dots').children].forEach((b,i)=>b.classList.toggle('on',i===cur))}
function show(i){cur=i;since=performance.now();text();$('info').animate&&$('info').animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],350)}
text();
const sim=$('sim');
let sx=0;sim.addEventListener('pointerdown',e=>sx=e.clientX);sim.addEventListener('pointerup',e=>{const d=e.clientX-sx;if(Math.abs(d)>60){spin=0;show((cur+(d<0?1:S.length-1))%S.length)}});
addEventListener('pointerup',()=>drag=null);addEventListener('pointercancel',()=>drag=null);
addEventListener('pointermove',e=>{if(drag!==null){spin+=(e.clientX-drag)*.008;drag=e.clientX}});
let x,W,H;
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=v=>{v=cl(v);return v*v*(3-2*v)},seg=(u,a,b)=>ease((u-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k;
function rr(a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
function lg(a,b,c,d,cols){const g=x.createLinearGradient(a,b,c,d);cols.forEach((q,i)=>g.addColorStop(i/(cols.length-1),q));return g}
function fr(a,b,w,h,r,f,s){rr(a,b,w,h,r);x.fillStyle=f;x.fill();if(s){x.strokeStyle=s;x.lineWidth=1;x.stroke()}}
function sh(on,blur=16,dy=10){x.shadowColor=on?'rgba(0,0,0,.45)':'transparent';x.shadowBlur=on?blur:0;x.shadowOffsetY=on?dy:0}
function txt(s,a,b,size,col,w=600,al='center'){x.font=`${w} ${size}px Poppins,system-ui,sans-serif`;x.fillStyle=col;x.textAlign=al;x.textBaseline='middle';x.fillText(s,a,b)}
function circ(a,b,r,f,s,w=1){x.beginPath();x.arc(a,b,r,0,TAU);if(f){x.fillStyle=f;x.fill()}if(s){x.strokeStyle=s;x.lineWidth=w;x.stroke()}}
function room(cool,t){
 x.fillStyle=lg(0,0,0,215,[`rgb(${mix(214,176,cool)},${mix(188,205,cool)},${mix(160,214,cool)})`,`rgb(${mix(186,140,cool)},${mix(160,176,cool)},${mix(136,188,cool)})`]);x.fillRect(0,0,360,270);
 let g=x.createRadialGradient(150,40,10,180,100,250);g.addColorStop(0,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(0,0,0,.18)');x.fillStyle=g;x.fillRect(0,0,360,270);
 x.fillStyle=lg(0,218,0,270,['#8a6243','#4a3120']);x.fillRect(0,218,360,52);x.strokeStyle='#00000033';x.lineWidth=1;for(let i=-6;i<=6;i++){x.beginPath();x.moveTo(180+i*30,218);x.lineTo(180+i*55,270);x.stroke()}
 x.fillStyle='#f4efe8';x.fillRect(0,213,360,6);decor()}
function unit(cx,cy,o={}){const{flap=0,lid=0,temp=null,led='#22c55e',filter=1,dirt=0,t=0}=o,a=cx-115,b=cy-36;
 sh(1,20,12);rr(a,b,230,70,14);x.fillStyle=lg(0,b,0,b+70,['#ffffff','#eef1f4','#cfd6de']);x.fill();sh(0);
 x.strokeStyle='#9aa5b1';x.lineWidth=1;for(let i=0;i<34;i++){x.beginPath();x.moveTo(a+16+i*6,b+4);x.lineTo(a+19+i*6,b+9);x.stroke()}
 if(lid>.02){fr(a+10,b+11,210,40,4,'#1f2933');
  for(let i=0;i<68;i++){x.strokeStyle=i%2?'#cbd5e1':'#64748b';x.beginPath();x.moveTo(a+14+i*2.3,b+13);x.lineTo(a+14+i*2.3,b+34);x.stroke()}
  x.strokeStyle='#c2703d';x.lineWidth=3;for(const y of[b+17,b+27]){x.beginPath();x.moveTo(a+12,y);x.lineTo(a+172,y);x.stroke()}
  fr(a+174,b+13,42,36,3,'#14532d');for(let i=0;i<9;i++)fr(a+179+(i%3)*12,b+18+(i/3|0)*10,7,5,1,i===4?led:'#d4d4d8');
  fr(a+14,b+37,156,13,6,lg(0,b+37,0,b+50,['#111827','#4b5563','#111827']));x.strokeStyle='#9ca3af';x.lineWidth=1;for(let i=0;i<16;i++){const q=(i*10+t*60)%154;x.beginPath();x.moveTo(a+15+q,b+38);x.lineTo(a+15+q,b+49);x.stroke()}
  if(filter){const y=b+12;x.globalAlpha=.85;fr(a+14,y,156,23,2,'rgba(30,41,59,.25)','#e2e8f0');x.strokeStyle='#e2e8f066';for(let i=8;i<156;i+=8){x.beginPath();x.moveTo(a+14+i,y);x.lineTo(a+14+i,y+23);x.stroke()}x.globalAlpha=1}}
 const ph=40*(1-lid*.75),py=b+11-lid*40;
 sh(lid>.02,10,6);fr(a+7,py,216,ph,7,lg(0,py,0,py+ph,['#fdfefe','#e6eaef']),'#c3ccd6');sh(0);
 x.fillStyle='rgba(255,255,255,.8)';x.fillRect(a+14,py+4,200,2);
 if(lid<.4){txt('AVROK',cx-52,py+ph*.52,13,'#0a2f8f',800);if(temp!==null){fr(cx+50,py+9,44,22,5,'#0b1220');txt(temp+'°',cx+72,py+21,14,'#5eead4')}}
 circ(a+216,b+57,2.4,led);
 fr(a+18,b+54,188,10,4,'#111827');x.strokeStyle='#475569';for(let i=0;i<12;i++){x.beginPath();x.moveTo(a+26+i*15,b+55);x.lineTo(a+26+i*15,b+63);x.stroke()}
 const d=flap*13;sh(flap>.1,6,4);x.beginPath();x.moveTo(a+18,b+61);x.lineTo(a+206,b+61);x.lineTo(a+212,b+64+d);x.lineTo(a+12,b+64+d);x.closePath();x.fillStyle=lg(0,b+61,0,b+66+d,['#f8fafc','#b8c2cc']);x.fill();sh(0)}
function mist(cx,y,t,k){if(k<=0)return;for(let i=0;i<75;i++){const u=(t*.4+i*.0133*7)%1,s=((i*37)%75)/75-.5,px=cx+s*(170+u*110)+Math.sin(t*2+i+u*6)*9*u,py=y+u*105,r=6+u*24,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(235,252,255,${.3*(1-u)*k})`);g.addColorStop(1,'rgba(235,252,255,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2)}}
function pipe(p,col,w,flow,t){x.lineCap=x.lineJoin='round';const path=()=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]))};
 path();x.strokeStyle='#0006';x.lineWidth=w+2;x.stroke();path();x.strokeStyle=col;x.lineWidth=w;x.stroke();path();x.strokeStyle='#fff5';x.lineWidth=w*.3;x.stroke();
 if(flow){path();x.setLineDash([3,10]);x.lineDashOffset=-t*40;x.strokeStyle='#e6fffb';x.lineWidth=w*.5;x.stroke();x.setLineDash([])}}
function outdoor(a,b,spin){sh(1);fr(a,b,132,88,7,lg(0,b,0,b+88,['#f1f3f5','#c4ccd4']),'#8b95a1');sh(0);
 circ(a+52,b+44,37,'#1f2937');x.save();x.translate(a+52,b+44);x.rotate(spin);for(let i=0;i<4;i++){x.rotate(TAU/4);x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(34,-22,31,4);x.quadraticCurveTo(18,12,0,0);x.fillStyle='#6b7280';x.fill()}x.restore();circ(a+52,b+44,8,'#d1d5db');
 for(let r=14;r<=36;r+=6)circ(a+52,b+44,r,null,'#cbd5e1aa');txt('AVROK',a+110,b+16,9,'#0a2f8f',800);for(let i=0;i<7;i++)fr(a+98,b+32+i*7,26,3,1,'#8b95a1')}
function driver(a,b,ang){x.save();x.translate(a,b);x.rotate(ang);sh(1,6,4);fr(0,-2,30,4,1,'#9ca3af');fr(28,-7,34,14,6,lg(0,-7,0,7,['#fbbf24','#b45309']));sh(0);x.restore()}
function gauge(a,b,v){sh(1,8,4);circ(a,b,27,'#e5e7eb','#374151',4);sh(0);for(let i=0;i<=10;i++){const q=2.36+i*.471;x.strokeStyle=i>7?'#dc2626':'#374151';x.lineWidth=1.5;x.beginPath();x.moveTo(a+Math.cos(q)*18,b+Math.sin(q)*18);x.lineTo(a+Math.cos(q)*23,b+Math.sin(q)*23);x.stroke()}
 const q=2.36+v*4.71;x.strokeStyle='#dc2626';x.lineWidth=2;x.beginPath();x.moveTo(a,b);x.lineTo(a+Math.cos(q)*20,b+Math.sin(q)*20);x.stroke();circ(a,b,3,'#111');txt('PSI',a,b+14,8,'#374151')}
function carton(a,b,w,h){sh(1);fr(a,b,w,h,3,lg(0,b,0,b+h,['#d0a36c','#a97a47']),'#7c5530');sh(0);x.fillStyle='#e8cf9f';x.fillRect(a+w/2-14,b,28,h)}
function limb(ax,ay,bx,by,w,c){x.lineCap='round';x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(ax,ay);x.lineTo(bx,by);x.stroke();x.strokeStyle='rgba(255,255,255,.13)';x.lineWidth=w*.35;x.beginPath();x.moveTo(ax-1.5,ay);x.lineTo(bx-1.5,by);x.stroke()}
function arm(sx,sy,hx,hy,bend,sleeve){const L=36;let dx=hx-sx,dy=hy-sy,d=Math.hypot(dx,dy)||1;const D=Math.min(d,L*1.98);dx/=d;dy/=d;hx=sx+dx*D;hy=sy+dy*D;const h=Math.sqrt(Math.max(0,L*L-D*D/4)),ex=sx+dx*D/2-dy*h*bend,ey=sy+dy*D/2+dx*h*bend;
 limb(sx,sy,ex,ey,13,sleeve);limb(ex,ey,hx,hy,9,'#c68a63');circ(hx,hy,5.5,'#d39a72')}
function ladder(px,top){for(const s of[-1,1])limb(px+s*16,top-6,px+s*30,262,5,'#aab2bd');for(let y=top;y<258;y+=20){const w=16+14*(y-top+6)/(268-top);limb(px-w,y,px+w,y,4,'#d5dbe2')}}
function tech(px,feet,d,h1,h2,t){const b=Math.sin(t*2.2)*1.2,hip=feet-62,sy=hip-48+b,hx=px+d*3;
 sh(1,10,5);x.beginPath();x.ellipse(px,feet+2,24,4,0,0,TAU);x.fillStyle='#0004';x.fill();sh(0);
 for(const s of[-1,1]){limb(px+s*7,hip,px+s*9,hip+31,14,'#1e2d4a');limb(px+s*9,hip+31,px+s*10,feet-5,12,'#1e2d4a');fr(px+s*10-8+d*3,feet-7,18,9,4,'#17120f')}
 arm(px-d*13,sy+6,h2[0],h2[1],d,'#0b5f58');
 x.beginPath();x.moveTo(px-18,sy);x.quadraticCurveTo(px,sy-9,px+18,sy);x.lineTo(px+13,hip+4);x.lineTo(px-13,hip+4);x.closePath();x.fillStyle=lg(px-18,0,px+18,0,['#0f766e','#17a394','#0b5f58']);x.fill();
 fr(px-14,hip-1,28,8,2,'#3f2d1d');fr(px+d*4,hip,9,13,2,'#92602f');txt('AVROK',px+d*2,sy+17,7,'#fff',800);
 fr(hx-4,sy-12,9,12,3,'#b87d57');const hy=sy-22;circ(hx,hy,13,lg(hx-13,hy,hx+13,hy,['#e0a981','#b97c56']));
 circ(hx-d*9,hy+1,3.5,'#b97c56');x.fillStyle='#231812';x.beginPath();x.arc(hx-d*2,hy-1,13.5,d>0?1.9:-.9,d>0?4.6:1.25);x.fill();
 circ(hx+d*6,hy-1,1.5,'#1b120d');limb(hx+d*4,hy-5,hx+d*9,hy-5,1.6,'#231812');limb(hx+d*3,hy+7,hx+d*8,hy+7,1.3,'#7c3f2b');
 x.fillStyle='#0d9488';x.beginPath();x.arc(hx,hy-5,14,Math.PI,TAU);x.fill();fr(hx+(d>0?2:-22),hy-8,20,5,2.5,'#0f766e');
 arm(px+d*13,sy+6,h1[0],h1[1],d,'#139184')}
function people(i,t,u){const j=Math.sin(t*14)*2.5;
 if(i===1){const ac=seg(u,2.4,4.4);ladder(40,196);
  let h1=[94,62+j*.4],h2=[84,82];if(u>2.4){const y=mix(190,76,ac);h1=[70,y+8];h2=[68,y+28]}if(u>4.4){h1=[64,72+j*.5];h2=[60,100]}if(u>6.2){h1=[62,135];h2=[24,140]}tech(40,196,1,h1,h2,t)}
 if(i===2){ladder(38,200);const work=u>3.6&&u<4.6,open=u<1.6||u>5.6,h1=work?[88,100+j]:open&&u<6.8?[68,62]:u>6.8?[66,140]:[76,104];tech(38,200,1,h1,open&&u<6.8?[68,86]:[46,128],t)}
 if(i===3){const jet=u>2.4&&u<4.6,w=seg(u,2.4,4.6),h1=jet?[126+w*140,108+j*.4]:u>1&&u<6?[252,mix(70,165,seg(u,1.2,2.2)-seg(u,5,5.9))]:[292,170];if(jet){pipe([[126+w*140,108],[300,205],[360,240]],'#2563eb',4)}tech(322,262,-1,h1,jet?[140+w*140,116]:[h1[0]+8,h1[1]+18],t)}
 if(i===4){const h1=u<1.4?[190,190]:u<3.4?[193,196+j]:[132,121+j*.3],h2=u<3.4?[180,208]:[126,100];tech(160,252,u<3.4?1:-1,h1,h2,t)}
 if(i===6&&u<4.6){const y=mix(64,170,seg(u,.6,2)),out=seg(u,3.6,4.5);ladder(34,y<120?196:240);
  x.globalAlpha=1-out;tech(34,mix(196,262,seg(u,.6,2)),1,[72,y+6],[66,y+30],t);tech(326,mix(196,262,seg(u,.6,2)),-1,[288,y+6],[294,y+30],t);x.globalAlpha=1}}
function decor(){sh(1,10,5);fr(8,172,10,46,3,'#5b3b25');fr(342,192,3,26,1,'#14532d');sh(0);
 for(let i=0;i<9;i++){x.save();x.translate(343,196);x.rotate(-1.5+i*.37);x.beginPath();x.ellipse(0,-20,5,19,0,0,TAU);x.fillStyle=i%2?'#166534':'#22803f';x.fill();x.restore()}
 sh(1,10,6);x.beginPath();x.moveTo(328,196);x.lineTo(358,196);x.lineTo(353,228);x.lineTo(333,228);x.closePath();x.fillStyle=lg(328,0,358,0,['#d97746','#9a4a22']);x.fill();
 fr(182,4,0,0,0,'#000');sh(0);x.fillStyle='rgba(255,255,255,.07)';x.beginPath();x.moveTo(0,0);x.lineTo(90,0);x.lineTo(210,218);x.lineTo(60,218);x.fill();
 circ(332,30,15,'#f8fafc','#7c5530',3);limb(332,30,332,21,1.5,'#111');limb(332,30,339,33,1.5,'#111')}
const grain=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),d=g.createImageData(128,128);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=16}g.putImageData(d,0,0);return c})();
const scene=[
 (t,u)=>{const on=seg(u,.6,2),k=seg(u,1.4,3),T=Math.round(mix(34,18,seg(u,1.5,6.5)));room(k,t);
  x.fillStyle=lg(0,120,0,190,[k<.5?'#fdba74':'#7dd3fc','#fef3c7']);fr(16,120,54,70,3,x.fillStyle,'#fff');x.fillStyle='#fff';x.fillRect(42,120,3,70);x.fillRect(16,153,54,3);
  unit(180,72,{flap:on,temp:T});mist(180,112,t,k);return on<1?'Switching on the AC':T>18?'Cooling the room':'Room is cool'},
 (t,u)=>{room(seg(u,6,7.5),t);const pr=seg(u,0,1),ac=seg(u,2.4,4.4),pp=seg(u,4.4,6),on=seg(u,6,7);
  if(ac<1){x.globalAlpha=pr;fr(80,50,200,44,3,lg(0,50,0,94,['#aab4bf','#7b8794']),'#4b5563');for(const[i,a]of[96,148,212,264].entries()){const d=seg(u,.8+i*.35,1.15+i*.35);circ(a,60,4,d?'#e5e7eb':'#374151','#1f2937');x.strokeStyle='#374151';x.beginPath();x.moveTo(a-3,60);x.lineTo(a+3,60);x.stroke();if(d>0&&d<1)driver(a+2,62,.7+Math.sin(t*30)*.08)}
   fr(150,78,60,9,4,'#facc15','#854d0e');circ(180+Math.sin(u*5)*9*(1-seg(u,1,2.2)),82.5,3,'#bbf7d0','#166534');x.globalAlpha=1}
  if(pp>0){const e=mix(108,226,pp);pipe([[292,86],[318,86],[318,e]],'#c2703d',5);pipe([[292,96],[308,96],[308,e]],'#e8e8e8',7)}
  if(u>2.4)unit(180,mix(190,76,ac),{flap:on,temp:u>6?18:null,led:u>6?'#22c55e':'#475569'});mist(180,118,t,on);
  return u<2.4?'Step 1: Bracket and levelling':u<4.4?'Step 2: Mounting the indoor unit':u<6?'Step 3: Connecting copper pipes':'Step 4: Testing the AC'},
 (t,u)=>{const open=seg(u,.5,1.6)-seg(u,5.6,6.6),fixed=u>4.6,led=fixed?'#22c55e':(Math.sin(t*9)>0?'#ef4444':'#7f1d1d');room(seg(u,6.4,7.4),t);
  unit(180,100,{lid:open,led,t:fixed?t:0,flap:seg(u,6.4,7),temp:u>6.6?18:null,filter:0});
  const m=seg(u,1.6,2.4)-seg(u,5,5.6);if(m>0){const my=mix(280,170,m);pipe([[292,my],[280,my-35],[260,108]],'#dc2626',3);pipe([[312,my],[300,my-45],[282,108]],'#111827',3);sh(1);fr(274,my,54,62,7,'#f59e0b','#92400e');sh(0);fr(280,my+7,42,22,3,'#d9f99d');txt(fixed?'OK ✓':u>2.6?'ERR':'...',301,my+18,12,'#14532d',800);circ(301,my+46,10,'#1f2937','#fef3c7',2)}
  if(u>3.6&&u<4.6){driver(264,104,.9+Math.sin(t*25)*.1);for(let i=0;i<6;i++)circ(258+Math.cos(i*2+t*20)*10,104+Math.sin(i*3+t*17)*9,1.2,'#fde047')}
  mist(180,142,t,seg(u,6.8,7.8));return u<1.6?'Step 1: Opening the cover':u<3.6?'Step 2: Checking the fault':u<4.6?'Step 3: Fixing the part':'Fault fixed, AC running'},
 (t,u)=>{room(seg(u,6.6,7.6),t);const open=seg(u,.3,1.2)-seg(u,6,6.8),out=seg(u,1.2,2.2)-seg(u,5,5.9),wash=seg(u,2.4,4.6);
  unit(180,66,{lid:open,filter:out<.02,flap:seg(u,6.8,7.4),temp:u>7?18:null,t});
  if(out>.02){const fx=110,fy=mix(44,138,out);sh(1);fr(fx,fy,140,54,4,'#e5e7eb','#64748b');sh(0);fr(fx+6,fy+6,128,42,2,'#f8fafc');x.strokeStyle='#64748b';x.lineWidth=.7;for(let i=8;i<128;i+=7){x.beginPath();x.moveTo(fx+6+i,fy+6);x.lineTo(fx+6+i,fy+48);x.stroke()}for(let j=12;j<42;j+=7){x.beginPath();x.moveTo(fx+6,fy+j);x.lineTo(fx+134,fy+j);x.stroke()}
   for(let i=0;i<150;i++){const px=(i*53)%124,py=(i*29)%40;if(px/124>wash)circ(fx+8+px,fy+7+py,1.5+i%4,'rgba(101,78,52,.7)')}
   if(u>2.4&&u<4.6){const jx=fx+wash*140;x.save();x.translate(jx+34,fy-34);x.rotate(.75);fr(-6,-8,44,14,5,lg(0,-8,0,6,['#60a5fa','#1d4ed8']));fr(20,4,10,22,3,'#1e3a8a');x.restore();
    for(let i=0;i<45;i++){const q=(t*2+i*.071)%1;x.strokeStyle=`rgba(190,235,255,${.9-q*.5})`;x.lineWidth=1.4;const px=jx+28-q*32+((i%9)-4)*q*6,py=fy-28+q*46;x.beginPath();x.moveTo(px,py);x.lineTo(px-3,py+5);x.stroke()}
    for(let i=0;i<14;i++){const q=(t*1.3+i*.13)%1;circ(fx+10+(i*31)%(wash*130+8),fy+52+q*30,2,'rgba(120,100,75,.8)')}}}
  mist(180,108,t,seg(u,7,7.8));return u<2.4?'Step 1: Removing the filter':u<4.6?'Step 2: Jet washing':u<6?'Step 3: Refitting the clean filter':'Fresh air, faster cooling'},
 (t,u)=>{x.fillStyle=lg(0,0,0,218,['#8fc7ea','#e8f4fb']);x.fillRect(0,0,360,270);x.fillStyle=lg(0,30,0,230,['#d8cfc2','#bfb4a4']);x.fillRect(150,0,210,230);x.fillStyle='#00000012';for(let j=0;j<12;j++)x.fillRect(150,j*20,210,1.5);x.fillStyle=lg(0,218,0,270,['#9ca3af','#4b5563']);x.fillRect(0,218,360,52);
  outdoor(196,128,u>5.6?t*14:0);const fill=seg(u,3.4,5.8);
  pipe([[322,194],[344,194],[344,0]],'#c2703d',5);pipe([[196,196],[166,196],[130,120]],'#2563eb',6,u>3.4&&u<5.8,t);pipe([[96,120],[52,150],[52,166]],'#eab308',6,u>3.4&&u<5.8,t);
  sh(1);fr(30,166,44,66,14,lg(30,0,74,0,['#be185d','#f472b6','#9d174d']));fr(42,156,20,14,3,'#6b7280');sh(0);txt('GAS',52,200,11,'#fff',800);
  fr(84,108,58,24,6,'#cbd5e1','#475569');gauge(113,80,mix(.18,.66,fill));
  if(u<3.4){const fix=u>2.2;if(!fix)for(let i=0;i<7;i++){const q=(t*1.4+i*.15)%1;circ(322+Math.sin(i*4)*7*q,194-q*30,2+q*4,null,'#fff',1.2)}
   circ(322,194,15,null,fix?'#16a34a':'#dc2626',2.5);if(u>1.4&&!fix)driver(328,200,.8+Math.sin(t*24)*.1);txt(fix?'✓':'LEAK',322,168,11,fix?'#166534':'#b91c1c',800)}
  return u<1.4?'Step 1: Finding the leak':u<3.4?'Step 2: Sealing the leak':u<5.8?'Step 3: Refilling gas':'Pressure normal, cooling restored'},
 (t,u)=>{room(1,t);unit(180,64,{flap:1,temp:18});mist(180,104,t,.8);x.translate(0,-17);sh(1);fr(70,132,220,116,10,'#fff');sh(0);fr(70,132,220,30,10,'#0d9488');x.fillRect(70,148,220,14);txt('AMC SERVICE PLAN',180,148,12,'#fff',800);
  ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'].forEach((m,i)=>{const a=78+(i%4)*53,b=169+(i/4|0)*27,d=u>.6+i*.4;fr(a,b,45,22,5,d?'#ccfbf1':'#f1f5f9',d?'#0d9488':'#cbd5e1');txt(d?m+' ✓':m,a+22,b+11,9,d?'#115e59':'#64748b')});return'Care all year round'},
 (t,u)=>{const down=seg(u,.6,2),wrap=seg(u,2,3.2),box=seg(u,3.2,4.4),load=seg(u,4.6,6),go=seg(u,6.4,8);
  if(u<4.6){room(0,t);fr(80,42,200,40,3,'#9aa5b1');const cy=mix(64,170,down);x.globalAlpha=1-seg(u,4,4.5);unit(180,cy,{led:'#475569'});
   if(wrap>0){x.save();rr(62,cy-40,236*wrap,82,12);x.clip();x.fillStyle='rgba(186,230,253,.5)';x.fillRect(62,cy-40,236,82);for(let i=0;i<120;i++)circ(70+(i%20)*12,cy-34+(i/20|0)*14,4,null,'rgba(255,255,255,.85)');x.restore()}
   x.globalAlpha=1;if(box>0){x.globalAlpha=box;carton(55,128,250,88);x.globalAlpha=1;txt('AC · HANDLE WITH CARE',180,196,11,'#4a2c12',800)}}
  else{x.fillStyle=lg(0,0,0,200,['#7dbfe8','#eaf6fd']);x.fillRect(0,0,360,270);x.fillStyle='#4b5563';x.fillRect(0,210,360,60);x.fillStyle='#f8fafc';for(let i=0;i<7;i++)x.fillRect((i*70-go*400%70+420)%420-40,240,36,4);
   const d=go*260;x.save();x.translate(d,0);sh(1);fr(60,96,170,96,6,lg(0,96,0,192,['#14b8a6','#0f766e']));fr(234,128,66,64,12,'#f8fafc','#94a3b8');fr(250,136,38,24,4,'#93c5fd');sh(0);txt('AVROK',145,132,22,'#fff',800);txt('COOLING SYSTEM',145,156,9,'#ccfbf1');
   for(const w of[96,188,268]){circ(w,196,17,'#111827');circ(w,196,7,'#d1d5db');x.strokeStyle='#111827';x.beginPath();x.moveTo(w,196);x.lineTo(w+Math.cos(d*.1)*7,196+Math.sin(d*.1)*7);x.stroke()}x.restore();
   if(load<1)carton(mix(-60,100,load),mix(160,130,load),60,40)}
  return u<2?'Step 1: Taking down the AC':u<3.2?'Step 2: Bubble wrapping':u<4.6?'Step 3: Packing in a box':'Step 4: Moving to the new place'}];
function draw(t,u){[x,W,H]=fit(sim);const s=Math.min(W/360,H/270);x.save();x.translate((W-360*s)/2,(H-270*s)/2);x.scale(s,s);
 sh(1,18,8);fr(0,0,360,270,22,'#0b2b2b');sh(0);x.save();rr(0,0,360,270,22);x.clip();x.save();const z=1.015+.015*Math.sin(t*.5);x.translate(180,135);x.scale(z,z);x.translate(-180,-135);const step=scene[cur](t,u);people(cur,t,u);x.restore();
 x.fillStyle=x.createPattern(grain,'repeat');x.fillRect(0,0,360,270);const vg=x.createRadialGradient(180,120,110,180,135,240);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.4)');x.fillStyle=vg;x.fillRect(0,0,360,270);x.restore();
 rr(0,0,360,270,22);x.strokeStyle='#2dd4bf';x.lineWidth=2;x.stroke();
 x.font='600 11px Poppins,system-ui,sans-serif';const w=x.measureText(step).width+24;fr(180-w/2,240,w,22,11,'rgba(2,20,21,.85)','#f5c451');txt(step,180,251.5,11,'#fff');x.restore()}
const glow=(c,col,n)=>{c.shadowColor=col;c.shadowBlur=n};
function backdrop(t){const[g,w,h]=fit($('bg'));
 let G=g.createRadialGradient(w/2,h*.27,10,w/2,h*.3,h*.7);G.addColorStop(0,'#0f6b64');G.addColorStop(.45,'#05302f');G.addColorStop(1,'#010809');g.fillStyle=G;g.fillRect(0,0,w,h);
 for(let k=0;k<4;k++){const y=x0=>h*(.08+k*.27)+Math.sin(x0/w*4+t*.7+k*2)*38-(x0/w)*90;g.beginPath();g.moveTo(0,y(0));for(let i=0;i<=w+10;i+=10)g.lineTo(i,y(i));g.lineTo(w,y(w)+100);for(let i=w;i>=0;i-=10)g.lineTo(i,y(i)+55+Math.sin(i/60+t)*25);
  G=g.createLinearGradient(0,y(0),0,y(0)+110);G.addColorStop(0,'rgba(45,212,191,.22)');G.addColorStop(1,'rgba(45,212,191,0)');g.fillStyle=G;g.fill();
  g.beginPath();for(let i=0;i<=w+10;i+=10)i?g.lineTo(i,y(i)):g.moveTo(i,y(i));g.strokeStyle=k%2?'#f5c45188':'#5eead466';g.lineWidth=1.4;glow(g,k%2?'#f5c451':'#2dd4bf',10);g.stroke();glow(g,'transparent',0)}
 for(let k=0;k<10;k++){const L=k%2,y=h*.06+k*h*.095,d=L?-1:1,x0=L?w:0,p=[[x0,y],[x0+d*(18+k*3%20),y],[x0+d*(40+k*3%20),y+24],[x0+d*(52+k*7%30),y+24]];
  g.strokeStyle='#2dd4bf44';g.lineWidth=1;g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.stroke();
  let u=(t*.5+k*.31)%1*3;const i=u|0,f=u-i;g.fillStyle='#aafff0';glow(g,'#2dd4bf',12);g.beginPath();g.arc(p[i][0]+(p[i+1][0]-p[i][0])*f,p[i][1]+(p[i+1][1]-p[i][1])*f,2.4,0,TAU);g.fill();glow(g,'transparent',0)}}
const word=(()=>{const c=document.createElement('canvas');c.width=300;c.height=110;const g=c.getContext('2d');g.font='800 62px Poppins,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('AVROK',150,36,290);g.font='800 30px Poppins,system-ui,sans-serif';g.fillText('COOLING SYSTEM',150,88,290);const d=g.getImageData(0,0,300,110).data,p=[];for(let y=0;y<110;y+=2)for(let X=0;X<300;X+=2)if(d[(y*300+X)*4+3]>128)p.push([X-150,y-55,Math.random()*TAU,.4+Math.random()]);return p})();
function introFx(t){v.globalCompositeOperation='lighter';
 for(let i=0;i<150;i++){const a=i*2.39,u=(t*(.25+i%5*.08)+i*.137)%1,d=u*u*Math.max(vw,vh);v.strokeStyle=`rgba(150,255,240,${u*Math.max(.12,1-t/3)})`;v.lineWidth=1+u;v.beginPath();v.moveTo(vw/2+Math.cos(a)*d,vh/2+Math.sin(a)*d);v.lineTo(vw/2+Math.cos(a)*d*1.18,vh/2+Math.sin(a)*d*1.18);v.stroke()}
 if(t<3.4){const e=1-Math.pow(1-Math.min(t/2.6,1),3),s=Math.min(vw/330,1.3);for(const[X,Y,a,m]of word){const sw=a+(1-e)*7,far=(1-e)*360*m;v.fillStyle=X<0?'#5eead4':'#f5d27a';v.globalAlpha=t>2.8?Math.max(0,(3.4-t)/.6):1;v.fillRect(vw/2+X*s+Math.cos(sw)*far,vh/2-24+Y*s+Math.sin(sw)*far,1.9,1.9)}v.globalAlpha=1}
 const b=t-2.7;if(b>0&&b<1.2){v.strokeStyle=`rgba(245,196,81,${1-b/1.2})`;v.lineWidth=10*(1-b/1.2)+1;v.beginPath();v.arc(vw/2,vh/2,b*vw,0,TAU);v.stroke();v.fillStyle=`rgba(200,255,245,${Math.max(0,.55-b)})`;v.fillRect(0,0,vw,vh)}
 v.globalCompositeOperation='source-over'}
let v,vw,vh,introDone=!splash;const born=performance.now();
function endIntro(){if(introDone)return;introDone=true;splash.style.animation='none';splash.style.transition='opacity .6s';splash.style.opacity=0;splash.style.pointerEvents='none';setTimeout(()=>splash.remove(),700);show(0)}
if(splash){splash.onclick=endIntro;setTimeout(endIntro,calm?1500:6000)}
function loop(now){
 const t=(now-born)/1000*(calm?.35:1);
 if(!introDone){[v,vw,vh]=fit($('vx'));introFx(t);const e=1-Math.pow(1-Math.min(Math.max(t-2.2,0)/1.6,1),3),R=Math.min(vw,vh)*.44;
  for(let k=0;k<26;k++){const tilt=Math.sin(k*.24+t*1.1)*.9,rot=k*.12+t*.5;v.strokeStyle=k%6===0?`rgba(245,196,81,${e*.8})`:`hsla(${168+k},85%,${45+k}%,${e*.55})`;v.lineWidth=1.2;v.beginPath();
   for(let i=0;i<=90;i++){const a=i/90*TAU,rr=R*(.55+k*.018)*(1+.09*Math.sin(a*6+k*.3+t*2))*(3-2*e),X=Math.cos(a)*rr,Y=Math.sin(a)*rr*Math.cos(tilt),Z=Math.sin(a)*rr*Math.sin(tilt),a2=X*Math.cos(rot)-Y*Math.sin(rot),b2=X*Math.sin(rot)+Y*Math.cos(rot),f=700/(700+Z);i?v.lineTo(vw/2+a2*f,vh/2+b2*f):v.moveTo(vw/2+a2*f,vh/2+b2*f)}v.stroke()}
 }else if(!gate.classList.contains('hidden')){backdrop(t);const u=(now-since)/1000;if(u>9)show((cur+1)%S.length);draw(t,(now-since)/1000*(calm?.6:1))}
 requestAnimationFrame(loop)}
requestAnimationFrame(loop);
})();
