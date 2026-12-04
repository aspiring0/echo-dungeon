/* ===== main.js — 启动 ===== */
"use strict";
(function(G){
G.cv=document.getElementById('gameCanvas');
G.rcv=G.cv.getContext('2d');
G.fit();
renderLevelsCompat();
function renderLevelsCompat(){/* ui.js 已提供；此处触发初始菜单 */}
showMenuCompat();
function showMenuCompat(){
  ['levelScreen','transition','deathScreen','winScreen','hud','skillbar'].forEach(s=>document.getElementById(s).classList.add('hidden'));
  document.getElementById('menuScreen').classList.remove('hidden');
}
requestAnimationFrame(G.drawFrame);
})(window.G);
