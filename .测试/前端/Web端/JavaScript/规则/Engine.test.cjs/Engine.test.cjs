'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const path = require.resolve('../../../../../../项目代码/前端/Web端/JavaScript/Engine.js');
const E = require(path);
const { theoretical, simulate, holdStats } = require('../Return.cjs/Return.cjs');

const blanks = () => [0, 1, 2, 3, 4].map(value => [value, value, value]);
const full = symbol => Array.from({ length: 5 }, () => [symbol, symbol, symbol]);
const single = symbols => symbols.map((value, index) => [index, value, index]);
const oldHold = (id, bet, grid) => E.settleV6(id, bet, E.fresh(), grid, id === 2 ? {bowl: 0, roll: 0} : null).hold;
const firstLine = symbols => E.settle(0, 20, E.fresh(), single(symbols)).lines.find(v => v.line === 0);

test('二十五条路径互不重复，左起连续三列才计奖，不从右边补齐', () => {
  assert.equal(E.lines.length, 25);
  assert.equal(new Set(E.lines.map(rows => rows.join(''))).size, 25);
  for (const [line, rows] of E.lines.entries()) {
    const grid = blanks();
    rows.forEach((row, col) => { grid[col][row] = 5; });
    const result = E.settle(0, 500, E.fresh(), grid);
    assert.deepEqual(result.lines.find(item => item.line === line), { line, symbol: 5, count: 5, amount: 5000 });
  }
  assert.equal(firstLine([1, 1, 2, 1, 1]), undefined);
  assert.equal(firstLine([2, 1, 1, 1, 1]), undefined);
  assert.equal(firstLine([1, 6, 7, 1, 1]), undefined);
  assert.equal(firstLine([1, 6, 1, 7, 1]).amount, 12);
});

test('所有档位与三至五连的金额按单线分值计算，全部启用线均可相加', () => {
  for (const [symbol, pays] of E.pays.entries()) {
    for (const [offset, factor] of pays.entries()) {
      for (const bet of E.bets) {
        const grid = blanks().map((col, index) => index < offset + 3
          ? Array(3).fill(symbol)
          : Array(3).fill((symbol + 1) % 6));
        const result = E.settle(0, bet, E.fresh(), grid);
        assert.equal(result.cost, bet);
        assert.equal(result.lines.length, E.lineCount(bet));
        assert.equal(result.win, bet * factor);
      }
    }
  }
});

test('同线只取最佳组合，百搭不可充当奖励图案', () => {
  assert.deepEqual(firstLine([6, 6, 6, 0, 2]), { line: 0, symbol: 5, count: 3, amount: 50 });
  assert.deepEqual(firstLine([6, 6, 6, 0, 0]), { line: 0, symbol: 0, count: 5, amount: 80 });
  assert.deepEqual(firstLine([6, 6, 6, 6, 2]), { line: 0, symbol: 2, count: 5, amount: 150 });
  const all = E.settle(1, 20, E.fresh(), full(6));
  assert.equal(all.win, 5000);
  assert.equal(all.scatters, 0);
  assert.equal(all.bonus, 0);
  assert.equal(E.settle(1, 20, E.fresh(), full(7)).lines.length, 0);
});

test('旧版矿车免费局锁定档位，跨主题保留，五局不扣分、不重触发、线奖翻倍', () => {
  const opening = E.settleV3(0, 50, E.fresh(), single([7, 7, 7, 0, 2]));
  assert.equal(opening.cost, 50);
  assert.equal(opening.freeAdded, 5);
  assert.equal(opening.state.freeBet, 50);
  assert.throws(() => E.settleV3(0, 10, opening.state, blanks()), /档位/);
  const other = E.settleV3(1, 10, opening.state, blanks());
  assert.equal(other.cost, 10);
  assert.deepEqual(other.state, opening.state);
  const grid = full(0);
  grid[4].fill(7);
  let state = other.state;
  for (let i = 4; i >= 0; i--) {
    const result = E.settleV3(0, 50, state, grid);
    assert.equal(result.multiplier, 2);
    assert.equal(result.win, 50 * 12 * 2);
    assert.equal(result.cost, 0);
    assert.equal(result.state.free, i);
    assert.equal(result.freeAdded, 0);
    state = result.state;
  }
  assert.deepEqual(state, E.fresh());
  assert.equal(E.settleV3(0, 10, state, blanks()).cost, 10);
});

test('大亨按全盘奖励图案数量分档，超过五个按最高档，叠加线奖', () => {
  for (const [count, factor] of [0, 0, 0, 7, 14, 35, 35].entries()) {
    const grid = full(1);
    for (let n = 0; n < count; n++) grid[4 - Math.floor(n / 3)][n % 3] = 7;
    const result = E.settle(1, 20, E.fresh(), grid);
    assert.equal(result.scatters, count);
    assert.equal(result.bonus, factor * 20);
    assert.ok(result.win > result.bonus);
    assert.equal(result.win, result.bonus + result.lines.reduce((sum, line) => sum + line.amount, 0));
  }
});

test('旧版三色碗分别计行与档位，满七派彩保留余数，进度只由新返回值承接', () => {
  const state = E.fresh();
  const grid = blanks();
  grid[0] = [7, 7, 7];
  grid[1] = [7, 7, 1];
  grid[2] = [7, 2, 2];
  const { state: next } = E.settleV3(2, 10, state, grid);
  assert.deepEqual(state, E.fresh());
  assert.deepEqual(next.bowls[10], [3, 2, 1]);
  const changed = E.settleV3(2, 500, next, full(7));
  assert.deepEqual(changed.state.bowls[500], [5, 5, 5]);
  assert.equal(changed.bonus, 0);
  const both = E.settleV3(2, 10, changed.state, full(7));
  assert.deepEqual(both.filled, [1, 1, 0]);
  assert.equal(both.bonus, 30);
  assert.deepEqual(both.state.bowls[10], [1, 0, 6]);
  const purple = E.settleV3(2, 10, both.state, grid);
  assert.deepEqual(purple.filled, [0, 0, 1]);
  assert.equal(purple.bonus, 30);
  assert.deepEqual(purple.state.bowls[10], [4, 2, 0]);
  assert.deepEqual(purple.state.bowls[500], [5, 5, 5]);
});

test('秦皇恰两枚只奖一档，三枚起双倍仅作用于线奖，锁格另计', () => {
  const grid = full(5);
  grid[4] = [7, 7, 5];
  const two = E.settle(3, 20, E.fresh(), grid);
  assert.equal(two.bonus, 20);
  assert.equal(two.multiplier, 1);
  grid[4][2] = 7;
  const three = E.settle(3, 20, E.fresh(), grid);
  assert.equal(three.bonus, 60);
  assert.equal(three.multiplier, 2);
  assert.equal(three.win, 20 * (75 * 2 + 3));
  assert.equal(three.hold.total, 12 * 4);
});

test('霓虹闯关逐列去重，非连续列同样有效，每档与线奖相加', () => {
  for (const [count, factor] of [0, 0, 1, 5, 15, 50].entries()) {
    const grid = full(2);
    for (const column of [4, 0, 2, 3, 1].slice(0, count)) grid[column] = [7, 2, 7];
    const result = E.settle(7, 50, E.fresh(), grid);
    assert.equal(result.gates, count);
    assert.equal(result.scatters, 2 * count);
    assert.equal(result.bonus, 50 * factor);
    assert.ok(result.win > result.bonus);
  }
});

test('八台付费盘五枚触发锁格，百搭不凑数，免费盘不再开锁格', () => {
  for (let id = 0; id < 8; id++) {
    const grid = single([5, 5, 5, 5, 6]);
    assert.equal(E.startHold(id, 20, grid), null);
    grid[4][1] = 5;
    grid[0][0] = grid[1][0] = grid[2][0] = grid[3][0] = 7;
    const state = E.fresh();
    state.bowls[20][0] = E.bowlSize;
    const paid = E.settle(id, 20, state, grid, id === 2 ? firework(0) : null);
    assert.equal(paid.ruleVersion, 9);
    assert.equal(paid.hold.version, 9);
    assert.deepEqual(paid.hold.events, []);
    assert.deepEqual(paid.hold.initial, paid.hold.cells);
    assert.notEqual(paid.hold.initial[0], paid.hold.cells[0]);
    assert.deepEqual(paid.hold, E.startHold(id, 20, grid));
    assert.equal(paid.hold.total, 20);
    assert.equal(paid.hold.done, false);
    assert.deepEqual(paid.hold.cells, Array.from({ length: 5 }, () => [0, 4, 0]));
    assert.equal(paid.freeAdded, E.freeCount(id));
    const event = id === 2 ? firework(0) : id === 3 || id === 4 ? { reveal: 1 } : null;
    const freeGrid = grid.map(column => column.map(item => item === 1 ? 2 : item));
    assert.equal(E.settle(id, 20, paid.state, freeGrid, event).hold, null);
  }
  for (const id of [1, 2, 7]) {
    const event = id === 2 ? { bowl: 0, roll: 0 } : null;
    assert.equal(E.settleV5(id, 10, E.fresh(), full(5), event).hold, null);
  }
});

