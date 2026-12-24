// Draws the whole letter animation on one canvas. Every frame depends only on
// the time `t`, so playing, scrubbing and recording all share draw().
import { SHAPES, WAX } from './presets';
import { parseGuests } from './guests';
import crestUrl from './assets/crest.jpg';

const crest = new Image();
crest.src = crestUrl;

const INKT = 10; // second at which the invitation starts writing itself
const INK = '#14523a';
const HAND = '"4 Privet Drive","Pinyon Script",cursive';
const FONTS = ['76px "4 Privet Drive"', '700 40px Almendra', '40px "IM Fell English"', '40px "IM Fell English SC"', '40px "Pinyon Script"'];

// The font has straight apostrophes only.
const handwritten = (s) => s.replace(/[\u2018\u2019]/g, "'");

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),io=x=>x<.5?4*x*x*x:1-((2-2*x)**3)/2,out=x=>1-(1-x)**3,mix=(a,b,p)=>a+(b-a)*p;
const rng=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const shade=(hex,k)=>{const n=parseInt(hex.slice(1),16);return 'rgb('+[n>>16,n>>8&255,n&255].map(v=>Math.round(k<0?v*(1+k):v+(255-v)*k)).join()+')'};
const poly=(c,p)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()};

// The crest's dark line work on its own, for pressing into the wax.
let stampCache = null;
const stamp = () => {
  if (stampCache || !crest.naturalWidth) return stampCache;
  const h = 330, w = Math.round((h * crest.naturalWidth) / crest.naturalHeight), c = make(w, h), x = c.getContext('2d');
  x.drawImage(crest, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h);
  for (let i = 0; i < px.data.length; i += 4) {
    const light = px.data[i] * 0.3 + px.data[i + 1] * 0.59 + px.data[i + 2] * 0.11;
    px.data[i + 3] = clamp((150 - light) / 90) * 255;
  }
  x.putImageData(px, 0, 0);
  return (stampCache = c);
};

export const MOMENTS = { address: 4.6, seal: 5.45, end: Infinity };

