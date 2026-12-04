// Echo Dungeon 无头逻辑测试 v2 — 适配多文件结构
const fs = require('fs');
const path = require('path');

const files = ['js/game.js', 'js/render.js', 'js/ui.js', 'js/main.js'];
const js = files.map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');

// --- DOM / Canvas stubs ---
const noop = () => {};
const ctxStub = new Proxy({}, {
  get: (t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => ({ addColorStop: noop }) : (typeof k === 'string' ? noop : undefined),
  set: () => true,
});
const mkEl = () => ({
  textContent: '', innerHTML: '', onclick: null, style: {},
  classList: { _s: new Set(['hidden']), add(c){this._s.add(c);}, remove(c){this._s.delete(c);}, toggle(c){this._s.has(c)?this._s.delete(c):this._s.add(c);}, contains(c){return this._s.has(c);} },
  appendChild: noop, addEventListener: noop, getContext: () => ctxStub, width: 720, height: 528,
});
const els = {};
global.document = {
  getElementById: id => els[id] || (els[id] = mkEl()),
  createElement: () => mkEl(),
  body: { appendChild: noop },
  addEventListener: noop,
};
global.addEventListener = noop;
global.requestAnimationFrame = noop;
global.window = global;
global.innerWidth = 1920; global.innerHeight = 1080; global.devicePixelRatio = 1;
global.localStorage = { getItem: () => null, setItem: noop };

const tests = `
;(function(){
  let pass=0, fail=0;
  const ok=(c,n)=>{c?pass++:(fail++,console.error('FAIL:',n))};
  const sandbox=()=>{
    const s=window.G.state;
    s.grid=s.grid.map((row,y)=>row.map((v,x)=>(x===0||y===0||x===window.G.W-1||y===window.G.H-1)?1:0));
    s.spikes=[];s.enemies=[];s.gems=[];
    s.player.x=1;s.player.y=1;
    s.history=[];s.turn=0;s.dead=false;s.won=false;s.deathEchoes=[];
  };

  // 测试1：回声在 delay 回合后出现在历史位置
  window.G.startLevel(1);sandbox();
  for(let i=0;i<8;i++)window.G.move(1,0);
  ok(window.G.state.turn===8,'8步后turn=8(实际'+window.G.state.turn+')');
  ok(!window.G.state.dead,'沙盒中不应死亡');
  const ech=window.G.echoPositions();
  ok(ech.length===1,'恰好1个回声(实际'+ech.length+')');
  ok(ech[0].x===1&&ech[0].y===1,'回声位于起点(1,1)');

  // 测试1b：等待
  window.G.startLevel(1);sandbox();
  window.G.wait();window.G.wait();
  ok(window.G.state.turn===2,'等待2次turn=2');
  ok(window.G.state.history.length===2,'等待计入历史');

  // 测试2：死亡回声排雷
  window.G.startLevel(1);sandbox();
  window.G.state.spikes=[{x:3,y:1,gone:false}];
  window.G.state.deathEchoes=[{turn0:0,path:[[3,1]]}];
  window.G.move(1,0);
  ok(window.G.state.spikes[0].gone,'死亡回声踩掉尖刺');

  // 测试2b：踩刺死+重开保留回声
  window.G.startLevel(1);sandbox();
  window.G.state.spikes=[{x:2,y:1,gone:false}];
  window.G.move(1,0);
  ok(window.G.state.dead,'踩中尖刺死亡');
  ok(window.G.state.deathEchoes.length===1,'死亡回声已记录');
  window.G.restartFloor();
  ok(window.G.state.deathEchoes.length===1,'重开同层保留死亡回声');
  ok(!window.G.state.dead,'重开后存活');

  // 测试3：撤销
  window.G.startLevel(1);sandbox();
  window.G.move(1,0);
  window.G.undo();
  ok(window.G.state.player.x===1,'撤销恢复位置');

  // 测试4：双魂
  window.G.startLevel(1);sandbox();
  window.G.dualEcho=true;
  for(let i=0;i<8;i++)window.G.move(1,0);
  ok(window.G.echoPositions().length===2,'双魂2回声(实际'+window.G.echoPositions().length+')');

  // 测试5：强化效果
  window.G.startLevel(1);
  const d0=window.G.ECHO_DELAY;
  window.G.applyUpgrade({id:1});
  ok(window.G.ECHO_DELAY===d0+1,'长影使延迟+1');
  window.G.applyUpgrade({id:3});
  ok(window.G.ghostCharges===3,'幽灵步+3');
  ok(window.G.ghostCharges===3,'幽灵步数值正确');

  // 测试6：层固定种子（关卡可学习）
  window.G.startLevel(3);
  const g1=JSON.stringify(window.G.state.grid);
  window.G.startLevel(3);
  ok(JSON.stringify(window.G.state.grid)===g1,'同关卡固定种子=同布局');

  // 测试7：nextFloor / 通关
  window.G.startLevel(8);
  window.G.state.won=true;
  const r=window.G.nextFloor();
  ok(r===null&&window.G.gameOverMsg,'第8层清完=通关结算');
  window.G.startLevel(3);
  window.G.state.won=true;
  ok(window.G.nextFloor()===4,'第3层清完→第4层');

  // 测试8：事件流（UI 已可订阅）
  let saw=false;
  const prev=window.G.onEvent;
  window.G.onEvent=(ev)=>{if(ev==='gem')saw=true;};
  window.G.startLevel(1);sandbox();
  window.G.state.gems=[{x:2,y:1}];
  window.G.move(1,0);
  ok(saw,'宝石拾取事件已发出');
  window.G.onEvent=prev;

  // 测试9（P0-1）：undo 回退全局回合数
  window.G.startLevel(1);sandbox();
  const t0=window.G.runStats.turns;
  window.G.move(1,0);
  window.G.undo();
  ok(window.G.runStats.turns===t0,'P0-1: undo 回退 runStats.turns');

  // 测试10（P0-3）：undo 回退技能态
  window.G.startLevel(1);sandbox();
  window.G.applyUpgrade({id:1});
  const dBefore=window.G.ECHO_DELAY;
  window.G.move(1,0);
  window.G.applyUpgrade({id:3}); // ghost step charge 3
  window.G.move(1,0);
  window.G.undo();
  window.G.undo();
  ok(window.G.ECHO_DELAY===dBefore,'P0-3: undo 回退 ECHO_DELAY');
  ok(window.G.ghostCharges===0,'P0-3: undo 回退 ghostCharges');

  // 测试11（P0-2）：restartFloor/nextFloor 清空 undoStack
  window.G.startLevel(1);sandbox();
  window.G.move(1,0);
  const stkLen=window.G.undoStack.length;
  window.G.restartFloor();
  ok(window.G.undoStack.length===0,'P0-2: restartFloor 清空 undoStack（此前长度 '+stkLen+'）');
  sandbox();
  window.G.move(1,0);
  window.G.state.won=true;
  window.G.nextFloor();
  ok(window.G.undoStack.length===0,'P0-2: nextFloor 清空 undoStack');

  // 测试12（P1-5）：敌人占位阻挡玩家移动
  window.G.startLevel(1);sandbox();
  window.G.state.player.x=1;window.G.state.player.y=1;
  window.G.state.enemies=[{x:2,y:1,dx:1,dy:0}];
  const px=window.G.state.player.x;
  window.G.move(1,0);
  ok(window.G.state.player.x===px,'P1-5: 玩家不能穿敌移动（停在 '+px+'）');

  // 测试13（P1-7）：bump 不消耗撤销栈
  window.G.startLevel(1);sandbox();
  window.G.state.player.x=1;window.G.state.player.y=1;
  window.G.state.grid[1][2]=1; // wall to the right
  const st=window.G.undoStack.length;
  window.G.move(1,0); // bump
  ok(window.G.undoStack.length===st,'P1-7: 撞墙不消耗撤销栈');

  console.log('结果: '+pass+' pass, '+fail+' fail');
  globalThis.__testFail=fail;
})();`;
eval(js + '\n' + tests);
process.exit(globalThis.__testFail ? 1 : 0);