test('第五版旧档每个空格只抽一次，锁分保留，连续空两轮结束，终盘不能再转', () => {
  const opening = E.settleV5(3, 20, E.fresh(), single([5, 5, 5, 5, 5])).hold;
  const missed = E.respin(opening, () => 99);
  assert.equal(missed.misses, 1);
  const draws = [0, 3, 4, 6, 7, 8, 9, 99, 98, 11];
  const hit = E.respin(missed, () => draws.shift());
  assert.equal(draws.length, 0);
  assert.deepEqual(hit.cells, [[6, 4, 6], [12, 4, 12], [20, 4, 0], [0, 4, 0], [0, 4, 0]]);
  assert.equal(hit.misses, 0);
  assert.equal(hit.total, 76);
  assert.equal(opening.total, 20);
  assert.equal(missed.misses, 1);
  const ending = E.respin(E.respin(hit, () => 8), () => 99);
  assert.equal(ending.round, 4);
  assert.equal(ending.misses, 2);
  assert.equal(ending.done, true);
  assert.equal(ending.total, 76 + 2 * 20);
  assert.ok(E.isHold(JSON.parse(JSON.stringify(ending))));
  assert.throws(() => E.respin(ending), /结束/);
});

test('第六版锁格五轮达上限，满盘则立即结算，包括初始满盘', () => {
  let hold = oldHold(0, 10, single([5, 5, 5, 5, 5]));
  for (let i = 1; i <= 5; i++) {
    let n = 0;
    hold = E.respin(hold, () => n++ === 3 * (i - 1) ? 4 : 8);
    assert.equal(hold.total, 10 + 6 * i);
    assert.equal(hold.done, i === 5);
    assert.ok(E.isHold(hold));
  }
  const start = oldHold(3, 10, single([5, 5, 5, 5, 5]));
  const complete = E.respin(start, () => 7);
  assert.equal(complete.done, true);
  assert.equal(complete.total, 110 + 5000);
  const initial = oldHold(0, 10, full(5));
  assert.ok(E.isHold(initial));
  assert.equal(initial.done, true);
  assert.equal(initial.total, 30 + 5000);
  assert.throws(() => E.respin(initial), /结束/);
  assert.equal(E.isHold({ ...start, total: 999 }), false);
  assert.equal(E.isHold({ ...start, round: 1 }), true);
  assert.equal(E.isHold({ ...start, cells: Array(5) }), false);
  assert.throws(() => E.respin(start, () => 100), /抽样/);
});

test('第五版五台锁格逐档验证，终盘前不派，跨档只得最高奖', () => {
  const awards = [
    [9, '', 0], [10, 'MINI', 2], [11, 'MINOR', 10], [12, 'MINOR', 10],
    [13, 'MAJOR', 50], [14, 'MAJOR', 50], [15, 'GRAND', 500]
  ];
  for (const id of [0, 3, 4, 5, 6]) {
    for (const bet of E.bets) {
      const grid = single([5, 5, 5, 5, 5]);
      grid[0][0] = grid[1][0] = grid[2][0] = 7;
      const start = E.settleV5(id, bet, E.fresh(), grid).hold;
      for (const [lit, tier, factor] of awards) {
        let count = 5;
        let hold = E.respin(start, () => count++ < lit ? 0 : 99);
        const cellSum = (5 * 2 + (lit - 5) * 3) * bet / 10;
        while (!hold.done) {
          assert.equal(hold.total, cellSum);
          assert.equal(hold.tier, '');
          assert.equal(hold.jackpot, 0);
          hold = E.respin(hold, () => 99);
        }
        assert.equal(hold.tier, tier);
        assert.equal(hold.jackpot, bet * factor);
        assert.equal(hold.total, cellSum + bet * factor);
        assert.ok(E.isHold(hold));
        assert.throws(() => E.respin(hold), /结束/);
      }
    }
  }
});

test('锁格进度校核档名、奖金及总额，旧版历史保留原结算', () => {
  const current = oldHold(3, 50, full(5));
  assert.equal(current.tier, 'GRAND');
  assert.equal(current.jackpot, 25000);
  assert.equal(E.isHold({ ...current, tier: 'MAJOR' }), false);
  assert.equal(E.isHold({ ...current, jackpot: 0 }), false);
  assert.equal(E.isHold({ ...current, total: 150 }), false);
  const { tier, jackpot, ...legacy } = E.settleV5(3, 50, E.fresh(), full(5)).hold;
  assert.equal(E.isHold(legacy), false);
  assert.ok(E.isHold({ ...legacy, total: 150 }));
});

test('拒绝非法状态、稀疏盘面和风险输入', () => {
  const state = E.fresh();
  assert.equal(E.isState(JSON.parse(JSON.stringify(state))), true);
  for (const invalid of [null, {}, { ...state, free: 1 }, { ...state, freeBet: 20 }, { ...state, free: 21, freeBet: 10 }]) {
    assert.equal(E.isState(invalid), false);
  }
  for (const counts of [[1], [1, -1, 2], [22, 0, 0], ['1', 2, 3], Array(3)]) {
    state.bowls[20] = counts;
    assert.throws(() => E.settle(0, 20, state, blanks()), /进度/);
  }
  for (const grid of [null, Array(5), [[], [], [], [], []], full(8), full(-1), full(0.5)]) {
    assert.throws(() => E.settle(0, 10, E.fresh(), grid), RangeError);
  }
  assert.throws(() => E.settle(8, 10, E.fresh(), blanks()), /主题/);
  assert.throws(() => E.settle(0, 99, E.fresh(), blanks()), /积分/);
});

test('浏览器按权重拒绝尾段并补抽，缺少随机源时不静默降级', () => {
  const source = readFileSync(path, 'utf8');
  const context = {};
  runInNewContext(source, context);
  const browser = context.SlotEngine;
  assert.throws(() => browser.spin(0, 10, browser.fresh()), /随机数/);
  let count = 0;
  context.crypto = {
    getRandomValues(bytes) {
      bytes.fill(255);
      if (count++) bytes.set([200, 0, 20, 121, 38, 39, 54, 55, 68, 69, 80, 181, 91, 92, 95, 199]);
      return bytes;
    }
  };
  const turn = browser.spin(0, 10, browser.fresh());
  assert.equal(count, 2);
  assert.deepEqual(Array.from(turn.grid.flat()), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7]);
  assert.equal(turn.scatters, 1);
  for (let offset = 0; offset <= 100; offset += 100) {
    const counts = Array(8).fill(0);
    for (let ticket = 0; ticket < 100; ticket++) {
      context.crypto.getRandomValues = bytes => bytes.fill(offset + ticket);
      const { grid } = browser.spin(0, 10, browser.fresh());
      counts[grid[0][0]]++;
    }
    assert.deepEqual(counts, E.railWeights);
  }
  context.crypto.getRandomValues = bytes => bytes.fill(107);
  const held = browser.settleV6(0, 10, browser.fresh(), single([5, 5, 5, 5, 5])).hold;
  assert.equal(browser.respin(held).total, 110 + 5000);
});

test('全部 32,768 种单线与散布联合概率，长期返还包含所有赠局和累积奖励', () => {
  assert.equal(E.weights.reduce((sum, weight) => sum + weight, 0), 100);
  const returns = theoretical((values, factor) => {
    assert.equal(firstLine(values)?.amount ?? 0, 2 * factor);
    const reverse = E.settle(4, 20, E.fresh(), single(values).reverse());
    assert.equal(reverse.lines.find(item => item.line === 0)?.amount ?? 0, 2 * factor);
  });
  assert.deepEqual(returns.map(value => value.toFixed(8)), [
    '0.92933161', '0.97358801', '0.97770654', '0.96550644',
    '0.98149503', '0.98343228', '0.95146770', '0.97450542'
  ]);
});

test('月下花灯从右沿实际折线识别百搭，按全盘如意结分档', () => {
  const path = blanks();
  path[4][2] = 5;
  path[3][2] = 6;
  path[2][1] = 5;
  const result = E.settle(4, 20, E.fresh(), path);
  assert.equal(result.rtl, true);
  assert.deepEqual(result.lines.find(line => line.line === 5), { line: 5, symbol: 5, count: 3, amount: 50 });
  assert.equal(result.lines.find(line => line.line === 6), undefined);
  for (const [n, factor] of [0, 0, 1, 3, 12, 12].entries()) {
    const grid = blanks();
    for (let x = 0; x < n; x++) grid[x][1] = 7;
    const phase = E.settle(4, 50, E.fresh(), grid);
    assert.equal(phase.featureCount, n);
    assert.equal(phase.bonus, factor * 50);
    assert.deepEqual(phase.featureCells, factor ? [1, 4, 7, 10, 13].slice(0, n) : []);
  }
  assert.equal(E.settle(4, 20, E.fresh(), full(7)).bonus, 240);
});

test('竹林寻宝按共列配对计奖，同列只计一次，百搭不能用于配对', () => {
  const pairs = [[0, 4, 7], [4, 4, 0], [4, 7, 1], [0, 2, 4], [5, 4, 7]];
  for (const [n, factor] of [0, 0, 1, 2, 5, 15].entries()) {
    const grid = pairs.map((column, x) => x < n ? column : [4, 6, 1]);
    const result = E.settle(5, 100, E.fresh(), grid);
    assert.equal(result.featureCount, n);
    assert.equal(result.bonus, factor * 100);
    const cells = [0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 14];
    assert.deepEqual(result.featureCells, factor ? cells.filter(index => index < 3 * n) : []);
  }
  const separated = E.settle(5, 10, E.fresh(), [[7, 6, 0], [1, 4, 2], [0, 0, 4], [2, 4, 6], [7, 1, 4]]);
  assert.equal(separated.featureCount, 2);
  assert.deepEqual(separated.featureCells, [6, 7, 8, 12, 14]);
});

