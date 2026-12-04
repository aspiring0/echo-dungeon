// Echo Dungeon 全流程通关模拟 v2（纯 game.js 驱动，无 UI 依赖）
const fs = require('fs');
const path = require('path');
const js = fs.readFileSync(path.join(__dirname, 'js', 'game.js'), 'utf8');

const noop = () => {};
global.window = global;
global.document = { getElementById: () => ({ appendChild: noop }), createElement: () => ({}) };

const sim = `
;(function(){
  let pass=0, fail=0;
  const ok=(c,n)=>{c?pass++:(fail++,console.error('FAIL:',n))};
  window.G.onEvent=(ev)=>{if(ev==='beep')return;};

  const walkTo=(tx,ty)=>{
    let guard=200;
    const s=window.G.state;
    while((s.player.x!==tx||s.player.y!==ty)&&guard-->0&&!s.dead&&!s.won){
      if(s.player.x<tx)window.G.move(1,0);
      else if(s.player.x>tx)window.G.move(-1,0);
      else if(s.player.y<ty)window.G.move(0,1);
      else if(s.player.y>ty)window.G.move(0,-1);
    }
    return s.player.x===tx&&s.player.y===ty;
  };
  const sandbox=()=>{
    const s=window.G.state;
    s.grid=s.grid.map((row,y)=>row.map((v,x)=>(x===0||y===0||x===window.G.W-1||y===window.G.H-1)?1:0));
    s.spikes=[];s.enemies=[];s.gems=[];
    s.dead=false;s.won=false;
  };

  let floorsCleared=0, upgradesTaken=0;
  window.G.startLevel(1);
  for(let f=1;f<=8;f++){
    ok(window.G.state.floorN===f,'层同步 f='+f+' 实际'+window.G.state.floorN);
    if(f>1){ // 模拟 UI 的层间强化选择
      window.G.applyUpgrade({id:1,nm:'长影',ds:''});upgradesTaken++;
    }
    sandbox();
    window.G.state.gemCount=3;
    const ex=window.G.state.exit;
    if(!walkTo(ex.x,ex.y)){fail++;console.error('FAIL: 到达出口 f='+f);break;}
    if(window.G.state.won){
      floorsCleared++;
      window.G.state.won=true;
      const r=window.G.nextFloor();
      if(f===8){
        ok(r===null&&window.G.gameOverMsg,'第8层通关结算');
      }else{
        ok(r===f+1,'nextFloor 返回 '+(f+1));
      }
    }
  }
  console.log('通关层数:',floorsCleared,'/8 强化:',upgradesTaken,'延迟:',window.G.ECHO_DELAY);
  console.log('结算:',window.G.gameOverMsg||'(null)');
  globalThis.__simFail=(floorsCleared===8&&window.G.gameOverMsg)?0:1;
  console.log('结果: '+pass+' pass, '+fail+' fail');
})();`;
eval(js + '\n' + sim);
process.exit(globalThis.__simFail ? 1 : 0);
