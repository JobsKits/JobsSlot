// 大厅只读取机台元数据。收藏和访问次序与积分分开呈现。
(() => {
  'use strict';
  const {asset, icon} = window.Artwork;
  const seal = `<svg class="seal" viewBox="0 0 64 56" aria-hidden="true">
    <defs><linearGradient id="metal" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#ffeda4"/><stop offset="1" stop-color="#dc8e38"/></linearGradient></defs>
    <g stroke="url(#metal)" stroke-linejoin="round" fill="none" stroke-width="2.3">
      <path d="M4 12 17 23 31 6 45 23 58 12 50 40H12Z" fill="#5d2e25"/>
      <path d="M13 46h36M19 51h24M4 22l5 17M58 22l-5 17"/>
      <path d="M31 16 38 28 31 36 24 28Z" fill="url(#metal)"/>
      <path d="m14 27 5 4-2 4zm34 0-5 4 2 4z" fill="#ffe09c"/>
    </g></svg>`;

  function render({t, games, game, button, sprite, title, fmt, shelf, active}) {
    const picks = shelf === 'all' ? games : game[shelf].map(id => games[id]);
    const heading = t('Slot Collection', '游戏大厅');
    const captions = [
      t('Train re-spins', '火车头锁格'), t('Gold case payouts', '收集金箱分红'),
      t('Firework bowls', '烟花聚宝'), t('Imperial seals', '玉玺翻倍与金币'),
      t('Right-to-left lines', '从右向左连线'), t('Match panda reels', '熊猫同列配对'),
      t('Link gold ingots', '元宝横竖相连'), t('Light up the reels', '逐列点亮绿灯'),
      t('Wheel & wild stacks','转盘与整列百搭'), t('Gold gong repeat','金锣逐枚复加'), t('Jade bonus choices','玉盘任选奖励')
    ];
    const tabs = [
      ['all','grid',t('All games','全部游戏'),games.length],
      ['favorites','star',t('Favorites','我的收藏'),game.favorites.length],
      ['recent','clock',t('Recent','最近玩过'),game.recent.length]
    ].map(([key, glyph, name, n]) =>
      button(key,name,icon(glyph) + name + '<span>' + n + '</span>', 'aria-pressed="' + (key === shelf) + '"')
    ).join('');
    const cards = picks.map(g => {
      const id = g.id;
      const starred = game.favorites.includes(id);
      const starText = (starred ? t('Remove from favorites','取消收藏') : t('Add to favorites','收藏')) + ' · ' + g.name;
      const logo = title(id).replace('<h1 ', '<span class="game-logo" ').replace('</h1>', '</span>');
      const art = id >= 9 ? window.Discs.cover(id,document.documentElement.lang === 'zh-CN') : id === 2 ? '<span class="trio">' + ['红碗','绿碗','紫碗'].map(sprite).join('') + '</span>' : '';
      const mode = window.Features.feature(game.progress,id)?.mode;
      const caption = mode === 'pick' ? t('Resume picking','继续翻牌') : mode === 'choose' ? t('Choose a bonus','选择奖励') :
        active === id ? t('Resume re-spins','继续免费旋转') :
        (window.Features.feature(game.progress,id)?.left || window.SlotEngine.freeLeft(game.progress,id)) ? t('Free spins','剩余免费局') + ' × ' + (window.Features.feature(game.progress,id)?.left || window.SlotEngine.freeLeft(game.progress,id)) : captions[id];
      const content = `<span class="cover" aria-hidden="true">
          <span class="portrait" style="background-image:url(${id === 8 ? window.Moon.cover : asset(g.scene)})"></span>
          ${art}${logo}
        </span>
        <span class="launch-label">${caption}<span>${icon('play')}</span></span>`;
      return `<article class="cabinet-card" data-cover="${id}">
        ${button('pick-' + id, g.name, content, 'class="open-game"')}
        ${button('fav-' + id, starText,icon('star'), 'class="pin" aria-pressed="' + starred + '"')}
      </article>`;
    }).join('');
    const empty = shelf === 'favorites' ?
      t('Select a star on a game to save it here.','点游戏右上角的星标，即可收藏。') :
      t('Games you open will appear here.','玩过的游戏会按打开顺序显示在这里。');
    return `<section class="lobby">
      <header class="lobby-head">
        <h1>${seal}<span>${heading}</span></h1>
        <div class="lobby-actions">
          ${button('guide',t('Player guide','玩家指南'),icon('rules') + '<span>' + t('Player guide','玩家指南') + '</span>')}
          ${button('language',t('Switch language','切换语言'),icon('globe') + '<span>' + t('Language','语言') + '</span>')}
        </div>
      </header>
      <div class="lobby-nav">
        <nav aria-label="${t('Browse games','浏览游戏')}">${tabs}</nav>
        ${button('credits',t('Add credits','添加积分'),sprite('金币') + '<span>' + t('Credits','余额') + '</span><b>' + fmt(game.balance) + '</b>' + icon('plus'),'class="bank"')}
      </div>
      ${active === null ? '' : button('pick-' + active,t('Resume','继续') + ' · ' + games[active].name,
        t('Finish re-spins in ','请先完成免费旋转 · ') + games[active].name + icon('arrow'),'class="resume"')}
      ${cards ? '<div class="shelf">' + cards + '</div>' :
        '<div class="empty-shelf">' + icon(shelf === 'favorites' ? 'star':'clock') + '<p>' + empty + '</p>' + button('all',t('Browse all games','查看全部游戏')) + '</div>'}
    </section>`;
  }

  // 每台固定种子模拟一百万个完整扣分周期，末局奖励全部计入。
  const rates = [
    [34.3378,22.0524,20.7798],
    [32.8262,21.2338,20.0811],
    [31.6154,19.8067,18.6744],
    [38.8702,27.7168,18.9731],
    [38.9889,27.8618,19.1407],
    [41.5992,31.2510,20.3353],
    [32.2835,20.1939,19.0816],
    [39.3048,28.5095,20.4258]
  ];
  function guide(t, games, sprite) {
    const tips = [
      t('5 gold locomotives lock their values. Repeat hits add to the amount. Four dynamite bundles award 9 free spins.', '5 辆黄金车头锁格，原位再中可叠加金额。4 捆炸药送 9 次免费旋转。'),
      t('Find at least 3 cases anywhere. Five or more pay 35 times the bet.','全盘金箱从 3 个起计，5 个及以上得总押分的 35 倍。'),
      t('One random bowl is hit each spin. Paid hits on full bowls can award free spins.','每局一发烟花随机打碗。付费局再次打到满碗才有机会击落免费旋转奖励。'),
      t('Three seals double line wins. Five numbered coins start re-spins.','两个玉玺得一倍总押分，三个起加奖且线奖翻倍。五枚金额金币开启锁格。'),
      t('Read from the right. Two or more knots pay anywhere.','从最右列向左看，任意位置两个如意结起奖。'),
      t('Find pandas with bamboo or ingots on at least two reels.','同列出现熊猫与青竹或元宝才算配对。两列起奖。'),
      t('Look for adjacent ingots. Each shared edge pays five times the bet.','看元宝是否横竖相邻，每条相接的边得五倍总押分。'),
      t('Count distinct reels with lights. Light up at least two.','看亮灯的列数，同列不重复。两列起奖。'),
      t('Bonus on reels 2 and 3 pairs with a tier or wheel on reel 4.', '第二、三列奖励配第四列奖章或转盘，免费局有整列百搭。'),
      t('Six red gongs lock. Three green gongs start repeats. Every gold gong pays again.', '六红锁格，三绿开连响。每枚金锣再发一次金锣奖。'),
      t('Six red discs unlock a choice of free spins or a hold bonus. Collect three matching prizes in the coin draw.', '六枚红盘可选整盘赠局或锁格节节高。翻牌时集齐三个相同奖章即开奖。')
    ];
    return `<div class="handbook">
      <p>${t('Pick a game. Check HELP for its paytable. Choose BET, then SPIN. HELP shows the active lines and last result.',
      '选机台后，点「玩法」看奖表。选押分，按「旋转」，「玩法」可查已启用线路及上局明细。')}</p>
      <p>${t('Tap + by your balance to add credits. AUTO repeats at your current bet. Press STOP to finish the current spin. If started during a bonus, AUTO stops when the bonus ends.',
        '点余额旁的加号补分。「自动」按当前押分连续旋转，点「停止」只完成当前一转。在免费局或锁格中开启自动，奖励结束就停。')}</p>
      <p>${t('If your credits fall short, you may use the entire remaining balance for one spin. Prizes scale to that stake. Auto stops first.',
        '余额不足时，可以用全部余分旋转一次，奖金按实押折算。自动旋转会先停止。')}</p>
      <p>${t('Gold Rail awards 9 free spins. Games 02–08 award 20. The multiplier key scales cost and payout, keeping the line count. Press SPIN for each turn at the original stake with no deduction. Wilds appear more often. Check HELP for line multipliers. Switching games saves your remaining spins.',
      '金矿快车可获 9 次免费旋转，第 02 至 08 台可获 20 次。点数字旁的倍数键，押分与得分同步放大，线数不变。每次按「旋转」沿用原档，不扣积分。百搭更常见，线奖倍数见「玩法」。切换机台保留剩余次数。')}</p>
      <p>${t('In games 01–08 collect 5 numbered symbols to lock their values. Each re-spin can fill one spot, add to one held value or miss. Filling a spot restores the starting count. In game order the counts are 5, 8, 20, 3, 3, 3, 3 and 8. All five reels spin. The final amount counts up spot by spot. Fill all 15 for GRAND.',
        '前八台集齐 5 个带分图案后开启锁格免费旋转。按机台顺序分别为 5、8、20、3、3、3、3、8 次。每次最多落下一个图案。新占一格恢复初始次数，原格加分或落空均消耗一次。五列依次停下，结束时逐格累加金额，集满 15 格再获特奖。')}</p>
      <h3>${t('A payout can still mean a loss','有赢分也可能亏分')}</h3>
      <p>${t('Bet 20 and win 10. Your balance falls by 10. A return of 20 breaks even. Above 20 is a profit.','押 20 分，赢分显示 10，余额仍少 10。拿回 20 刚好持平，超过 20 才是净赢。')}</p>
      <table><thead><tr><th>${t('Game','机台')}</th><th>${t('Payout','有得分')}</th><th>${t('Break even+','回本')}</th><th>${t('Profit','净赢')}</th></tr></thead>
      <tbody>${games.slice(0,rates.length).map(g=>'<tr><th>' + g.name + '</th>' + rates[g.id].map(v=>'<td>' + v.toFixed(2) + '%</td>').join('') + '</tr>').join('')}</tbody></table>
      <p>${t('For games 01–08, one million paid rounds each at 20 credits, including all awarded re-spins and free spins. Break even+ includes profits. Samples describe this software only.',
        '前八台各模拟 100 万次押 20 分的完整周期，计入该次全部锁格和赠局。回本包括净赢。这些数据仅适用于本软件。')}</p>
      <p>${t('Bet size, auto spin and timing do not change the symbol odds. More frequent payouts do not guarantee a profit. Set a limit and avoid chasing losses.',
        '加押、自动旋转和按键时机都不改变抽取图案的概率。常有得分不保证盈利。预先定好时间和分数上限，别加押追损。')}</p>
      <h3>${t('What to look for','每台看哪里')}</h3>
      ${games.map(g=>'<div>' + sprite(g.icon) + '<p><b>' + g.name + '</b><br>' + tips[g.id] + '</p></div>').join('')}
    </div>`;
  }
  window.SlotLobby = {render, guide};
})();