test('笑佛迎福计算元宝共享边，排除斜角和跨列换行，满盘共22对', () => {
  const puzzle = cells => {
    const grid = blanks();
    for (const index of cells) grid[Math.floor(index / 3)][index % 3] = 7;
    return E.settle(6, 10, E.fresh(), grid);
  };
  assert.deepEqual(puzzle([2, 3, 7, 11]).featureCells, []);
  const square = puzzle([1, 2, 4, 5, 10]);
  assert.equal(square.featureCount, 4);
  assert.deepEqual(square.featureCells, [1, 2, 4, 5]);
  assert.equal(square.bonus, 200);
  const all = E.settle(6, 10, E.fresh(), full(7));
  assert.equal(all.featureCount, 22);
  assert.equal(all.featureCells.length, 15);
  assert.equal(all.win, 1100);
});

test('月、竹、佛旧版按对应规则复算，第五版独立计分并可再次锁格', () => {
  const grid = full(5);
  grid[4].fill(7);
  for (const id of [4, 5, 6]) {
    const legacy = E.settleLegacy(id, 20, E.fresh(), grid);
    assert.equal(legacy.ruleVersion, 2);
    assert.equal(legacy.rtl, false);
    assert.equal(legacy.win, 20 * (75 * 2 + 3));
    assert.equal(legacy.hold.id, id);
    assert.ok(E.isHold(legacy.hold));
    const resumed = E.respin(E.respin(legacy.hold, () => 99), () => 99);
    assert.equal(resumed.done, true);
    assert.equal(resumed.total, 48 + 200);
    assert.equal(E.settleV3(id, 20, E.fresh(), grid).hold, null);
    assert.equal(E.settleV4(id, 20, E.fresh(), grid).hold, null);
    const fifth = E.settleV5(id, 20, E.fresh(), grid);
    assert.equal(fifth.ruleVersion, 5);
    const current = E.settle(id, 20, E.fresh(), grid);
    assert.equal(current.ruleVersion, 9);
    assert.equal(fifth.win, current.win);
    assert.deepEqual(fifth.hold.cells, current.hold.initial);
    assert.equal(current.multiplier, 1);
    assert.deepEqual(current.hold, E.startHold(id, 20, grid));
  }
});

test('六个押分档分别核算线奖与主题奖，三款奖例的高亮格不随档位改变', () => {
  const examples = [
    [4, [[2, 3, 7], [3, 7, 4], [7, 4, 1], [1, 4, 2], [2, 4, 3]], 3, [2, 4, 6]],
    [5, [[4, 0, 2], [1, 4, 7], [2, 3, 1], [0, 1, 4], [5, 3, 2]], 2, [0, 1, 4, 5, 9, 11]],
    [6, [[1, 2, 0], [3, 7, 2], [5, 7, 7], [1, 4, 0], [2, 5, 4]], 10, [4, 7, 8]]
  ];
  for (const [id, grid, factor, cells] of examples) {
    for (const bet of E.bets) {
      const result = E.settle(id, bet, E.fresh(), grid);
      const lineWin = id === 4 ? 15 * E.lineStake(bet, 0) : 0;
      assert.equal(result.bonus, factor * bet);
      assert.equal(result.win, result.bonus + lineWin);
      assert.equal(result.cost, bet);
      assert.deepEqual(result.featureCells, cells);
    }
  }
});

test('付费周期涵盖免费与锁格，得分、回本和净赢采用同一分母', () => {
  const cases = [
    [10, 15089, 230, 230, 204], [20, 27666, 356, 245, 232],
    [50, 70962, 370, 225, 222], [100, 141246, 400, 244, 240],
    [200, 285950, 470, 269, 255], [500, 707730, 530, 261, 238]
  ];
  for (const [bet, won, hits, recovered, profits] of cases) {
    const row = simulate(0, 1000, theoretical(undefined, bet)[0], bet);
    assert.equal(row.付费局, 1000);
    assert.equal(row.免费局, 63);
    assert.equal(row.锁格次数, 22);
    assert.equal(row.重转次数, 238);
    assert.equal(row.重置次数, 54);
    assert.equal(row.总投入, 1000 * bet);
    assert.equal(row.总得分, won);
    const totals = [hits, recovered, profits];
    assert.deepEqual([row.有得分周期, row.回本周期, row.净赢周期], totals);
    assert.deepEqual([row.有得分率, row.回本率, row.净赢率], totals.map(n => (n / 10).toFixed(4) + '%'));
  }
});

const firework = (bowl, roll = 0) => ({ bowl, roll });
const withFour = () => single([7, 7, 7, 7, 0]);

test('七台普通盘四枚即送九转或二十转，以图案数计，绿灯同列仍可触发', () => {
  const grid = full(1);
  grid[0] = [7, 7, 7];
  for (const id of [0, 1, 3, 4, 5, 6, 7]) {
    for (const bet of E.bets) {
      grid[1][0] = 6;
      assert.equal(E.settle(id, bet, E.fresh(), grid).freeAdded, 0);
      grid[1][0] = 7;
      const turn = E.settle(id, bet, E.fresh(), grid);
      assert.equal(turn.gates, 2);
      assert.equal(turn.scatters, 4);
      assert.equal(turn.freeAdded, id === 0 ? 9 : 20);
      assert.equal(turn.cost, bet);
      assert.equal(E.freeBet(turn.state, id), bet);
      assert.equal(E.freeLeft(turn.state, id), E.freeCount(id));
      assert.equal(E.freeTotal(turn.state, id), 0);
      assert.equal(turn.event, null);
      if (id === 7) assert.equal(turn.bonus, bet);
    }
  }
});

test('三碗每次只加一枚，满碗再次被击中才有机会清空，另一档与其他碗不变', () => {
  for (const bet of E.bets) {
    for (let target = 0; target < 3; target++) {
      let state = E.fresh();
      state.bowls[bet] = [21, 21, 21];
      state.bowls[bet][target] = 0;
      const other = bet === 10 ? 20 : 10;
      state.bowls[other] = [1, 2, 3];
      for (let i = 0; i < E.bowlSize; i++) {
        const turn = E.settle(2, bet, state, full(7), firework(target));
        assert.equal(turn.bonus, 0);
        assert.equal(turn.freeAdded, 0);
        assert.equal(state.bowls[bet][target], i);
        assert.equal(turn.state.bowls[bet][target], i + 1);
        state = turn.state;
      }
      for (let roll = 1; roll < E.bowlOdds; roll++) {
        const miss = E.settle(2, bet, state, blanks(), firework(target, roll));
        assert.deepEqual(miss.state.bowls, state.bowls);
        assert.deepEqual(miss.state.poolCounts[2], [22, 22]);
        assert.equal(miss.freeAdded, 0);
      }
      const hit = E.settle(2, bet, state, full(7), firework(target));
      assert.equal(hit.win, 0);
      assert.equal(hit.bonus, 0);
      assert.equal(hit.freeAdded, 20);
      assert.deepEqual(hit.state.bowls[bet], [0, 1, 2].map(i => i === target ? 0 : 21));
      assert.deepEqual(hit.state.bowls[other], [1, 2, 3]);
      const free = E.settle(2, bet, hit.state, full(7), firework((target + 1) % 3));
      assert.equal(free.freeAdded, 0);
      assert.deepEqual(free.state.bowls, hit.state.bowls);
      const added = E.settle(2, bet, free.state, blanks(), firework(target));
      assert.equal(added.state.bowls[bet][target], 1);
    }
  }
});

test('八台赠局可同时保留，分台锁档、逐次累加、结束留总额，下次触发清零', () => {
  let state = E.fresh();
  const machines = Array.from({ length: 8 }, (_, id) => id);
  const bet = id => E.bets[id % E.bets.length];
  state.bowls[bet(2)][0] = E.bowlSize;
  for (const id of machines) {
    const paid = E.settle(id, bet(id), state, withFour(), id === 2 ? firework(0) : null);
    assert.equal(paid.freeAdded, id === 0 ? 9 : 20);
    state = paid.state;
    assert.throws(() => E.settle(id, bet(id + 1), state, blanks()), /档位/);
  }
  const grid = full(5);
  grid[0].fill(7);
  grid[1][0] = 7;
  const totals = Array(8).fill(0);
  for (let round = 1; round <= 20; round++) {
    for (const id of machines) {
      const count = E.freeCount(id);
      if (round > count) continue;
      const event = id === 2 ? firework(0) : id === 3 || id === 4 ? { reveal: 1 } : null;
      const turn = E.settle(id, bet(id), state, grid, event);
      assert.equal(turn.cost, 0);
      assert.equal(turn.freeAdded, 0);
      assert.equal(turn.hold, null);
      assert.equal(turn.multiplier, id === 3 ? 4 : 2);
      assert.equal(E.freeLeft(state, id), count + 1 - round);
      assert.equal(E.freeTotal(state, id), totals[id]);
      totals[id] += turn.win;
      state = JSON.parse(JSON.stringify(turn.state));
      assert.ok(E.isState(state));
      assert.equal(E.freeLeft(state, id), count - round);
      assert.equal(E.freeBet(state, id), round === count ? 0 : bet(id));
      assert.equal(E.freeTotal(state, id), totals[id]);
    }
  }
  assert.equal(state.extraFree, undefined);
  assert.equal(state.bowls[bet(2)][0], 20);
  assert.equal(E.settle(1, 10, state, blanks()).cost, 10);
  const reset = E.settle(1, 20, state, withFour());
  assert.equal(E.freeTotal(reset.state, 1), 0);
  assert.equal(E.freeTotal(reset.state, 7), totals[7]);
});

