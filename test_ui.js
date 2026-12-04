// UI 布线验证：js/ui.js、render.js、main.js 引用的所有 DOM id 必须存在于 index.html
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const definedIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));

const jsFiles = ['js/ui.js', 'js/render.js', 'js/main.js', 'js/game.js'];
const referenced = new Map(); // id -> [file:line]

for (const f of jsFiles) {
  const src = fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n');
  src.forEach((line, i) => {
    for (const m of line.matchAll(/\$\('([^']+)'\)/g)) {
      const id = m[1];
      if (!referenced.has(id)) referenced.set(id, []);
      referenced.get(id).push(`${f}:${i + 1}`);
    }
    // getElementById('xxx')
    for (const m of line.matchAll(/getElementById\('([^']+)'\)/g)) {
      const id = m[1];
      if (!referenced.has(id)) referenced.set(id, []);
      referenced.get(id).push(`${f}:${i + 1}`);
    }
  });
}

let fail = 0;
for (const [id, locs] of referenced) {
  if (!definedIds.has(id)) {
    console.error(`MISSING id "${id}" (referenced at ${locs.join(', ')})`);
    fail++;
  }
}
console.log(`DOM id 交叉验证：${referenced.size} 个被引用 / ${definedIds.size} 个已定义，缺失 ${fail}`);

// 反向检查：定义了但从未引用的非容器 id（提示死代码）
const unused = [...definedIds].filter(id => !referenced.has(id) && !['gameCanvas'].includes(id));
if (unused.length) console.log('(info) 未直接引用的 id:', unused.join(', '));

// CSS 类交叉验证：ui.js 动态添加的 class 在 style.css 中有定义
const css = fs.readFileSync(path.join(__dirname, 'css', 'style.css'), 'utf8');
const dynamicClasses = ['toast', 'lvbtn', 'locked', 'cleared', 'upcard', 'skill', 'chg', 'hintkey', 'hidden'];
for (const c of dynamicClasses) {
  if (!css.includes('.' + c)) { console.error(`CSS 缺少类 .${c}`); fail++; }
}
console.log(`CSS 类验证：${fail === 0 ? 'OK' : 'FAIL'}`);
process.exit(fail ? 1 : 0);
