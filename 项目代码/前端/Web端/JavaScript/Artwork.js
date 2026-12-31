// 图集和入口使用与结算引擎一致的固定机台编号。
(() => {
  'use strict';

  const asset = file => window.slotAssets?.[file] || 'Assets/' + file + '.webp';
  const sheets = [
    ['Ranks', 'A K Q J 10 9 牛仔帽 马蹄铁 金星',
      [0,430,841,1254],[0,436,843,1254]],
    ['Icons0', '翡翠 红宝石 蓝钻 双镐 炸药 矿车 百搭 矿灯 火车',
      [0,422,820,1254],[0,365,789,1254]],
    ['Icons', '礼帽 钞票 跑车 金箱 红碗 绿碗 紫碗 元宝 陶俑 玉璧 金龙 玉玺 如意结 招财猫 灯笼 金币',
      [0,316,622,940,1254],[0,316,613,929,1254]],
    ['More', '宝珠 莲花 月饼 弯月 青竹 熊猫 斗笠 茶杯 佛珠 笑佛 红包 白兔 闪电 头盔 奖杯 绿灯',
      [0,312,628,941,1254],[0,313,617,938,1254]],
    ['ImperialTiles','双姝 兵马俑 青花瓷 宫门',[0,627,1254],[0,627,1254]]
  ];
  const sprites = new Map();
  for (const [file, list, xx, yy] of sheets) {
    list.split(' ').forEach((name, index) => {
      const col = index % (xx.length - 1);
      const row = Math.floor(index / (xx.length - 1));
      const [x, y] = [xx[col], yy[row]];
      const [w, h] = [xx[col + 1] - x, yy[row + 1] - y];
      // 只显示当前格；各图使用相同缩放比，避免长宽变形。
      const style = 'background-image:url(' + asset(file) + ');' +
        'background-size:' + (125400 / w) + '% ' + (125400 / h) + '%;' +
        'background-position:' + (x * 100 / (1254 - w)) + '% ' + (y * 100 / (1254 - h)) + '%;' +
        '--ratio:' + w + '/' + h;
      sprites.set(name, '<span class="symbol" role="img" aria-label="' + name + '" style="' + style + '"></span>');
    });
  }

  sprites.set('银白火车头', '<span class="symbol silver" role="img" aria-label="银白火车头" style="background-image:url(' +
    asset('Silver') + ');background-size:contain;background-position:center;--ratio:3/2"></span>');

  // 独立取景保留透明留白，图集的四幅插画共用一次加载。
  const mine = [['矿灯帽','Lamp Helmet',99,95],['金矿车','Gold Cart',703,102],
    ['矿洞','Mine',101,698],['黄金车头','Gold Locomotive',704,700]];
  for (const [name,,x,y] of mine) {
    const style = 'background-image:url(' + asset('MineTiles') + ');background-size:278.6667% 278.6667%;' +
      'background-position:' + x*100/804 + '% ' + y*100/804 + '%;--ratio:1';
    sprites.set(name,'<span class="symbol" role="img" aria-label="' + name + '" style="' + style + '"></span>');
  }
  const imperial = 'Q K 青花瓷 兵马俑 双姝';
  const games = [
    ['金矿快车','金矿车','Rail', 'Q K A 矿灯帽 矿工 黄金车头 百搭 炸药', '92.9332', '开火车'],
    ['都会大亨','礼帽','City','翡翠 红宝石 蓝钻 钞票 礼帽 跑车 百搭 金箱', '97.3588', '金箱分红'],
    ['三彩聚宝','红碗','Bowls','如意结 玉璧 灯笼 招财猫 金龙 元宝 百搭 金币', '97.7707', '三碗满彩'],
    ['秦皇秘藏','双姝','EmperorStage',imperial + ' 金币 百搭 玉玺', '96.5506', '玉玺赐福'],
    ['月下花灯','弯月','EastA','莲花 月饼 灯笼 白兔 弯月 金币 百搭 如意结', '98.1495', '逆向连线'],
    ['竹林寻宝','熊猫','EastA','青竹 茶杯 斗笠 玉璧 熊猫 金币 百搭 元宝', '98.3432', '熊猫配对'],
    ['笑佛迎福','笑佛','EastB','莲花 红包 佛珠 如意结 笑佛 金币 百搭 元宝', '95.1468', '元宝相连'],
    ['霓虹闯关','头盔','EastB','翡翠 红宝石 蓝钻 闪电 头盔 奖杯 百搭 绿灯', '97.4505', '绿灯冲关'],
    ['月影狼谷','弯月','EastA','9 10 J Q K A',null,'月轮百搭'],
    ['雷鸣金锣','宝珠','Bowls',imperial + ' 玉玺',null,'金锣连响'],
    ['福寿玉盘','玉璧','EastB',imperial + ' 玉玺',null,'福寿叠加']
  ].map(([name, icon, scene, tiles, rtp, feature], id) => ({
    name, icon, scene, tiles:tiles.split(' '), rtp, feature, id,
    lock: window.SlotEngine.holdMin(id) > 0
  }));

  const names = ['Gold Rail','City Tycoon','Triple Fortune','Jade Empire','Moon Festival','Bamboo Gold','Golden Blessing','Neon Rush','Moonlit Pack','Thunder Gongs','Jade Fortune'];
  const features = ['Steam Express','Gold Cases','Three Bowls','Imperial Seal','Reverse Lines','Panda Pairs','Linked Ingots','Green Lights','Wild Stacks','Gong Repeat','Jade Cascade'];
  const files = ['游戏大厅', ...games.map(g => g.name)].map((name,i) => String(i).padStart(2,'0') + ' ' + name + '.html');
  const captions = new Map();
  const labels = [
    ['A','K','Q','J','10','9','Cowboy Hat','Horseshoe','Gold Star'],
    ['Emerald','Ruby','Diamond','Picks','Dynamite','Cart','Wild','Lamp','Train'],
    ['Top Hat','Cash','Car','Case','Red','Green','Purple','Ingot','Warrior','Jade','Dragon','Seal','Knot','Lucky Cat','Lantern','Coin'],
    ['Orb','Lotus','Mooncake','Moon','Bamboo','Panda','Hat','Tea','Beads','Buddha','Envelope','Rabbit','Bolt','Helmet','Trophy','Green Light'],
    ['Court Ladies','Terracotta Guard','Porcelain Vase','Palace Gate']
  ];
  sheets.forEach(([,list],i) => list.split(' ').forEach((name,j)=> captions.set(name,labels[i][j])));
  for (const [name,en] of mine) captions.set(name,en);
  captions.set('银白火车头','Silver Locomotive');
  function localize(cn) {
    const miner = cn ? '矿工' : 'Miner';
    const ranks = {K:'国王牌',Q:'王后牌',J:'侍卫牌',A:'尖牌',黄金车头:'黄金火车头'};
    const alt = name => name === '矿工' ? miner : cn ? (ranks[name] || name) : captions.get(name);
    const localized = games.map(g => ({
      ...g, name:cn ? g.name : names[g.id], feature:cn ? g.feature : features[g.id]
    }));
    function sprite(name) {
      if (name === '矿工') return window.SlotStage.portrait(miner);
      if (cn && name === '百搭') {
        return sprites.get('金星').replace('金星','百搭').replace('class="symbol"', 'class="symbol chinese-wild"');
      }
      return sprites.get(name).replace('aria-label="' + name + '"','aria-label="' + alt(name) + '"');
    }
    return {games:localized, sprite, alt, title:id => title(id, cn)};
  }

  function title(id, cn) {
    if (id >= 8) {
      const text = cn ? games[id].name : names[id];
      return '<h1 aria-label="' + text + '"><span class="engraved">' + text + '</span></h1>';
    }
    const y = cn ? [15, 315, 611, 922, 40, 340, 637, 932][id] : [22,316,638,939,30,341,676,973][id];
    const h = cn ? [292, 289, 300, 305, 296, 292, 292, 300][id] : [292,319,301,315,302,320,297,281][id];
    const sheet = (cn ? 'Titles' : 'Signs') + (id < 4 ? '' : '2');
    return '<h1 aria-label="' + (cn ? games[id].name : names[id]) + '" style="aspect-ratio:1254/' + h +
      ';background-image:url(' + asset(sheet) + ');background-size:100% ' + (125400 / h) +
      '%;background-position:center ' + (100 * y / (1254 - h)) + '%"></h1>';
  }

  const strokes = {
    star:'M12 2.6l3 6 6.6 1-4.8 4.7 1.2 6.6-6-3.2-6 3.2 1.2-6.6-4.8-4.7 6.6-1Z',
    clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
    play:'M6 3.8 20 12 6 20.2Z',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    history:'M3 4v5h5 M3 9a9 9 0 1 1 .6 7M12 7v5l3 2',
    volume:'M3 9h4l5-5v16l-5-5H3z M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
    muted:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m-6 0 6-6',
    rules:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    stop:'M5 5h14v14H5z',
    spin:'M3.5 10A8.7 8.7 0 0 1 18 5.7l2 2m0-5v5h-5M20.5 14A8.7 8.7 0 0 1 6 18.3l-2-2m0 5v-5h5',
    minus:'M5 12h14',plus:'M5 12h14M12 5v14',arrow:'M9 6l6 6-6 6'
  };
  function icon(key) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + strokes[key] + '"/></svg>';
  }

  window.Artwork = {localize, icon, asset, files};
})();