test('三碗事件须能无随机源复算，非法事件与跨机台误用拒绝结算', () => {
  for (const invalid of [undefined, null, {}, firework(-1), firework(3), firework('1'),
    firework(1.1), firework(1, -1), firework(0, 200), firework(0, 0.5)]) {
    assert.throws(() => E.settle(2, 20, E.fresh(), blanks(), invalid), /事件/);
  }
  assert.throws(() => E.settle(4, 20, E.fresh(), blanks(), firework(1)), /事件/);
  const original = firework(2, 199);
  const state = E.fresh();
  const turn = E.settle(2, 20, state, blanks(), original);
  original.bowl = 1;
  assert.deepEqual(turn.event, firework(2, 199));
  assert.deepEqual(E.settle(2, 20, state, blanks(), turn.event), turn);
});

test('不同票表与烟花目标独立拒绝尾段，满碗判定也拒绝 200 以上字节', () => {
  const crypto = {};
  const context = { crypto };
  runInNewContext(readFileSync(path, 'utf8'), context);
  const browser = context.SlotEngine;
  const paid = E.fresh();
  const free = E.settle(1, 50, paid, withFour()).state;
  for (const [state, weights] of [[paid, E.weights], [free, E.freeWeights]]) {
    const counts = Array(8).fill(0);
    for (let i = 0; i < 100; i++) {
      crypto.getRandomValues = bytes => bytes.fill(i);
      const turn = browser.spin(1, 50, state);
      counts[turn.grid[0][0]]++;
    }
    assert.deepEqual(counts, weights);
  }
  const selected = [0, 0, 0];
  for (let i = 0; i < 255; i++) {
    crypto.getRandomValues = bytes => {
      bytes.fill(0);
      bytes.set([255, i, 200, 255, 199], 15);
    };
    const { event } = browser.spin(2, 20, paid);
    assert.equal(event.roll, 199);
    selected[event.bowl]++;
  }
  assert.deepEqual(selected, [85, 85, 85]);
});

test('新存档拒绝损坏的免费次数、档位和累计分，旧版不读取新版扩充字段', () => {
  const state = E.settle(1, 10, E.fresh(), withFour()).state;
  assert.equal(E.isState(state), true);
  for (const extraFree of [[], Array(8), state.extraFree.map(() => ({})),
    [null, { free: 21, freeBet: 10 }, ...Array(6).fill(null)],
    [null, { free: 1, freeBet: 25 }, ...Array(6).fill(null)]]) {
    assert.equal(E.isState({ ...state, extraFree }), false);
  }
  for (const freeTotals of [[], Array(8), Array(8).fill(-1), Array(8).fill(0.5)]) {
    assert.equal(E.isState({ ...state, freeTotals }), false);
  }
  assert.throws(() => E.settleV3(1, 10, state, blanks()), /进度/);
  assert.throws(() => E.settleLegacy(0, 10, { ...E.fresh(), free: 6, freeBet: 10 }, blanks()), /进度/);
  const old = E.settleV3(0, 10, E.fresh(), single([7, 7, 7, 0, 0]));
  const continued = E.settle(0, 10, old.state, full(5));
  assert.equal(continued.cost, 0);
  assert.equal(continued.state.free, 4);
  assert.equal(E.freeTotal(continued.state, 0), 5000);
});

test('八台抽样免费转大奖率高于付费转，完整周期总得分含赠局', () => {
  for (const [id, expected] of theoretical().entries()) {
    const row = simulate(id, 20000, expected);
    assert.equal(row.免费局, row.赠局触发 * E.freeCount(id));
    assert.ok(row.免费局 > 0 && row.免费得分 > 0);
    assert.ok(row.免费大奖 / row.免费局 > row.付费大奖 / row.付费局);
    assert.ok(row.总得分 >= row.免费得分);
    assert.equal(row.总投入, 400000);
    assert.ok(expected >= 0.90 && expected < 0.99);
  }
});

test('第四版历史按二十转复算，余次与已累计积分可在第六版继续', () => {
  const oldRail = E.settleV4(0, 50, E.fresh(), withFour());
  assert.equal(oldRail.freeAdded, 20);
  const rail = E.settleV6(0, 50, oldRail.state, full(5));
  assert.equal(rail.cost, 0);
  assert.equal(E.freeLeft(rail.state, 0), 19);
  assert.equal(E.freeTotal(rail.state, 0), 25000);
  for (const id of [3, 4, 5, 6]) {
    const old = E.settleV4(id, 10, rail.state, withFour());
    const result = E.settleV4(id, 10, old.state, full(1));
    assert.equal(result.freeAdded, 0);
    assert.equal(E.freeTotal(result.state, id), 1000);
    const current = E.settle(id, 10, result.state, full(5), id < 5 ? { reveal: 3 } : null);
    assert.equal(E.freeLeft(current.state, id), 18);
    assert.equal(E.freeTotal(current.state, id), 6000);
    assert.equal(E.freeTotal(current.state, 0), 25000);
  }
});

test('秦皇与花灯同转神秘格统一揭晓，保留原始盘面，按揭晓盘计算左右线奖', () => {
  for (const id of [3, 4]) {
    const paid = E.settle(id, 20, E.fresh(), withFour());
    for (let reveal = 1; reveal <= 5; reveal++) {
      const original = full(7);
      for (const x of [0, 1, 2]) original[id === 4 ? 4 - x : x][1] = 0;
      original[2][2] = 0;
      const saved = structuredClone(original);
      const result = E.settle(id, 20, paid.state, original, { reveal });
      assert.deepEqual(saved, original);
      assert.deepEqual(result.rawGrid, original);
      assert.deepEqual(result.mysteryCells, id === 4 ? [7, 8, 10, 13] : [1, 4, 7, 8]);
      assert.equal(result.mysterySymbol, reveal);
      assert.equal(result.lines.length, 1);
      assert.equal(result.lines[0].amount, E.pays[reveal][0] * 2 * (id === 3 ? 4 : 2));
      assert.equal(result.lines[0].symbol, reveal);
      assert.equal(result.hold, null);
      assert.equal(result.freeAdded, 0);
      assert.deepEqual(E.settle(id, 20, paid.state, saved, result.event), result);
    }
    for (const event of [null, {}, { reveal: -1 }, { reveal: 6 }, { reveal: '1' }, { reveal: 1.5 }]) {
      assert.throws(() => E.settle(id, 20, paid.state, full(0), event), /神秘格/);
    }
    const none = E.settle(id, 20, paid.state, full(7), { reveal: 1 });
    assert.equal(none.mysterySymbol, null);
    assert.deepEqual(none.mysteryCells, []);
  }
});

test('八台普通与免费各百张原始票，竹林与笑佛移除低阶图案，金矿百搭增至两成', () => {
  const crypto = {};
  const context = { crypto };
  runInNewContext(readFileSync(path, 'utf8'), context);
  const browser = context.SlotEngine;
  for (let id = 0; id < 8; id++) {
    const state = E.fresh();
    if (id === 2) state.bowls[20][0] = E.bowlSize;
    const free = E.settle(id, 20, state, withFour(), id === 2 ? firework(0) : null).state;
    for (const active of [false, true]) {
      const counts = Array(8).fill(0);
      for (let ticket = 0; ticket < 100; ticket++) {
        crypto.getRandomValues = bytes => {
          bytes.fill(ticket);
          bytes.set([255, ticket], 15);
        };
        const turn = browser.spin(id, 20, active ? free : state);
        counts[turn.rawGrid[0][0]]++;
        if (active && (id === 3 || id === 4)) assert.equal(turn.event.reveal, ticket % 5 + 1);
      }
      assert.deepEqual(counts, E.weightsFor(id, active));
      if (active) assert.equal(counts[6], id === 0 ? 20 : 12);
      if (active && (id === 5 || id === 6)) {
        assert.equal(counts[1], 0);
        assert.throws(() => E.settle(id, 20, free, full(1)), /移除/);
      }
    }
  }
});

test('红绿紫碗各自保留整轮倍数次序，二十转合计四十倍，旧档无颜色仍按双倍', () => {
  for (const color of [0, 1, 2]) {
    const start = E.fresh();
    start.bowls[20][color] = E.bowlSize;
    const paid = E.settle(2, 20, start, full(0), firework(color));
    assert.equal(paid.win, 800);
    assert.equal(E.freeFactor(start, 2), 1);
    let state = paid.state;
    let sum = 0;
    for (let round = 1; round <= 20; round++) {
      const expected = color === 0 ? 2 : color === 1 ? (round <= 10 ? 1 : 3) : (round % 2 ? 3 : 1);
      assert.equal(E.bowlMode(state), color);
      assert.equal(E.freeFactor(state, 2), expected);
      const paidElsewhere = E.settle(1, 50, state, blanks());
      const turn = E.settle(2, 20, paidElsewhere.state, full(0), firework((color + 1) % 3));
      assert.equal(turn.cost, 0);
      assert.equal(turn.multiplier, expected);
      assert.equal(turn.win, expected * 800);
      sum += expected;
      state = JSON.parse(JSON.stringify(turn.state));
    }
    assert.equal(sum, 40);
    assert.equal(E.freeTotal(state, 2), 32000);
    assert.equal(E.freeFactor(state, 2), 1);
    assert.equal(state.extraFree, undefined);
    const old = E.settleV4(2, 20, start, full(0), firework(color));
    assert.equal(old.state.extraFree[2].bowl, undefined);
    const continued = E.settle(2, 20, old.state, full(0), firework(1));
    assert.equal(continued.multiplier, 2);
    assert.equal(E.bowlMode(continued.state), 0);
    for (const invalid of [3, -1, 1.5, '1', null]) {
      paid.state.extraFree[2].bowl = invalid;
      assert.equal(E.isState(paid.state), false);
    }
  }
});

