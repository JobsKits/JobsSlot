'use strict';

const E = require('../../../../../../项目代码/前端/Web端/JavaScript/Engine.js');
const chance = E.weights[7] / 100;
const bigFactor = 10;

// n 个独立格中恰有 k 枚奖励图案的概率。
function binomial(n, k, probability = chance) {
  let combinations = 1;
  for (let j = 1; j <= k; j++) combinations *= (n + 1 - j) / j;
  return combinations * probability ** k * (1 - probability) ** (n - k);
}

function atLeast(n, min) {
  let total = 0;
  for (let k = Math.max(0, min); k <= n; k++) total += binomial(n, k);
  return total;
}

// 以空格数和倒计时递推。命中后奖金只计一次，另算本周期至少一次命中两级累积奖的概率。
function holdStats(id, bet = 20, probability = E.weightsFor(id)[5] / 100) {
  const duration = E.respinCount(id);
  const perBet = bet / E.holdUnit(bet);
  const tickets = E.dropTickets(id);
  const average = (52 * 3 + (tickets - 60) * 6 + 4 * 10 + 2 * 20 + 100 + 500) / tickets;
  const cache = new Map();
  function future(empty, left) {
    if (!empty) return { units: perBet * E.coinGrand, grand: 1, major: 0 };
    if (!left) return { units: 0, grand: 0, major: 0 };
    const key = [empty, left].join('-');
    if (!cache.has(key)) {
      // 空位命中互斥。复加与未中都消耗次数，只有占新格恢复倒计时。
      const hit = empty * tickets / 10000;
      const stays = future(empty, left - 1);
      const lands = future(empty - 1, duration);
      const result = {
        units: (15 - empty) * .005 + (1 - hit) * stays.units + hit * (average + lands.units),
        grand: (1 - hit) * stays.grand + hit * lands.grand,
        major: (1 - hit) * stays.major + hit * (1 / tickets + (1 - 1 / tickets) * lands.major)
      };
      cache.set(key, result);
    }
    return cache.get(key);
  }
  let base = 0, grand = 0, major = 0;
  for (let initial = 5; initial <= 15; initial++) {
    const next = future(15 - initial, duration);
    const mass = binomial(15, initial, probability);
    base += mass * (2 * initial + next.units) / perBet;
    grand += mass * next.grand;
    major += mass * next.major;
  }
  // 每次普通局先计数再结算，命中间隔服从几何分布。达到上限后合并尾部概率。
  function progressive(rate, scale) {
    let reward = 0;
    let survival = 1;
    for (let n = 1; n <= E.poolLimit; n++) {
      const mass = survival * (n === E.poolLimit ? 1 : rate);
      reward += Math.floor(n * bet / scale) * mass;
      survival *= 1 - rate;
    }
    return rate * reward / bet;
  }
  const total = base + progressive(grand, 100) + progressive(major, 200);
  return { base, grand, major, total };
}

// 逐一检查各长度的前缀，与引擎按图标寻找最长连串的实现独立。
function factor(values) {
  let best = 0;
  let symbol = 6;
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (value === 7 || (value !== 6 && symbol !== 6 && symbol !== value)) break;
    if (value !== 6) symbol = value;
    if (i >= 2) best = Math.max(best, E.pays[symbol === 6 ? 5 : symbol][i - 2]);
  }
  return best;
}

function oneSpin(weights, lineMultiplier, checkLine) {
  const probabilities = weights.map(weight => weight / 100);
  const remaining = [0, 1, 2, 3, 4, 5].map(hits => atLeast(10, 3 - hits));
  const values = Array(5);
  let base = 0;
  let extra = 0;
  for (let code = 0; code < 8 ** 5; code++) {
    let index = code;
    let probability = 1;
    let hits = 0;
    for (let column = 0; column < 5; column++) {
      const symbol = index % 8;
      index = Math.floor(index / 8);
      values[column] = symbol;
      probability *= probabilities[symbol];
      if (symbol === 7) hits++;
    }
    const amount = factor(values);
    if (checkLine) checkLine(values, amount);
    const expected = probability * amount;
    base += expected;
    // 秦皇倍数由含中奖线在内的全盘决定，按线内已有的奖励数量计算另外十格。
    extra += expected * remaining[hits];
  }
  base *= lineMultiplier;
  extra *= lineMultiplier;
  const emperor = base + binomial(15, 2) + 3 * atLeast(15, 3) + extra;
  const moon = binomial(15, 2) + 3 * binomial(15, 3) + 12 * atLeast(15, 4);
  // 熊猫与青竹或元宝同列。用容斥去掉缺少其一的列。
  const panda = probabilities[4];
  const companion = probabilities[0] + probabilities[7];
  const pair = 1 - (1 - panda) ** 3 - (1 - companion) ** 3 + (1 - panda - companion) ** 3;
  const grove = [0, 0, 1, 2, 5, 15].reduce((sum, factor, k) => sum + factor * binomial(5, k, pair), 0);
  const ingots = 5 * (4 * 3 + 5 * 2) * chance ** 2;
  const gate = 1 - (1 - chance) ** 3;
  const neon = [0, 0, 1, 5, 15, 50].reduce((sum, factor, k) => sum + factor * binomial(5, k, gate), 0);
  // 每条线的图案同分布，各线押分之和等于总押分。线间重叠不改变期望之和。
  return [
    base,
    base + 7 * binomial(15, 3) + 14 * binomial(15, 4) + 35 * atLeast(15, 5),
    base,
    emperor,
    base + moon,
    base + grove,
    base + ingots,
    base + neon
  ];
}

