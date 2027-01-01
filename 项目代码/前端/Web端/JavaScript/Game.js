(() => {
  'use strict';

  const {localize, icon, asset} = window.Artwork;
  let {games, sprite, title, alt} = localize(false);
  let cn = false;
  const t = (en, zh) => cn ? zh : en;
  const tier = name => t(name, {MINI:'小奖',MINOR:'次奖',MAJOR:'大奖',GRAND:'特奖'}[name]);
  const E = window.SlotEngine;
  const F = window.Features;
  const scenes = window.CabinetScenes;
  const extras = window.ExtraView;
  const fx = window.SlotFX;
  const $ = selector => document.querySelector(selector);
  const preview = document.body.hasAttribute('data-preview');
  const collection = document.body.hasAttribute('data-collection');
  let inLobby = false;
  let shelf = 'all';
  const key = 'goldrail.v2.' + (preview ? 'preview' : 'play');
  const amounts = new Intl.NumberFormat('en-US');
  const fmt = value => amounts.format(value);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const first = [[5,1,3],[2,7,0],[4,6,5],[0,3,1],[7,2,4]];
  const qinFirst = [[4,0,2],[4,1,2],[1,3,0],[4,1,2],[5,4,7]];
  const bowls = ['红碗','绿碗','紫碗'];
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const initial = () => ({
    id:0, balance:10000, bet:20, progress:E.fresh(), log:[], seq:0,
    added:0, factors:{}, sound:true, cn:false, favorites:[], recent:[]
  });
  const refills = [1000,5000,10000];
  let auto = false;
  let bonusOnly = false;
  let nextSpin;
  let busy = false;
  let presenting = false;
  let stopLineReplay;
  let view = 0;
  const bonus = window.SlotBonus;
  const nav = window.history;
  nav.scrollRestoration = 'manual';
  let stored;
  let storageOK = true;
  let lastCall = 0;
  let game = load();
  const panel = $('#panel');

  function applyLanguage() {
    cn = !!game.cn;
    ({games, sprite, title, alt} = localize(cn));
    document.documentElement.lang = t('en','zh-CN');
    $('#close').setAttribute('aria-label', t('Close','关闭'));
  }

  function notify(message, sticky = false) {
    const n = $('#notice');
    n.textContent = message;
    n.hidden = false;
    clearTimeout(lastCall);
    if (!sticky) lastCall = setTimeout(() => n.hidden = true, 4500);
  }

  function memoryOnly() {
    storageOK = false;
    notify(t('Storage unavailable. Progress will be lost when this page closes.','浏览器无法保存进度，本次仍可游玩。关闭页面后进度会丢失。'), true);
  }

  function load() {
    try { stored = localStorage.getItem(key); }
    catch { memoryOnly(); }
    if (!stored) return initial();
    try {
      const data = JSON.parse(stored);
      cn = data.cn === true;
      if (data.cn !== undefined && typeof data.cn !== 'boolean') throw Error();
      const integer = value => Number.isSafeInteger(value) && value >= 0;
      delete data.fast;
      data.factors ??= {};
      if (data.jadeGold !== undefined && ![1,2,3,4,5].includes(data.jadeGold)) throw Error();
      if (!data.factors || typeof data.factors !== 'object' || Array.isArray(data.factors) ||
          Object.values(data.factors).some(m=>!F.factors.includes(m))) throw Error();
      for (const g of games) {
        const feature = F.feature(data.progress,g.id);
        if (feature && (feature.factor !== (data.factors[g.id] || 1) ||
            !E.bets.includes(feature.bet) || !integer(feature.left) || !feature.left)) throw Error();
      }
      const added = row => {
        if (row.added === undefined) row.added = 0;
        if (!integer(row.added) || row.added % refills[0]) throw Error();
        return row.added;
      };
      if (!integer(data.id) || !games[data.id] || !integer(data.balance) ||
          !E.bets.includes(data.bet) || !E.isState(data.progress) || !integer(data.seq) ||
          typeof data.sound !== 'boolean' ||
          (F.feature(data.progress,data.id) && data.bet !== F.feature(data.progress,data.id).bet) ||
          (E.freeLeft(data.progress,data.id) && data.bet !== E.freeBet(data.progress,data.id)) ||
          !Array.isArray(data.log) || data.log.length !== Math.min(30,data.seq)) throw Error();
      for (const name of ['favorites','recent']) {
        const ids = Array.isArray(data[name]) ? data[name] : [];
        data[name] = [...new Set(ids.filter(i => Number.isInteger(i) && games[i]))];
      }
      // 仅信任通过复算的历史。派彩明细、线号和倍率一律由盘面重建。
      // 加分与赢分分开回溯，兼容没有加分字段的旧档。
      let balance = data.balance - added(data);
      if (!integer(balance)) throw Error();
      let after = data.progress;
      for (const [i, entry] of data.log.entries()) {
        if (![undefined, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].includes(entry.ruleVersion)) throw Error();
        const version = entry.ruleVersion || 2;
        const settle = [,,E.settleLegacy,E.settleV3,E.settleV4,E.settleV5,E.settleV6,E.settleV7,E.settleV8,E.settle][version];
        const original = version >= 5 ? entry.rawGrid : entry.grid;
        const scale = entry.stakeFactor ?? 1;
        if (!F.factors.includes(scale) || (version>=10 && !Array.isArray(entry.event))) throw Error();
        if (version === 11 && (entry.id !== 10 || !entry.options)) throw Error();
        const result = version >= 10 ?
          F.play(entry.id,entry.bet,entry.before,entry.event,scale,undefined,version === 11 ? entry.options : undefined) :
          settle(entry.id, entry.bet, entry.before, original, entry.event);
        if (version >= 10 && result.ruleVersion !== version) throw Error();
        accountForRemainder(result,entry.id,entry.bet,scale,entry.before,entry.remainingStake);
        if (i===0 && ((entry.hold && !entry.hold.done) || E.freeLeft(after,entry.id)) &&
            scale !== (data.factors[entry.id] || 1)) throw Error();
        if (version >= 5 && JSON.stringify(result.grid) !== JSON.stringify(entry.grid)) throw Error();
        const h = entry.hold;
        if (!!h !== !!result.hold) throw Error();
        if (h) {
          if (!E.isHold(h) || h.bet !== entry.bet || h.id !== entry.id ||
              (!h.done && (i > 0 || entry.id !== data.id || entry.bet !== data.bet))) throw Error();
          if (version >= 6) {
            if (h.version !== version || JSON.stringify(result.hold.initial) !== JSON.stringify(h.initial)) throw Error();
            if (version >= 7) {
              if (JSON.stringify(result.hold.pools) !== JSON.stringify(h.pools)) throw Error();
              E.applyHold(result.state,h);
            }
          } else if (h.version !== undefined ||
              result.hold.cells.flat().some((cell,index) => !!cell !== (h.cells.flat()[index] === entry.bet/5))) throw Error();
        }
        if (!integer(entry.time) || entry.time > 8640000000000000 ||
            !integer(entry.balance) || entry.balance !== balance ||
            entry.seq !== data.seq - i || entry.win !== result.win || entry.cost !== result.cost ||
            JSON.stringify(result.state) !== JSON.stringify(after)) throw Error();
        Object.assign(entry, result, {hold:h});
        const paid = display(entry);
        balance += paid.cost - gross(paid);
        if (!integer(balance) || balance < paid.cost ||
            (entry.remainingStake && entry.cost && balance !== entry.remainingStake)) throw Error();
        balance -= added(entry);
        if (!integer(balance)) throw Error();
        after = entry.before;
      }
      if (data.seq <= 30 && (balance !== 10000 || JSON.stringify(after) !== JSON.stringify(E.fresh()))) throw Error();
      return data;
    } catch {
      notify(t('Could not read your save. Starting with 10,000 credits.','本地存档无法读取，已使用初始积分。'));
      return {...initial(), cn};
    }
  }

  // 每步在动画前一次性写入结果，刷新不会重复扣分或派发重转奖。
  function save() {
    if (!storageOK) return;
    try {
      const current = localStorage.getItem(key);
      if (stored !== current) {
        stopAuto();
        storageOK = false;
        notify(t('Another tab saved progress. Reload to use that save.','其他窗口已更新进度。此窗口暂停存档，请刷新读取新进度。'), true);
        return;
      }
      stored = JSON.stringify(game);
      localStorage.setItem(key, stored);
    } catch { memoryOnly(); }
    if (auto && !storageOK) stopAuto();
  }

  const current = () => games[game.id];
  const rawLast = () => game.log.find(row => row.id === game.id);
  const factor = () => game.factors[game.id] || 1;
  const feature = () => F.feature(game.progress,game.id);
  const free = () => feature()?.left || E.freeLeft(game.progress,game.id);
  const deciding = () => ['choose','pick'].includes(feature()?.mode);
  const jade = () => game.id === 10 && (!feature() || feature().v11);
  const remainingStake = () => game.progress.extras?.partial?.[game.id]?.amount;
  const currentStake = () => remainingStake() || (pending() && rawLast()?.remainingStake) || wager();
  const actualFactor = () => (remainingStake() || (matches(rawLast()) && rawLast()?.remainingStake) || wager()) / bet();
  function total() {
    const f = feature();
    const held = f && ['jade','red'].includes(f.mode) ? F.sum(f.cells) : 0;
    const lastRow = rawLast();
    if (lastRow?.remainingStake) {
      const bank = f?.v11 ? f.bank : held;
      return lastRow.freeWinnings + Math.round((bank || 0) * actualFactor());
    }
    const value = f?.v11 ? f.total + (f.bank || 0) : (f?.total ?? E.freeTotal(game.progress,game.id)) + held;
    return Math.round(value * actualFactor());
  }
  const bet = () => feature()?.bet || (free() ? E.freeBet(game.progress,game.id) : game.bet);
  const wager = () => bet()*factor();
  // 保留原档的抽取和线路。余额局的实押只作用于本局以及它触发的奖励。
  function accountForRemainder(result,id,base,multiple,before,amount) {
    const carry = before.extras?.partial?.[id];
    if (!result.cost && amount !== carry?.amount) throw Error('奖励局押分不符');
    if (amount === undefined) return;
    if (!Number.isSafeInteger(amount) || amount < 1 || amount >= base*multiple ||
        (result.cost && carry)) throw Error('余额局押分无效');
    result.remainingStake = amount;
    const freeWinnings = result.cost ? Math.round((result.feature?.total || 0)*amount/base) :
      (carry?.won || 0) + Math.round(result.win*amount/base);
    result.freeWinnings = freeWinnings;
    const state = result.state;
    if (F.feature(state,id) || E.freeLeft(state,id)) {
      state.extras = {...state.extras,partial:{...state.extras?.partial,[id]:{amount,won:freeWinnings}}};
    } else if (carry) {
      const partial = {...state.extras.partial};
      delete partial[id];
      state.extras = {...state.extras,partial};
      if (!Object.keys(partial).length) delete state.extras.partial;
    }
  }

  function display(row) {
    if (!row || (!row.remainingStake && (!row.stakeFactor || row.stakeFactor === 1))) return row;
    const amount = row.remainingStake || row.bet*row.stakeFactor;
    const value = n => Math.round(n*amount/row.bet);
    const hold = row.hold;
    // 按累计额取整后求差，各条线展示的和始终等于实际入账。
    let running = row.bonus;
    const lines = row.lines.map(line => {
      const last = value(running);
      running += line.amount;
      return {...line,amount:value(running)-last};
    });
    // 最高档为 500 分，千分位足以精确表示每格和累积奖的比例。
    const held = n => n*amount/row.bet;
    return {...row,cost:row.cost ? amount : 0,win:value(row.win),bonus:value(row.bonus),lines,
      hold:hold ? {...hold,total:hold.done ? value(hold.total) : held(hold.total),jackpot:held(hold.jackpot),
        cells:hold.cells.map(col=>col.map(held))} : null};
  }
  const last = () => display(rawLast());
  const pending = () => rawLast()?.hold && !rawLast().hold.done ? last().hold : null;
  const matches = row => row?.bet === bet() && (row.stakeFactor || 1) === factor();
  function music() {
    fx.music(game.sound && !inLobby && !pending() && (free() > 0 || !!$('.celebration')) && !document.hidden);
  }
  function gross(row) { return row.win + (row.hold?.done ? row.hold.total : 0); }
  function tile(id,code) {
    if (id === 0 && code < 3) {
      const rank = games[id].tiles[code];
      return '<span class="symbol mine-rank" data-rank="' + rank + '" role="img" aria-label="' + alt(rank) + '"></span>';
    }
    if (id === 0 && code === 6) {
      return sprite('矿洞').replace('class="symbol"', 'class="symbol mine-wild"')
        .replace('aria-label="' + alt('矿洞') + '"','aria-label="' + alt('百搭') + '"');
    }
    return sprite(games[id].tiles[code]);
  }
  const button = (action, label, content = label, extra = '') =>
    `<button data-act="${action}" aria-label="${label}" title="${label}" ${extra}>${content}</button>`;
  // 普通合集使用独立文件。单文件、预览和临时存档用页内地址，刷新可回到原机台。
  function startRoute() {
    const route = /^#game-([0-9]|10)$/.exec(location.hash);
    const id = route ? Number(route[1]) : location.hash === '#lobby' ? null :
      (document.body.hasAttribute('data-machine') ? Number(document.body.dataset.machine) : null);
    return games[id] ? id : null;
  }

  function renderLobby() {
    document.title = t('Slot Collection', '游戏大厅') + (preview ? t(' · Preview',' · 交互样例') : '');
    document.body.removeAttribute('data-game');
    delete document.body.dataset.bonusColor;
    document.body.classList.remove('locked','free-mode');
    const active = pending() ? game.id : null;
    $('#app').innerHTML = window.SlotLobby.render({
      t, games, game, button, sprite, title, fmt, shelf, active
    });
  }

  function visit(id, initial = false) {
    if (busy) return;
    stopAuto();
    const locked = pending() && id !== game.id;
    if (locked && id !== null) {
      if (!initial) {
        notify(t('Finish the re-spins in ', '请先完成免费旋转 · ') + games[game.id].name);
        return;
      }
      id = null;
      notify(t('Resume your locked prizes in ', '有待结算的锁格奖 · ') + games[game.id].name);
    }
    stopLineReplay?.();
    bonus.cancel();
    fx.silenceCues();
    document.body.classList.remove('laughing');
    if (panel.open) panel.close();
    if (!initial) {
      if (id === null && nav.state?.fromLobby) {
        nav.back();
        return;
      }
      if (inLobby) nav.replaceState({shelf, y:window.scrollY}, '');
      if (collection && storageOK) {
        const file = window.Artwork.files[id === null ? 0 : id + 1];
        const dest = new URL(file, location.href);
        if (inLobby) dest.hash = 'from-lobby';
        location.assign(dest);
        return;
      }
      const hash = id === null ? '#lobby' : '#game-' + id;
      nav.pushState({fromLobby:inLobby}, '', new URL(hash, location.href).href);
    } else if (collection && location.hash === '#from-lobby') {
      nav.replaceState({fromLobby:true}, '', location.href.split('#')[0]);
    }
    inLobby = id === null;
    if (!inLobby) {
      if (game.id !== id || game.recent[0] !== id) {
        game.id = id;
        if (free()) game.bet = bet();
        game.recent = [id, ...game.recent.filter(previous => previous !== id)];
        save();
      }
    } else shelf = ['favorites','recent'].includes(nav.state?.shelf) ? nav.state.shelf : 'all';
    setup();
    music();
    window.scrollTo(0, inLobby ? nav.state?.y || 0 : 0);
  }

  function lobbyAction(key) {
    if (key === 'guide') {
      show(t('Player guide','玩家指南'), window.SlotLobby.guide(t, games, sprite));
      return;
    }
    if (['all','favorites','recent'].includes(key)) shelf = key;
    else if (key.startsWith('fav-')) {
      const id = Number(key.slice(4));
      game.favorites = game.favorites.includes(id) ?
        game.favorites.filter(other => other !== id) : [id, ...game.favorites];
      save();
    } else return;
    renderLobby();
    nav.replaceState({shelf, y:window.scrollY}, '');
    const focus = $('[data-act="' + key + '"]') || $('[data-act="' + shelf + '"]');
    focus?.focus({preventScroll:true});
  }

  function setup() {
    scenes.reset();
    if (inLobby) return renderLobby();
    const g = current();
    const lock = pending();
    document.title = g.name + ' · ' + (preview ? t('Preview','交互样例') : t('Offline Slots','单机角子机'));
    document.body.dataset.game = g.id;
    document.body.classList.toggle('locked', !!lock);
    const art = 'url(' + asset(g.id ? g.scene : 'Prospector') + ')';
    const control = (name, label, symbol, caption) =>
      button(name,label,icon(symbol)+'<span>'+caption+'</span>','class="key utility"');
    $('#app').innerHTML = `
      <div class="ambient" style="background-image:url(${asset(g.id ? g.scene : 'West')})"></div>
      <section class="machine" aria-label="${g.name}">
        <div class="screen">
          ${g.id >= 8 ? '<div class="extra-hero"></div>' : ''}
          <div class="marquee" style="background-image:${art}">
            ${window.SlotStage.render(g.id)}
            <div class="meters"></div>
            <div class="sign">${title(g.id)}</div>
            <div class="track" style="--train:url(${asset('Train')})"></div>
          </div>
          <div class="frame">
            <div class="reels" role="group" aria-label="${g.id===8 ? t("Five reels, four rows","五列四行转轴") : t("Five reels, three rows","五列三行转轴")}"></div>
          </div>
          <div class="strip">
            <div id="status" role="status" aria-live="polite"></div>
            <div class="round-total"></div>
          </div>
          <div class="deck">
            ${button('credits',t('Add credits','添加积分'),'<small>' + t('CREDIT','余额') + icon('plus') + '</small><strong id="balance"></strong>', 'class="balance-key"')}
            <div><small>${t('BET','押分')}</small><strong id="bet"></strong></div>
            <div><small>${t('WIN','赢分')}</small><strong id="win"></strong></div>
          </div>
        </div>
        <div class="console">
          <div class="tools">
            ${control('switch',t('Games','切换机台'),'grid',t('GAMES','换机'))}
            ${control('rules',t('Paytable','玩法与奖表'),'rules',t('HELP','玩法'))}
            ${control('audio',t('Sound','音效'),'volume',t('SOUND','音效'))}
            ${control('auto',t('Auto spin','自动旋转'),'spin',t('AUTO','自动'))}
            ${control('language',t('Switch language','切换语言'),'globe',t('LANG','语言'))}
          </div>
          <div class="stake-bank"><div class="bets">${E.bets.map(value =>
            `<button class="key" data-act="stake-${value}" aria-label="${t('Bet ' + value, '押 ' + value + ' 分')}">${value}</button>`
          ).join('')}</div>
          <button class="key times" data-act="factor"></button></div>
          ${button('spin',t('Spin','旋转'),'<span>SPIN</span>','class="spin"')}
        </div>
      </section>`;
    if (g.id === 0) $('.machine').style.setProperty('--mine-tiles','url(' + asset('MineTiles') + ')');
    paint();
    checkAssets(g);
  }

  function checkAssets(g) {
    for (const file of [g.scene, 'Icons', 'Icons0', 'More', t('Signs','Titles') + (g.id < 4 ? '' : '2'),
      ...([3,9,10].includes(g.id) ? ['Ranks','ImperialTiles'] : []),
      ...(g.id === 0 ? ['Ranks','MineTiles','Train','Silver','West','Prospector'] : [])]) {
      const image = new Image();
      image.onerror = () => notify(t('Missing artwork. Open the complete game folder.','机台资源缺失，请从完整分发包中打开页面。'), true);
      image.src = asset(file);
    }
  }

  function poolsFor(id) {
    const pools = E.pools(game.progress,id,bet());
    return Object.fromEntries(Object.entries(pools).map(([key,value]) => [key,value * currentStake() / bet()]));
  }

  function meters() {
    const {id} = current();
    const area = $('.meters');
    if (id === 2 && !pending()) {
      area.innerHTML = bowls.map((name,i) => bonus.bowl(sprite(name),game.progress.bowls[bet()][i], E.bowlSize)).join('');
      return;
    }
    const pools = poolsFor(id);
    area.innerHTML = ['GRAND','MAJOR','MINOR'].map(name => {
      const amount = fmt(pools[name]);
      return button('rules',tier(name) + ' · ' + amount + t(' credits',' 分'),
        '<small>' + tier(name) + '</small><b>' + amount + '</b>',
        'class="meter" data-tier="' + name + '"');
    }).join('');
  }

  function specialText(g, r) {
    if (r.ruleVersion === 2 && r.id >= 4 && r.id <= 6) {
      return t('Earlier rules','旧版规则') + (r.bonus ? ' +' + fmt(r.bonus) : '');
    }
    if (r.id >= 4 && r.id <= 6 && r.bonus) {
      const label = [t('Knots','如意结'),t('Paired reels','配对列'),t('Ingot pairs','元宝对')][r.id - 4];
      return label + ' × ' + r.featureCount + ' · +' + fmt(r.bonus);
    }
    if (r.id === 2 && r.ruleVersion >= 4) return '';
    if (r.id === 2 && r.bonus) return bowls.filter((_,i) => r.filled[i]).map(alt).join(t(', ','、')) + ' +' + fmt(r.bonus);
    if (r.bonus) return g.feature + ' +' + fmt(r.bonus);
    if (r.id === 2 && r.scatters) return t('Coins collected · ','收集金币 · ') + r.scatters;
    return '';
  }

  function status() {
    const g = current();
    const r = last();
    const h = pending();
    if (h?.version >= 6) return t('FREE SPINS LEFT ','剩余免费旋转 ') + '<b class="tries">' + (h.left ?? (5 - h.round)) + '</b>' +
      (g.id === 0 ? t(' · TRAIN TOTAL ',' · 列车累计 ') : t(' · COINS ',' · 金币合计 ')) + fmt(h.total);
    if (h) return t('Spin ','免费旋转 ') + h.round + t('/5 · Miss ','/5 · 连空 ') + h.misses +
      t('/2 · Held ','/2 · 已锁 ') + fmt(h.total);
    if (r?.hold?.version >= 6 && r.hold.jackpot && matches(r)) {
      return (g.id === 0 ? t('TRAIN ','列车 ') : t('COINS ','金币 ')) + fmt(r.hold.total - r.hold.jackpot) + ' + ' + tier('GRAND') + ' ' + fmt(r.hold.jackpot);
    }
    if (r?.hold?.tier && matches(r)) return tier(r.hold.tier) + ' +' + fmt(r.hold.jackpot) +
      (free() ? t(' · Free spins ',' · 剩余免费局 ') + free() : t(' · Paid',' · 已结算'));
    if (free()) {
      const factor = E.freeFactor(game.progress, game.id);
      return t('FREE SPINS LEFT · ', '剩余免费旋转 · ') + free() +
        t('  /  NEXT ' + factor + '×', ' 次  /  下转线奖 ' + factor + ' 倍');
    }
    if (r && matches(r)) {
      if (!r.cost) return t('Free spins won  ·  ','免费旋转共赢  ·  ') + fmt(total());
      if (r.hold?.done) return t('Feature paid +','免费旋转派奖 +') + fmt(r.hold.total);
      const extra = specialText(g, r);
      const lines = r.lines.length ? t('Winning lines · ','中奖线 · ') + r.lines.length : '';
      return [lines,extra].filter(Boolean).join(' · ') || t('No win','本局未中奖');
    }
    if (g.id === 0) return sprite('黄金车头') + t(' 5 gold locomotives start free spins',' 集齐 5 辆黄金车头，开启免费旋转');
    if (g.id === 1) return sprite('金箱') + t(' 3 or more cases pay up to 35×',' 3 个金箱起，最高分红 35 倍');
    if (g.id === 2) return t('Choose a bet and spin','选择押分，开始旋转');
    if (g.id === 3) return t('Bet Multiplier ', '押分倍数 ') + factor() +
      t('　·　5 orbs start Hold & Spin', '　·　5 枚火球开启锁格');
    if (g.id === 7) return sprite('绿灯') + t(' Light up 2 to 5 reels to win',' 点亮 2 列起获奖，5 列赢 50 倍');
    return t('Choose a bet and spin','选择押分，开始旋转');
  }

  function controls() {
    const lock = !!pending();
    const fixed = busy || auto || lock || free();
    const choose = deciding();
    const action = key => $('[data-act="' + key + '"]');
    const gold = action('jade-gold');
    if (gold) gold.disabled = !!fixed;
    E.bets.forEach(amount => {
      const key = action('stake-' + amount);
      key.disabled = !!fixed;
      key.setAttribute('aria-pressed',bet() === amount);
    });
    const multiple = action('factor');
    multiple.disabled = !!fixed;
    multiple.textContent = '×' + factor();
    multiple.title = t('Bet multiplier','押分倍数') + ' ×' + factor();
    multiple.setAttribute('aria-label',multiple.title);
    const loop = action('auto');
    loop.disabled = choose || (busy && !auto);
    loop.setAttribute('aria-pressed',auto);
    loop.title = auto ? t('Stop auto spin','停止自动旋转') : t('Auto spin','自动旋转');
    loop.setAttribute('aria-label',loop.title);
    loop.innerHTML = icon(auto ? 'stop' : 'spin') + '<span>' + (auto ? t('STOP','停止') : t('AUTO','自动')) + '</span>';
    for (const key of document.querySelectorAll('[data-act="credits"],[data-act="rules"]')) key.disabled = busy;
    action('audio').setAttribute('aria-pressed', game.sound);
    action('audio').innerHTML = icon(game.sound ? 'volume' : 'muted') + '<span>' + t('SOUND','音效') + '</span>';
    action('audio').title = game.sound ? t('Mute sound','关闭音效') : t('Enable sound','开启音效');
    const spin = action('spin');
    spin.classList.toggle('free-spin',!!free() && !lock);
    const label = t('SPIN','旋转');
    spin.querySelector('span').textContent = label;
    spin.setAttribute('aria-label', label);
    spin.title = label + t(' (Space)','（空格）');
    spin.disabled = choose || (busy && !presenting);
    spin.setAttribute('aria-disabled', String(spin.disabled));
    action('switch').disabled = busy || lock;
    action('language').disabled = busy;
    $('.round-total').textContent = free() && !lock ? t('TOTAL ','累计 ') + fmt(total()) : '';
  }

  function paint(collect = false) {
    // 切换语言会重建盘面，同一局的轮播继续跟随原音轨。
    const song = stopLineReplay?.();
    $('.prize')?.remove();
    const r = matches(rawLast()) ? last() : null;
    if (game.id >= 8) {
      document.body.classList.toggle('free-mode',!!free());
      delete document.body.dataset.bonusColor;
      extras.paint(extraContext(),r);
      if (song && r) replayLines(r,song);
      balanceText(game.balance);
      $('#bet').textContent = fmt(remainingStake() || wager());
      $('#win').textContent = fmt(r?.win || 0);
      controls();
      return;
    }
    const h = pending();
    document.body.classList.toggle('locked', !!h);
    document.body.classList.toggle('free-mode', !h && free() > 0);
    if (game.id === 2 && free()) document.body.dataset.bonusColor = E.bowlMode(game.progress);
    else delete document.body.dataset.bonusColor;
    $('.reels').classList.remove('paying');
    const shown = r?.lines.length > 1 ? {...r,lines:r.lines.slice(-1)} : r;
    $('.reels').innerHTML = board(game.id, r?.grid || (game.id === 3 ? qinFirst : first), shown, h || (r?.hold?.version >= 6 || r?.hold?.done ? r.hold : null));
    balanceText(game.balance - (collect ? r.hold.total : 0));
    $('#bet').textContent = fmt(currentStake());
    $('#win').textContent = fmt(collect ? r.win : r ? gross(r) : 0);
    $('#status').innerHTML = collect ? '' : status();
    meters();
    scenes.paint({id:game.id,cn,hold:h || r?.hold || null,fmt,bet:currentStake(),free:free(),total:total(),
      pools:poolsFor(game.id),sprite,asset,tier,row:r,collect});
    if (song && r) replayLines(r,song);
    controls();
  }

  function marks(r) {
    const scored = new Set();
    const paths = [];
    const rows = F.rows(r?.id);
    for (const award of r?.lines || []) {
      const route = F.paths(r.id)[award.line];
      const tracks = award.paths || [r.rtl ? route.slice(-award.count).reverse() : route.slice(0,award.count)];
      for (const track of tracks) {
        const points = track.map((y,index) => {
          const x = r.rtl ? 4 - index : index;
          scored.add(x * rows + y);
          return [x * 20 + 10, (y + .5) * 60 / rows].join(',');
        });
        paths.push('<polyline class="payline" data-line="' + (award.line+1) + '" points="' + points.join(' ') + '"/>');
      }
    }
    return {scored, overlay: paths.length ? '<svg class="routes" viewBox="0 0 100 60" aria-hidden="true" preserveAspectRatio="none">' + paths.join('') + '</svg>' : ''};
  }

  function balanceText(value) {
    $('#balance').textContent = fmt(value);
    $('#balance').classList.toggle('compact',value >= 1000000);
  }

  function coin(amount, small = false, prize = '') {
    return '<span class="symbol cash' + (small ? ' badge' : '') + '" data-digits="' + String(amount).length + '" role="img" aria-label="' +
      (prize ? tier(prize) + ' ' : t('Coin ','金币 ')) + fmt(amount) + '">' +
      (prize ? '<small>' + tier(prize) + '</small>' : '') + '<b>' + fmt(amount) + '</b></span>';
  }

  function awardSymbol(id,amount,prize) {
    if (id !== 0) return coin(amount,false,prize);
    const label = alt('黄金车头') + ' ' + (prize ? tier(prize) + ' ' : '') + fmt(amount);
    return '<span class="symbol engine-award" role="img" aria-label="' + label + '" style="--silver:url(' +
      asset('Silver') + ')">' + (prize ? '<small>' + tier(prize) + '</small>' : '') +
      '<b>' + fmt(amount) + '</b></span>';
  }

  function symbol(id,code,stake) {
    if (code !== 5 || !stake) return tile(id,code);
    if (id === 0) return awardSymbol(id,stake/5);
    const plain = id >= 3 && id <= 6;
    return (plain ? '' : tile(id,code)) + coin(stake/5,!plain);
  }

  function board(id, grid, r, hold, stake = r ? (r.ruleVersion >= 6 && r.cost ? r.cost : 0) : wager()) {
    const {scored,overlay} = marks(hold ? null : r);
    const cells = grid.map((col,x) => '<div class="reel"><div>' + col.map((code,y) => {
      if (hold) {
        const value = hold.cells[x][y];
        return value ? '<div class="cell held">' + awardSymbol(id,value,hold.bonuses?.[x][y]) + '</div>' :
          '<div class="cell empty"></div>';
      }
      const feature = r?.ruleVersion >= 3 && id >= 4 && id <= 6;
      const hot = scored.has(x * 3 + y) || (r?.freeAdded && id !== 2 && code === 7) || (feature ?
        r.bonus && r.featureCells.includes(x * 3 + y) : code === 7 && r?.bonus);
      const special = code >= 4 ? ' special' : '';
      return '<div class="cell' + special + (hot ? ' hot':'') + '">' + symbol(id,code,stake) + '</div>';
    }).join('') + '</div></div>').join('');
    const links = id === 6 && !hold && r?.featureCells?.length ? ingotLinks(r.featureCells) : '';
    return cells + links + overlay;
  }

  function ingotLinks(cells) {
    const paths = [];
    for (const i of cells) {
      const x = Math.floor(i/3) * 20 + 10;
      const y = i%3 * 20 + 10;
      if (cells.includes(i+3)) paths.push('M' + (x+5) + ' ' + y + 'h10');
      if (i%3 < 2 && cells.includes(i+1)) paths.push('M' + x + ' ' + (y+5) + 'v10');
    }
    return '<svg class="routes ingot-links" viewBox="0 0 100 60" aria-hidden="true" preserveAspectRatio="none"><path d="' +
      paths.join(' ') + '"/></svg>';
  }

  function turn(options = {}) {
    const s = game;
    const g = current();
    const h = pending();
    if (h) {
      const r = rawLast();
      const next = h.version >= 7 ? E.respin(r.hold) : E.respinLegacySingle(r.hold);
      r.hold = next;
      if (next.version >= 7) E.applyHold(s.progress,next);
      if (next.done) {
        s.balance += display(r).hold.total;
        r.balance = s.balance - s.added;
      }
      return display(r);
    }
    const stake = bet();
    const before = s.progress;
    const settings = jade() ? {gold:s.jadeGold || 1,...options.jade} : undefined;
    const result = g.id >= 8 ? F.play(g.id,stake,before,null,factor(),undefined,settings) : E.spin(g.id,stake,before);
    accountForRemainder(result,g.id,stake,factor(),before,options.remainingStake ?? remainingStake());
    const row = { ...result, before, stakeFactor:factor(), id:g.id, bet:stake, time:Date.now(), seq:s.seq+1, added:s.added };
    const paid = display(row);
    const balance = s.balance + gross(paid) - paid.cost;
    if (!Number.isSafeInteger(balance) || balance < 0 ||
        row.win !== row.lines.reduce((sum,line) => sum + line.amount,row.bonus)) {
      throw Error('结算不一致');
    }
    s.seq++;
    s.added = 0;
    s.balance = row.balance = balance;
    s.progress = result.state;
    s.log.unshift(row);
    s.log.length = Math.min(30,s.log.length);
    return display(row);
  }

  // 宫门最后两列拉开停轴间隔。末次赠局的尾轴再多留半秒，与抽取结果无关。
  const stopTime = index => 1120 + index * 400;
  const travel = index => 14 + index * 7;
  function reelCycle(lastChance = false, suspense = 0, freeSpin = false) {
    const speed = lastChance ? .68 : 1;
    const reduced = reduce.matches;
    const columns = Array.from({length:5}, (_,x) => {
      const extra = !suspense || reduced ? 0 : x === 4 ? suspense : x === 3 ? 120 : 0;
      const end = (stopTime(x) + extra) * speed;
      return {distance:travel(x), ramp:120*speed, brake:(stopTime(x)-320)*speed,
        settle:end-90*speed, end, extra};
    });
    // 等五条带都装好再同时启动音轨和停轴计时，装填图案的耗时不计入步距。
    const start = Promise.resolve().then(() => fx.reelBed(columns,game.id,freeSpin));
    const land = x => start.then(() => wait(columns[x].end));
    return {speed,reduced,columns,land,end:columns[4].end};
  }

  // 前段保持相同带速，额外时间只花在最后几格的滑行和回弹。
  function moveStrip(strip, cycle, x, rows, locked) {
    const {distance,ramp,brake,settle,end,extra} = cycle.columns[x];
    const start = locked ? rows - distance : -distance;
    const frame = (at, offset, easing = 'linear') => ({
      transform:'translateY(' + 100*(start + offset)/rows + '%)',
      offset:at/end, easing
    });
    if (cycle.reduced || !strip.animate) return;
    return strip.animate([
      frame(0,0,'ease-in'),
      frame(ramp,1),
      frame(brake,distance-3,extra ? 'cubic-bezier(.16,.74,.46,.93)' : 'cubic-bezier(.32,.37,.55,1)'),
      frame(settle,distance+.085,'ease-out'),
      frame(end,distance)
    ], {duration:end,fill:'both'});
  }

  async function rollStrip(reel, final, x, rows, cycle, passing) {
    const strip = reel.firstElementChild;
    let motion;
    if (!cycle.reduced) {
      const filler = Array.from({length:travel(x)-rows},(_,i) => passing(i)).join('');
      strip.innerHTML = final.innerHTML + filler + strip.innerHTML;
      motion = moveStrip(strip,cycle,x,rows,false);
    }
    await cycle.land(x);
    motion?.cancel();
    strip.replaceChildren(...final.children);
  }

  // 空格滚动时只显示暗色过渡图案，停下即清空。已锁住的图案始终在前方。
  function rollBehind(reel, x, cycle, passing) {
    const belt = document.createElement('div');
    belt.className = 'hold-strip';
    belt.setAttribute('aria-hidden','true');
    if (!cycle.reduced) {
      belt.innerHTML = Array.from({length:travel(x)-3},(_,i) =>
        '<span class="pass">' + passing(i) + '</span>').join('');
    }
    reel.append(belt);
    reel.classList.add('rolling');
    moveStrip(belt,cycle,x,3,true);
    return () => {
      belt.remove();
      reel.classList.remove('rolling');
    };
  }

  // 旧币留在格内，新币下落到目标格。动画只读取已经入账的本次结果。
  async function dropCoins(reels, target, old, next, active) {
    const cycle = reelCycle(old.left === 1,0,true);
    const {reduced:short,speed} = cycle;
    await Promise.all(reels.map(async (reel,x) => {
      const dest = target.children[x].firstElementChild;
      const duration = cycle.columns[x].end;
      const clear = rollBehind(reel,x,cycle,i => {
        if (next.id === 0) return sprite(['Q','矿灯帽','K','黄金车头','金矿车','A','矿洞'][(i+x)%7]);
        return (i+x)%3 === 1 ? '' : sprite('金币');
      });
      const cells = [...reel.querySelectorAll('.cell')];
      for (const [y,cell] of cells.entries()) {
        const previous = old.cells[x][y];
        const increase = next.cells[x][y] - previous;
        if (short || increase <= 0) continue;
        const drop = dest.children[y].firstElementChild.cloneNode(true);
        if (previous) {
          drop.querySelector('small')?.remove();
          drop.querySelector('b').textContent = '+' + fmt(increase);
          drop.setAttribute('aria-hidden','true');
        }
        drop.classList.add('falling');
        cell.append(drop);
        const zone = !previous && next.bonuses?.[x][y];
        const pool = zone ? $('.meter[data-tier="' + zone + '"]') : null;
        const from = pool?.getBoundingClientRect();
        const destBox = drop.getBoundingClientRect();
        const delay = duration - 540*speed;
        if (from) {
          pool.animate([{filter:'brightness(1)'},{filter:'brightness(1.85)',transform:'scale(1.09)'},{filter:'brightness(1)'}],{duration:550});
          // 奖池牌飞到格子时不受各列裁剪，新奖值最终由盘面承接。
          const flight = drop.cloneNode(true);
          flight.classList.add('pool-flight');
          flight.style.cssText = 'left:' + destBox.left + 'px;top:' + destBox.top + 'px;width:' + destBox.width + 'px;height:' + destBox.height + 'px';
          document.body.append(flight);
          drop.hidden = true;
          const dx = from.left + (from.width - destBox.width)/2 - destBox.left;
          const dy = from.top + (from.height - destBox.height)/2 - destBox.top;
          const action = flight.animate([
            {transform:'translate(' + dx + 'px,' + dy + 'px) scale(.58)',opacity:0},
            {opacity:1,offset:.13},
            {transform:'translate(' + dx*.6 + 'px,' + dy*.72 + 'px) scale(1.15)',offset:.52},
            {transform:'none'}
          ],{duration:540*speed,delay,fill:'both',easing:'ease-in'});
          action.onfinish = action.oncancel = () => flight.remove();
        } else if (next.id === 0) drop.animate([
          {transform:'translateY(-340%) scale(.8) rotate(-9deg)',opacity:0},
          {opacity:1,offset:.2},
          {transform:'translateY(0) scale(1.05,.94)',offset:.82},
          {transform:'translateY(-9%)',offset:.92},
          {transform:'none'}
        ],{duration:540*speed,delay,fill:'both',easing:'ease-in'});
        else drop.animate([
          {transform:'translateY(-370%) rotateY(360deg)',opacity:0},
          {opacity:1,offset:.18},
          {transform:'translateY(0) rotateY(0)',offset:.82},
          {transform:'translateY(-12%)',offset:.92},
          {transform:'none'}
        ],{duration:540*speed,delay,fill:'both',easing:'ease-in'});
      }
      await cycle.land(x);
      clear();
      if (view !== active) return;
      const strip = reel.firstElementChild;
      strip.innerHTML = dest.innerHTML;
      let hit = false;
      for (const [y,value] of next.cells[x].entries()) {
        if (value === old.cells[x][y]) continue;
        hit = true;
        if (!short) strip.children[y].firstElementChild.animate([
          {transform:'scale(.9)'},{transform:'scale(1.16)',filter:'brightness(1.7)'},{transform:'none'}
        ],{duration:315*speed});
      }
      if (hit) fx.coin(x);
    }));
    if (!short) await wait(320*speed);
  }

  // 只比较前后两盘，在已占格提示本次增加的分数。刷新和回看记录不重播。
  function showGains(old, next) {
    for (const [x,column] of next.cells.entries()) {
      for (const [y,value] of column.entries()) {
        const previous = old.cells[x][y];
        if (!previous || value <= previous) continue;
        const cell = $('.frame .reels').children[x].firstElementChild.children[y];
        const gain = document.createElement('span');
        gain.className = 'gain';
        gain.textContent = '+' + fmt(value - previous);
        gain.setAttribute('aria-hidden','true');
        cell.append(gain);
        setTimeout(() => gain.remove(), 1300);
      }
    }
  }

  async function roll(r, old) {
    const active = view;
    const fast = reduce.matches;
    const reels = $('.reels');
    reels.classList.remove('paying');
    const before = [...reels.querySelectorAll('.reel')];
    reels.querySelectorAll('.routes').forEach(node => node.remove());
    const target = document.createElement('div');
    target.innerHTML = board(r.id,r.grid, null,old ? r.hold : null,r.cost);

    if (old) {
      await dropCoins(before, target, old, r.hold, active);
      return;
    }
    // 先把门装到停轮目标上，避免玩家在减速时提前看到结果。
    const palace = r.id === 3 && !r.cost;
    const lastFree = palace && !free();
    if (palace) scenes.closeGates(target);
    else for (const i of r.mysteryCells || []) {
      const cell = target.children[Math.floor(i/3)].firstElementChild.children[i%3];
      cell.classList.add('mystery');
      cell.replaceChildren();
    }
    const cycle = reelCycle(false, palace ? (lastFree ? 1400 : 900) : 0, !r.cost);
    const freeStop = !r.cost ? bonus.freeWave(reels,fast,cycle.end) : null;
    await Promise.all(before.map(async (reel,i) => {
      const final = target.children[i].firstElementChild;
      await rollStrip(reel,final,i,3,cycle,k => {
        const code = (k * 3 + i + r.seq) % 8;
        const face = r.id === 0 && code === 4 ? sprite('金矿车') : symbol(r.id,code,r.cost);
        return '<div class="cell">' + face + '</div>';
      });
      if (active !== view) return;
      freeStop?.(i);
    }));
    if (active !== view) return;
    if (palace) {
      await wait(fast ? 180 : 470);
      if (active !== view) return;
      fx.palace(scenes.gateBeats(lastFree),fast);
      return scenes.openGates(reels,fast,lastFree);
    }
    if (!r.mysteryCells?.length) return;
    await wait(fast ? 95 : 390);
    if (active !== view) return;
    fx.bonus(2);
    for (const cell of reels.querySelectorAll('.mystery')) {
      cell.classList.add('revealed');
      cell.innerHTML = tile(r.id,r.mysterySymbol);
    }
    await wait(fast ? 140 : 430);
  }

  function stopAuto() {
    clearTimeout(nextSpin);
    if (!auto) return;
    auto = false;
    $('.stop-bonus')?.remove();
    if (!inLobby) controls();
  }

  function continueAuto() {
    if (!auto) return;
    if (document.hidden || panel.open || inLobby || deciding() || (bonusOnly && !pending() && !free())) {
      stopAuto();
      return;
    }
    const pulse = $('.paying .hot .symbol')?.getAnimations?.().find(a => a.animationName === 'pop');
    const remaining = pulse ? pulse.effect.getComputedTiming().endTime - pulse.currentTime : 0;
    const prize = $('.prize') && !reduce.matches ? 1450 : 0;
    // 等本次节目自然结束。播放设备失去响应时，倒计时保证不会卡住。
    const started = performance.now();
    const waitingOnSound = () => {
      const elapsed = performance.now() - started;
      if (fx.marching()) return elapsed < fx.marchLength() + 4000;
      if (fx.railPlaying()) return elapsed < 26000;
      return fx.laughing() && elapsed < 3600;
    };
    function resume() {
      if (!auto || document.hidden) return stopAuto();
      if (bonus.celebrating() || waitingOnSound()) {
        nextSpin = setTimeout(resume, 80);
        return;
      }
      spin();
    }
    nextSpin = setTimeout(resume, Math.max(reduce.matches ? 430 : 660, remaining + 140, prize));
  }

  function credits(insufficient = false) {
    const awarded = insufficient && games.find(g => F.feature(game.progress,g.id) || E.freeLeft(game.progress, g.id));
    const heading = insufficient ? t('Insufficient credits','积分不足') : t('Add credits','添加积分');
    show(heading,`<div class="refill">
      <p>${sprite('金币')} ${t('Balance','当前余额')} <strong>${fmt(game.balance)}</strong></p>
      ${insufficient && game.balance > 0 ? button('remaining-spin',
        t('Spin once with all ','用剩余 ') + fmt(game.balance) + t(' credits',' 分旋转一次')) +
        '<p>' + t('Uses your entire balance. Prizes scale to this stake.','本次扣除全部余额，奖金按实际押分折算。') + '</p>' : ''}
      <div>${refills.map(n => button('add-' + n,'+' + fmt(n))).join('')}</div>
      ${awarded ? button('pick-' + awarded.id,t('Free spins · ','免费旋转 · ') + awarded.name) : ''}
      ${insufficient && game.balance >= 10 ? button('minimum',t('Bet 10','改为 10 分')) : ''}
    </div>`);
  }

  function addCredits(amount) {
    if (!panel.open || !refills.includes(amount)) return;
    panel.close();
    if (game.balance + amount > 999999999) {
      notify(t('Credit limit reached.','已达到积分上限。'));
      return;
    }
    game.balance += amount;
    game.added += amount;
    save();
    const bank = $(inLobby ? '.bank b' : '#balance');
    if (inLobby) bank.textContent = fmt(game.balance);
    else balanceText(game.balance);
    if (!reduce.matches) bank.animate?.([{color:'#80ff95',transform:'scale(1.08)'},{transform:'scale(1)'}], {duration:850});
  }

  // 转轴停下后才开放跳过。结算已存档，这里只推进可见数字。
  function presentation(mode) {
    presenting = !!mode;
    document.body.classList.toggle('show-lines', mode === 'lines');
    document.body.classList.toggle('paying', mode === 'collect');
    controls();
  }

  function lineLabel(award, index, count) {
    const name = award.paths ? award.paths.length + t(' WAYS',' 路') +
      (award.multiplier > 1 ? ' ×' + award.multiplier : '') : t('LINE ','第 ') + (award.line+1) + t('',' 线');
    return name + ' · +' + fmt(award.amount) + '   (' + (index+1) + '/' + count + ')';
  }

  // 跟随实际播放进度轮换线框，盘面和已结算的赢分始终保留。
  function replayLines(row, song) {
    const grid = $('.frame .reels');
    const original = grid.querySelector('.payline')?.parentElement;
    if (!song || !original || !row.lines.length || row.hold || deciding() || document.hidden) return;
    const label = $('#status');
    const summary = label.innerHTML;
    const cells = [...grid.querySelectorAll('.cell')];
    const lit = cells.map(cell => cell.classList.contains('hot'));
    let routes = original;
    let index = 0;
    let lastTime = -Infinity;
    const advance = () => {
      if (song.paused || song.ended || song.currentTime - lastTime < 1.08) return;
      lastTime = song.currentTime;
      const award = row.lines[index];
      const {scored, overlay} = marks({id:row.id,rtl:row.rtl,lines:[award]});
      grid.classList.add('replaying');
      cells.forEach((cell,i) => cell.classList.toggle('hot',scored.has(i)));
      routes.insertAdjacentHTML('afterend',overlay);
      const next = routes.nextElementSibling;
      routes.remove();
      routes = next;
      label.textContent = lineLabel(award,index,row.lines.length);
      index = (index+1) % row.lines.length;
    };
    const stop = () => {
      for (const event of ['pause','ended','error']) song.removeEventListener(event,stop);
      song.removeEventListener('timeupdate',advance);
      song.removeEventListener('playing',advance);
      grid.classList.remove('replaying');
      if (routes !== original) {
        grid.classList.remove('paying');
        routes.replaceWith(original);
        cells.forEach((cell,i) => cell.classList.toggle('hot',lit[i]));
        label.innerHTML = summary;
      }
      stopLineReplay = null;
      return song.paused || song.ended ? null : song;
    };
    stopLineReplay = stop;
    for (const event of ['pause','ended','error']) song.addEventListener(event,stop);
    song.addEventListener('timeupdate',advance);
    song.addEventListener('playing',advance);
    if (song.currentTime > 0) advance();
  }

  async function showLines(row, active) {
    presentation('lines');
    const reels = $('.frame .reels');
    reels.classList.add('paying');
    let sum = row.bonus;
    let laughed = false;
    for (const [i, award] of row.lines.entries()) {
      if (view !== active) return;
      const single = {...row, lines:[award], bonus:0, freeAdded:0, featureCells:[]};
      reels.innerHTML = board(row.id,row.grid,single,null);
      sum += award.amount;
      $('#status').textContent = lineLabel(award,i,row.lines.length);
      $('#win').textContent = fmt(sum);
      balanceText(game.balance - gross(row) + sum);
      if (!laughed && row.id === 0 && award.symbol === 4) {
        document.body.classList.add('laughing');
        fx.payout(false,true);
        laughed = true;
      }
      fx.coin(i%5);
      await wait(reduce.matches ? 240 : 1130);
    }
    if (view === active) presentation(null);
  }

  function countValue(from, amount, duration, active, update) {
    if (reduce.matches) {
      update(from + amount);
      return wait(105);
    }
    return new Promise(resolve => {
      const start = performance.now();
      const step = now => {
        if (active !== view) return resolve();
        const progress = Math.min(1, Math.max(0,(now-start)/duration));
        update(progress === 1 ? from + amount : from + Math.floor(amount * (1 - (1-progress)**2)));
        if (progress === 1) resolve();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  async function collectPrizes(row, active) {
    const hold = row.hold;
    const bank = game.balance - hold.total;
    const label = $('#status');
    const cells = [...document.querySelectorAll('.frame .cell')];
    const awards = [];
    hold.cells.flat().forEach((amount,index) => {
      if (amount) awards.push({node:cells[index],amount});
    });
    if (hold.jackpot) awards.push({node:$('.meter[data-tier="' + hold.tier + '"]'),amount:hold.jackpot,jackpot:true});
    presentation('collect');
    let sum = 0;
    label.innerHTML = '<span class="collect-label"></span><strong class="collect-total">0</strong>';
    const counter = label.lastElementChild;
    const update = value => {
      counter.textContent = fmt(value);
      scenes.count(value);
      $('#win').textContent = fmt(row.win + value);
      balanceText(bank + value);
    };
    for (const [i, {node,amount,jackpot}] of awards.entries()) {
      if (active !== view) return;
      const name = jackpot ? tier(hold.tier) : t('COLLECT','派奖');
      label.firstElementChild.textContent = name + '  +' + fmt(amount) + t('  ·  TOTAL ','  ·  累计 ');
      node?.classList.add('collecting');
      if (node && !jackpot) {
        const tag = document.createElement('b');
        tag.className = 'collect-chip';
        tag.textContent = '+' + fmt(amount);
        node.append(tag);
      }
      fx.coin(i%5);
      if (!reduce.matches) await wait(155);
      if (view !== active) return;
      await countValue(sum,amount,jackpot ? 1300 : 430,active,update);
      if (view !== active) return;
      sum += amount;
      await wait(reduce.matches ? 45 : 115);
      if (view !== active) return;
      node?.classList.remove('collecting');
      node?.classList.add('collected');
      node?.querySelector('.collect-chip')?.remove();
    }
    const credited = row.remainingStake ? Math.round(Math.round(sum*1000)/1000) : sum;
    if (credited !== hold.total) throw Error('锁格逐项合计不一致');
    update(hold.total);
    presentation(null);
    document.querySelectorAll('.collected').forEach(node => node.classList.remove('collected'));
    $('#status').innerHTML = status();
  }

  function advanceSpin() {
    if (inLobby || panel.open || (busy && !presenting)) return;
    if (presenting) {
      // 立即失效上一轮所有等待中的回调，先还原最终余额，再启动唯一一次新旋转。
      view++;
      busy = false;
      presentation(null);
      paint();
    }
    if (auto) stopAuto();
    return spin();
  }

  async function spin(options = {}) {
    if (inLobby || busy || panel.open || deciding() !== !!options.jade) return;
    if (options.remainingStake !== undefined && (auto || pending() || free() ||
        options.remainingStake !== game.balance || !game.balance || game.balance >= wager())) return;
    if (!pending() && !free() && !options.remainingStake && game.balance < wager()) {
      return credits(true);
    }
    stopLineReplay?.();
    $('.prize')?.remove();
    const old = pending();
    if (!old) scenes.begin();
    bonus.cancel();
    fx.silenceCues();
    document.body.classList.remove('laughing');
    busy = true;
    controls();
    document.body.classList.add('spinning');
    if (old?.version >= 7) $('.tries').textContent = old.left - 1;
    else $('#status').textContent = old ? t('Free spin…','免费旋转中…') : t('Spinning…','转轴转动中…');
    $('#win').textContent = old ? fmt(last().win) : '0';
    const active = view;
    let r;
    try {
      r = turn(options);
      $('#bet').textContent = fmt(r.remainingStake || wager());
      save();
      if (game.id >= 8) {
        balanceText(game.balance - r.win);
        await extras.spin(extraContext(active),r);
        return;
      }
      if (!game.id) window.SlotStage.react(false);
      balanceText(game.balance - (old ? (r.hold.done ? r.hold.total : 0) : gross(r)));
      await roll(r,old);
      if (view !== active) return;
      if (!old && r.event?.bowl !== undefined) {
        await bonus.strike(r, false, reduce.matches);
        if (view !== active) return;
      }
      document.body.classList.remove('spinning');
      const cycle = !old && r.lines.length && (r.lines.length > 1 || r.hold);
      if (cycle) {
        await showLines(r,active);
        if (view !== active) return;
      }
      const collecting = !!r.hold?.done;
      paint(collecting);
      if (!cycle || r.hold) $('.reels').classList.add('paying');
      if (collecting) {
        await collectPrizes(r,active);
        if (view !== active) return;
      }
      if (old?.version >= 6 && !collecting) showGains(old,r.hold);
      if (old?.version >= 7 && !r.hold.done && r.hold.left === E.respinCount(r.id)) {
        $('.tries')?.classList.add('renewed');
        fx.win();
      }
      if (r.hold?.tier === 'GRAND' && [0,3].includes(r.id)) scenes.grand(cn,r.hold,fmt);
      if (r.hold?.tier === 'GRAND') $('.meter[data-tier=GRAND]')?.classList.add('jackpot');
      if (r.hold?.version >= 6 && !old && !reduce.matches) {
        for (const [index,coin] of document.querySelectorAll('.frame .held .symbol').entries()) {
          const enter = r.id === 0 ? 'translateY(-16%) scale(.88)' : 'rotateY(-90deg)';
          coin.animate([{transform:enter},{transform:'scale(1.12)'},{transform:'none'}],
            {duration:340,delay:42*index,fill:'backwards'});
        }
      }
      if (!r.cost) fx.freeFinish(!!r.win, r.win >= (r.remainingStake || wager())*10);
      if (!r.id && (old ? r.hold.done : r.hold || r.freeAdded || r.win)) {
        window.SlotStage.react(true);
        // 免费局起转已鸣笛，收尾只保留列车进站画面和派奖声。
        if (!old && (pending() || r.freeAdded)) fx.featureWhistle();
        else if (!old && r.cost) fx.train();
        arrive();
        if (r.hold?.tier === 'GRAND') fx.bonus(1);
      }
      else if (r.hold?.tier === 'GRAND') fx.bonus(1);
      else if (r.cost && !old && (pending() || r.bonus)) fx.bonus(r.id === 7 ? 1 : Math.min(r.id,3));
      else if (r.cost && !pending() && gross(r)) fx.win();

      const start = r.freeAdded > 0 && !pending();
      const end = !r.cost && !free();
      const laugh = !cycle && !old && r.id === 0 && r.lines.some(line => line.symbol === 4);
      const awarded = old ? r.hold.done : !pending() && gross(r) > 0;
      if (laugh) document.body.classList.add('laughing');
      if (awarded || (end && total())) {
        const payout = (!!r.cost && awarded) || end;
        const big = !!r.hold?.done || end || gross(r) >= (r.remainingStake || wager())*5;
        const march = payout && r.id !== 0;
        const song = fx.payout(march,laugh,collecting && r.id === 0);
        if (march) replayLines(r,song);
        bonus.fountain(reduce.matches,big);
        if (payout && !document.hidden && !reduce.matches) {
          bonus.fireworks(march,big);
        }
      }
      if (start || end) {
        if (collecting) {
          celebrate(r);
          presentation('finale');
          await wait(reduce.matches ? 480 : 2500);
          if (view !== active) return;
          presentation(null);
        }
        const show = bonus.celebrate({
          start, number:start ? r.freeAdded : fmt(total()), t, reduce:reduce.matches,
          title:title(game.id), fast:false,
          subtitle:r.id === 2 ? [
            t('2× LINE WINS','全程线奖翻倍'),
            t('3× LAST 10','后十转线奖三倍'),
            t('3× ODD SPINS','奇数转线奖三倍')
          ][E.bowlMode(game.progress)] : t('2× LINE WINS','线奖翻倍')
        });
        if (auto) $('.celebration').insertAdjacentHTML('beforeend',
          button('stop-bonus', t('Stop auto spin','停止自动旋转'),icon('stop') + t('STOP','停止'),'class="stop-bonus"'));
        music();
        await show;
      } else if (r.hold?.done || (!pending() && gross(r) >= (r.remainingStake || wager()) * 5)) {
        celebrate(r);
        if (r.id !== 0 && (r.hold?.tier === 'GRAND' || (!r.cost && gross(r) >= (r.remainingStake || wager()) * 10))) bonus.shower(reduce.matches);
      }
    } catch (error) {
      if (view !== active) return;
      stopAuto();
      notify(r ? t('Animation interrupted. Showing the result.','动画中断，已显示本局结果。') : t('Unable to spin. No credits spent. Check your browser.','无法生成本局结果，积分未扣除。请检查浏览器。'));
      console.warn('角子机', error.message);
      paint();
    } finally {
      if (view === active) {
        busy = false;
        if (presenting) presentation(null);
        document.body.classList.remove('spinning');
        controls();
        music();
        continueAuto();
      }
    }
  }

  function arrive() {
    if (reduce.matches) return;
    const track = $('.track');
    track.innerHTML = '<div class="express"></div>';
    track.firstChild.onanimationend = event => event.target.remove();
  }

  function celebrate(r) {
    if ([0,3].includes(r.id) && r.hold?.tier === 'GRAND') return;
    const stage = $('.frame');
    const banner = document.createElement('div');
    banner.className = 'prize';
    banner.innerHTML = '<small>' + (r.hold?.tier === 'GRAND' ? tier('GRAND') : r.hold ? t('TOTAL WIN','本局总赢分') : t('Win','本局赢分')) +
      '</small><strong>+' + fmt(gross(r)) + '</strong>';
    stage.append(banner);
    const duration = r.hold?.done || r.cost ? 3400 : 1450;
    banner.style.animationDuration = duration + 'ms';
    setTimeout(() => banner.remove(), duration);
  }

  function show(heading, html) {
    stopAuto();
    stopLineReplay?.();
    bonus.cancel();
    fx.silenceCues();
    $('#heading').textContent = heading;
    $('#content').innerHTML = html;
    if (!panel.open) panel.showModal();
    $('#content').scrollTop = 0;
    $('#close').focus({preventScroll:true});
  }

  function breakdown(row) {
    const g = games[row.id];
    const extra = specialText(g,row);
    const detail = row.lines.map(a => {
      if (row.remainingStake) {
        return '<li>' + t('Line ','线号 ') + (a.line+1) + ' · ' + alt(g.tiles[a.symbol]) + ' × ' + a.count +
          '<b>' + t('Scaled win ','折算赢分 ') + fmt(a.amount) + '</b></li>';
      }
      const price = E.pays[a.symbol][a.count-3];
      return `<li>${t('Line','线号')} ${a.line+1} · ${alt(g.tiles[a.symbol])} × ${a.count}
        <b>${row.ruleVersion >= 9 ? E.lineStake(row.bet,a.line)*(row.stakeFactor||1) : row.bet/10} × ${price}${row.multiplier > 1 ? ' × ' + row.multiplier : ''} = ${fmt(a.amount)}</b></li>`;
    });
    if (!detail.length) detail.push('<li>' + t('No line wins','未命中连线') + '</li>');
    if (extra) detail.push('<li>' + extra + '</li>');
    if (row.rtl) detail.unshift('<li>' + t('Lines read from right to left','线奖从右向左计算') + '</li>');
    if (row.freeAdded) detail.push('<li>' + t('Free spins awarded','获得免费旋转') + ' × ' + row.freeAdded + '</li>');
    if (row.mysteryCells?.length) {
      detail.push('<li>' + t('Mystery reveals','神秘格揭晓') + ' × ' + row.mysteryCells.length +
        '<b>' + tile(g.id,row.mysterySymbol) + alt(g.tiles[row.mysterySymbol]) + '</b></li>');
    }
    if (row.event?.bowl !== undefined) {
      detail.push('<li>' + t('Firework · ','烟花击中 · ') + alt(bowls[row.event.bowl]) + '</li>');
    } else if (row.id === 2) {
      detail.push('<li>' + t('Red, green, purple','红、绿、紫碗') + ' · ' + row.bet + '<b>' +
        row.before.bowls[row.bet].join(' / ') + ' → ' + row.state.bowls[row.bet].join(' / ') + '</b></li>');
    }
    if (row.hold?.version >= 6) detail.push('<li>' + (row.id === 0 ? t('Train total','列车累计') : t('Coin sum','金币合计')) + '<b>' +
      row.hold.cells.flat().filter(Boolean).join(' + ') + (row.remainingStake ? ' ≈ ' : ' = ') + fmt(row.hold.total - row.hold.jackpot) + '</b></li>');
    if (row.hold?.jackpot) detail.push('<li>' + tier(row.hold.tier) + t(' (included below)','（含在锁格奖中）') + '<b>' + fmt(row.hold.jackpot) + '</b></li>');
    if (row.hold) detail.push('<li>' + t('Locked prize · Spins ','锁格奖 · 旋转次数 ') + row.hold.round + '<b>' +
      (row.hold.done ? '+' : t('Held ','暂存 ')) + fmt(row.hold.total) + '</b></li>');
    return `<div class="mini reels">${board(row.id,row.grid,row,null)}</div>
      <ul>${detail.join('')}</ul>${row.hold ? '<div class="mini reels">' +
        board(row.id,row.grid,row,row.hold) + '</div>' : ''}
      <p>${t('Cost','实扣')} ${row.cost} · ${t('Won','已得')} ${fmt(gross(row))} · ${t('Net','净变化')} ${fmt(gross(row)-row.cost)}</p>`;
  }

  function extraContext(active = view) {
    return {id:game.id,cn,t,fmt,fx,sprite,asset,tiles:current().tiles,reelCycle,rollStrip,rollBehind,bet:bet(),factor:actualFactor(),state:game.progress,
      bucket:wager(),gold:game.jadeGold || 1,short:reduce.matches,wait,paint,presentation,bonus,balanceText,balance:game.balance,
      marks,lineLabel,replayLines,
      countValue:(a,b,fn)=>countValue(a,b,420,active,fn),alive:()=>view===active};
  }

  function rules() {
    const g = current();
    const stakeInfo = (currentStake() !== wager() ? '<p>' + t('Stake carried into this bonus: ','本轮奖励沿用实押 ') + fmt(currentStake()) + '</p>' : '') + '<p>' + t('Base × multiplier','基础档 × 倍数') + '　' + bet() + ' × ' + factor() + ' = ' + fmt(wager()) +
      '　' + t('Cost and prizes scale together. Lines stay fixed. Bonus turns keep both settings.',
        '点数字旁的倍数键可切换 1、2、3、5 倍。押分和奖金一起放大，线数不变。奖励期间锁定两项设置。') + '</p>';
    const residual = '<p>' + t('If your balance falls short, you can stake it once. Prizes scale to the amount used and settle in whole credits.',
      '余额不足时，可确认用全部余分旋转一次。保留当前档位的玩法，按实际押分折算，到账时四舍五入至整数分。') + '</p>';
    if (g.id >= 8) return show(g.name, stakeInfo + residual + (jade() ? t('243 ways','243 路') : '') + extras.rules(extraContext(),last()) +
      '<p>' + button('reset',t('Reset credits','重置积分')) + '</p>');
    const feature = [
      t('Collect gold locomotives for re-spins. Dynamite awards free spins.', '集齐黄金车头开启列车免费旋转。炸药可触发免费旋转。'),
      t('3, 4 or 5+ cases pay 7×, 14× or 35× your total bet.',
        '全盘出现 3、4、5 个及以上金箱，分别按总押分的 7、14、35 倍分红。'),
      t('Each paid or free spin sends one firework to a random bowl. Each bowl is equally likely. A hit adds one coin until full (' + E.bowlSize + '). Each bet has separate bowls. The coin on the reels does not target a bowl.',
        '付费局和免费局每转一发烟花，红、绿、紫碗等概率选中。命中后添一枚金币，' + E.bowlSize + ' 枚装满，各档押分独立积累。转轴上的金币不决定烟花落点。'),
      t('Match 2 bonus symbols anywhere to win your total bet. Match 3 or more to win 3× your bet and double all line wins.',
        '出现 2 个' + g.tiles[7] + '，奖励 1 倍总押分。出现至少 3 个，奖励 3 倍总押分，本局线奖再翻倍。'),
      t('Read lines from right to left. Collect 2, 3 or 4+ knots anywhere for 1×, 3× or 12× the total bet.',
        '从最右列往左数线。全盘有 2、3、4 个及以上如意结，另得总押分的 1、3、12 倍。'),
      t('Pair a panda with bamboo or an ingot on the same reel. 2, 3, 4 or 5 paired reels pay 1×, 2×, 5× or 15× the total bet. Count each reel once.',
        '熊猫与青竹或元宝出现在同一列就配成一组。同列只算一次。配对 2、3、4、5 列，分别赢总押分的 1、2、5、15 倍。'),
      t('Each pair of horizontally or vertically adjacent ingots pays 5× the total bet. An L of three makes two pairs. Diagonals do not count.',
        '每对上下或左右相邻的元宝赢 5 倍总押分。三枚元宝排成直角时共两对。斜角不计，每条边只算一次。'),
      t('Green lights on 2, 3, 4 or 5 different reels pay 1×, 5×, 15× or 50× your total bet. Each reel counts once.',
        '绿灯分布在 2、3、4、5 列时，分别奖励总押分的 1、5、15、50 倍。同列只算一次。')
    ][g.id];
    const count = E.freeCount(g.id);
    const regular = E.weightsFor(g.id);
    const enhanced = E.weightsFor(g.id,true);
    const mystery = g.id === 3 || g.id === 4;
    const note = g.id === 3 ?
      t('On each free spin, 15 palace gates open from left to right. All mystery spots drawn in place of Q share one symbol chosen equally from the five other regular symbols. Chances are shown before the reveal.',
        '每次免费旋转停稳后，15 扇宫门从左到右依次打开。抽到王后牌的位置是神秘格，同一转共用一个揭晓图案，从其他五种普通图案中等概率选出。表中概率为揭晓前。') :
      g.id === 4 ?
      t('In free spins, the first regular symbol in the draw order becomes a mystery spot. All stars on one spin reveal the same symbol, drawn equally from the other five regular symbols. The table lists chances before the reveal.',
        '免费局将' + alt(g.tiles[0]) + '替换为神秘格。同一转所有星芒同时揭晓同一种图案，从其余五种普通图案中等概率选出。表中概率为揭晓前。') :
      g.id === 5 || g.id === 6 ? t(alt(g.tiles[1]) + ' is removed from the free reels.', '免费局移除' + g.tiles[1] + '图案。') : '';
    const trigger = g.id === 2 ?
      t('A paid hit on an already full bowl has a 1 in ' + E.bowlOdds + ' chance to empty that bowl and award 20 free spins. Other hits leave full bowls full. Free spins can add coins only.',
        '付费局烟花再次击中已满的碗，有 1/' + E.bowlOdds + ' 的机会击落奖励，清空该碗并送 20 次免费旋转。未击落时保持满碗。免费局只积累金币。') :
      t('Land at least 4 of this symbol anywhere on a paid spin to win ' + count + ' free spins.', '付费局全盘出现至少 4 个此图案，送 ' + count + ' 次免费旋转。');
    const lineBonus = g.id === 2 ?
      t('Red doubles all line wins. Green pays normal lines for ten spins, then triples them. Purple triples odd spins and pays normal lines on even spins.',
        '红碗全程线奖翻倍。绿碗前十转正常，后十转三倍。紫碗奇数转三倍，偶数转正常。') :
      t('Free spins double line wins.', '免费局线奖翻倍。');
    const turns = E.respinCount(g.id);
    const rate = ((E.dropTickets(g.id) - 60)/100).toFixed(2);
    const holdHelp = g.id === 0 ? t(
      'Land at least 5 gold locomotives anywhere on a paid spin. Each starts with two units shown below it. Get ' + turns + ' free re-spins. Filling a new spot restores the count. A repeat hit adds one unit (0.5% per held spot per turn) to the previous amount without resetting the count. The last attempt runs faster with the same odds.',
      '付费局集齐 5 辆或更多黄金车头，送 ' + turns + ' 次锁格免费旋转。车头下方的起始金额为两个金额单位。占新格恢复次数。每个已锁格每转有 0.5% 的机会再加一个金额单位，可反复累加，不恢复次数。最后一转加速，概率不变。') : t(
      'On a paid spin, 5 or more numbered coins anywhere lock at two units each. You get ' + turns + ' free re-spins. A coin in an empty spot restores ' + turns + ' attempts. A held coin can gain one unit (0.5%) without restoring attempts. The last turn plays faster with the same chances.',
      '付费局全盘至少 5 枚带数字的金币锁定，每枚初值为两个金额单位。送 ' + turns + ' 次锁格免费旋转，空位落新币后恢复至 ' + turns + ' 次。已有金币每次有 0.5% 的机会加一个金额单位，不恢复次数。最后一次仅加快动画，概率不变。');
    const poolHelp = t(
      'Empty spots can land 3×, 6× or 10× the value unit (0.52%, ' + rate + '%, 0.04%) or MINI, MINOR or MAJOR (0.02%, 0.01%, 0.01%). Pay the sum once when attempts run out. All 15 filled ends the feature and adds GRAND. The top two grow with paid spins on this machine and reset separately when won.',
      '空格有 0.52%、' + rate + '%、0.04% 的概率分别落下 3、6、10 倍金额单位，另有 0.02%、0.01%、0.01% 的概率分别落下小奖、次奖、大奖。次数用完，所有格内金额只加总一次。15 格锁满立即另加特奖。特奖和大奖随本机付费局数积累，命中哪档就重置哪档。');
    const prizeRows = Object.entries(poolsFor(g.id)).map(([name,value]) =>
      '<li>' + tier(name) + '<b>' + fmt(value) + '</b></li>').join('');
    const activeLines = E.lineCount(bet());
    const lineBet = Math.floor(bet() / activeLines);
    const extra = bet() % activeLines;
    const chart = E.lines.slice(0,activeLines).map((path,i) => {
      const dots = Array.from({length:15},(_,k) => '<i class="' + (path[k%5]===Math.floor(k/5) ? 'on':'') + '"></i>');
      return '<div title="' + E.lineStake(bet(),i)*factor() + t(' credits',' 分') + '"><small>' + (i+1) + '</small><span>' + dots.join('') + '</span></div>';
    }).join('');
    const prices = [5,4,3,2,1,0,6,7].map(i =>
      '<tr><th>' + tile(g.id,i) + alt(g.tiles[i]) + '</th><td>' + regular[i] + '% / ' + enhanced[i] + '%' +
      (mystery && i === 0 ? ' ✦' : '') + '</td>' +
      (i >= 6 ? '<td colspan="3">' + (i===6?t('Substitute','替代普通图案'):t('Bonus','主题奖励')) + '</td>' :
        E.pays[i].map(pay => '<td>×' + pay + '</td>').join('')) + '</tr>').join('');
    show(g.name + t(' · Paytable',' · 玩法与奖表'), `
      <div class="feature">${sprite(g.icon)}<b>${g.feature}</b></div>
      <p>${feature}</p>${stakeInfo}
      <h3>${t('Free spins','免费旋转')}</h3>
      <p>${g.id === 2 ? '' : tile(g.id,7)} ${trigger}</p>
      <p>${t('Use SPIN or AUTO. The bet stays locked with no deduction. Wilds rise to ' + enhanced[6] + '%. No extra free spins or re-spins. Finish locked spots first.',
        '按「旋转」或「自动」，沿用触发时的押分，不扣积分。百搭概率升至 ' + enhanced[6] + '%。免费局不再赠局或触发锁格。已有锁格时先结算锁格奖。')}</p>
      <p>${lineBonus}</p>
      ${note ? '<p>' + note + '</p>' : ''}
      <h3>${g.id === 0 ? t('Locomotive re-spins','火车头锁格免费旋转') : t('Coin re-spins','金币锁格免费旋转')}</h3>
      <p>${t('Each re-spin can fill one empty spot, add to one held value, or miss. The starting symbols stay in place.',
        '每次锁格免费旋转最多落下一个图案。新占一格、原格加分或落空，三种结果只会出现一种。初始图案全部保留。')}</p>
      <p>${t('All five reels spin behind the locked values. The value unit is one tenth of the total bet.', '五列在锁定图案下方转动。金额单位为总押分的十分之一。')} ${fmt(E.holdUnit(currentStake()))}</p>
      <p>${t('At the end, held amounts count up one at a time. Press SPIN to finish the count and play the next spin. Remaining free spins go first.', '结算时逐格累加金额。按「旋转」可跳过派奖并开下一局，剩余免费旋转优先使用。')}</p>
      <p>${tile(g.id,5)} ${holdHelp}</p><p>${poolHelp}</p><ul>${prizeRows}</ul>
      <h3>${t('Symbols and payouts','图案与赔率')}</h3>
      <p>${t('Bet ','押分 ')}${bet()} · ${activeLines}${t(' lines at ',' 条线，每线 ')}${lineBet}${t(' credits',' 分')}${extra ? t(', plus 1 on each of the first ', '，前 ') + extra + t(' lines',' 条线各加 1 分') : ''}</p>
      <p>${t('Line win = line bet × award × multiplier. Wins on different active lines add up, even when they share symbols. Each winning line flashes twice.',
        '线奖 = 该线押分 × 赔率 × 本局倍率。不同线路可共用图案，各自计奖。每条中奖线闪两次，再显示下一条。')}</p>
      <table><thead><tr><th>${t('Bet','押分')}</th>${E.bets.map(n => '<th>' + n + '</th>').join('')}</tr></thead>
        <tbody><tr><th>${t('Lines','线数')}</th>${E.bets.map(n => '<td>' + E.lineCount(n) + '</td>').join('')}</tr></tbody></table>
      <table><thead><tr><th>${t('Symbol','图案')}</th><th>${t('Paid / Free','付费 / 免费')}</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>${prices}</tbody></table>
      <h3>${t('Active paylines · ','已启用线路 · ')}${activeLines}</h3><div class="patterns">${chart}</div>
      <p>${g.id === 4 ? t('Match at least 3 from the right. Wilds replace normal line symbols only. Keep the best result per line and add all line wins and the knot award.',
        '从最右列起连续匹配至少 3 个图案。百搭只替代普通图案。同线取最高分，各线与如意结奖累加。') : t('Match 3 or more symbols in a row starting on the leftmost reel. Wilds replace regular symbols only. The best win on each line counts. All winning lines and bonuses add up.',
        '从最左列起连续命中至少 3 个相同普通图案。百搭不能代替主题奖励。同线只取最高得分，不同线与主题奖相加。')}</p>
      <p>${t('Theoretical long-run return at 20 credits','固定押 20 分的理论长期返还率')} · ${g.rtp}%.
      ${t('This ratio compares total winnings with total bets over many spins. A single spin can pay zero. These rules apply only to this offline game.',
        '返还率是长期总得分与总扣分的比值，单局可能得零分。数据仅适用于本机规则。')}</p>
      ${residual}
      ${last() ? '<h3>' + t('Last spin','本机最近一局') + '</h3>' + breakdown(last()) : ''}
      <p>${button('reset',t('Reset credits','重置积分'))}</p>`);
  }

  function act(key) {
    if (key === 'spin') return advanceSpin();
    if (auto && ['auto','stop-bonus'].includes(key)) return stopAuto();
    if (auto && key !== 'audio' && !busy) stopAuto();
    if (key === 'language' && !busy) {
      game.cn = !cn;
      applyLanguage();
      $('#content').replaceChildren();
      $('#heading').textContent = '';
      $('#notice').hidden = true;
      if (!storageOK) memoryOnly();
      save();
      setup();
      return;
    }
    if (key === 'audio') {
      game.sound = !game.sound;
      if (!game.sound) stopLineReplay?.();
      fx.enable(game.sound);
      fx.click();
      music();
      save();
      controls();
      return;
    }
    if (busy) return;
    if (key === 'remaining-spin' && panel.open && !inLobby && !auto) {
      const amount = game.balance;
      panel.close();
      return spin({remainingStake:amount});
    }
    if (key.startsWith('jade-') && !inLobby && jade() && !panel.open) {
      if (key === 'jade-gold' && !free() && !auto) {
        game.jadeGold = (game.jadeGold || 1) % 5 + 1;
        save();
        return paint();
      }
      if (feature()?.mode === 'choose' && ['jade-free','jade-shine','jade-lock'].includes(key))
        return spin({jade:{choice:key.slice(5)}});
      if (feature()?.mode === 'pick' && /^jade-pick-(?:[0-9]|1[01])$/.test(key))
        return spin({jade:{pick:Number(key.slice(10))}});
      return;
    }
    if (key === 'auto' && !deciding() && !inLobby && !panel.open && !document.hidden) {
      bonusOnly = !!(pending() || free());
      auto = true;
      return spin();
    }
    fx.click();
    if (key === 'credits') return credits();
    if (key.startsWith('add-')) return addCredits(Number(key.slice(4)));
    if (key.startsWith('pick-')) return visit(Number(key.slice(5)));
    if (inLobby) return lobbyAction(key);
    if (key === 'rules') return rules();
    if (key === 'switch') return visit(null);
    if (key === 'reset') {
      show(t('Reset game','重置游戏'), '<p>' + t('Reset to 10,000 credits and clear all history, free spins, locked prizes and bowl progress? This cannot be undone.','清除这份存档中的积分、记录、免费次数、锁格和三碗进度，恢复 10,000 积分。操作无法撤销。') + '</p>' +
        button('rules',t('Cancel','取消')) + button('confirm',t('Confirm reset','确认重置')));
      return;
    }
    panel.close();
    if (key === 'back') return;
    if (key === 'confirm') {
      game = {...initial(), id:game.id, favorites:game.favorites, recent:game.recent, sound:game.sound, cn};
    } else if (pending()) return;
    else if (!free() && key === 'factor') {
      game.factors[game.id] = F.factors[(F.factors.indexOf(factor())+1)%F.factors.length];
      save();
      paint();
      return;
    } else if (!free() && (key === 'minimum' || key.startsWith('stake-'))) {
      if (key === 'minimum') game.factors[game.id] = 1;
      game.bet = key === 'minimum' ? 10 : Number(key.slice(6));
      save();
      paint();
      return;
    } else return;
    fx.haltTrain();
    music();
    save();
    setup();
  }

  document.addEventListener('click', event => {
    const b = event.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    if (event.detail > 0) b.blur();
    if (game.sound && b.dataset.act !== 'audio') {
      fx.enable(true);
      if (!busy) music();
    }
    act(b.dataset.act);
  });
  document.addEventListener('keydown', event => {
    if (presenting && event.code === 'Space' && !panel.open) {
      event.preventDefault();
      if (!event.repeat) advanceSpin();
      return;
    }
    if (auto && ['Escape','Space'].includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) stopAuto();
      return;
    }
    if ($('.celebration') && ['Escape','Space','Enter'].includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) $('.celebration').click();
      return;
    }
    if (inLobby || event.code !== 'Space' || panel.open || event.target.closest('button:focus-visible')) return;
    event.preventDefault();
    if (event.repeat || (busy && !presenting)) return;
    if (game.sound) fx.enable(true);
    music();
    advanceSpin();
  });
  $('#close').onclick = () => panel.close();
  panel.onclick = event => {
    if (event.target === panel) panel.close();
  };
  // 路由变化可打断动画，计分已先一步入账。丢弃旧画面的异步回调。
  function restoreRoute() {
    stopAuto();
    view++;
    busy = false;
    presenting = false;
    document.body.classList.remove('paying','show-lines');
    bonus.cancel();
    document.querySelectorAll('.pool-flight').forEach(node => node.remove());
    document.body.classList.remove('spinning');
    if (storageOK) game = load();
    applyLanguage();
    visit(startRoute(), true);
  }
  window.addEventListener('popstate', restoreRoute);
  window.addEventListener('pagehide', () => {
    stopAuto();
    stopLineReplay?.();
    fx.enable(false);
    bonus.cancel();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    restoreRoute();
    if (game.sound && !document.hidden) {
      fx.enable(true,false);
      music();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopAuto();
      stopLineReplay?.();
      if (presenting) {
        view++;
        busy = false;
        presentation(null);
        paint();
      }
      bonus.cancel();
      fx.enable(false);
    } else if (game.sound) {
      fx.enable(true,false);
      music();
    }
  });
  applyLanguage();
  visit(startRoute(), true);
})();