test('第六版八台六档重转五次，未满只合计，满盘立即追加最高奖', () => {
  for (let id = 0; id < 8; id++) {
    for (const bet of E.bets) {
      const unit = bet / 10;
      const grid = [[5, 5, 5], [1, 2, 3], [2, 3, 4], [3, 4, 0], [5, 1, 5]];
      const start = oldHold(id, bet, grid);
      for (let count = 5; count <= 15; count++) {
        let extra = count - 5;
        let index = 0;
        let held = E.respin(start, () => {
          const cell = index++;
          if (grid[Math.floor(cell / 3)][cell % 3] === 5) return 99;
          return extra-- > 0 ? 0 : 99;
        });
        assert.equal(index, 15);
        while (!held.done) held = E.respin(JSON.parse(JSON.stringify(held)), () => 99);
        assert.equal(held.round, count === 15 ? 1 : 5);
        assert.equal(held.tier, count === 15 ? 'GRAND' : '');
        assert.equal(held.jackpot, count === 15 ? 500 * bet : 0);
        assert.equal(held.total, (10 + 3 * (count - 5)) * unit + held.jackpot);
        assert.deepEqual(held.initial, start.cells);
        assert.ok(E.isHold(held));
        assert.throws(() => E.respin(held), /结束/);
      }
    }
  }
});

test('第六版逐格枚举百张票，原格叠加和新落金币互斥，下一轮才可再加', () => {
  const start = oldHold(7, 50, single([5, 5, 5, 5, 5]));
  const added = new Map();
  const stacked = new Map();
  for (let value = 0; value < 100; value++) {
    const result = E.respin(start, () => value);
    const drop = result.cells[0][0];
    const gain = result.cells[0][1] - start.cells[0][1];
    added.set(drop, (added.get(drop) ?? 0) + 1);
    stacked.set(gain, (stacked.get(gain) ?? 0) + 1);
    assert.ok(E.isHold(result));
  }
  assert.deepEqual([...added], [[15, 4], [30, 3], [50, 1], [0, 92]]);
  assert.deepEqual([...stacked], [[5, 5], [0, 95]]);
  let hold = start;
  for (let round = 1; round <= 5; round++) {
    let index = 0;
    hold = E.respin(hold, () => index++ < 2 ? 0 : 99);
    assert.deepEqual(hold.cells[0], [(round + 2) * 5, (round + 2) * 5, 0]);
    assert.equal(hold.initial[0][0], 0);
    assert.equal(hold.initial[0][1], 10);
    assert.ok(E.isHold(hold));
  }
  assert.equal(hold.total, 110);
  assert.equal(start.total, 50);
});

test('第六版拒绝非法初盘、错误版本、不可达叠加与异常满盘', () => {
  const start = oldHold(1, 20, single([5, 5, 5, 5, 5]));
  const first = E.respin(start, () => 99);
  for (const changes of [
    { version: 5 }, { version: undefined }, { id: 8 }, { bet: 99 },
    { initial: null }, { initial: Array(5) }, { initial: full(0) },
    { round: 6 }, { round: 1.5 }, { misses: 1 }, { done: true },
    { cells: full(6), total: 90 }, { tier: undefined }, { jackpot: undefined }
  ]) assert.equal(E.isHold({ ...first, ...changes }), false);
  for (const [row, value] of [[0, 8], [0, 5], [0, -2], [1, 0], [1, 8], [1, 7]]) {
    const bad = structuredClone(first);
    bad.total += value - bad.cells[0][row];
    bad.cells[0][row] = value;
    assert.equal(E.isHold(bad), false);
  }
  const fullStart = oldHold(3, 20, full(5));
  assert.equal(E.isHold({ ...fullStart, round: 1 }), false);
  const fullAfter = E.respin(start, () => 0);
  const cells = fullAfter.cells.map(col => col.map(value => value + 2));
  assert.equal(E.isHold({ ...fullAfter, round: 2, cells, total: fullAfter.total + 30 }), false);
  for (const n of [-1, 0.5, 100, undefined]) assert.throws(() => E.respin(start, () => n), /抽样/);
});

test('第五版免费盘按原事件复算，赠局与烟花结果在第六版保持一致', () => {
  for (let id = 0; id < 8; id++) {
    const state = E.fresh();
    state.bowls[20][2] = E.bowlSize;
    const event = id === 2 ? firework(2) : null;
    const paid = E.settleV5(id, 20, state, withFour(), event);
    const oldEvent = id === 3 || id === 4 ? { reveal: 5 } : event;
    const old = E.settleV5(id, 20, paid.state, full(0), oldEvent);
    const next = E.settleV6(id, 20, paid.state, full(0), oldEvent);
    assert.deepEqual(next, { ...old, ruleVersion: 6 });
  }
});

test('第八版起按倒计时内首次占新格的概率独立复核格内金额与两级累积奖', () => {
  for (const [id, rounds, tickets] of [[0,5,320],[1,8,200],[2,20,80],[3,3,533]]) {
    assert.equal(E.respinCount(id),rounds);
    assert.equal(E.dropTickets(id),tickets);
    verifyReturn(id,rounds,tickets);
  }
});

function verifyReturn(id, rounds, tickets) {
  function choose(n,k) {
    let count = 1;
    for (let j = 1; j <= k; j++) count *= (n - j + 1) / j;
    return count;
  }
  const expected = [5000], grands = [1], majors = [0];
  for (let empty = 1; empty <= 10; empty++) {
    // 各个落点互斥。整段倒计时内首次占到新格，必然只减少一个空位。
    const drop = empty * tickets / 10000;
    const chance = 1 - (1 - drop) ** rounds;
    const duration = chance / drop;
    const avg = (956 + (tickets - 80) * 6) / tickets;
    expected[empty] = (15 - empty) * 0.005 * duration + chance * (avg + expected[empty-1]);
    grands[empty] = chance * grands[empty-1];
    majors[empty] = chance * (1 - (1 - 1 / tickets) * (1 - majors[empty-1]));
  }
  for (const p of [0, 0.08, 0.10, 0.11, 1]) {
    let base = 0, major = 0, grand = 0;
    for (let k = 5; k <= 15; k++) {
      const mass = choose(15,k) * p ** k * (1 - p) ** (15-k);
      base += mass * (2*k + expected[15-k]) / 10;
      major += mass * majors[15-k];
      grand += mass * grands[15-k];
    }
    const result = holdStats(id, 20, p);
    assert.ok(Math.abs(base-result.base) < 1e-12);
    assert.ok(Math.abs(major-result.major) < 1e-12);
    assert.ok(Math.abs(grand-result.grand) < 1e-12);
    // 在固定 20 分下，额外 1 分分别需要自上次命中起至少 5 或 10 局。
    let total = base;
    for (const [rate,step] of [[grand,5],[major,10]]) {
      for (let n = step; n <= 1000; n += step) total += rate * (1-rate) ** (n-1) / 20;
    }
    assert.ok(Math.abs(total-result.total) < 1e-12);
  }
}

const fiveCoins = () => single([5, 5, 5, 5, 5]);
const spinAt = (hold, index, offset) => E.respin(hold, () => index * E.dropTickets(hold.id) + offset);

test('八台六档倒计时分别计算，末次新增重置，叠加不重置，奖额结算一次', () => {
  for (let id = 0; id < 8; id++) {
    for (const bet of E.bets) {
      let h = E.startHold(id, bet, fiveCoins());
      const unit = bet / 10;
      const turns = [5,8,20,3,3,3,3,8][id];
      assert.equal(h.left, turns);
      for (let i = 1; i < turns; i++) {
        h = E.respin(h, () => 9999);
        assert.equal(h.left, turns - i);
        assert.equal(h.done, false);
      }
      const last = spinAt(h, 1, 49);
      assert.equal(last.done, true);
      assert.equal(last.left, 0);
      assert.equal(last.total, 11 * unit);
      assert.throws(() => E.respin(last), /结束/);
      h = spinAt(h, 0, 75);
      assert.equal(h.cells[0][0], 10 * unit);
      assert.equal(h.left, turns);
      assert.equal(h.round, turns);
      assert.equal(h.done, false);
      while (!h.done) h = spinAt(h, 0, 0);
      assert.equal(h.round, 2 * turns);
      assert.equal(h.total, (20 + turns) * unit);
      assert.ok(E.isHold(JSON.parse(JSON.stringify(h))));
    }
  }
});

