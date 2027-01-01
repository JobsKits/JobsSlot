'use strict';

const fs = require('node:fs');
const path = require('node:path');

const web = path.resolve(__dirname, '../..');
const root = path.resolve(web, '../../../..');
const output = path.join(root, '.发布包', '角子机.html');
const read = file => fs.readFileSync(path.join(web, file), 'utf8');
const entries = path.join(web, '游戏合集');
const files = fs.readdirSync(entries).filter(name => name.endsWith('.html')).sort();
if (files.length !== 12) throw new Error('需要大厅及十一个独立入口');
files.forEach((file, i) => {
  const entry = fs.readFileSync(path.join(entries, file), 'utf8');
  const tag = i ? '<body data-collection data-machine="' + (i-1) + '">' : '<body data-collection>';
  const core = entry.replace('  <base href="../">\n', '').replace(tag, '<body>');
  if (!file.startsWith(String(i).padStart(2,'0') + ' ') || core !== read('index.html')) throw new Error('请同步入口 ' + file);
});

const images = {};
for (const file of fs.readdirSync(path.join(web, 'Assets')).sort()) {
  if (!/^[A-Za-z0-9]+\.webp$/.test(file)) continue;
  images[path.basename(file, '.webp')] = fs.readFileSync(path.join(web, 'Assets', file), 'base64');
}

// 图片共用对象地址，避免每个旋转格反复解析整张图集。
const audio = name => fs.readFileSync(path.join(web,'Assets',name + '.mp3'), 'base64');
const embedded = [
  "window.slotMusic = 'data:audio/mpeg;base64," + audio('Fanfare') + "';",
  "window.slotMarch = 'data:audio/mpeg;base64," + audio('March') + "';",
  "window.slotLaugh = 'data:audio/mpeg;base64," + audio('Laugh') + "';",
  "window.slotCoinBucket = 'data:audio/mpeg;base64," + audio('CoinBucket') + "';",
  "window.slotSteamWhistle = 'data:audio/mpeg;base64," + audio('SteamWhistle') + "';",
  'window.slotAssets = Object.create(null);',
  'for (const [key, value] of Object.entries(' + JSON.stringify(images) + ')) {',
  '  const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));',
  "  window.slotAssets[key] = URL.createObjectURL(new Blob([bytes], {type:'image/webp'}));",
  '}'
];
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="(\w+\.css)">/g, (_, file) => '<style>\n' + read(file) + '</style>')
  .replace(/ *<script defer src="(\w+\.js)"><\/script>\n/g, (_, file) => {
    embedded.push(read(file));
    return '';
  })
  .replace('</body>', () => '<script>\n' + embedded.join('\n').replace(/<\/script/gi, '<\\/script') + '\n</script>\n</body>');
if (!html.includes('window.Artwork =') || !html.includes('window.SlotLobby =') || !html.includes('applyLanguage()') ||
    /<script[^>]+src=|<link[^>]+stylesheet/i.test(html) || !images.Train || !images.Silver || !images.Prospector || !html.includes("window.SlotStage =")) {
  throw new Error('入口或资源结构变化，打包中止。');
}
const machines = path.join(path.dirname(output), '独立机台');
fs.mkdirSync(machines, { recursive:true });
fs.writeFileSync(output, html);
// 便携版各自带全套资源，单独移动仍能返回大厅。源码合集保持共用资源。
files.slice(1).forEach((name,id) => {
  const machine = html.replace('<body>', '<body data-machine="' + id + '">');
  fs.writeFileSync(path.join(machines, name), machine);
});
console.log('已打包', Object.keys(images).length, '张图，输出大厅及十一台便携机到', path.dirname(output));