export function createEngine(canvas, initial) {
  const g = canvas.getContext('2d');
  let S = initial, t = 0, D = 16, L = null, bg = null, bgShape = '', capped = false;
  let playing = false, last = 0, frame = 0, onEnd = null;
  const listeners = new Set();
  let snapshot = { t, duration: D, playing, capped };

  const seg = (a, b) => clamp((t - a) / (b - a));
  const guest = () => { const a = parseGuests(S.names); return a[Math.min(S.who, a.length - 1)]; };

  /* parchment texture */
  const paper=(w,h,seed)=>{const c=make(w,h),x=c.getContext('2d'),r=rng(seed);
   const b=x.createLinearGradient(0,0,w,h);b.addColorStop(0,'#f6e7c0');b.addColorStop(1,'#e6cb95');x.fillStyle=b;x.fillRect(0,0,w,h);
   for(let i=0;i<70;i++){const X=r()*w,Y=r()*h,R=30+r()*160,q=x.createRadialGradient(X,Y,0,X,Y,R);q.addColorStop(0,`rgba(${r()<.5?'150,100,40':'255,245,215'},.09)`);q.addColorStop(1,'rgba(180,130,60,0)');x.fillStyle=q;x.fillRect(X-R,Y-R,2*R,2*R)}
   for(let i=0;i<900;i++){x.fillStyle=`rgba(110,70,30,${r()*.16})`;x.fillRect(r()*w,r()*h,1+r()*3,1+r())}
   for(const [x0,y0,x1,y1] of [[0,0,w*.07,0],[w,0,w*.93,0],[0,0,0,w*.07],[0,h,0,h-w*.07]]){const e=x.createLinearGradient(x0,y0,x1,y1);e.addColorStop(0,'rgba(120,70,20,.38)');e.addColorStop(1,'rgba(120,70,20,0)');x.fillStyle=e;x.fillRect(0,0,w,h)}
   return c};
  const envTex=paper(780,500,11),blank=paper(1000,1410,29);

  const star=(c,x,y,r,n)=>{c.beginPath();for(let i=0;i<2*n;i++){const a=i*Math.PI/n-Math.PI/2,q=i%2?r*.42:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.fill()};
  /* letter: header sheet plus a list of ink lines */
  const wrap=(c,text,w)=>{const o=[];for(const para of text.split('\n')){let l='';for(let word of para.split(/\s+/)){
    while(c.measureText(word).width>w&&word.length>1){let k=word.length;while(k>1&&c.measureText(word.slice(0,k)).width>w)k--;if(l){o.push(l);l=''}o.push(word.slice(0,k));word=word.slice(k)}
    const n=l?l+' '+word:word;if(c.measureText(n).width>w){o.push(l);l=word}else l=n}o.push(l)}return o};
  const fitText=(c,text,x,y,w,size,font)=>{do c.font=`${size}px ${font}`;while(c.measureText(text).width>w&&--size>10);c.fillText(text,x,y)};
  const INK='#14523a';
  const build=()=>{
   const name=guest()[0],head=make(1000,1410),h=head.getContext('2d');h.drawImage(blank,0,0);
   if(crest.naturalWidth){const ch=246,cw=ch*crest.naturalWidth/crest.naturalHeight;h.globalCompositeOperation='multiply';h.drawImage(crest,500-cw/2,26,cw,ch);h.globalCompositeOperation='source-over'}
   h.fillStyle=INK;h.textAlign='center';h.textBaseline='alphabetic';
   fitText(h,S.school,500,328,840,66,'"IM Fell English SC",Georgia,serif');fitText(h,S.sub,500,374,800,36,'"IM Fell English",Georgia,serif');
   h.strokeStyle=INK;h.lineWidth=2;h.beginPath();h.moveTo(270,404);h.lineTo(470,404);h.moveTo(530,404);h.lineTo(730,404);h.stroke();star(h,500,404,13,4);
   const text=S.body.replace(/\{name\}/gi,()=>name).trim(),room=1330-446-150;let size=44,rows,lh,hgt;
   for(;;size--){h.font=`${size}px "IM Fell English",Georgia,serif`;rows=wrap(h,text,800);lh=size*1.28;hgt=rows.reduce((a,r)=>a+(r?lh:lh*.5),0);if(hgt<=room||size<=20)break}
   capped=hgt>room;
   const ink=make(1000,1410),k=ink.getContext('2d');k.fillStyle=INK;k.textBaseline='alphabetic';k.font=h.font;
   const lines=[];let y=446+Math.min(40,(room-hgt)/3>0?(room-hgt)/3:0)+size*.7;
   for(const r of rows){if(!r){y+=lh*.5;continue}if(y>446+room+size*.4)break;k.fillText(r,100,y);lines.push({y:y-size,h:size*1.38,x:100,w:k.measureText(r).width});y+=lh}
   const sy=Math.min(y+70,1290);
   if(S.sign.trim()){fitText(k,S.sign,130,sy,740,84,'"Pinyon Script",cursive');lines.push({y:sy-80,h:112,x:90,w:Math.min(800,k.measureText(S.sign).width+80)})}
   if(S.role.trim()){fitText(k,S.role,130,sy+56,740,32,'"IM Fell English",Georgia,serif');lines.push({y:sy+32,h:40,x:130,w:k.measureText(S.role).width})}
   const total=lines.reduce((a,l)=>a+l.w+60,0)||1,dur=clamp(total/1500,2,6.5);let a=0;for(const l of lines){l.a=INKT+dur*a/total;a+=l.w+60;l.b=INKT+dur*a/total}
   const env=make(780,500),e=env.getContext('2d');e.drawImage(envTex,0,0);e.strokeStyle='rgba(110,65,20,.45)';e.lineWidth=2;e.strokeRect(1,1,778,498);
   const adr=make(780,500),d=adr.getContext('2d');d.fillStyle=INK;d.textAlign='center';
   const parts=guest().slice(0,5).map(handwritten),n=parts.length-1,y0=270-n*27;
   fitText(d,parts[0],390,y0,650,76,HAND);parts.slice(1).forEach((p,i)=>fitText(d,p,390,y0+76+i*52,620,44,HAND));
   D=INKT+dur+3.5;L={head,ink,lines,env,adr,rows:parts.map((p,i)=>i?[y0+32+(i-1)*52,60]:[y0-86,125])};
  };

  /* night scene */
  const scene=(W,H)=>{const c=make(W,H),x=c.getContext('2d'),r=rng(77),s=Math.min(W,H)/1080,base=H*.86;
   let q=x.createLinearGradient(0,0,0,H);[[0,'#1b1036'],[.45,'#46265a'],[.78,'#a5525f'],[.9,'#dd8a68']].forEach(a=>q.addColorStop(...a));x.fillStyle=q;x.fillRect(0,0,W,H);
   for(let i=0;i<230;i++){x.fillStyle=`rgba(255,240,215,${.2+r()*.7})`;x.beginPath();x.arc(r()*W,r()*H*.6,(.6+r()*2)*s,0,7);x.fill()}
   const mx=W*.24,my=H*.15,mr=105*s;q=x.createRadialGradient(mx,my,mr*.8,mx,my,mr*4);q.addColorStop(0,'rgba(255,226,180,.42)');q.addColorStop(1,'rgba(255,226,180,0)');x.fillStyle=q;x.fillRect(0,0,W,H);
   x.fillStyle='#ffedc6';x.beginPath();x.arc(mx,my,mr,0,7);x.fill();x.save();x.clip();x.fillStyle='rgba(215,165,120,.35)';[[-.3,-.2,.28],[.35,.25,.35],[-.1,.5,.18],[.3,-.45,.14]].forEach(([a,b,R])=>{x.beginPath();x.arc(mx+a*mr,my+b*mr,R*mr,0,7);x.fill()});x.restore();
   const cloud=(X,Y,w,o)=>{x.fillStyle=`rgba(230,150,150,${o})`;for(let i=0;i<5;i++){x.beginPath();x.ellipse(X+(i-2)*w*.19,Y+(i%2)*9*s,w*.24,(17+((i*7)%4)*4)*s,0,0,7);x.fill()}};
   cloud(W*.8,H*.24,430*s,.1);cloud(W*.12,H*.34,500*s,.1);cloud(W*.62,H*.6,620*s,.12);
   const hills=(y,a,k,sd)=>{const p=rng(sd),o=p()*9;x.fillStyle=k;x.beginPath();x.moveTo(0,H);for(let X=0;X<=W;X+=8)x.lineTo(X,y-a*(Math.sin(X/s*.0061+o)*.6+Math.sin(X/s*.0147+o*2)*.3+Math.sin(X/s*.041)*.06));x.lineTo(W,H);x.fill()};
   hills(H*.77,90*s,'#8c4560',5);hills(H*.82,70*s,'#643156',9);
   /* castle */
   const X0=W>H?W*.76:W*.55,K=s*1.25,dark='#25122f',lite='#3c1f45';
   const win=(X,Y,w=7,h=15)=>{x.fillStyle='#ffc968';x.beginPath();x.moveTo(X-w/2*K,Y+h/2*K);x.lineTo(X-w/2*K,Y-h/4*K);x.quadraticCurveTo(X,Y-h*K,X+w/2*K,Y-h/4*K);x.lineTo(X+w/2*K,Y+h/2*K);x.fill()};
   const tower=(a,b,w,h,roof)=>{const X=X0+a*K,Y=base-b*K;x.fillStyle=dark;x.fillRect(X-w/2*K,Y-h*K,w*K,(h+b+20)*K);x.fillStyle=lite;x.fillRect(X-w/2*K,Y-h*K,w*.28*K,(h+b)*K);
    x.fillStyle=dark;x.fillRect(X-(w/2+4)*K,Y-h*K,(w+8)*K,9*K);if(roof){poly(x,[[X-(w/2+7)*K,Y-h*K],[X,Y-(h+roof)*K],[X+(w/2+7)*K,Y-h*K]]);x.fill();x.fillStyle=lite;poly(x,[[X-(w/2+7)*K,Y-h*K],[X,Y-(h+roof)*K],[X-w*.15*K,Y-h*K]]);x.fill();x.fillStyle=dark;x.fillRect(X-K,Y-(h+roof+14)*K,2*K,18*K)}
    else for(let i=0;i<4;i++)x.fillRect(X+(-w/2-4+i*(w+8)/3.5)*K,Y-(h+8)*K,(w+8)/7*K,10*K);
    for(let i=0;i<Math.floor(h/34);i++)if((i*5+Math.abs(a))%3)win(X+(i%2?w*.16:-w*.1)*K,Y-(h-26-i*32)*K)};
   x.fillStyle=dark;x.beginPath();x.moveTo(X0-360*K,H*.9);x.bezierCurveTo(X0-260*K,base-40*K,X0-230*K,base-50*K,X0-190*K,base-58*K);x.lineTo(X0+200*K,base-58*K);x.bezierCurveTo(X0+250*K,base-40*K,X0+290*K,base+10*K,X0+420*K,H*.9);x.fill();
   tower(-20,50,46,205,88);tower(38,50,34,150,64);tower(-78,50,40,130,72);tower(-150,45,50,96,0);tower(110,50,44,176,80);tower(168,48,34,104,58);tower(-190,40,24,120,50);
   x.fillStyle=dark;x.fillRect(X0-150*K,base-118*K,260*K,90*K);poly(x,[[X0-70*K,base-118*K],[X0-50*K,base-156*K],[X0+82*K,base-156*K],[X0+100*K,base-118*K]]);x.fill();for(let i=0;i<8;i++)win(X0+(-55+i*20)*K,base-92*K,9,30);
   q=x.createLinearGradient(0,H*.89,0,H);q.addColorStop(0,'#a4576a');q.addColorStop(1,'#2a1537');x.fillStyle=q;x.fillRect(0,H*.89,W,H*.11);
   for(let i=0;i<70;i++){const Y=H*.893+r()*r()*H*.1;x.fillStyle=r()<.35?'rgba(255,205,120,.38)':'rgba(37,18,47,.35)';x.fillRect(X0+(r()-.5)*520*K,Y,(12+r()*70)*s,2.5*s)}
   x.fillStyle='#170b20';for(let i=0;i<16;i++){const side=i%2?1:0,X=side?W-r()*W*.17:r()*W*.2,h=(110+r()*170)*s;for(let j=0;j<4;j++){const yy=H+30*s-h+j*h*.2,w=h*(.1+j*.055);poly(x,[[X-w,yy+h*.32],[X,yy],[X+w,yy+h*.32]]);x.fill()}x.fillRect(X-4*s,H-60*s,8*s,60*s)}
   return c};
  const glow=make(256,256);{const x=glow.getContext('2d'),q=x.createRadialGradient(128,128,0,128,128,128);q.addColorStop(0,'rgba(255,222,140,.85)');q.addColorStop(.25,'rgba(255,180,80,.32)');q.addColorStop(1,'rgba(255,150,60,0)');x.fillStyle=q;x.fillRect(0,0,256,256)}
  const CAND=[[.07,.3,1],[.93,.2,1.1],[.86,.42,.75],[.14,.52,.7],[.5,.07,.7],[.95,.68,1.2],[.05,.74,1.15],[.7,.1,.55]];
  const candle=(X,Y,s,i)=>{Y+=Math.sin(t*1.1+i*2)*9*s;const f=1+Math.sin(t*9+i*5)*.07;
   g.drawImage(glow,X-120*s*f,Y-140*s*f,240*s*f,240*s*f);
   const q=g.createLinearGradient(X-11*s,0,X+11*s,0);q.addColorStop(0,'#fff3d4');q.addColorStop(1,'#c99f78');g.fillStyle=q;g.beginPath();g.roundRect(X-11*s,Y,22*s,105*s,5*s);g.fill();g.fillStyle='#fff6df';g.beginPath();g.ellipse(X,Y+2*s,11*s,4*s,0,0,7);g.fill();
   g.fillStyle='#ffb13d';g.beginPath();g.moveTo(X,Y-40*s*f);g.bezierCurveTo(X+15*s,Y-16*s,X+9*s,Y,X,Y);g.bezierCurveTo(X-9*s,Y,X-15*s,Y-16*s,X,Y-40*s*f);g.fill();g.fillStyle='#fff4c4';g.beginPath();g.ellipse(X,Y-10*s,4*s,9*s,0,0,7);g.fill()};

  /* owl, front view, wings spread */
  const owl=(x,y,s,tilt)=>{const f=Math.sin(t*9);g.save();g.translate(x,y);g.rotate(tilt);g.scale(s,s);
   for(const m of [-1,1]){g.save();g.scale(m,1);g.translate(48,-20);g.rotate(-f*.42-.12);
    const feather=(n,len,w,k,off)=>{g.fillStyle=k;for(let i=0;i<n;i++){const p=i/(n-1);g.save();g.translate(24+p*150,-6-p*22);g.rotate(-(p*1.02)+.1);g.beginPath();g.ellipse(0,len*(.62+p*.3)/2+off,w,len*(.62+p*.3)/2+12,0,0,7);g.fill();g.restore()}};
    feather(8,170,20,'#8d6547',0);feather(8,118,19,'#c9a075',0);feather(8,72,18,'#ead0a4',0);
    g.fillStyle='#f5e3c2';g.beginPath();g.moveTo(-14,22);g.bezierCurveTo(30,-42,120,-62,196,-34);g.bezierCurveTo(205,-18,190,-8,170,-6);g.bezierCurveTo(110,0,40,26,-14,46);g.fill();g.restore()}
   g.fillStyle='#8d6547';poly(g,[[-34,92],[34,92],[46,168],[16,158],[0,172],[-16,158],[-46,168]]);g.fill();
   g.fillStyle='#f3e4c8';g.beginPath();g.ellipse(0,28,64,94,0,0,7);g.fill();g.save();g.clip();g.fillStyle='rgba(120,75,50,.22)';g.beginPath();g.ellipse(48,36,50,100,0,0,7);g.fill();g.fillStyle='#a87c55';for(let r=0;r<5;r++)for(let i=-2;i<=2;i++){g.beginPath();g.ellipse(i*23+(r%2)*11,18+r*21,3.4,7,0,0,7);g.fill()}g.restore();
   g.fillStyle='#d9b383';g.beginPath();g.ellipse(0,-62,62,56,0,0,7);g.fill();
   g.fillStyle='#fff6e3';for(const m of [-1,1]){g.beginPath();g.ellipse(m*25,-58,31,39,m*.25,0,7);g.fill()}
   for(const m of [-1,1]){g.fillStyle='#e9a92e';g.beginPath();g.arc(m*24,-64,15,0,7);g.fill();g.fillStyle='#22131c';g.beginPath();g.arc(m*23,-63,10.5,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(m*23-4,-68,3.4,0,7);g.fill()}
   g.fillStyle='#b9752e';g.beginPath();g.moveTo(-8,-52);g.quadraticCurveTo(0,-60,8,-52);g.quadraticCurveTo(6,-36,0,-28);g.quadraticCurveTo(-6,-36,-8,-52);g.fill();
   g.strokeStyle='#b9752e';g.lineWidth=7;g.lineCap='round';for(const m of [-1,1])for(const d of [-9,0,9]){g.beginPath();g.moveTo(m*24+d*.5,112);g.lineTo(m*24+d,134);g.stroke()}
   g.restore()};

  const EW=780,EH=500;
  const shadow=(w,h,a)=>{g.fillStyle=`rgba(20,6,28,${a})`;g.fillRect(-w/2+14,-h/2+22,w,h)};
  const tex=(pts,dark)=>{g.save();poly(g,pts);g.clip();g.drawImage(envTex,-EW/2,-EH/2);if(dark){g.fillStyle=`rgba(110,65,20,${dark})`;g.fillRect(-EW,-EH*1.5,EW*2,EH*3)}g.restore();g.strokeStyle='rgba(110,65,20,.55)';g.lineWidth=2;poly(g,pts);g.stroke()};
  const envFront=()=>{g.drawImage(L.env,-EW/2,-EH/2);L.rows.forEach(([y,h],i)=>{const p=seg(2.5+i*.45,3.1+i*.45);if(p>0)g.drawImage(L.adr,0,y,EW*p||1,h,-EW/2,y-EH/2,EW*p||1,h)})};
  const pocket=()=>{const a=EW/2,b=EH/2;tex([[-a,-b],[-6,30],[-a,b]],.07);tex([[a,-b],[6,30],[a,b]],.16);tex([[-a,b],[-26,14],[0,4],[26,14],[a,b]],0)};
  const flap=p=>{/* 1 closed, -1 open */const a=EW/2,b=EH/2;g.save();g.translate(0,-b);g.scale(1,p);g.translate(0,b);if(p>0){g.save();g.translate(0,9);poly(g,[[-a,-b],[a,-b],[24,56],[0,68],[-24,56]]);g.fillStyle='rgba(80,40,15,.28)';g.fill();g.restore()}tex([[-a,-b],[a,-b],[24,56],[0,68],[-24,56]],p>0?(1-p)*.3:.3+(1+p)*.2);g.restore()};
  const sealArt=()=>{const c=make(400,400),x=c.getContext('2d'),k=WAX[S.wax];x.scale(2,2);x.translate(100,100);
   const blob=(R,j)=>{const n=14,p=[];for(let i=0;i<n;i++){const a=i/n*6.283,q=R*(1+(rng(i*991+3)()*0+Math.sin(i*2.4)*.055)*j);p.push([Math.cos(a)*q,Math.sin(a)*q])}x.beginPath();for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];i?x.quadraticCurveTo(...a,...m):x.moveTo(...m)}const a=p[0],m=[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2];x.quadraticCurveTo(...a,...m)};
   x.fillStyle=shade(k,-.45);x.save();x.translate(3,5);blob(86,1);x.fill();x.restore();const q=x.createLinearGradient(-70,-80,60,80);q.addColorStop(0,shade(k,.3));q.addColorStop(.45,k);q.addColorStop(1,shade(k,-.3));x.fillStyle=q;blob(86,1);x.fill();
   x.fillStyle=shade(k,-.14);x.beginPath();x.arc(0,0,63,0,7);x.fill();x.lineWidth=4;x.strokeStyle=shade(k,-.42);x.beginPath();x.arc(0,0,63,2.6,5.6);x.stroke();x.strokeStyle=shade(k,.4);x.beginPath();x.arc(0,0,63,-.6,2.4);x.stroke();
   const mark=stamp();if(mark)for(const [d,col] of [[1.2,shade(k,.45)],[0,shade(k,-.62)]]){const m=make(mark.width,mark.height),q=m.getContext('2d');q.drawImage(mark,0,0);q.globalCompositeOperation='source-in';q.fillStyle=col;q.fillRect(0,0,m.width,m.height);const mh=112,mw=mh*m.width/m.height;x.drawImage(m,d-mw/2,d-mh/2,mw,mh)}
  return c};
  let sealC;
  const CR=[[8,-110],[-10,-48],[12,-14],[-9,22],[10,58],[-4,110]];
  const seal=()=>{const p=seg(5.75,6.9),d=seg(5.5,5.8);const c=56;
   if(!p){const w=Math.sin(d*40)*d*3;g.save();g.translate(w,c);if(d>0){g.globalAlpha=d;g.drawImage(glow,-190,-190,380,380);g.globalAlpha=1}g.drawImage(sealC,-88,-88,176,176);if(d>.3){g.strokeStyle='#ffe9a8';g.lineWidth=4;g.beginPath();CR.forEach(([x,y],i)=>i<=(d-.3)*8&&(i?g.lineTo(x*.88,y*.8):g.moveTo(x*.88,y*.8)));g.stroke()}g.restore();return}
   for(const m of [-1,1]){g.save();g.globalAlpha=1-seg(6.5,6.9);g.translate(m*(20+p*230),c+p*p*760-Math.sin(p*3)*40);g.rotate(m*p*2.4);poly(g,[...CR,[m*130,110],[m*130,-110]]);g.clip();g.drawImage(sealC,-88,-88,176,176);g.restore()}};
  const sparks=(cx,cy,s,t0,n,spread,seed)=>{const r=rng(seed);for(let i=0;i<n;i++){const a=r()*6.283,v=spread*(.3+r()*.7),d=.6+r()*1.1,p=(t-t0)/d,z=(4+r()*9)*s;if(p<=0||p>=1)continue;const e=out(p),x=cx+Math.cos(a)*v*e*s,y=cy+Math.sin(a)*v*e*s+p*p*130*s;g.globalAlpha=1-p;g.fillStyle=i%3?'#ffd878':'#fff5d8';star(g,x,y,z*(1-p*.5),4)}g.globalAlpha=1};

  const draw=()=>{const W=canvas.width,H=canvas.height,s=Math.min(W/1080,H/1250),cx=W/2,cy=H*(H>W?.45:.5);
   g.setTransform(1,0,0,1,0,0);g.drawImage(bg,0,0);
   CAND.forEach(([x,y,k],i)=>candle(x*W,y*H,k*s,i));
   const dim=seg(8,9.5)*.35;if(dim){g.fillStyle=`rgba(23,10,32,${dim})`;g.fillRect(0,0,W,H)}
   /* delivery */
   const fly=out(seg(0,2)),bob=Math.sin(t*1.6)*6*s,sx=mix(W*.24,cx,fly),sy=mix(-420*s,cy,fly),sc=mix(.35,1,fly)*s;
   const drop=seg(8,9),fall=drop*drop*(H-cy+420*s),land=seg(1.95,2.35),bounce=Math.sin(land*Math.PI)*20*s;
   const flipP=io(seg(4.7,5.4)),back=flipP>=.5,fx=Math.max(.015,Math.abs(Math.cos(flipP*Math.PI)));
   if(t<8.98&&t<9){g.save();g.translate(sx,sy+bob+bounce+fall);g.rotate(Math.sin(t*5)*.05*(1-fly)+drop*.2);g.scale(sc*fx,sc*(1+Math.sin(flipP*Math.PI)*.05));
    shadow(EW,EH,.32);
    if(!back)envFront();else{const fp=1-2*io(seg(6.3,7.1));g.drawImage(envTex,-EW/2,-EH/2);g.fillStyle='#8f6235';g.globalAlpha=.75;g.fillRect(-EW/2,-EH/2,EW,EH);g.globalAlpha=1;
     if(fp<=0)flap(Math.min(fp,-.01));
     if(t>7.05&&t<8.02)folded(mix(40,-430,io(seg(7.1,8))));
     pocket();if(fp>0)flap(fp);seal()}
    g.restore()}
   const go=seg(1.9,3.5);if(go<1)owl(mix(sx,W*1.05,go*go),sy+bob-(EH/2+118)*sc-go*go*H*.6,mix(1.15,1.0,go)*sc,go*.25);
   if(t<9)sparks(cx,cy+56*s,s,5.75,46,430,91);
   /* letter in the open */
   if(t>=8.02){const p=io(seg(8.02,9)),Lh=Math.min(H*.93,W*.92*1.41),z=Lh/1410,z0=702/1000*s;g.save();g.translate(cx,mix(cy+bob-430*s,H/2,p));g.scale(mix(z0,z,p),mix(z0,z,p));sheet(io(seg(8.7,9.4)),io(seg(9,9.7)));g.restore();
    if(t<12)sparks(cx,H/2,s,9.3,50,620,37)}
  };
  const folded=y=>{g.save();g.translate(0,y);g.scale(.702,.702);g.drawImage(blank,0,470,1000,470,-500,-235,1000,470);g.strokeStyle='rgba(110,65,20,.5)';g.lineWidth=3;g.strokeRect(-500,-235,1000,470);g.restore()};
  const third=(i,y)=>{g.drawImage(L.head,0,i*470,1000,470,-500,y,1000,470)};
  const sheet=(b,a)=>{/* b: bottom third opening, a: top third */
   const pb=2*b-1,pa=2*a-1;
   g.fillStyle='rgba(20,6,28,.4)';g.fillRect(-486,-213-470*clamp(pa),1000,470+470*clamp(pa)+470*clamp(pb));
   third(1,-235);
   const wing=(p,hinge,dir,i)=>{g.save();g.translate(0,hinge);g.scale(1,p||.01);if(p>0)third(i,dir>0?0:-470);else g.drawImage(blank,0,470,1000,470,-500,dir>0?0:-470,1000,470);g.fillStyle=`rgba(70,35,20,${(1-Math.abs(p))*.4})`;g.fillRect(-500,dir>0?0:-470,1000,470);g.restore()};
   wing(pb,235,1,2);wing(pa,-235,-1,0);
   if(a>0){g.fillStyle='rgba(110,65,20,.16)';g.fillRect(-500,-237,1000,3);g.fillRect(-500,233,1000,3);g.fillStyle='rgba(255,250,225,.3)';g.fillRect(-500,-234,1000,3);g.fillRect(-500,236,1000,3)}
   for(const l of L.lines){const p=seg(l.a,l.b);if(!p)continue;const w=(l.w+(p<1?0:40))*p+10,x=Math.max(0,l.x-20);g.drawImage(L.ink,x,l.y,w+20,l.h,x-500,l.y-705,w+20,l.h);if(p<1)g.drawImage(glow,x+w-500-45,l.y+l.h*.5-705-45,90,90)}
  };

  const show = () => {
    draw();
    snapshot = { t, duration: D, playing, capped };
    listeners.forEach((f) => f());
  };
  const tick = (now) => {
    if (!playing) return;
    t = Math.min(D, t + Math.min(0.1, (now - last) / 1000));
    last = now;
    if (t >= D) playing = false;
    show();
    if (playing) frame = requestAnimationFrame(tick);
    else onEnd?.();
  };
  const rebuild = () => {
    const atEnd = t >= D;
    if (bgShape !== S.shape) {
      [canvas.width, canvas.height] = SHAPES[S.shape];
      bg = scene(canvas.width, canvas.height);
      bgShape = S.shape;
    }
    build();
    sealC = sealArt();
    if (atEnd) t = D;
  };

  const engine = {
    canvas,
    subscribe: (f) => { listeners.add(f); return () => listeners.delete(f); },
    getSnapshot: () => snapshot,
    update(next) { S = next; rebuild(); show(); },
    refresh() { rebuild(); show(); },
    pause() { playing = false; cancelAnimationFrame(frame); show(); },
    seek(at) { playing = false; cancelAnimationFrame(frame); t = clamp(at, 0, D); show(); },
    play({ from, done } = {}) {
      cancelAnimationFrame(frame);
      if (from !== undefined) t = from;
      if (done !== undefined) onEnd = done;
      playing = true;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    clearEnd() { onEnd = null; },
    destroy() { playing = false; cancelAnimationFrame(frame); listeners.clear(); },
  };
  rebuild();
  return engine;
}

export const loadAssets = () =>
  Promise.race([
    Promise.allSettled([crest.decode(), ...FONTS.map((f) => document.fonts.load(f))]),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
