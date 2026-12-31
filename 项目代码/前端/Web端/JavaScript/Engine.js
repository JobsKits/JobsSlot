// 同一套原创纯积分规则供离线页面和 Node 测试使用。
(function () {
  'use strict';

  const bets = Object.freeze([10, 20, 50, 100, 200, 500]);
  const wild = 6;
  const scatter = 7;
  const weights = Object.freeze([21, 18, 16, 15, 13, 10, 3, 4]);
  const railWeights = Object.freeze([21, 18, 16, 14, 12, 11, 4, 4]);
  const orbWeights = Object.freeze([22, 19, 17, 16, 12, 8, 2, 4]);
  const freeWeights = Object.freeze([20, 17, 15, 13, 10, 9, 12, 4]);
  const railFreeWeights = Object.freeze([16, 15, 14, 12, 10, 9, 20, 4]);
  const mysteryWeights = Object.freeze([6, 22, 21, 15, 13, 7, 12, 4]);
  const reducedWeights = Object.freeze([25, 0, 20, 18, 13, 8, 12, 4]);
  const freeAward = 20;
  const freeTrigger = 4;
  const bowlSize = 21;
  const bowlOdds = 200;
  const legacyCoinRounds = 5;
  const roundsByGame = Object.freeze([5, 8, 20, 3, 3, 3, 3, 8]);
  const coinRounds = Math.max(...roundsByGame);
  const coinGrand = 500;
  const poolLimit = 1000;
  // 第二至五版的四档奖只用于旧记录和未完成的旧重转。
  const tiers = Object.freeze([
    { name: 'MINI', min: 10, factor: 2 },
    { name: 'MINOR', min: 11, factor: 10 },
    { name: 'MAJOR', min: 13, factor: 50 },
    { name: 'GRAND', min: 15, factor: 500 }
  ].map(Object.freeze));
  const pays = Object.freeze([
    [5, 12, 40],
    [6, 15, 50],
    [8, 20, 75],
    [12, 40, 120],
    [15, 50, 150],
    [25, 75, 250]
  ].map(Object.freeze));

  // 每列取指定的行。所有坐标从 0 开始，grid[列][行]。
  const lines = Object.freeze([
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0],
    [2, 1, 0, 1, 2],
    [0, 0, 1, 2, 2],
    [2, 2, 1, 0, 0],
    [1, 0, 0, 0, 1],
    [1, 2, 2, 2, 1],
    [0, 1, 0, 1, 0],
    [0, 1, 1, 1, 2],
    [0, 1, 1, 0, 0],
    [2, 1, 1, 1, 0],
    [2, 1, 1, 2, 2],
    [2, 1, 2, 1, 2],
    [1, 0, 1, 0, 1],
    [1, 2, 1, 2, 1],
    [1, 1, 0, 1, 1],
    [1, 1, 2, 1, 1],
    [0, 2, 1, 2, 0],
    [2, 0, 1, 0, 2],
    [2, 0, 0, 0, 2],
    [0, 2, 2, 2, 0],
    [1, 0, 2, 0, 1],
    [1, 2, 0, 2, 1]
  ].map(Object.freeze));

  const version = 9;
  const legacyLineCount = 10;
  const lineCounts = [5, 10, 12, 15, 20, 25];
  // 总押分整数均分到启用线，余数按线号每线补一分。锁格的分值独立计算。
  const stakes = new Map(bets.map((bet, i) => {
    const count = lineCounts[i];
    return [bet, Array.from({length: count}, (_, index) =>
      Math.floor(bet / count) + (index < bet % count ? 1 : 0))];
  }));

  function lineCount(bet) {
    const values = stakes.get(bet);
    if (!values) throw new RangeError('积分档位错误');
    return values.length;
  }

  function lineStake(bet, index) {
    if (!Number.isInteger(index) || index < 0 || index >= lineCount(bet)) return 0;
    return stakes.get(bet)[index];
  }

  function holdUnit(bet) {
    return bet / 10;
  }

  function fresh() {
    const bowls = {};
    for (const bet of bets) bowls[bet] = [0, 0, 0];
    return { free: 0, freeBet: 0, bowls };
  }

  function weightsFor(id, free = false) {
    if (id === 0) return free ? railFreeWeights : railWeights;
    if (id >= 3 && id <= 6) {
      if (!free) return orbWeights;
      return id <= 4 ? mysteryWeights : reducedWeights;
    }
    return free ? freeWeights : weights;
  }

  function freeCount(id) {
    return id === 0 ? 9 : freeAward;
  }

  function respinCount(id) {
    return roundsByGame[id];
  }

  // 短倒计时增加普通落币机会，三个格内奖级仍使用相同票数。
  function dropTickets(id) {
    return Math.round(1600 / respinCount(id));
  }

  // 金矿继续使用原字段。其他机台仅在有未用赠局时保存对应槽位。
  function freeLeft(state, id) {
    return id === 0 ? state.free : state.extraFree?.[id]?.free ?? 0;
  }

  function freeBet(state, id) {
    return id === 0 ? state.freeBet : state.extraFree?.[id]?.freeBet ?? 0;
  }

  function freeTotal(state, id) {
    return state.freeTotals?.[id] ?? 0;
  }

  function bowlMode(state) {
    // 第四版三碗未存颜色，剩余免费次数继续按固定双倍结算。
    return state.extraFree?.[2]?.bowl ?? 0;
  }

  function freeFactor(state, id) {
    const left = freeLeft(state, id);
    if (!left) return 1;
    if (id !== 2) return 2;
    const next = freeCount(id) - left + 1;
    switch (bowlMode(state)) {
      case 1: return next <= 10 ? 1 : 3;
      case 2: return next % 2 ? 3 : 1;
      default: return 2;
    }
  }

  function isState(state, ruleVersion = version) {
    if (!state || !state.bowls || !Number.isInteger(state.free)) return false;
    const old = ruleVersion < 4;
    if (state.free < 0 || state.free > (old ? 5 : freeAward)) return false;
    if (state.free ? !bets.includes(state.freeBet) : state.freeBet !== 0) return false;
    if (state.extraFree !== undefined) {
      if (old || !Array.isArray(state.extraFree) || state.extraFree.length !== 8 || state.extraFree[0] !== null) return false;
      for (const [id, slot] of state.extraFree.entries()) {
        if (slot === null) continue;
        if (!slot || !Number.isInteger(slot.free) || slot.free < 1 || slot.free > freeAward || !bets.includes(slot.freeBet)) return false;
        if (slot.bowl !== undefined && (id !== 2 || ruleVersion < 5 || ![0, 1, 2].includes(slot.bowl))) return false;
      }
    }
    if (state.freeTotals !== undefined) {
      if (old || !Array.isArray(state.freeTotals) || state.freeTotals.length !== 8) return false;
      for (const total of state.freeTotals) {
        if (!Number.isSafeInteger(total) || total < 0) return false;
      }
    }
    if (state.poolCounts !== undefined) {
      if (ruleVersion < 7 || !Array.isArray(state.poolCounts) || state.poolCounts.length !== 8) return false;
      for (const pair of state.poolCounts) {
        if (!Array.isArray(pair) || pair.length !== 2) return false;
        for (const counter of pair) {
          if (!Number.isInteger(counter) || counter < 0 || counter > poolLimit) return false;
        }
      }
    }
    return bets.every(bet => {
      const counts = state.bowls[bet];
      return Array.isArray(counts) && counts.length === 3 && [0, 1, 2].every(index => {
        const value = counts[index];
        return Number.isInteger(value) && value >= 0 && value <= (old ? 6 : bowlSize);
      });
    });
  }

  function checkGrid(grid) {
    if (!Array.isArray(grid) || grid.length !== 5) throw new RangeError('盘面需要五列');
    for (const roll of grid) {
      if (!Array.isArray(roll) || roll.length !== 3) throw new RangeError('每列需要三行');
      for (const symbol of roll) {
        if (!Number.isInteger(symbol) || symbol < 0 || symbol >= weights.length) {
          throw new RangeError('图案编号错误');
        }
      }
    }
  }

  function awardLines(grid, bet, multiplier, rtl, ruleVersion) {
    const awards = [];
    const values = ruleVersion >= 9 ? stakes.get(bet) : null;
    const active = values ? values.length : legacyLineCount;
    for (let line = 0; line < active; line++) {
      const unit = (values ? values[line] : bet / legacyLineCount) * multiplier;
      const rows = lines[line];
      let best;
      // 前几列都是百搭时，较短的高价图案也可能优于更多连的低价图案。
      for (let symbol = 0; symbol < pays.length; symbol++) {
        let count = 0;
        while (count < rows.length) {
          const column = rtl ? rows.length - 1 - count : count;
          const tile = grid[column][rows[column]];
          if (tile !== wild && tile !== symbol) break;
          count++;
        }
        if (count < 3) continue;
        const amount = unit * pays[symbol][count - 3];
        if (!best || amount > best.amount || (amount === best.amount && count > best.count)) {
          best = { line, symbol, count, amount };
        }
      }
      if (best) awards.push(best);
    }
    return awards;
  }

  function checkRound(id, bet, previous, grid, ruleVersion) {
    if (!Number.isInteger(id) || id < 0 || id > 7) throw new RangeError('主题编号错误');
    if (!bets.includes(bet)) throw new RangeError('积分档位错误');
    checkGrid(grid);
    if (!isState(previous, ruleVersion)) throw new RangeError('进度无效');
    const freeSpin = freeLeft(previous, id) > 0;
    if (freeSpin && freeBet(previous, id) !== bet) throw new RangeError('免费局须沿用触发档位');
    return freeSpin;
  }

  function holdMin(id, ruleVersion = version) {
    if (ruleVersion >= 6) return Number.isInteger(id) && id >= 0 && id < 8 ? 5 : 0;
    if (id === 0 || id === 3) return 5;
    if ((ruleVersion === 2 || ruleVersion >= 5) && id >= 4 && id <= 6) return 5;
    return 0;
  }

  function holdResult(id, bet, cells, round, misses) {
    const values = cells.flat();
    const count = values.filter(Boolean).length;
    const done = round >= 5 || misses >= 2 || count === 15;
    // 只有终盘追加最高档，避免重转中途跨档重复计奖。
    let tier = '';
    let jackpot = 0;
    if (done) {
      for (const award of tiers) {
        if (count < award.min) break;
        tier = award.name;
        jackpot = award.factor * bet;
      }
    }
    return {
      id, bet, cells, round, misses, done, tier, jackpot,
      total: values.reduce((sum, value) => sum + value, jackpot)
    };
  }

  function startHold(id, bet, grid, before = fresh()) {
    const freeSpin = checkRound(id, bet, before, grid, version);
    if (freeSpin) return null;
    const state = {};
    advancePools(before, state, id, false);
    return heldCells(id, bet, grid, version, state);
  }

  function pools(state, id, bet) {
    const [grand, major] = state.poolCounts?.[id] ?? [0, 0];
    return {
      GRAND: coinGrand * bet + Math.floor(grand * bet / 100),
      MAJOR: 50 * bet + Math.floor(major * bet / 200),
      MINOR: 10 * bet, MINI: 2 * bet
    };
  }

  // 计数按机台独立，保留各机两个奖池距上次命中的普通局数。
  function advancePools(previous, state, id, free) {
    state.poolCounts = previous.poolCounts?.map(pair => pair.slice()) ?? Array.from({length: 8}, () => [0, 0]);
    if (!free) state.poolCounts[id] = state.poolCounts[id].map(n => Math.min(n + 1, poolLimit));
  }

  function applyHold(state, h) {
    if (h?.version >= 7) {
      if (h.jackpot) state.poolCounts[h.id][0] = 0;
      if (h.bonuses.some(column => column.includes('MAJOR'))) state.poolCounts[h.id][1] = 0;
    }
    return state;
  }

  function prizeResult(h) {
    const values = h.cells.flat();
    const full = values.every(value => value > 0);
    if (full) h.left = 0;
    h.done = h.left === 0;
    h.tier = full ? 'GRAND' : '';
    h.jackpot = full ? h.pools.GRAND : 0;
    h.total = values.reduce((sum, value) => sum + value, h.jackpot);
    return h;
  }

  function coinResult(id, bet, initial, cells, round) {
    const values = cells.flat();
    const full = values.every(value => value > 0);
    const jackpot = full ? coinGrand * bet : 0;
    return {
      version: 6, id, bet, initial, cells, round, misses: 0,
      done: full || round === legacyCoinRounds, tier: full ? 'GRAND' : '', jackpot,
      total: values.reduce((sum, value) => sum + value, jackpot)
    };
  }

  function heldCells(id, bet, grid, ruleVersion, state) {
    const threshold = holdMin(id, ruleVersion);
    if (!threshold) return null;
    let count = 0;
    for (const column of grid) {
      for (const value of column) {
        if (value === 5) count++;
      }
    }
    if (count < threshold) return null;
    const cells = grid.map(column => column.map(value => value === 5 ? 2 * holdUnit(bet) : 0));
    if (ruleVersion >= 7) {
      return prizeResult({
        version: ruleVersion, id, bet, cells, initial: cells.map(column => column.slice()),
        ...(ruleVersion >= 8 ? {events: []} : {}),
        pools: pools(state, id, bet), round: 0, left: respinCount(id), misses: 0,
        bonuses: cells.map(column => column.map(() => '')),
        drops: cells.map(column => column.map(value => value ? 0 : -1))
      });
    }
    if (ruleVersion === 6) return coinResult(id, bet, cells.map(column => column.slice()), cells, 0);
    return holdResult(id, bet, cells, 0, 0);
  }

  function isCoinHold(hold) {
    const { id, bet, initial, cells, round } = hold;
    if (!holdMin(id) || !bets.includes(bet) || hold.misses !== 0) return false;
    if (!Number.isInteger(round) || round < 0 || round > legacyCoinRounds) return false;
    if (!Array.isArray(initial) || initial.length !== 5 || !Array.isArray(cells) || cells.length !== 5) return false;
    const unit = holdUnit(bet);
    let seeds = 0;
    let lastDrop = false;
    for (let x = 0; x < 5; x++) {
      if (!Array.isArray(initial[x]) || initial[x].length !== 3 ||
          !Array.isArray(cells[x]) || cells[x].length !== 3) return false;
      for (let y = 0; y < 3; y++) {
        const seed = initial[x][y];
        const value = cells[x][y];
        if (!Number.isSafeInteger(value) || value % unit) return false;
        const factor = value / unit;
        if (seed === 2 * unit) {
          if (factor < 2 || factor > 2 + round) return false;
          seeds++;
        } else if (seed !== 0) return false;
        else if (factor !== 0) {
          // 新落下的金币当转不叠加，之后每转至多增加一个单位。
          const drops = [3, 6, 10];
          if (!drops.some(start => factor >= start && factor < start + round)) return false;
          if (drops.includes(factor)) lastDrop = true;
        }
      }
    }
    if (seeds < holdMin(id)) return false;
    const expected = coinResult(id, bet, initial, cells, round);
    if (expected.jackpot && round > 0 && !lastDrop) return false;
    return expected.done === hold.done && expected.tier === hold.tier &&
      expected.jackpot === hold.jackpot && expected.total === hold.total;
  }

  function isPrizeHold(h) {
    const { id, bet, round, left, pools: amounts, initial, cells, bonuses, drops } = h;
    if (!holdMin(id) || !bets.includes(bet) || h.misses !== 0 || !amounts) return false;
    const duration = respinCount(id);
    if (!Number.isInteger(round) || round < 0 || round > 10 * duration) return false;
    if (!Number.isInteger(left) || left < 0 || left > duration) return false;
    if (amounts.MINI !== 2 * bet || amounts.MINOR !== 10 * bet ||
        !Number.isInteger(amounts.MAJOR) || amounts.MAJOR < 50 * bet || amounts.MAJOR > 55 * bet ||
        !Number.isInteger(amounts.GRAND) || amounts.GRAND < coinGrand * bet ||
        amounts.GRAND > (coinGrand + 10) * bet) return false;
    for (const grid of [initial, cells, bonuses, drops]) {
      if (!Array.isArray(grid) || grid.length !== 5) return false;
      for (const column of grid) if (!Array.isArray(column) || column.length !== 3) return false;
    }
    const unit = holdUnit(bet);
    let seeds = 0;
    let firstMajor = Infinity;
    const turns = [];
    for (let i = 0; i < 15; i++) {
      const x = Math.floor(i / 3), y = i % 3;
      const turn = drops[x][y], name = bonuses[x][y];
      if (!Number.isInteger(turn) || turn < -1 || turn > round) return false;
      if (initial[x][y] !== (turn === 0 ? unit * 2 : 0)) return false;
      if (turn === 0) seeds++;
      if (turn > 0) turns.push(turn);
      if (name !== '' && (turn < 1 || !['MINI', 'MINOR', 'MAJOR'].includes(name))) return false;
      if (name === 'MAJOR') firstMajor = Math.min(firstMajor, 15 * turn + i);
    }
    if (seeds < holdMin(id)) return false;
    if (h.version >= 8) return replayHold(h, seeds);
    // 记录首次落币轮次，校验每段倒计时，并限制每格后续可叠加的次数。
    let last = 0;
    for (const turn of turns.sort((a, b) => a - b)) {
      if (turn - last > duration) return false;
      last = turn;
    }
    const full = seeds + turns.length === 15;
    if (full ? round !== last || left !== 0 : left !== duration - (round - last)) return false;
    for (let i = 0; i < 15; i++) {
      const x = Math.floor(i / 3), y = i % 3;
      const turn = drops[x][y], name = bonuses[x][y], value = cells[x][y];
      if (!Number.isSafeInteger(value)) return false;
      if (turn === -1) {
        if (value !== 0) return false;
        continue;
      }
      const matches = base => value >= base && value <= base + (round - turn) * unit && (value - base) % unit === 0;
      if (!turn) {
        if (!matches(2 * unit)) return false;
      } else if (name) {
        const base = name === 'MAJOR' && 15 * turn + i !== firstMajor ? 50 * bet : amounts[name];
        if (!matches(base)) return false;
      } else if (![3, 6, 10].some(n => matches(n * unit))) return false;
    }
    const expected = prizeResult({...h});
    return expected.done === h.done && expected.tier === h.tier &&
      expected.jackpot === h.jackpot && expected.total === h.total;
  }

  function isHold(hold) {
    if (hold?.version === 9 || hold?.version === 8 || hold?.version === 7) return isPrizeHold(hold);
    if (hold?.version === 6) return isCoinHold(hold);
    if (hold?.version !== undefined || hold?.initial !== undefined) return false;
    // 已保存的重转沿用触发时的规则，允许旧版机台完成剩余轮数。
    if (!hold || !Number.isInteger(hold.id) || !holdMin(hold.id, 2) || !bets.includes(hold.bet)) return false;
    const { id, bet, cells, round, misses } = hold;
    if (!Number.isInteger(round) || round < 0 || round > 5) return false;
    if (!Number.isInteger(misses) || misses < 0 || misses > Math.min(round, 2)) return false;
    if (!Array.isArray(cells) || cells.length !== 5) return false;
    let initial = 0;
    let added = 0;
    for (const column of cells) {
      if (!Array.isArray(column) || column.length !== 3) return false;
      for (const value of column) {
        if (!Number.isInteger(value)) return false;
        const factor = value / holdUnit(bet);
        if (factor === 2) initial++;
        else if ([3, 6, 10].includes(factor)) added++;
        else if (value !== 0) return false;
      }
    }
    if (initial < 5 || (initial === 15 && round > 0)) return false;
    if (added === 0 && round !== misses) return false;
    if (added > 0 && (round === misses || added * 2 < round - misses)) return false;
    if (initial + added === 15 && misses > 0) return false;
    const expected = holdResult(id, bet, cells, round, misses);
    if (expected.done !== hold.done) return false;
    // 旧版历史只含格子分，保留原账面，不追溯补派新规则的档位奖。
    if (hold.tier === undefined && hold.jackpot === undefined) {
      return expected.total - expected.jackpot === hold.total;
    }
    return expected.total === hold.total && expected.tier === hold.tier && expected.jackpot === hold.jackpot;
  }

  // 每格在万分票中占一段互不重叠的区间。整盘仅抽一张，空转也消耗一次。
  function land(h, ticket) {
    const width = dropTickets(h.id);
    const index = Math.floor(ticket / width);
    const x = Math.floor(index / 3), y = index % 3;
    const offset = ticket % width;
    h.round++;
    h.left--;
    if (index >= 15) return;
    const unit = holdUnit(h.bet);
    if (h.cells[x][y]) {
      if (offset < 50) h.cells[x][y] += unit;
      return;
    }
    h.drops[x][y] = h.round;
    h.left = respinCount(h.id);
    if (offset < 76 || offset >= 80) {
      h.cells[x][y] = (offset < 52 ? 3 : offset >= 72 && offset < 76 ? 10 : 6) * unit;
      return;
    }
    const name = offset < 78 ? 'MINI' : offset === 78 ? 'MINOR' : 'MAJOR';
    const repeat = name === 'MAJOR' && h.bonuses.some(column => column.includes('MAJOR'));
    h.bonuses[x][y] = name;
    h.cells[x][y] = repeat ? 50 * h.bet : h.pools[name];
  }

  const copyGrid = grid => grid.map(column => column.slice());
  const validTicket = n => Number.isInteger(n) && n >= 0 && n < 10000;

  // 以初始格和逐转抽样值复算，拒绝单转多落、多加或结束后追加的记录。
  function replayHold(h, seeds) {
    if (!Array.isArray(h.events) || h.events.length !== h.round) return false;
    const replay = {
      id:h.id, bet:h.bet, pools:h.pools, round:0, left:respinCount(h.id),
      cells:copyGrid(h.initial),
      bonuses:h.initial.map(column => column.map(() => '')),
      drops:h.initial.map(column => column.map(value => value ? 0 : -1))
    };
    let occupied = seeds;
    for (const ticket of h.events) {
      if (!validTicket(ticket) || !replay.left || occupied === 15) return false;
      land(replay, ticket);
      if (replay.left === respinCount(h.id)) occupied++;
    }
    prizeResult(replay);
    for (const key of ['cells','bonuses','drops']) {
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 3; y++) if (replay[key][x][y] !== h[key][x][y]) return false;
      }
    }
    return ['left','done','tier','jackpot','total'].every(key => replay[key] === h[key]);
  }

  function respinPrizes(hold, draw) {
    const ticket = draw(10000);
    if (!validTicket(ticket)) throw new RangeError('重转抽样值错误');
    const next = {
      ...hold, cells:copyGrid(hold.cells), bonuses:copyGrid(hold.bonuses), drops:copyGrid(hold.drops)
    };
    if (hold.version >= 8) next.events = [...hold.events, ticket];
    land(next,ticket);
    return prizeResult(next);
  }

  // 旧存档已经获得的金额保持原样。续玩时同一轮出现多个候选，只保留随机一个。
  function respinLegacySingle(hold, draw = randomTickets()) {
    if (hold?.version >= 7) return respin(hold, draw);
    const next = respin(hold, draw);
    const changed = [];
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 3; y++) {
        if (next.cells[x][y] !== hold.cells[x][y]) changed.push([x,y]);
      }
    }
    if (changed.length <= 1) return next;
    const [x,y] = changed[draw(changed.length)];
    const cells = copyGrid(hold.cells);
    cells[x][y] = next.cells[x][y];
    return hold.version === 6 ? coinResult(hold.id, hold.bet, hold.initial, cells, next.round)
      : holdResult(hold.id, hold.bet, cells, next.round, 0);
  }

  function respin(hold, draw) {
    if (!isHold(hold) || hold.done) throw new RangeError('重转进度无效或已结束');
    const ticket = draw ?? randomTickets();
    if (hold.version >= 7) return respinPrizes(hold, ticket);
    const coins = hold.version === 6;
    const unit = holdUnit(hold.bet);
    let hit = false;
    const cells = hold.cells.map(column => column.map(value => {
      if (value && !coins) return value;
      const number = ticket();
      if (!Number.isInteger(number) || number < 0 || number >= 100) throw new RangeError('重转抽样值错误');
      if (value) return number < 5 ? value + unit : value;
      if (number >= 8) return 0;
      hit = true;
      const factor = number < 4 ? 3 : number < 7 ? 6 : 10;
      return factor * unit;
    }));
    if (coins) return coinResult(hold.id, hold.bet, hold.initial, cells, hold.round + 1);
    return holdResult(hold.id, hold.bet, cells, hold.round + 1, hit ? 0 : hold.misses + 1);
  }

  function moon(grid, count) {
    const factor = [0, 0, 1, 3, 12][Math.min(count, 4)];
    const cells = [];
    if (factor) {
      grid.forEach((column, x) => column.forEach((symbol, y) => {
        if (symbol === scatter) cells.push(x * 3 + y);
      }));
    }
    return { count, factor, cells };
  }

  function grove(grid) {
    let count = 0;
    const cells = [];
    grid.forEach((column, x) => {
      // 熊猫与青竹或元宝共处一列即成对，同列不重复计奖。
      if (!column.includes(4) || !(column.includes(0) || column.includes(scatter))) return;
      count++;
      column.forEach((symbol, y) => {
        if (symbol === 4 || symbol === 0 || symbol === scatter) cells.push(x * 3 + y);
      });
    });
    const factor = [0, 0, 1, 2, 5, 15][count];
    return { count, factor, cells: factor ? cells : [] };
  }

  function ingots(grid) {
    let count = 0;
    const cells = new Set();
    // 每格只向右、向下检查，转角可共用一枚元宝，每条边只计一次。
    grid.forEach((column, x) => column.forEach((symbol, y) => {
      if (symbol !== scatter) return;
      const index = x * 3 + y;
      if (grid[x + 1]?.[y] === scatter) {
        cells.add(index).add(index + 3);
        count++;
      }
      if (column[y + 1] === scatter) {
        cells.add(index).add(index + 1);
        count++;
      }
    }));
    return { count, factor: 5 * count, cells: [...cells].sort((a, b) => a - b) };
  }

  function settle(id, bet, previous, grid, event = null) {
    return score(id, bet, previous, grid, version, event);
  }

  function settleV8(id, bet, previous, grid, event = null) {
    return score(id, bet, previous, grid, 8, event);
  }

  function settleV7(id, bet, previous, grid, event = null) {
    return score(id, bet, previous, grid, 7, event);
  }

  function settleV6(id, bet, previous, grid, event = null) {
    return score(id, bet, previous, grid, 6, event);
  }

  function settleV5(id, bet, previous, grid, event = null) {
    return score(id, bet, previous, grid, 5, event);
  }

  function settleV4(id, bet, previous, grid, event = null) {
    return score(id, bet, previous, grid, 4, event);
  }

  function settleV3(id, bet, previous, grid) {
    return score(id, bet, previous, grid, 3);
  }

  function settleLegacy(id, bet, previous, grid) {
    return score(id, bet, previous, grid, 2);
  }

  function recordFree(state, id, bet, left, total) {
    if (id === 0) {
      state.free = left;
      state.freeBet = left ? bet : 0;
    } else {
      state.extraFree ??= Array(8).fill(null);
      state.extraFree[id] = left ? { free: left, freeBet: bet } : null;
      if (!state.extraFree.some(Boolean)) delete state.extraFree;
    }
    state.freeTotals ??= Array(8).fill(0);
    state.freeTotals[id] = total;
  }

  function score(id, bet, previous, grid, ruleVersion, event = null) {
    const freeSpin = checkRound(id, bet, previous, grid, ruleVersion);
    const current = ruleVersion >= 4;
    const rawGrid = grid;
    const mysteryCells = [];
    let mysterySymbol = null;
    if (ruleVersion >= 5 && freeSpin && (id === 5 || id === 6) && grid.some(column => column.includes(1))) {
      throw new RangeError('此免费盘含已移除的图案');
    }
    if (current && id === 2) {
      if (!event || !Number.isInteger(event.bowl) || event.bowl < 0 || event.bowl >= 3 ||
          !Number.isInteger(event.roll) || event.roll < 0 || event.roll >= bowlOdds) {
        throw new RangeError('烟花事件无效');
      }
      event = { bowl: event.bowl, roll: event.roll };
    } else if (ruleVersion >= 5 && freeSpin && (id === 3 || id === 4)) {
      if (!event || !Number.isInteger(event.reveal) || event.reveal < 1 || event.reveal > 5) {
        throw new RangeError('神秘格事件无效');
      }
      event = { reveal: event.reveal };
      // 每转共用一个揭晓结果，保留原盘供历史重放。
      grid = rawGrid.map((column, x) => column.map((symbol, y) => {
        if (symbol !== 0) return symbol;
        mysteryCells.push(x * 3 + y);
        mysterySymbol = event.reveal;
        return mysterySymbol;
      }));
    } else if (event !== null) {
      throw new RangeError('此盘不应包含额外事件');
    }

    const state = { free: previous.free, freeBet: previous.freeBet, bowls: {} };
    for (const stake of bets) state.bowls[stake] = previous.bowls[stake].slice();
    if (previous.extras) state.extras = previous.extras;
    if (previous.extraFree) state.extraFree = previous.extraFree.map(slot => slot && { ...slot });
    if (previous.freeTotals) state.freeTotals = previous.freeTotals.slice();
    const byRow = [0, 0, 0];
    let gates = 0;
    for (const roll of grid) {
      if (roll.includes(scatter)) gates++;
      for (let row = 0; row < 3; row++) {
        if (roll[row] === scatter) byRow[row]++;
      }
    }
    const scatters = byRow[0] + byRow[1] + byRow[2];
    const filled = [0, 0, 0];
    let bonus = 0;
    let multiplier = 1;
    const award = ruleVersion >= 5 ? freeCount(id) : freeAward;
    let freeAdded = current && !freeSpin && id !== 2 && scatters >= freeTrigger ? award : 0;
    let feature;
    // 旧存档的月、竹、佛沿用当时的秦皇结算，返回原机台编号。
    const mode = ruleVersion === 2 && id >= 4 && id <= 6 ? 3 : id;
    const rtl = mode === 4;
    switch (mode) {
      case 0:
        if (current) break;
        if (freeSpin) {
          multiplier = 2;
          state.free--;
          if (!state.free) state.freeBet = 0;
        } else if (scatters >= 3) {
          freeAdded = 5;
          state.free = freeAdded;
          state.freeBet = bet;
        }
        break;
      case 1:
        bonus = bet * [0, 0, 0, 7, 14, 35][Math.min(5, scatters)];
        break;
      case 2:
        if (current) {
          const { bowl, roll } = event;
          const counts = state.bowls[bet];
          // 先填满。只有之后再次选中满碗的普通局才有机会敲落。
          if (counts[bowl] < bowlSize) counts[bowl]++;
          else if (!freeSpin && roll === 0) {
            counts[bowl] = 0;
            filled[bowl] = 1;
            freeAdded = award;
          }
          break;
        }
        for (let row = 0; row < 3; row++) {
          const count = state.bowls[bet][row] + byRow[row];
          filled[row] = Math.floor(count / 7);
          state.bowls[bet][row] = count % 7;
          bonus += bet * (row + 1) * filled[row];
        }
        break;
      case 3:
        if (scatters === 2) bonus = bet;
        if (scatters >= 3) {
          bonus = bet * 3;
          multiplier = 2;
        }
        break;
      case 4:
        feature = moon(grid, scatters);
        break;
      case 5:
        feature = grove(grid);
        break;
      case 6:
        feature = ingots(grid);
        break;
      case 7:
        bonus = bet * [0, 0, 1, 5, 15, 50][gates];
        break;
    }
    if (feature) bonus = bet * feature.factor;
    if (current && freeSpin) multiplier *= freeFactor(previous, id);
    const awards = awardLines(grid, bet, multiplier, rtl, ruleVersion);
    const win = awards.reduce((sum, item) => sum + item.amount, bonus);
    if (current && (freeSpin || freeAdded)) {
      const left = freeAdded || freeLeft(previous, id) - 1;
      const total = freeAdded ? 0 : freeTotal(previous, id) + win;
      recordFree(state, id, bet, left, total);
      if (ruleVersion >= 5 && id === 2 && left) {
        state.extraFree[2].bowl = freeAdded ? event.bowl : bowlMode(previous);
      }
    }
    if (ruleVersion >= 7) advancePools(previous, state, id, freeSpin);
    const hold = freeSpin ? null : heldCells(id, bet, grid, ruleVersion, state);
    applyHold(state, hold);
    return {
      grid, rawGrid, mysteryCells, mysterySymbol, lines: awards, win, cost: freeSpin ? 0 : bet, bonus, state,
      scatters, multiplier, freeAdded, filled, gates, event,
      ruleVersion, rtl, featureCount: feature?.count ?? 0, featureCells: feature?.cells ?? [],
      hold
    };
  }

  const table = distribution => distribution.flatMap((weight, symbol) => Array(weight).fill(symbol));
  const tickets = Array.from({ length: 8 }, (_, id) => table(weightsFor(id)));
  const freeTickets = Array.from({ length: 8 }, (_, id) => table(weightsFor(id, true)));

  function randomTickets() {
    if (!globalThis.crypto?.getRandomValues) throw new Error('浏览器无法提供随机数');
    const bytes = new Uint8Array(32);
    let next = bytes.length;
    function byte() {
      if (next === bytes.length) {
        globalThis.crypto.getRandomValues(bytes);
        next = 0;
      }
      return bytes[next++];
    }
    return function draw(size = 100) {
      // 万分票需要两字节。两个范围均丢弃不能凑成整组的尾段。
      const wide = size > 256;
      const limit = Math.floor((wide ? 65536 : 256) / size) * size;
      for (;;) {
        const value = wide ? byte() * 256 + byte() : byte();
        if (value < limit) return value % size;
      }
    };
  }

  function spin(id, bet, previous) {
    if (!Number.isInteger(id) || !tickets[id]) throw new RangeError('主题编号错误');
    const ticket = randomTickets();
    const free = freeLeft(previous, id) > 0;
    const symbols = free ? freeTickets[id] : tickets[id];
    const draw = () => symbols[ticket()];
    const grid = Array.from({ length: 5 }, () => [draw(), draw(), draw()]);
    let event = null;
    if (id === 2) event = { bowl: ticket(3), roll: ticket(bowlOdds) };
    if (free && (id === 3 || id === 4)) event = { reveal: 1 + ticket(5) };
    return settle(id, bet, previous, grid, event);
  }

  const engine = Object.freeze({
    bets, weights, railWeights, freeWeights, pays, lines, tiers, freeAward, freeTrigger, bowlSize, bowlOdds,
    fresh, isState, freeLeft, freeBet, freeTotal, bowlMode, freeFactor, weightsFor, freeCount, holdMin,
    coinRounds, coinGrand, respinCount, dropTickets, poolLimit, pools, applyHold,
    version, lineCount, lineStake, holdUnit,
    settle, settleV8, settleV7, settleV6, settleV5, settleV4, settleV3, settleLegacy,
    spin, randomTickets, startHold, isHold, respin, respinLegacySingle
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  else globalThis.SlotEngine = engine;
})();