// 状态取每次扣分前的三个碗。颜色等概率且同奖，排序后只需保存 2,024 种组合。
// 恰好敲落时立刻计入 20 次免费烟花，多项分布给出各碗新增次数。
let savedBowlRate;
function bowlRate() {
  if (savedBowlRate !== undefined) return savedBowlRate;
  const size = E.bowlSize;
  const states = [];
  const lookup = new Map();
  function key(coins) {
    const [a, b, c] = coins.sort((x, y) => x - y);
    return (a * (size + 1) + b) * (size + 1) + c;
  }
  for (let a = 0; a <= size; a++) {
    for (let b = a; b <= size; b++) {
      for (let c = b; c <= size; c++) {
        lookup.set(key([a, b, c]), states.length);
        states.push([a, b, c]);
      }
    }
  }
  const gifts = [];
  for (let x = 0; x <= E.freeAward; x++) {
    const rest = E.freeAward - x;
    for (let y = 0; y <= rest; y++) {
      const mass = binomial(E.freeAward, x, 1 / 3) * binomial(rest, y, 1 / 2);
      gifts.push({ add: [x, y, rest - y], mass });
    }
  }
  const release = new Float64Array(states.length);
  const transitions = states.map((state, index) => {
    const next = new Map();
    const move = (counts, mass) => {
      const target = lookup.get(key(counts));
      next.set(target, (next.get(target) ?? 0) + mass);
    };
    for (let selected = 0; selected < 3; selected++) {
      const counts = state.slice();
      if (counts[selected] < size) {
        counts[selected]++;
        move(counts, 1 / 3);
        continue;
      }
      const chance = 1 / (3 * E.bowlOdds);
      release[index] += chance;
      move(state.slice(), 1 / 3 - chance);
      counts[selected] = 0;
      for (const { add, mass } of gifts) {
        move(counts.map((n, i) => Math.min(size, n + add[i])), mass * chance);
      }
    }
    return [...next.entries()];
  });

  let distribution = new Float64Array(states.length);
  let next = new Float64Array(states.length);
  distribution[0] = 1;
  for (let step = 0; step < 5000; step++) {
    next.fill(0);
    for (let i = 0; i < states.length; i++) {
      for (const [to, mass] of transitions[i]) next[to] += distribution[i] * mass;
    }
    let distance = 0;
    let total = 0;
    for (let i = 0; i < states.length; i++) {
      distance += Math.abs(next[i] - distribution[i]);
      total += next[i];
    }
    if (Math.abs(total - 1) > 1e-10) throw Error('三碗转移概率未归一');
    if (distance < 1e-13) {
      savedBowlRate = release.reduce((sum, p, i) => sum + p * next[i], 0) / total;
      return savedBowlRate;
    }
    [distribution, next] = [next, distribution];
  }
  throw Error('三碗稳态未收敛');
}

function components(checkLine, bet = 20) {
  const stakes = E.lines.map((_, i) => E.lineStake(bet, i));
  if (stakes.reduce((a, b) => a + b, 0) !== bet) throw Error('逐线押分之和不等于总押分');
  const paid = oneSpin(E.weightsFor(1), 1, checkLine);
  paid[0] = oneSpin(E.weightsFor(0), 1)[0];
  paid.splice(3, 4, ...oneSpin(E.weightsFor(3), 1).slice(3, 7));
  const free = oneSpin(E.weightsFor(1, true), 2);
  free[0] = oneSpin(E.weightsFor(0, true), 2)[0];
  free.splice(5, 2, ...oneSpin(E.weightsFor(5, true), 2).slice(5, 7));
  // 先给定本转共享的揭晓图案，整盘的各格才是独立样本。不可提前混合单格边际概率。
  free[3] = free[4] = 0;
  for (let symbol = 1; symbol <= 5; symbol++) {
    const revealed = E.weightsFor(3, true).slice();
    revealed[symbol] += revealed[0];
    revealed[0] = 0;
    const result = oneSpin(revealed, 2);
    for (const id of [3, 4]) free[id] += result[id] / 5;
  }
  const trigger = atLeast(15, E.freeTrigger);
  return paid.map((reels, id) => {
    const base = reels + holdStats(id, bet).total;
    const rate = id === 2 ? bowlRate() : trigger;
    return { base, rate, free: free[id], total: base + rate * E.freeCount(id) * free[id] };
  });
}