test('八台各穷举一万张票，每转只抽一次，空转、新增和复加互斥', () => {
  for (const [id, width] of [320,200,80,533,533,533,533,200].entries()) {
    const start = E.startHold(id, 20, fiveCoins());
    const counts = Array.from({ length: 15 }, () => ({}));
    let misses = 0;
    for (let ticket = 0; ticket < 10000; ticket++) {
      let calls = 0;
      const result = E.respin(start, size => {
        assert.equal(size, 10000);
        calls++;
        return ticket;
      });
      assert.equal(calls, 1);
      assert.deepEqual(result.events, [ticket]);
      const cells = result.cells.flat();
      const changes = cells.flatMap((value,i) => value === (i % 3 === 1 ? 4 : 0) ? [] : [i]);
      if (!changes.length) {
        assert.equal(result.total, 20);
        assert.equal(result.left, start.left - 1);
        misses++;
      } else {
        const index = Math.floor(ticket / width);
        assert.deepEqual(changes, [index]);
        const value = cells[index];
        const occupied = index % 3 === 1;
        assert.equal(result.left, occupied ? start.left - 1 : start.left);
        assert.equal(result.total, 20 + value - (occupied ? 4 : 0));
        counts[index][value] = (counts[index][value] ?? 0) + 1;
      }
      assert.ok(E.isHold(result));
    }
    assert.equal(misses, 10000 - 10 * width - 5 * 50);
    for (const [index, count] of counts.entries()) {
      assert.deepEqual(count, index % 3 === 1 ? {6:50} : {6:52,12:width-60,20:4,40:2,200:1,1000:1});
    }
    assert.deepEqual(start.events, []);
    assert.deepEqual(start.cells, start.initial);
  }
});

test('万分票拒绝非法输入与双字节尾段，抽中第一格后不再取后续字节', () => {
  const start = E.startHold(2, 20, fiveCoins());
  for (const invalid of [-1,10000,NaN,'0',1.2]) assert.throws(() => E.respin(start, () => invalid), /抽样/);
  const context = {crypto: {getRandomValues(bytes) {
    bytes.fill(99);
    bytes.set([255,255,234,96,0,79,0,49,39,94]);
  }}};
  runInNewContext(readFileSync(path, 'utf8'), context);
  const sampled = context.SlotEngine.respin(start);
  assert.deepEqual(Array.from(sampled.cells[0]), [1000,4,0]);
  assert.deepEqual(Array.from(sampled.events), [79]);
});

test('两级按机计数，换档重算，命中只清对应奖池，后续重转再中大奖只拿基础值', () => {
  let state = E.fresh();
  for (let i = 0; i < 1200; i++) state = E.settle(3, 20, state, blanks()).state;
  assert.deepEqual(state.poolCounts[3],[1000,1000]);
  assert.deepEqual(E.pools(state,3,20), {GRAND:10200, MAJOR:1100, MINOR:200, MINI:40});
  assert.deepEqual(E.pools(state,3,50), {GRAND:25500, MAJOR:2750, MINOR:500, MINI:100});
  assert.deepEqual(E.pools(state,0,20), {GRAND:10000, MAJOR:1000, MINOR:200, MINI:40});
  const row = E.settle(3, 20, state, fiveCoins());
  let next = row.hold;
  for (const [index, offset] of [[0,79],[2,79],[3,78],[5,77]]) {
    next = spinAt(next, index, offset);
    E.applyHold(row.state, next);
    assert.deepEqual(row.state.poolCounts[3], [1000,0]);
  }
  assert.deepEqual(next.cells.slice(0,2), [[1100,4,1000],[200,4,40]]);
  assert.deepEqual(next.bonuses.slice(0,2), [['MAJOR','','MAJOR'],['MINOR','','MINI']]);
  assert.equal(next.total, 2360);
  let final = next;
  for (const pos of [6,8,9,11,12,14]) {
    assert.equal(final.done, false);
    assert.equal(final.jackpot, 0);
    final = spinAt(final, pos, 79);
  }
  assert.equal(final.round, 10);
  assert.equal(final.done, true);
  assert.equal(final.jackpot, 10200);
  E.applyHold(row.state, final);
  assert.equal(final.total, 2360 + 6000 + 10200);
  assert.deepEqual(row.state.poolCounts[3], [0,0]);
  assert.deepEqual(state.poolCounts[3], [1000,1000]);
  const fullStart = E.settle(3,20,state,full(5));
  assert.equal(fullStart.hold.left, 0);
  assert.equal(fullStart.hold.total, 10260);
  assert.deepEqual(fullStart.state.poolCounts[3],[0,1000]);
  const award = E.settle(0,50,state,withFour());
  const free = E.settle(0,50,award.state,full(5));
  assert.deepEqual(free.state.poolCounts,award.state.poolCounts);
  assert.deepEqual(free.state.poolCounts[0], [1,1]);
});

test('拒绝损坏的倒计时、落币轮次、累计值、跨版冒用和奖池计数', () => {
  let h = E.startHold(2,20,fiveCoins());
  for (const pos of [0,2,3,5,6,8,9,11,12,14]) {
    for (let i=0; i<19; i++) h = E.respin(h, () => 9999);
    h = spinAt(h, pos, 77);
  }
  assert.equal(h.round, 200);
  assert.equal(h.done, true);
  assert.ok(E.isHold(h));
  for (const changes of [{version:6}, {left:20}, {round:201}, {total:0}, {drops:[]}, {bonuses:full('MAJOR')},
    {initial:full(4)}, {cells:full(1000)}, {pools:null}, {jackpot:0}]) {
    assert.equal(E.isHold({...h,...changes}),false);
  }
  const wrong = structuredClone(h);
  wrong.drops[0][0] = 21;
  assert.equal(E.isHold(wrong),false);
  for (const bad of [null, Array(8), [[1,1]], Array(8).fill([1,1001]),Array(8).fill([null,1])]) {
    assert.equal(E.isState({...E.fresh(),poolCounts:bad}),false);
  }
  const before = E.settleV6(2,20,E.fresh(),blanks(),firework(1)).state;
  const upgraded = E.settle(2,20,before,blanks(),firework(0)).state;
  assert.deepEqual(upgraded.bowls[20], [1,1,0]);
  assert.deepEqual(upgraded.poolCounts[2],[1,1]);
  assert.equal(E.isState(upgraded,6),false);
});

test('第八版起逐票复算存档，拒绝同一转两次新增、两次叠加或两者同时发生', () => {
  const start = E.startHold(0, 20, fiveCoins());
  const newSpot = spinAt(start, 0, 0);
  const stacked = spinAt(start, 1, 0);
  for (const events of [undefined, [], [0,0], Array(1), [null], [-1], [1.5], [10000], [9999]]) {
    assert.equal(E.isHold({ ...newSpot, events }), false);
  }
  // 篡改者同时改写格内数字和合计，仍须按该次抽样拒绝不可能的盘面。
  for (const [hold, pos, delta] of [[newSpot,2,6], [stacked,4,2], [newSpot,1,2]]) {
    const copy = structuredClone(hold);
    const x = Math.floor(pos / 3), y = pos % 3;
    if (!copy.cells[x][y]) copy.drops[x][y] = 1;
    copy.cells[x][y] += delta;
    copy.total += delta;
    assert.equal(E.isHold(copy), false);
  }
  let h = newSpot;
  for (let i = 0; i < 2; i++) h = spinAt(JSON.parse(JSON.stringify(h)), 0, 0);
  assert.deepEqual(h.events, [0,0,0]);
  assert.equal(h.cells[0][0], 10);
  assert.equal(h.total, 30);
  assert.equal(h.left, 3);
  assert.ok(E.isHold(h));
  assert.equal(E.isHold({...h, events:[0,0,9999]}), false);
});

test('第七版同转多格的历史仍可读，恢复后每次重转最多改变一格', () => {
  const previous = E.settleV7(0, 20, E.fresh(), fiveCoins());
  assert.equal(previous.ruleVersion, 7);
  const old = previous.hold;
  assert.equal(old.version, 7);
  assert.equal(old.events, undefined);
  old.round = 1;
  old.cells[0] = [6,6,12];
  old.drops[0] = [1,0,1];
  old.total = 40;
  assert.ok(E.isHold(old));
  assert.equal(E.isHold({...old, version:8, events:[0]}), false);
  const next = spinAt(JSON.parse(JSON.stringify(old)), 2, 49);
  assert.equal(next.version, 7);
  assert.equal(next.total, 42);
  assert.equal(next.left, 4);
  assert.deepEqual(next.cells[0], [6,6,14]);
  assert.deepEqual(next.cells.slice(1), old.cells.slice(1));
  assert.ok(E.isHold(next));
  const landed = spinAt(next, 3, 78);
  assert.equal(landed.left, 5);
  assert.equal(landed.total, 242);
  assert.equal(landed.bonuses[1][0], 'MINOR');
  assert.ok(E.isHold(landed));
});

test('第二至六版恢复旧局时只保留一个落点，不能因多个候选提前判满', () => {
  for (const settle of [E.settleLegacy, E.settleV3, E.settleV4, E.settleV5, E.settleV6]) {
    const start = settle(0, 20, E.fresh(), fiveCoins()).hold;
    const missed = E.respinLegacySingle(start, () => 99);
    assert.deepEqual(missed.cells, start.cells);
    assert.equal(missed.round, 1);
    const hit = E.respinLegacySingle(missed, () => 0);
    assert.equal(hit.round, 2);
    assert.equal(hit.done, false);
    assert.equal(hit.total, 26);
    assert.equal(hit.jackpot, 0);
    assert.deepEqual(hit.cells[0], [6,4,0]);
    assert.deepEqual(hit.cells.slice(1), start.cells.slice(1));
    assert.ok(E.isHold(hit));
  }
  const stacked = E.respinLegacySingle(oldHold(0,20,fiveCoins()), () => 1);
  assert.equal(stacked.total, 22);
  assert.deepEqual(stacked.cells[0], [0,6,0]);
  assert.ok(E.isHold(stacked));
});

