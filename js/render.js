/* ===== render.js — Canvas 渲染 ===== */
"use strict";
(function(G){
const off=document.createElement('canvas');off.width=720;off.height=528;
const ctx=off.getContext('2d');
let t=0,shake=0;
G.addShake=v=>shake=Math.max(shake,v);

function fit(){
  const dpr=window.devicePixelRatio||1;
  G.cv.width=Math.floor(innerWidth*dpr);G.cv.height=Math.floor(innerHeight*dpr);
}
G.fit=fit;
addEventListener('resize',fit);

G.drawFrame=function(){
  t++;
  if(shake>0)shake*=0.85;
  const s=G.state,TS=G.TS,W=G.W,H=G.H;
  if(!s){requestAnimationFrame(G.drawFrame);return;}
  ctx.save();
  ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  ctx.fillStyle='#05050c';ctx.fillRect(0,0,720,528);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const px=x*TS,py=y*TS,v=s.grid[y][x];
    if(v===1){ctx.fillStyle='#23233a';ctx.fillRect(px,py,TS,TS);ctx.fillStyle='#1a1a2e';ctx.fillRect(px+3,py+3,TS-6,TS-6);}
    else if(v===2){
      const open=G.gateOpen();
      ctx.fillStyle=open?'#10101d':'#3a2a4a';ctx.fillRect(px,py,TS,TS);
      ctx.strokeStyle=open?'#7ef':'#b59';ctx.lineWidth=3;
      ctx.strokeRect(px+6,py+6,TS-12,TS-12);
      if(!open){ctx.beginPath();ctx.moveTo(px+10,py+10);ctx.lineTo(px+TS-10,py+TS-10);ctx.stroke();}
    }
    else{ctx.fillStyle=(x+y)%2?'#10101d':'#0d0d18';ctx.fillRect(px,py,TS,TS);}
  }
  // 尖刺
  for(const sp of s.spikes){
    if(sp.gone)continue;
    const px=sp.x*TS,py=sp.y*TS;
    ctx.fillStyle='#667';
    for(let i=0;i<3;i++){
      ctx.beginPath();ctx.moveTo(px+8+i*14,py+TS-8);ctx.lineTo(px+12+i*14,py+12);
      ctx.lineTo(px+16+i*14,py+TS-8);ctx.closePath();ctx.fill();
    }
  }
  // 压力板
  {
    const p=s.plate,px=p.x*TS,py=p.y*TS;
    const on=(s.player.x===p.x&&s.player.y===p.y);
    ctx.fillStyle=on?'#7f8cff':'#454a6a';
    ctx.beginPath();ctx.arc(px+TS/2,py+TS/2,14,0,7);ctx.fill();
    ctx.strokeStyle='#aab';ctx.lineWidth=2;ctx.stroke();
  }
  // 传送门
  const ex=s.exit;
  if(s.gemCount>=3){
    const r=TS*0.35+Math.sin(t*0.1)*4;
    const g=ctx.createRadialGradient(ex.x*TS+TS/2,ex.y*TS+TS/2,2,ex.x*TS+TS/2,ex.y*TS+TS/2,r);
    g.addColorStop(0,'#9ff');g.addColorStop(1,'rgba(80,200,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(ex.x*TS+TS/2,ex.y*TS+TS/2,r,0,7);ctx.fill();
  }else{
    ctx.strokeStyle='#334';ctx.lineWidth=2;ctx.strokeRect(ex.x*TS+14,ex.y*TS+14,TS-28,TS-28);
  }
  // 宝石
  for(const gm of s.gems){
    const cx=gm.x*TS+TS/2,cy=gm.y*TS+TS/2+Math.sin(t*0.08+gm.x)*3;
    const glow=0.5+Math.sin(t*0.1+gm.x*2)*0.3;
    ctx.globalAlpha=glow*0.4;ctx.fillStyle='#ffd75e';
    ctx.beginPath();ctx.arc(cx,cy,16,0,7);ctx.fill();
    ctx.globalAlpha=1;ctx.fillStyle='#ffd75e';
    ctx.beginPath();ctx.moveTo(cx,cy-10);ctx.lineTo(cx+8,cy);ctx.lineTo(cx,cy+10);ctx.lineTo(cx-8,cy);ctx.closePath();ctx.fill();
  }
  // 历史足迹
  {
    const recent=s.history.slice(-G.ECHO_DELAY-1);
    recent.forEach((h,i)=>{
      ctx.globalAlpha=(i+1)/(recent.length+1)*0.22;
      ctx.fillStyle='#7f8cff';
      ctx.fillRect(h[0]*TS+18,h[1]*TS+18,TS-36,TS-36);
    });
    ctx.globalAlpha=1;
  }
  // 回声（双魂的第二回声为金色，浅色+虚线轮廓区分）
  const echoList=G.echoPositions();
  const isSecondEcho=G.dualEcho&&echoList.length>1;
  for(let ei=0;ei<echoList.length;ei++){
    const e=echoList[ei];
    const second=isSecondEcho&&ei===echoList.length-1;
    const cx=e.x*TS+TS/2,cy=e.y*TS+TS/2;
    ctx.globalAlpha=0.55+Math.sin(t*0.12)*0.15;
    ctx.fillStyle=second?'#ffd75e':'#7f8cff';
    ctx.beginPath();ctx.arc(cx,cy-4,12,0,7);ctx.fill();
    ctx.fillRect(cx-12,cy-2,24,14);
    if(second){ // M2: 金回虚线轮廓
      ctx.globalAlpha=0.8;ctx.strokeStyle='#ffd75e';ctx.lineWidth=1.5;
      ctx.setLineDash([4,3]);
      ctx.strokeRect(cx-14,cy-8,28,22);
      ctx.setLineDash([]);
    }
    ctx.globalAlpha=1;
  }
  // 敌人
  for(const en of s.enemies){
    const cx=en.x*TS+TS/2,cy=en.y*TS+TS/2;
    ctx.fillStyle='#c34';
    ctx.beginPath();ctx.arc(cx,cy,13,0,7);ctx.fill();
    ctx.fillStyle='#fff';
    ctx.beginPath();ctx.arc(cx-4,cy-3,3,0,7);ctx.arc(cx+4,cy-3,3,0,7);ctx.fill();
    ctx.fillStyle='#000';
    ctx.beginPath();ctx.arc(cx-4,cy-3,1.4,0,7);ctx.arc(cx+4,cy-3,1.4,0,7);ctx.fill();
  }
  // 玩家
  const px=s.player.x*TS+TS/2,py=s.player.y*TS+TS/2+Math.sin(t*0.05)*2;
  ctx.fillStyle=s.dead?'#f46':(G.ghostNext?'9ef':'#f4f0ff');
  ctx.beginPath();ctx.arc(px,py-4,13,0,7);ctx.fill();
  ctx.fillRect(px-12,py-2,24,15);
  ctx.fillStyle='#0b0b14';
  ctx.fillRect(px-6,py-8,3,4);ctx.fillRect(px+3,py-8,3,4);
  // 粒子
  for(const p of s.particles){
    ctx.globalAlpha=p.life;ctx.fillStyle=p.color;ctx.fillRect(p.x-2,p.y-2,4,4);
  }
  ctx.globalAlpha=1;
  ctx.restore();
  // 暗角
  const vg=ctx.createRadialGradient(360,264,211,360,264,396);
  vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,0.55)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,720,528);
  for(let i=s.particles.length-1;i>=0;i--){
    const p=s.particles[i];p.x+=p.vx;p.y+=p.vy;p.life-=0.04;
    if(p.life<=0)s.particles.splice(i,1);
  }
  // 合成到全窗口
  const rctx=G.rcv;
  rctx.fillStyle='#05050c';rctx.fillRect(0,0,G.cv.width,G.cv.height);
  const sc=Math.min(G.cv.width/off.width,G.cv.height/off.height);
  const dw=off.width*sc,dh=off.height*sc;
  rctx.imageSmoothingEnabled=false;
  rctx.drawImage(off,(G.cv.width-dw)/2,(G.cv.height-dh)/2,dw,dh);
  requestAnimationFrame(G.drawFrame);
};
})(window.G);
