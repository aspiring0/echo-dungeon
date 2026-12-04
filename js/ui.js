/* ===== ui.js — 界面/流程/输入（主菜单、关卡选择、技能栏、过场） ===== */
"use strict";
(function(G){
const $=id=>document.getElementById(id);
G.toast=txt=>{
  const d=document.createElement('div');d.className='toast';d.textContent=txt;
  document.body.appendChild(d);
  setTimeout(()=>d.remove(),2200);
};

// --- 进度存档 ---
const SAVE='echoDungeonProgress';
function loadProgress(){
  try{
    const p=JSON.parse(localStorage.getItem(SAVE))||{unlocked:1,cleared:[]};
    // P1-6: clamp on read so a corrupted {unlocked:99} save can't unlock everything
    p.unlocked=Math.max(1,Math.min(8,p.unlocked||1));
    if(!Array.isArray(p.cleared))p.cleared=[];
    return p;
  }catch(e){return{unlocked:1,cleared:[]};}
}
function saveProgress(p){try{localStorage.setItem(SAVE,JSON.stringify(p));}catch(e){}}
let progress=loadProgress();

// --- 屏幕切换 ---
function show(id){['menuScreen','levelScreen','transition','deathScreen','winScreen','hud','skillbar']
  .forEach(s=>$(s).classList.add('hidden'));
  (Array.isArray(id)?id:[id]).forEach(s=>$(s).classList.remove('hidden'));
  G.pause(id!=='hud'||G.state&&(G.state.dead||G.state.won));
}
G.showScreen=show;

// --- 主菜单 ---
$('btnStart').onclick=()=>show('levelScreen');
$('btnHelp').onclick=()=>{
  $('helpBox').classList.toggle('hidden');
};
$('btnResume').onclick=()=>{ if(G.state){show('hud');} };

// --- 关卡选择 ---
function renderLevels(){
  const grid=$('levelGrid');grid.innerHTML='';
  for(let n=1;n<=8;n++){
    const b=document.createElement('div');
    const locked=n>progress.unlocked;
    b.className='lvbtn'+(locked?' locked':'')+(progress.cleared.includes(n)?' cleared':'');
    b.innerHTML='<div class="n">'+(locked?'🔒':n)+'</div><div class="tag">'+
      (progress.cleared.includes(n)?'已通关':locked?'通关第 '+(n-1)+' 层解锁':'回声延迟 '+(8+0)+' · '+(n===1?'教学层':n>=7?'高危':'标准')+'层')+'</div>';
    if(!locked)b.onclick=()=>startRun(n);
    grid.appendChild(b);
  }
}
$('levelScreen').addEventListener('transitionend',renderLevels);
$('btnToMenu1').onclick=()=>show('menuScreen');

function startRun(n){
  G.startLevel(n);
  beginFloor(n,true);
}
G.startRun=startRun;

// --- 层开始（含强化选择） ---
function beginFloor(n,fromLevelSelect){
  show('transition');
  $('transFloor').textContent='第 '+n+' 层';
  $('transHint').textContent=n===1
    ?'目标：收集 3 颗宝石 → 从传送门离开 · 别撞上你自己的回声'
    :'宝石 3 → 传送门 · 敌人与尖刺随层数增加';
  const box=$('upChoices');box.innerHTML='';
  const ups=[
    {id:1,ico:'⏳',nm:'长影',ds:'回声延迟 +1 回合（当前 '+G.ECHO_DELAY+' → '+(G.ECHO_DELAY+1)+'）。落后你的过去更远，躲闪更从容。',k:'1'},
    {id:2,ico:'👥',nm:'双魂',ds:'新增第二回声（半延迟重走）。两个过去都是威胁，也都是压板工具。',k:'2'},
    {id:3,ico:'👻',nm:'幽灵步 ×3',ds:'本层 3 次：装填后下一步可无视回声与敌人穿过（按 G 装填）。',k:'3'}
  ];
  if(fromLevelSelect||n>1){
    ups.forEach(u=>{
      const c=document.createElement('div');c.className='upcard';
      c.innerHTML='<div class="ico">'+u.ico+'</div><div class="nm">'+u.nm+'</div><div class="ds">'+u.ds+'</div><div class="k">按 '+u.k+' 或点击</div>';
      c.onclick=()=>choose(u);
      box.appendChild(c);
    });
    const no=document.createElement('div');no.className='upcard';
    no.innerHTML='<div class="ico">🚪</div><div class="nm">直接进层</div><div class="ds">不选强化，保持当前配置。</div><div class="k">按 0 或点击</div>';
    no.onclick=()=>choose(null);
    box.appendChild(no);
    G.pendingUpgrade=ups;
  }else{
    // 第一层（从第1关开始）直接进入
    G.pendingUpgrade=null;
    setTimeout(enterFloor,300);
  }
}
function choose(u){
  if(u)G.applyUpgrade(u);
  G.pendingUpgrade=null;
  enterFloor();
}
G.chooseUpgrade=choose;
function enterFloor(){
  show('hud');
  updateSkillbar();
  G.toast('第 '+G.state.floorN+' 层 · 回声延迟 '+G.ECHO_DELAY+' 回合');
}

// --- 技能栏 ---
function updateSkillbar(){
  const bar=$('skillbar');bar.innerHTML='';
  const items=[];
  // M2: 长影显示实时延迟数让玩家感知成长
  items.push({ico:'👣',nm:'回声延迟',val:G.ECHO_DELAY+' 回合',live:true});
  if(G.dualEcho)items.push({ico:'👥',nm:'双魂·金回声',val:'第二回声',live:true});
  if(G.ghostCharges>0)items.push({ico:'👻',nm:'幽灵步',val:'×'+G.ghostCharges+'（G）',cls:'chg'});
  items.push({ico:'↩',nm:'撤销',val:'U',cls:'hintkey'});
  items.push({ico:'🔄',nm:'重开本层',val:'R',cls:'hintkey'});
  for(const it of items){
    const d=document.createElement('div');d.className='skill '+(it.cls||'');
    d.innerHTML='<span class="ico">'+it.ico+'</span><span>'+it.nm+'</span><span class="chg">'+it.val+'</span>';
    bar.appendChild(d);
  }
  // HUD
  $('hGems').textContent=G.state.gemCount;
  $('hFloor').textContent=G.state.floorN;
  $('hEcho').textContent=G.ECHO_DELAY;
}
G.updateSkillbar=updateSkillbar;

// --- 事件流 ---
G.onEvent=(ev,data)=>{
  if(ev==='msg'){$('msg').textContent=data;return;}
  if(ev==='gem'){
    $('hGems').textContent=G.state.gemCount;
    G.toast(G.state.gemCount>=3?'💎 3/3 传送门已开启！':'💎 宝石 '+G.state.gemCount+'/3');
    return;
  }
  if(ev==='spikeConsumed'){G.toast('💠 死亡回声踩掉了尖刺');return;}
  if(ev==='floorClear'){
    const n=data;
    if(!progress.cleared.includes(n)){progress.cleared.push(n);}
    progress.unlocked=Math.max(progress.unlocked,Math.min(8,n+1));
    saveProgress(progress);
    G.pause(true);
    setTimeout(()=>{
      const next=G.nextFloor();
      if(next===null){ // 通关
        $('winStats').textContent=G.gameOverMsg||'';
        show('winScreen');
      }else{
        beginFloor(next,false);
      }
    },700);
    return;
  }
  if(ev==='die'){
    G.pause(true);
    $('deathCause').textContent=data;
    show('deathScreen');
    return;
  }
  if(ev==='floorRestart'||ev==='newFloor'){
    updateSkillbar();
    return;
  }
  if(ev==='undo'){ // P0-4: undo must refresh HUD + skillbar
    updateSkillbar();
    G.toast('已撤销一步');
    return;
  }
  if(ev==='skillbar'){ // M2: ghost step charge change refreshes skillbar
    updateSkillbar();
    return;
  }
  if(ev==='beep'){
    try{
      if(!G.AC)G.AC=new (window.AudioContext||window.webkitAudioContext)();
      if(G.AC.state==='suspended')G.AC.resume();
      const {freq,dur,type,vol}=data;
      const o=G.AC.createOscillator(),g=G.AC.createGain();
      o.type=type;o.frequency.value=freq;
      g.gain.setValueAtTime(vol,G.AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001,G.AC.currentTime+dur);
      o.connect(g);g.connect(G.AC.destination);
      o.start();o.stop(G.AC.currentTime+dur);
    }catch(e){}
    return;
  }
};

// --- 死亡/通关按钮 ---
$('btnRetry').onclick=()=>{G.restartFloor();show('hud');G.toast('同一层重开 · 死亡回声已留下');};
$('btnRestartRun').onclick=()=>{renderLevels();show('levelScreen');};
$('btnWinMenu').onclick=()=>{renderLevels();show('levelScreen');};
$('btnWinAgain').onclick=()=>{startRun(1);};

// --- 输入 ---
addEventListener('keydown',e=>{
  if(G.pendingUpgrade){
    const k=e.key.toLowerCase();
    const map={'1':1,'2':2,'3':3,'0':null};
    if(k in map){e.preventDefault();choose(G.pendingUpgrade.find(u=>u.id===map[k])||null);}
    return;
  }
  const k=e.key.toLowerCase();
  if(!$('hud').classList.contains('hidden')){
    const m={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]};
    if(m[k]){e.preventDefault();G.move(...m[k]);updateSkillbar();}
    else if(k===' '){e.preventDefault();G.wait();updateSkillbar();}
    else if(k==='u'){G.undo();}
    else if(k==='r'){G.restartFloor();show('hud');}
    else if(k==='g'){G.ghostStep();updateSkillbar();}
    else if(k==='escape'){renderLevels();show('levelScreen');}
  }else{
    if(k==='escape'){renderLevels();show('levelScreen');}
  }
});
})(window.G);
