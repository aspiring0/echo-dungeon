/* ===== game.js — 核心逻辑（无 DOM 依赖，可无头测试） ===== */
"use strict";
window.G = window.G || {};
(function(G){
const W = 15, H = 11, TS = 48;
G.W = W; G.H = H; G.TS = TS;
G.ECHO_DELAY = 8;

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

G.state=null;
G.dualEcho=false;
G.ghostCharges=0;
G.runStats={deaths:0,turns:0};
G.deathReason=null;
G.gameOverMsg=null;
G.eventLog=[]; // ui 可订阅
G.emit=(ev,data)=>{G.eventLog.push([ev,data]);if(G.onEvent)G.onEvent(ev,data);};

// 关卡固定种子：关卡可学习（同一关布局一致），层内仍随机
function levelSeed(n){return 20260000+n*7919;}

function newFloor(n){
  const seed = levelSeed(n);
  const R = mulberry32(seed);
  const grid=[];
  for(let y=0;y<H;y++)grid.push(new Array(W).fill(0));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(x===0||y===0||x===W-1||y===H-1)grid[y][x]=1;
    else if(R()<0.11)grid[y][x]=1;
  }
  const free=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(grid[y][x]===0)free.push([x,y]);
  const pick=()=>free.splice(Math.floor(R()*free.length),1)[0];
  const p=pick();
  const spikes=[];
  const nSpike=2+Math.min(6,Math.floor(n*0.8));
  for(let i=0;i<nSpike;i++){const c=pick();spikes.push({x:c[0],y:c[1],gone:false});}
  const plate=pick(),gate=pick();
  grid[gate[1]][gate[0]]=2;
  const enemies=[];
  const nE=Math.min(4,Math.floor((n+1)/2));
  for(let i=0;i<nE;i++){const c=pick();enemies.push({x:c[0],y:c[1],dx:R()<0.5?1:-1,dy:0});}
  const gems=[pick(),pick(),pick()];
  let exit,tries=0;
  do{exit=pick();tries++;}while(tries<50&&(Math.abs(exit[0]-p[0])+Math.abs(exit[1]-p[1])<6));
  G.state={tut:n===1?0:-1,grid,player:{x:p[0],y:p[1]},gems:gems.map(g=>({x:g[0],y:g[1]})),
    exit:{x:exit[0],y:exit[1]},spikes,plate:{x:plate[0],y:plate[1]},
    gate:{x:gate[0],y:gate[1]},enemies,history:[],turn:0,dead:false,won:false,
    particles:[],deathEchoes:[],floorN:n,gemCount:0};
  G.emit('newFloor',n);
  return G.state;
}

G.echoPositions=function(){
  const s=G.state,out=[];
  const delays=[G.ECHO_DELAY];
  if(G.dualEcho)delays.push(Math.max(2,Math.floor(G.ECHO_DELAY/2)));
  for(const d of delays){
    const idx=s.turn-d;
    if(idx>=0&&idx<s.history.length)out.push({x:s.history[idx][0],y:s.history[idx][1]});
  }
  for(const de of s.deathEchoes){
    const i=Math.max(0,(G.runStats.turns-de.turn0))%de.path.length;
    out.push({x:de.path[i][0],y:de.path[i][1]});
  }
  return out;
};
function gateOpen(){
  const s=G.state;
  if(s.player.x===s.plate.x&&s.player.y===s.plate.y)return true;
  if(G.echoPositions().some(e=>e.x===s.plate.x&&e.y===s.plate.y))return true;
  return s.enemies.some(en=>en.x===s.plate.x&&en.y===s.plate.y);
}
G.gateOpen=gateOpen;
G.blocked=function(x,y){
  const s=G.state;
  const t=s.grid[y][x];
  if(t===1)return true;
  if(t===2&&!gateOpen())return true;
  if(s.enemies.some(en=>en.x===x&&en.y===y))return true; // P1-5: enemies are solid
  return false;
};
G.echoConsumeSpikes=function(){
  for(const e of G.echoPositions()){
    for(const sp of G.state.spikes){
      if(!sp.gone&&sp.x===e.x&&sp.y===e.y){
        sp.gone=true;
        burst(sp.x,sp.y,'#8899bb',10);
        G.emit('spikeConsumed',sp);
      }
    }
  }
};
G.beep=function(freq,dur,type,vol){G.emit('beep',{freq,dur,type:type||'sine',vol:vol||0.06});};
function burst(x,y,color,n){
  const s=G.state;
  for(let i=0;i<n;i++)s.particles.push({x:x*TS+TS/2,y:y*TS+TS/2,vx:(Math.random()-.5)*4,vy:(Math.random()-.5)*4,life:1,color});
}
G.burst=burst;

function die(reason){
  const s=G.state;
  s.dead=true;s.deathReason=reason;
  G.runStats.deaths++;
  const startIdx=Math.max(0,s.turn-G.ECHO_DELAY);
  if(s.history.length>startIdx)
    s.deathEchoes.push({turn0:G.runStats.turns,path:s.history.slice(startIdx).map(h=>h.slice())});
  burst(s.player.x,s.player.y,'#f46',30);
  G.beep(110,0.35,'sawtooth',0.09);
  G.emit('die',reason);
}
G.die=die;

G.ghostNext=false;
G.applyUpgrade=function(c){
  if(c.id===1)G.ECHO_DELAY++;
  if(c.id===2)G.dualEcho=true;
  if(c.id===3)G.ghostCharges+=3;
  G.emit('upgrade',c);
};

G.startLevel=function(n){
  G.ECHO_DELAY=8;G.dualEcho=false;G.ghostCharges=0;G.ghostNext=false;G.paused=false;
  G.runStats={deaths:0,turns:0};G.gameOverMsg=null;G.deathReason=null;
  newFloor(n);
  G.emit('levelStart',n);
};
G.restartFloor=function(){
  const de=G.state.deathEchoes,n=G.state.floorN;
  G.paused=false;
  G.undoStack=[]; // P0-2: stale snapshots must not leak across floor restarts
  newFloor(n);
  G.state.deathEchoes=de;
  G.emit('floorRestart',n);
};
G.undoStack=[];
function snapshot(){
  const s=G.state;
  G.undoStack.push(JSON.stringify({player:s.player,gems:s.gems,gemCount:s.gemCount,spikes:s.spikes,
    enemies:s.enemies,history:s.history,turn:s.turn,dead:s.dead,won:s.won,deathEchoes:s.deathEchoes,
    // P0-1/P0-3: skill state and global counters must roll back together
    ghostCharges:G.ghostCharges,ghostNext:G.ghostNext,dualEcho:G.dualEcho,
    echoDelay:G.ECHO_DELAY,runTurns:G.runStats.turns,runDeaths:G.runStats.deaths}));
  if(G.undoStack.length>80)G.undoStack.shift();
}
G.undo=function(){
  if(!G.undoStack.length)return false;
  const s=G.state;
  const d=JSON.parse(G.undoStack.pop());
  Object.assign(s,d);s.particles=[];
  // restore skill state and counters that live outside G.state
  G.ghostCharges=d.ghostCharges;G.ghostNext=d.ghostNext;G.dualEcho=d.dualEcho;
  G.ECHO_DELAY=d.echoDelay;G.runStats.turns=d.runTurns;G.runStats.deaths=d.runDeaths;
  G.emit('undo');
  return true;
};
function stepEnemies(){
  const s=G.state;
  for(const en of s.enemies){
    const nx=en.x+en.dx,ny=en.y+en.dy;
    let nb=G.blocked(nx,ny);
    const echBlock=G.echoPositions().some(e=>e.x===nx&&e.y===ny);
    if(!nb&&!echBlock){en.x=nx;en.y=ny;}
    else{en.dx=-en.dx;en.dy=-en.dy;}
  }
}
G.stepEnemies=stepEnemies;
G.tutorial=null;
G.move=function(dx,dy){
  const s=G.state;
  if(s.dead||s.won||G.paused)return;
  const nx=s.player.x+dx,ny=s.player.y+dy;
  if(G.blocked(nx,ny)){burst(nx,ny,'#556',4);G.emit('bump');return;} // P1-7: bump no longer snapshots
  snapshot();
  s.history.push([s.player.x,s.player.y]);
  s.player.x=nx;s.player.y=ny;s.turn++;
  G.runStats.turns++;
  G.echoConsumeSpikes();
  if(s.tut>=0){
    s.tut++;
    if(s.tut===1)G.emit('msg','用 WASD/方向键 移动，空格原地等待。');
    else if(s.tut===4)G.emit('msg','记住：'+G.ECHO_DELAY+' 回合后，你走过的每一步都会被回声重走。');
    else if(s.tut===G.ECHO_DELAY)G.emit('msg','紫色残影就是你的回声——撞上即死，但它可以帮你压住压力板。');
    else if(s.tut===G.ECHO_DELAY+4)G.emit('msg','紫色圆板=压力板：你/回声/敌人压住它，斑纹闸门就打开。');
  }
  for(const sp of s.spikes){
    if(!sp.gone&&sp.x===nx&&sp.y===ny){die('你踩上了尖刺');return;}
  }
  for(let i=s.gems.length-1;i>=0;i--){
    const g=s.gems[i];
    if(g.x===nx&&g.y===ny){s.gems.splice(i,1);s.gemCount++;burst(nx,ny,'#ffd75e',18);
      G.beep(880,0.08,'triangle');
      G.emit('gem',s.gemCount);}
  }
  const ech=G.echoPositions();
  for(const e of ech){
    if(e.x===nx&&e.y===ny){
      if(G.ghostNext){G.ghostNext=false;G.emit('msg','幽灵步穿过回声！');}
      else{die('你撞上了自己的回声');return;}
    }
  }
  stepEnemies();
  for(const en of s.enemies){
    if(en.x===nx&&en.y===ny){
      if(G.ghostNext){G.ghostNext=false;G.emit('msg','幽灵步穿过巡逻者！');}
      else{die('巡逻者抓住了你');return;}
    }
  }
  if(s.gemCount>=3&&nx===s.exit.x&&ny===s.exit.y){
    s.won=true;burst(nx,ny,'#7ef',40);
    G.beep(660,0.1,'triangle');
    G.emit('floorClear',s.floorN);
    return;
  }
  G.emit('move');
};
G.wait=function(){
  const s=G.state;
  if(s.dead||s.won||G.paused)return;
  snapshot();
  s.history.push([s.player.x,s.player.y]);
  s.turn++;G.runStats.turns++;
  G.echoConsumeSpikes();
  stepEnemies();
  for(const en of s.enemies)if(en.x===s.player.x&&en.y===s.player.y){die('巡逻者抓住了你');return;}
  G.emit('wait');
};
G.ghostStep=function(){
  if(G.ghostCharges>0&&!G.state.dead){
    G.ghostCharges--;G.ghostNext=true;
    G.emit('msg','幽灵步已装填：剩余 '+G.ghostCharges+' 次。下一步可无视回声/敌人/尖刺穿过。');
    G.emit('skillbar');
  }
};
G.nextFloor=function(){
  const n=G.state.floorN+1;
  if(n>8){
    G.gameOverMsg='你走出了回声地牢！  '+G.runStats.turns+' 回合 · '+G.runStats.deaths+' 次消散 · 延迟 '+G.ECHO_DELAY+(G.dualEcho?' · 双魂':'');
    G.emit('gameWin',G.gameOverMsg);
    return null;
  }
  G.undoStack=[]; // P0-2: fresh floor, fresh undo history
  newFloor(n);
  G.emit('needUpgrade',n);
  return n;
};
G.pause=function(v){G.paused=v;};
})(window.G);