const betsAndStakes = [
  [10, 5, 2, 0], [20, 10, 2, 0], [50, 12, 4, 2],
  [100, 15, 6, 10], [200, 20, 10, 0], [500, 25, 20, 0]
];

test('六档依次启用 5 至 25 线，余分按线号分配，锁格单位独立于线数', () => {
  assert.deepEqual(E.bets, betsAndStakes.map(([bet]) => bet));
  for (const [bet, count, base, extra] of betsAndStakes) {
    assert.equal(E.lineCount(bet), count);
    const stakes = E.lines.map((_, i) => E.lineStake(bet, i));
    assert.equal(stakes.reduce((a,b) => a + b, 0), bet);
    for (const [i, stake] of stakes.entries()) {
      assert.equal(stake, i < extra ? base + 1 : i < count ? base : 0);
    }
    assert.equal(E.holdUnit(bet), bet / 10);
  }
  assert.throws(() => E.lineCount(0), /档位/);
  for (const i of [-1, 1.5, '0', 25]) assert.equal(E.lineStake(500, i), 0);
});

test('金矿截图的蓝钻与双镐分别按第八、九版复算，交叉线计各自赢分', () => {
  const gems = [[1,0,4],[5,1,0],[2,1,0],[6,1,4],[5,5,1]];
  const picks = [[6,0,1],[5,3,5],[3,3,1],[3,5,0],[1,4,0]];
  assert.equal(E.settleV8(0, 500, E.fresh(), gems).win, 250);
  assert.equal(E.settleV8(0, 500, E.fresh(), picks).win, 600);
  const diamond = E.settle(0, 500, E.fresh(), gems);
  assert.deepEqual(diamond.lines, [
    {line:8, symbol:0, count:3, amount:100},
    {line:10, symbol:1, count:5, amount:1000},
    {line:11, symbol:1, count:4, amount:300}
  ]);
  assert.equal(diamond.win, 1400);
  assert.equal(diamond.hold, null);
  const tools = E.settle(0, 500, E.fresh(), picks);
  assert.deepEqual(tools.lines, [
    {line:9, symbol:3, count:3, amount:240},
    {line:10, symbol:3, count:3, amount:240},
    {line:11, symbol:3, count:4, amount:800}
  ]);
  assert.equal(tools.win, 1280);
  assert.equal(tools.hold, null);
  assert.equal(E.settle(0, 10, E.fresh(), gems).win, 0);
  assert.equal(E.settle(0, 20, E.fresh(), gems).win, 10);
  assert.equal(E.settle(0, 50, E.fresh(), gems).win, 280);
});

test('八台六档逐线试三至五连，百搭补起点、主题图案截断、未启用线路不得分', () => {
  for (let id = 0; id < 8; id++) {
    const order = id === 4 ? [4,3,2,1,0] : [0,1,2,3,4];
    for (const [bet, active, base, extra] of betsAndStakes) {
      for (const [line, rows] of E.lines.entries()) {
        const grid = full(7);
        for (const [step, x] of order.entries()) {
          grid[x][rows[x]] = step === 0 ? 6 : 3;
          const turn = E.settle(id, bet, E.fresh(), grid, id === 2 ? firework(1) : null);
          const factor = id === 3 ? 2 : 1;
          assert.equal(turn.multiplier, factor);
          const award = turn.lines.find(a => a.line === line);
          if (step < 2 || line >= active) {
            assert.equal(award, undefined);
          } else {
            const amount = (base + Number(line < extra)) * [12,40,120][step - 2] * factor;
            assert.deepEqual(award, {line, symbol:3, count:step+1, amount});
          }
          assert.ok(turn.lines.every(a => a.line < active));
          assert.equal(turn.win, turn.lines.reduce((sum,a) => sum + a.amount, turn.bonus));
        }
      }
    }
  }
});

test('八台六档同时触发锁格与赠局，初始、复加、末次恢复、填满、免费盘各算一次', () => {
  for (let id = 0; id < 8; id++) {
    for (const [bet, active] of betsAndStakes) {
      const state = E.fresh();
      state.bowls[bet][0] = 21;
      const event = id === 2 ? firework(0) : null;
      const grid = full(5);
      grid[0] = [7,7,7];
      grid[1][0] = 7;
      const paid = E.settle(id, bet, state, grid, event);
      assert.equal(paid.freeAdded, id === 0 ? 9 : 20);
      assert.equal(paid.cost, bet);
      const unit = bet / 10;
      let h = paid.hold;
      assert.equal(h.version, 9);
      assert.equal(h.total, 11 * 2 * unit);
      h = spinAt(h, 4, 0);
      assert.equal(h.total, 23 * unit);
      while (h.left > 1) h = E.respin(h, () => 9999);
      h = spinAt(h, 0, 0);
      assert.equal(h.left, E.respinCount(id));
      for (const cell of [1, 2, 3]) h = spinAt(h, cell, 0);
      assert.equal(h.done, true);
      assert.ok(E.isHold(h));
      assert.equal(h.jackpot, 500 * bet + Math.floor(bet / 100));
      assert.equal(h.total, 35 * unit + h.jackpot);
      E.applyHold(paid.state, h);
      assert.deepEqual(paid.state.poolCounts[id], [0,1]);
      assert.equal(E.freeLeft(paid.state, id), paid.freeAdded);
      const reveal = id === 3 || id === 4 ? {reveal:5} : event;
      assert.equal(E.startHold(id, bet, full(5), paid.state), null);
      assert.throws(() => E.startHold(id, bet === 10 ? 20 : 10, full(5), paid.state), /档位/);
      assert.throws(() => E.startHold(id, bet, full(5), {}), /进度/);
      const gift = E.settle(id, bet, paid.state, full(5), reveal);
      assert.equal(gift.cost, 0);
      assert.equal(gift.hold, null);
      assert.equal(gift.lines.length, active);
      assert.equal(gift.win, bet * 250 * 2);
      assert.equal(E.freeTotal(gift.state, id), gift.win);
      assert.equal(E.freeLeft(gift.state, id), paid.freeAdded - 1);
      assert.deepEqual(gift.state.poolCounts[id], [0,1]);
    }
  }
});

test('第八版旧局每档十线，存档续转沿用旧版，下一局才按第九版开线', () => {
  for (let id = 0; id < 8; id++) {
    for (const [bet, active] of betsAndStakes) {
      const event = id === 2 ? firework(1) : null;
      const old = E.settleV8(id, bet, E.fresh(), full(3), event);
      assert.equal(old.ruleVersion, 8);
      assert.equal(old.lines.length, 10);
      assert.ok(old.lines.every(a => a.amount === bet / 10 * 120));
      const row = E.settleV8(id, bet, old.state, fiveCoins(), event);
      const saved = JSON.parse(JSON.stringify(spinAt(row.hold, 0, 0)));
      assert.ok(E.isHold(saved));
      let resumed = saved;
      while (!resumed.done) resumed = E.respin(resumed, () => 9999);
      assert.equal(resumed.version, 8);
      assert.equal(resumed.total, 13 * bet / 10);
      assert.ok(E.isHold(resumed));
      const next = E.settle(id, bet, row.state, full(3), event);
      assert.equal(next.ruleVersion, 9);
      assert.equal(next.lines.length, active);
      assert.equal(next.win, old.win);
    }
  }
});

const F = require(path.replace('Engine.js','Features.js'));
const misses = n => Array(n).fill(999);
const redTickets = values => values.flatMap(v => [0,v-1]);
const ordinary = n => Array.from({length:n},(_,i)=>[300,i%6]).flat();
const startJade = () => F.play(10,100,E.fresh(),[0,...redTickets([1,1,1,1,1,5]),...ordinary(9)]);

test('玉盘同转先算黄盘，绿盘逐个取含前一绿盘的新合计，结算只入账一次', () => {
  const first = startJade();
  assert.equal(first.feature.base,100);
  assert.equal(first.cost,100);
  assert.equal(first.bonus,0);
  const next = F.play(10,100,first.state,[50,1,50,...misses(6)]);
  assert.deepEqual(next.gains.map(g=>g.value),[100,200,400]);
  assert.equal(F.sum(next.cells),800);
  assert.equal(next.feature.left,5);
  assert.equal(next.cost,0);
  let result = next;
  for (let n=4;n>=0;n--) {
    assert.equal(result.win,0);
    result = F.play(10,100,result.state,misses(6));
    assert.equal(result.feature.left,n);
  }
  assert.equal(result.win,800);
  assert.equal(F.feature(result.state,10),null);
});

test('玉盘加一次不占格，十二轮后停止加次，满格立即结算特奖', () => {
  const first = startJade().feature;
  const extras = Array(6).fill(null).concat('extra');
  for (const turn of [11,12]) {
    const result = F.topUp({...first,turn},extras);
    assert.equal(F.count(result.cells),6);
    assert.equal(result.left,turn===11 ? 6 : 5);
  }
  const result = F.play(10,100,startJade().state,Array(9).fill(0));
  assert.equal(result.jackpot,50000);
  assert.equal(result.win,51000);
  assert.equal(F.feature(result.state,10),null);
});