function theoretical(checkLine, bet = 20) {
  return components(checkLine, bet).map(row => row.total);
}

// 固定种子的可复现实验仅在测试侧生成盘面，真实页面始终使用浏览器随机源。
function generator(seed) {
  return function draw(size = 100) {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    const value = (x ^ (x >>> 14)) >>> 0;
    return Math.floor(value * size / 2 ** 32);
  };
}

function simulate(id, count, expected, bet = 20) {
  const draw = generator(20261228 + id);
  const drawHold = generator(20261328 + id);
  const drawFirework = generator(20261428 + id);
  const drawReveal = generator(20261528 + id);
  const table = weights => weights.flatMap((weight, symbol) => Array(weight).fill(symbol));
  const paidTickets = table(E.weightsFor(id));
  const freeTickets = table(E.weightsFor(id, true));
  const grid = Array.from({ length: 5 }, () => Array(3));
  let state = E.fresh();
  let free = 0;
  let hits = 0;
  let recovered = 0;
  let profitable = 0;
  let cost = 0;
  let won = 0;
  let held = 0;
  let respins = 0;
  let paidBig = 0;
  let freeBig = 0;
  let freeWon = 0;
  const jackpots = { MINI:0, MINOR:0, MAJOR:0, GRAND:0 };
  let resets = 0;
  for (let paid = 0; paid < count; paid++) {
    // 一个样本只扣一次押分。单转大奖只合并该盘触发的重转，赠局逐转统计。
    let reward = 0;
    do {
      const tickets = E.freeLeft(state, id) ? freeTickets : paidTickets;
      for (const column of grid) {
        for (let row = 0; row < 3; row++) column[row] = tickets[draw()];
      }
      let event = null;
      if (id === 2) event = { bowl: drawFirework(3), roll: drawFirework(E.bowlOdds) };
      if (tickets === freeTickets && (id === 3 || id === 4)) event = { reveal: 1 + drawReveal(5) };
      const turn = E.settle(id, bet, state, grid, event);
      state = turn.state;
      let hold = turn.hold;
      if (hold) {
        held++;
        while (!hold.done) {
          hold = E.respin(hold, drawHold);
          if (hold.left === E.respinCount(id)) resets++;
        }
        E.applyHold(state,hold);
        respins += hold.round;
        if (hold.tier === 'GRAND') jackpots.GRAND++;
        for (const name of hold.bonuses.flat()) if (name) jackpots[name]++;
      }
      const win = turn.win + (hold?.total ?? 0);
      if (turn.cost) {
        if (win >= bigFactor * bet) paidBig++;
      } else {
        free++;
        freeWon += win;
        if (win >= bigFactor * bet) freeBig++;
      }
      reward += win;
      cost += turn.cost;
    } while (E.freeLeft(state, id) > 0);
    if (reward > 0) hits++;
    if (reward >= bet) recovered++;
    if (reward > bet) profitable++;
    won += reward;
  }
  const percent = value => (value * 100).toFixed(4) + '%';
  return {
    主题编号: id,
    付费局: count,
    赠局触发: free / E.freeCount(id),
    免费局: free,
    免费得分: freeWon,
    付费大奖: paidBig,
    免费大奖: freeBig,
    付费大奖率: percent(paidBig / count),
    免费大奖率: free ? percent(freeBig / free) : '—',
    锁格次数: held,
    重转次数: respins,
    重置次数: resets,
    ...jackpots,
    有得分周期: hits,
    回本周期: recovered,
    净赢周期: profitable,
    有得分率: percent(hits / count),
    回本率: percent(recovered / count),
    净赢率: percent(profitable / count),
    总投入: cost,
    总得分: won,
    模拟返还: percent(won / cost),
    理论返还: percent(expected)
  };
}

if (require.main === module) {
  const count = Number(process.argv[2] ?? 100000);
  if (!Number.isSafeInteger(count) || count < 1 || count > 100000000) {
    throw new RangeError('每款付费局数应是 1 到 100000000 的整数');
  }
  const bet = Number(process.argv[3] ?? 20);
  if (!E.bets.includes(bet)) throw new RangeError('请选择押分档位 ' + E.bets.join('、'));
  console.log('押分', bet, '启用线数', E.lineCount(bet));
  console.table(theoretical(undefined, bet).map((expected, id) => simulate(id, count, expected, bet)));
}

module.exports = { components, theoretical, simulate, holdStats };
