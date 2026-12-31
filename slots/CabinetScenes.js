// 机台装饰只读已结算的格子和奖池。切换、返回、跳过时随当前盘面清除。
(() => {
  'use strict';

  const find = selector => document.querySelector('#app .machine ' + selector);
  let latest;
  let finale;

  // 仅让喷泉在奖牌文字前淡出，不改变原有的金币轨迹。
  function protectAward() {
    const medal = find('.scene-win div');
    if (!medal) return;
    const box = medal.parentElement.getBoundingClientRect();
    const center = box.top + box.height / 2;
    const axis = latest?.id === 3 ? (box.left + box.width / 2) + 'px' : '50%';
    document.body.style.setProperty('--award-window',
      'ellipse ' + medal.offsetWidth * .76 + 'px ' + medal.offsetHeight + 'px at ' + axis + ' ' + center + 'px');
    const score = find('.rail-sign .scene-counter')?.getBoundingClientRect();
    if (score) document.body.style.setProperty('--award-score',
      'ellipse ' + score.width + 'px ' + score.height + 'px at 50% ' + (score.top + score.height / 2) + 'px');
  }

  function dismiss() {
    clearTimeout(finale);
    window.removeEventListener('resize', protectAward);
    document.body.style.removeProperty('--award-window');
    document.body.style.removeProperty('--award-score');
    find('.scene-win')?.remove();
  }

  function reset() {
    dismiss();
    latest = null;
    const machine = document.querySelector('#app .machine[data-scene]');
    if (!machine) return;
    delete machine.dataset.scene;
    machine.style.removeProperty('--emperor-stage');
    machine.style.removeProperty('--palace-doors');
    machine.querySelectorAll('.scene-plate,.gate-pair,.scene-mini').forEach(node => node.remove());
    machine.querySelectorAll('[data-engine-row]').forEach(reel => delete reel.dataset.engineRow);
  }

  function begin() {
    if (latest?.hold?.done) paint({...latest, hold:null, collect:false});
    dismiss();
  }

  // 仍以每一格的数值结算。初盘最靠近中央的一格保留车头，其余换为压印车票币。
  function train(hold) {
    const source = (hold.initial || hold.cells).flat();
    let index = -1;
    let distance = Infinity;
    source.forEach((value, i) => {
      const d = Math.abs(Math.floor(i / 3) - 2) + Math.abs(i % 3 - 1);
      if (value && d < distance) {
        index = i;
        distance = d;
      }
    });
    if (index < 0) return;
    const reel = find('.frame .reels').children[Math.floor(index / 3)];
    reel.dataset.engineRow = index % 3 + 1;
  }

  function attempts(hold, cn) {
    const left = hold.left ?? Math.max(0, 5 - hold.round);
    const title = cn ? '剩余免费旋转' : 'FREE SPINS LEFT';
    return '<span class="scene-left"><b>' + left + '</b><b>' + Math.max(0,left-1) +
      '</b><span>' + title + '</span></span>';
  }

  function railPanel({cn, hold, fmt, collect, sprite}, filled) {
    const remaining = 15 - filled;
    const engine = sprite('黄金车头');
    const plaque = cn ? '金币' : 'COLLECT 15 MIXED';
    const hint = cn ? '赢取特奖' : 'TO WIN THE GRAND JACKPOT';
    const lead = remaining ? (cn ? '还差 ' + remaining + ' 格' : 'COLLECT ' + remaining + ' MORE') :
      (cn ? '已集齐 15 格' : '15 COLLECTED');
    train(hold);
    return '<div class="rail-car" aria-hidden="true">' + '<i></i>'.repeat(4) + '</div>' +
      '<div class="rail-sign" data-remaining="' + remaining + '"><i></i><i></i><i></i><i></i>' +
      '<b class="scene-counter">' + fmt(collect ? 0 : hold.total) + '</b><span>' +
      (cn ? '奖励累计' : 'TOTAL BONUS WIN') + '</span></div>' +
      '<div class="rail-banner">' + plaque + '<i aria-hidden="true"></i>' +
      (cn ? '和车头' : 'AND') + engine + '<strong>' + (cn ? '合计 15 格赢特奖' : hint) + '</strong></div>' +
      '<div class="rail-note">' + attempts(hold,cn) + '<strong>' + lead + engine +
      (remaining ? hint : (cn ? '特奖' : 'GRAND JACKPOT')) + '</strong></div>';
  }

  function qinPanel({cn, hold, fmt, collect, sprite}, filled) {
    return '<div class="sun-dragons" aria-hidden="true">' + sprite('金龙').repeat(2) + '</div>' +
      '<div class="sun-medallion"><b>' + filled + '</b><span>' +
      (cn ? '已收集' : 'COLLECTED') + '</span><strong>' + (cn ? '集齐 15 格赢特奖' : '15 FOR GRAND') +
      '</strong></div><div class="qin-note">' + attempts(hold,cn) + '<strong>' +
      (cn ? '累计 ' : 'TOTAL ') + '<b class="scene-counter">' + fmt(collect ? 0 : hold.total) + '</b></strong></div>';
  }

  function paint(options) {
    reset();
    const {id, cn, hold, pools, tier, fmt, free} = options;
    if (id !== 0 && id !== 3) return;
    if (id === 0 && !hold) return;
    const top = find('.marquee');
    if (!top) return;
    latest = options;
    const scene = id === 0 ? 'rail-hold' : hold ? 'qin-hold' : 'qin';
    const cabinet = top.closest('.machine');
    cabinet.dataset.scene = scene;
    if (id === 3 && !hold) {
      cabinet.style.setProperty('--palace-doors', 'url("' + options.asset('ImperialTiles') + '")');
      cabinet.style.setProperty('--emperor-stage', 'url("' + options.asset('EmperorStage') + '")');
      top.insertAdjacentHTML('beforeend', '<div class="scene-plate palace-guards" aria-hidden="true">' +
        options.sprite('金龙').repeat(2) + '</div>');
    }
    const meters = top.querySelector('.meters');
    if (!meters.querySelector('[data-tier="MINI"]') && pools.MINI != null) {
      const mini = document.createElement('button');
      mini.className = 'meter scene-mini';
      mini.dataset.act = 'rules';
      mini.dataset.tier = 'MINI';
      mini.innerHTML = '<small>' + tier('MINI') + '</small><b>' + fmt(pools.MINI) + '</b>';
      meters.append(mini);
    }
    if (hold) {
      const filled = hold.cells.flat().filter(Boolean).length;
      const panel = id ? qinPanel(options, filled) : railPanel(options, filled);
      top.insertAdjacentHTML('beforeend', '<div class="scene-plate">' + panel + '</div>');
    } else if (free > 0) {
      top.insertAdjacentHTML('beforeend', '<div class="scene-plate imperial-free">' +
        (cn ? '剩余免费旋转 ' : 'FREE SPINS LEFT ') + free + '</div>');
    }
  }

  function count(value) {
    if (!latest?.hold) return;
    const node = find('.scene-counter');
    if (node) node.textContent = latest.fmt(value);
  }

  function closeGates(target) {
    target.querySelectorAll('.cell').forEach(cell => {
      const pair = document.createElement('span');
      pair.className = 'gate-pair';
      pair.setAttribute('aria-hidden','true');
      pair.innerHTML = '<i></i><i></i>';
      cell.append(pair);
    });
  }

  // 五列起拍、右下角试开、推开和结束。推开对应 palace-peek 的 56%。
  function gateBeats(lastFree) {
    const peek = 1430;
    const duration = lastFree ? 1530 : 1100;
    return [0,140,340,610,980,peek,peek + Math.round(duration * .56),peek + duration];
  }

  async function openGates(reels, reduced, lastFree = false) {
    const gates = reels.querySelectorAll('.gate-pair');
    if (!reduced && !document.hidden) {
      const beats = gateBeats(lastFree);
      const rowGaps = [50,55,70,90,160];
      gates.forEach((node,i) => {
        const col = Math.floor(i / 3);
        const last = i === gates.length - 1;
        const delay = last ? beats[5] : beats[col] + i % 3 * rowGaps[col];
        node.style.setProperty('--delay', delay + 'ms');
        if (last) {
          node.classList.add('last-gate');
          node.style.setProperty('--swing-time', (beats[7] - delay) + 'ms');
        }
        node.classList.add('opening');
      });
      // 最后一扇开完再允许中奖线覆盖，切走页面时取消的动画也能结束等待。
      const leaves = [...gates].flatMap(node => node.firstElementChild.getAnimations());
      await Promise.allSettled(leaves.map(animation => animation.finished));
    }
    gates.forEach(node => node.remove());
  }

  function grand(cn, hold, fmt) {
    if (!latest || hold?.tier !== 'GRAND' || !hold.jackpot) return;
    const frame = find('.frame');
    if (!frame) return;
    dismiss();
    const win = document.createElement('div');
    win.className = 'scene-win';
    win.setAttribute('role','status');
    const caption = latest.id === 0
      ? (cn ? '恭喜赢得 <em>特奖</em>' : 'GRAND JACKPOT <em>WON!</em>')
      : (cn ? '恭喜赢得特奖' : 'GRAND JACKPOT WON!');
    win.innerHTML = '<div><strong>' + caption +
      '</strong><b>+' + fmt(hold.jackpot) + '</b></div>';
    frame.append(win);
    protectAward();
    window.addEventListener('resize', protectAward);
    finale = setTimeout(dismiss, 4700);
  }

  window.CabinetScenes = {paint, count, reset, begin, closeGates, gateBeats, openGates, grand};
})();