test('金锣每落一枚复发一次，出现新金锣恢复三次，三空补送仅限开头', () => {
  const paid = F.play(9,20,E.fresh(),[0,150,150,150,...ordinary(12)]);
  assert.equal(paid.bonus,20);
  let result = F.play(9,20,paid.state,[0,0,...misses(13)]);
  assert.equal(result.win,40);
  assert.equal(result.feature.total,60);
  assert.equal(result.feature.left,3);
  for (let i=0;i<3;i++) result = F.play(9,20,result.state,misses(15));
  assert.equal(result.feature.total,60);
  assert.equal(F.feature(result.state,9),null);
});

test('红绿同中先连响再锁格，两阶段各补三次，累计包含两段且相互独立', () => {
  let result = F.play(9,20,E.fresh(),[0,...redTickets(Array(6).fill(1)),150,150,150,...ordinary(6)]);
  assert.equal(result.bonus,32);
  for (const [mode,n] of [['gold',15],['red',9]]) {
    for (let i=1;i<=6;i++) {
      assert.equal(result.feature.mode,mode);
      result = F.play(9,20,result.state,misses(n));
      assert.equal(result.cost,0);
      if (i===3) assert.equal(result.gifts,3);
    }
  }
  assert.equal(result.bonus,12);
  assert.equal(result.feature.total,44);
  assert.equal(F.feature(result.state,9),null);
});

test('红盘触发不能抹掉普通线奖，普通机台保留同一存档的赠局', () => {
  const event = [1,...Array.from({length:5},(_,x)=>x<3 ? [0,0,300,2,0,0] : [300,1,300,2,300,4]).flat()];
  for (const id of [9,10]) {
    const r = F.play(id,20,E.fresh(),event,3);
    assert.ok(r.lines.some(l=>l.count===5));
    assert.equal(F.count(r.feature.cells),6);
    assert.equal(r.win,r.lines.reduce((sum,line)=>sum+line.amount,0));
    const next = E.settle(1,20,r.state,blanks());
    assert.deepEqual(next.state.extras,r.state.extras);
    assert.throws(()=>F.play(id,20,next.state,misses(9),1),/档位/);
    assert.deepEqual(F.play(id,20,E.fresh(),r.event,3),r);
  }
});

test('狼谷转盘可送五转，整列百搭不重复，星章再赠，复算不消耗随机票', () => {
  const base = Array(20).fill(0);
  const event = [...base,0,0,0,0,0,95,0,0];
  const start = F.play(8,10,E.fresh(),event,2);
  assert.equal(start.wheel,4);
  assert.equal(start.gifts,5);
  const f = F.play(8,10,start.state,[...base,1,0,0,0,0,0,0],2);
  assert.equal(f.feature.left,14);
  assert.equal(f.cells.filter(c=>c.kind==='wild').length,4);
  assert.equal(f.cost,0);
  assert.deepEqual(F.play(8,10,start.state,f.event,2,()=>assert.fail()),f);
  assert.throws(()=>F.play(8,10,start.state,f.event.concat(1),2),/记录/);
  const mega = F.play(8,10,E.fresh(),[...base,0,0,0,0,0,34,0]);
  assert.equal(mega.gifts,17);
  const turn = F.play(8,10,mega.state,[...base,0,0,0,99,99,99]);
  assert.equal(turn.cells.filter(c=>c.kind==='wild').length,12);
});

const jade11 = (state,events,options={},gold=1) =>
  F.play(10,100,state,events,1,()=>assert.fail('复算不能另取随机数'),{gold,...options});
const baseJade = () => jade11(E.fresh(),[...redTickets([1,1,1,1,1,5]),...ordinary(9)]);
const plainJade = yellow => Array.from({length:15},(_,i)=>
  yellow.includes(i) ? [999] : [500,Math.floor(i/3)]).flat();

test('新版玉盘只计最长路径，首列多个起点独立计算，金饰不叠加，金百搭仅放大经过它的路径',()=>{
  const cells = Array.from({length:15},()=>({kind:'red'}));
  cells[0]={kind:'莲花'};
  cells[1]={kind:'莲花',gilded:true};
  cells[4]={kind:'莲花',gilded:true};
  cells[6]={kind:'wild'};
  cells[8]={kind:'goldWild'};
  cells[11]={kind:'莲花'};
  const wins = F.jadeWays(cells,100);
  assert.deepEqual(wins.map(w=>[w.count,w.paths.length,w.multiplier,w.amount]),[[4,2,2,180],[4,2,4,360]]);
  const all = F.jadeWays(Array(15).fill({kind:'玉玺'}),100);
  assert.equal(all.length,1);
  assert.equal(all[0].paths.length,243);
  assert.equal(all[0].amount,243*7*8*5);
  assert.equal(F.jadeWays(cells.map((c,i)=>i<3?{kind:'red'}:c),100).length,0);
});

test('新版玉盘保留旧局，选择不扣分、不用票据，当前版拒绝重复选择和跨档续转',()=>{
  const legacy = startJade();
  assert.equal(F.play(10,100,legacy.state,misses(9)).ruleVersion,10);
  assert.throws(()=>jade11(legacy.state,misses(9)),/金档/);
  const offered = baseJade();
  assert.equal(offered.ruleVersion,11);
  assert.equal(offered.feature.mode,'choose');
  assert.equal(offered.feature.bank,100);
  assert.throws(()=>jade11(offered.state,[]),/选项/);
  assert.throws(()=>jade11(offered.state,[0],{choice:'lock'}),/记录/);
  assert.throws(()=>jade11(offered.state,[],{choice:'lock'},2),/金档/);
  const selected = jade11(offered.state,[],{choice:'lock'});
  assert.deepEqual([selected.cost,selected.gifts,selected.win],[0,6,0]);
  assert.equal(F.count(selected.cells),6);
  assert.throws(()=>jade11(selected.state,[],{choice:'free'}),/选项/);
  const added = jade11(selected.state,[50,1,50,70,...misses(5)]);
  assert.deepEqual(added.gains.map(g=>g.value),[100,200,400,0]);
  assert.deepEqual([added.feature.bank,added.feature.left,F.count(added.feature.cells)],[800,6,9]);
  const full = jade11(added.state,Array(6).fill(0));
  assert.deepEqual([full.jackpot,full.bonus,full.feature.total,full.feature.bank],[50000,51400,51400,0]);
  assert.equal(F.feature(full.state,10),null);
});

test('新版玉盘普通满屏先付特奖，仅能选择整盘。三黄加三转，初始及新增金额只在结束派发',()=>{
  const offered = jade11(E.fresh(),redTickets(Array(15).fill(1)));
  assert.deepEqual([offered.jackpot,offered.win,offered.feature.bank],[50000,50000,150]);
  assert.throws(()=>jade11(offered.state,[],{choice:'lock'}),/不可选/);
  for (const choice of ['free','shine']) {
    const selected = jade11(offered.state,[],{choice});
    const turns = choice==='free'?8:6;
    assert.equal(selected.gifts,turns);
    let r = jade11(selected.state,plainJade([3,7,10]));
    assert.equal(r.feature.left,turns+2);
    assert.equal(r.feature.bank,600);
    assert.equal(r.win,90);
    assert.equal(r.bonus,0);
    assert.equal(r.lines[0].paths.length,3);
    while(r.feature.left) r=jade11(r.state,plainJade([]));
    assert.deepEqual([r.win,r.bonus,r.feature.total,r.feature.bank],[600,600,50690,0]);
    assert.equal(F.feature(r.state,10),null);
  }
});

test('新版玉盘金饰档位改变图案范围和红盘面额，首尾列没有替代，集币满后也可不合盖',()=>{
  for (let gold=1;gold<=5;gold++) {
    const tickets = [999,5,0,9,500,0,975,149,6-gold,500,0,999,500,0,500,0,975,500,0,500,0,999,5,500,0,500,0,999];
    const state = {...E.fresh(),extras:{10:{feature:null,pot:18}}};
    const r = jade11(state,tickets,{},gold);
    assert.deepEqual(r.cells.filter(c=>['wild','goldWild'].includes(c.kind)).map(c=>c.kind),['wild','goldWild','wild']);
    assert.equal(r.cells[1].value,(gold+4)*10);
    assert.ok(r.cells[4].gilded);
    assert.equal(r.feature,null);
    assert.equal(r.state.extras[10].pot,18);
    assert.deepEqual(jade11(state,r.event,r.options,gold),r);
  }
});

test('新版玉盘同局翻牌与六红先翻再选，三枚同奖即时入账，已翻位置与非法票据不可重用',()=>{
  for(const [index,ticket] of [0,660,890,980].entries()) {
    const start = jade11(E.fresh(),[...redTickets(Array(6).fill(1)),999,...ordinary(8),0]);
    assert.equal(start.feature.mode,'pick');
    const a = jade11(start.state,[ticket],{pick:11});
    assert.throws(()=>jade11(a.state,[ticket],{pick:11}),/未选/);
    assert.throws(()=>jade11(a.state,[ticket],{pick:12}),/未选/);
    assert.throws(()=>jade11(a.state,[1000],{pick:0}),/抽取/);
    assert.equal(a.feature.revealed[11],index);
    const b = jade11(a.state,[ticket],{pick:3});
    const c = jade11(b.state,[ticket],{pick:0});
    assert.deepEqual([c.feature.mode,c.match,c.win,c.cost,c.state.extras[10].pot],['choose',index,100*F.jadeAwards[index],0,0]);
    const final = jade11(c.state,[],{choice:'lock'});
    assert.deepEqual([final.feature.base,final.feature.total,final.feature.left],[60,c.win,6]);
  }
});
