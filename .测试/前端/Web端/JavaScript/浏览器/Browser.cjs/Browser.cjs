'use strict';

const assert = require('node:assert/strict');
const { basename, dirname, resolve } = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const root = resolve(__dirname, '../../../../../..');
const web = resolve(root, '项目代码/前端/Web端/JavaScript');
const engine = require(resolve(web, 'Engine.js'));
const lobby = '00 游戏大厅.html';
const names = ['金矿快车', '都会大亨', '三彩聚宝', '秦皇秘藏', '月下花灯', '竹林寻宝', '笑佛迎福', '霓虹闯关', '月影狼谷', '雷鸣金锣', '福寿玉盘'];
const allIds = names.map((_, id) => id);
const ids = allIds.slice(0,8);
const hoofIds = [2,3,4,5,6,9,10];
const filenames = names.map((name, id) => String(id + 1).padStart(2,'0') + ' ' + name + '.html');
// 由符号编号计算所在权重区间，只在测试浏览器里指定抽样字节。
function tickets(id, codes, free = false) {
  const weights = engine.weightsFor(id, free);
  return codes.map(code => {
    assert.ok(weights[code] > 0, names[id] + '抽样中存在不可用图案 ' + code);
    return weights.slice(0, code).reduce((sum, weight) => sum + weight, 0);
  });
}

const plain = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4];
const minerLine = [1, 4, 0, 0, 4, 3, 3, 4, 1, 2, 0, 2, 1, 3, 2];
// 旧截图的翡翠、蓝钻、红宝石对应现盘的 Q、K、A，仍按原编号核对派彩。
const diamonds = [1, 0, 4, 5, 1, 0, 2, 1, 0, 6, 1, 4, 5, 5, 1];
const picks = [6, 0, 1, 5, 3, 5, 3, 3, 1, 3, 5, 0, 1, 4, 0];
const four = plain.map((code, i) => i < 12 && i % 3 === 0 ? 7 : code);
const fiveLocked = [5, 7, 1, 2, 5, 7, 7, 4, 5, 5, 1, 0, 2, 5, 4];
const almostFull = Array(14).fill(5).concat(0);
const withFreeSpins = four.map(code => code === 7 ? 7 : 5);

// 按用户的 5 车头初盘和 9 车头结算盘逐转生成，保留原版中奖线起分。
function railBeforeLast(baseline, settle) {
  const state = { ...structuredClone(baseline), cn: true, bet: 500 };
  const before = state.progress;
  const grid = [[1, 5, 5], [5, 1, 5], [2, 5, 0], [4, 1, 4], [4, 3, 1]];
  const row = settle(0, state.bet, before, grid);
  assert.equal(row.hold.total, 500);
  for (const index of [6, 10, 11, 13, 7, null, null, null]) {
    const value = index === null ? 9999 : index * engine.dropTickets(0) + (index === 7 ? 0 : 52);
    row.hold = engine.respin(row.hold, () => value);
    engine.applyHold(row.state, row.hold);
  }
  assert.equal(row.hold.left, 1);
  assert.deepEqual(row.hold.cells.flat(), [0, 100, 100, 100, 0, 100, 300, 150, 0, 0, 300, 300, 0, 300, 0]);
  state.balance += row.win - row.cost;
  state.log = [{ ...row, before, id: 0, seq: ++state.seq, time: Date.now(), bet: state.bet, balance: state.balance }];
  state.progress = row.state;
  return state;
}

// 重转只读一张万分票，按列选择一格。9999 不命中任何位置。
function drop(id, index, offset = 72) {
  const value = index === undefined ? 9999 : index * engine.dropTickets(id) + offset;
  return [value >> 8, value & 255];
}
const special = [
  [2, 3, 7, 3, 7, 4, 7, 4, 1, 1, 4, 2, 2, 4, 3],
  [4, 0, 2, 1, 4, 7, 2, 3, 1, 0, 1, 4, 5, 3, 2],
  [1, 2, 0, 3, 7, 2, 5, 7, 7, 1, 4, 0, 2, 5, 4]
];

// 用引擎填充连续的未中奖记录，分别准备余额见底或碗将满的局面。
function seedMisses(state, count, event = null) {
  const { id, bet } = state;
  const grid = Array.from({ length: 5 }, (_, i) => [i, i, i]);
  for (let i = 0; i < count; i++) {
    const before = state.progress;
    const result = engine.settle(id, bet, before, grid, event);
    assert.equal(result.win, 0);
    state.balance -= result.cost;
    state.log.unshift({ ...result, seq: ++state.seq, time: Date.now(), id, bet, balance: state.balance, before });
    state.progress = result.state;
  }
}

function freeDraw(id, win) {
  const codes = [0, 0, 0, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];
  if (win) {
    // 月下花灯从右向左读。秦皇与花灯的 0 号图案统一揭晓为 1 号。
    const from = id === 4 ? 7 : 1;
    for (let i = 0; i < 3; i++) codes[from + i * 3] = 0;
  }
  return [...tickets(id, codes, true), 0, 199];
}
const audioOnly = process.argv.length === 3 && process.argv[2] === '--audio-only';
const entries = audioOnly ? [] : [
  { file: resolve(root, '.测试/浏览器演练/index.html'), preview: true, touch: true },
  { file: resolve(web, 'index.html'), preview: false, touch: false },
  { file: resolve(web, '游戏合集', lobby), preview: false, touch: false },
  ...process.argv.slice(2).map(file => ({ file: resolve(file), preview: false, touch: basename(file) !== lobby }))
];

// 模拟按元素授权的浏览器。只有真实点按可首次播放，解锁后仍由 Chrome 解码并发出 playing。
async function checkMobileAudio(browser) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: {width: 390, height: 844} });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'audioSession', {value: location.search ? undefined : {type: 'auto'}});
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.fxContext = this.context;
        return start.apply(this, args);
      };
      const play = HTMLMediaElement.prototype.play;
      const allowed = new Set();
      const heard = new Set();
      let denyOnce = !!location.search;
      window.audioProbe = () => ({
        session: navigator.audioSession?.type,
        ready: [...allowed].map(clip => clip.src.split('/').pop()).sort(),
        active: [...allowed].filter(clip => !clip.paused).length,
        started: heard.size
      });
      HTMLMediaElement.prototype.play = function (...args) {
        if (!allowed.has(this)) {
          const event = window.event;
          const tap = event?.isTrusted && ['click', 'pointerup', 'touchend'].includes(event.type);
          const denied = denyOnce && this.src.endsWith('/March.mp3');
          if (denied) denyOnce = false;
          if (!tap || denied) return Promise.reject(new DOMException('需要点按', 'NotAllowedError'));
          allowed.add(this);
          this.addEventListener('playing', () => {
            if (!this.paused && !this.muted && this.volume > 0) heard.add(this);
          });
        }
        return play.apply(this, args);
      };
    });
    const tap = key => page.locator('[data-act="' + key + '"]').tap();
    const probe = () => page.evaluate(() => window.audioProbe());
    const show = visible => page.evaluate(value => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: !value});
      Object.defineProperty(document, 'visibilityState', {configurable: true, value: value ? 'visible' : 'hidden'});
      document.dispatchEvent(new Event('visibilitychange'));
    }, visible);
    const url = pathToFileURL(resolve(web, 'index.html')).href;
    const ready = ['CoinBucket.mp3', 'Fanfare.mp3', 'Fanfare.mp3', 'Laugh.mp3', 'March.mp3', 'SteamWhistle.mp3'];
    await page.goto(url + '#game-0');
    await show(false);
    await show(true);
    assert.deepEqual(await probe(), {session: 'auto', ready: [], active: 0, started: 0});
    await tap('stake-20');
    assert.deepEqual(await probe(), {session: 'playback', ready, active: 0, started: 0});

    // 在手势之外依次触发六个声音，不能用预热时调用过 play 代替真正起播。
    for (const [index, cue] of ['loop', 'laugh', 'march', 'rail-win', 'coin-bucket', 'steam-whistle'].entries()) {
      await page.evaluate(name => {
        SlotFX.music(false);
        SlotFX.silenceCues();
        if (name === 'loop') SlotFX.music(true);
        else if (name === 'coin-bucket' || name === 'steam-whistle') {
          SlotFX.reelBed([1120,1520,1920,2320,2720].map(end => ({end})),0,name === 'steam-whistle');
        }
        else SlotFX.payout(name === 'march', name === 'laugh', name === 'rail-win');
      }, cue);
      await page.waitForFunction(count => window.audioProbe().started === count, index + 1);
    }
    await show(false);
    assert.deepEqual(await probe(), {session: 'auto', ready, active: 0, started: ready.length});
    // 挂起按键音使用的真实上下文，核对回到前台时音频时钟恢复。
    await page.evaluate(() => window.fxContext.suspend());
    await show(true);
    await page.waitForFunction(() => window.fxContext.state === 'running');
    assert.equal((await probe()).session, 'playback');
    await tap('audio');
    assert.equal((await probe()).session, 'auto');
    await page.reload();
    await tap('stake-20');
    assert.deepEqual(await probe(), {session: 'auto', ready: [], active: 0, started: 0});
    assert.equal(await page.evaluate(() => !!window.fxContext), false);

    // 保留静音存档，在没有 Audio Session API 的环境下开声，首次被拒的元素须可重试。
    await page.goto(url + '?no-session#game-0');
    assert.equal(await page.locator('[data-act=audio]').getAttribute('aria-pressed'), 'false');
    await tap('audio');
    assert.deepEqual((await probe()).ready, ready.filter(name => name !== 'March.mp3'));
    await tap('stake-20');
    assert.deepEqual((await probe()).ready, ready);
    await page.evaluate(() => { SlotFX.payout(true, false); });
    await page.waitForFunction(() => window.audioProbe().started === 1);
    assert.deepEqual(errors, []);
    console.log('通过 触控音频解锁、后台恢复、静音存档和拒播重试');
  } finally {
    await page.close();
  }
}

// 逐台点按真实旋转键，检查音轨在五次停轴处的瞬态，并走完列车入场与首次锁格。
async function checkReelAudio(browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(9000);
  try {
    await page.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioBufferSourceNode.prototype.stop;
      localStorage.clear();
      window.reelProbe = {stops:[], media:[], entry:false, halted:false};
      AudioBufferSourceNode.prototype.start = function (...args) {
        const clip = this.buffer;
        const ms = Math.round(clip.duration*1000);
        if (ms === 4380) reelProbe.entry = true;
        if (ms === 2840 || ms === 2900) {
          const data = clip.getChannelData(0);
          const frame = at => Math.round(at*clip.sampleRate/1000);
          const peak = (a,b) => data.subarray(frame(a),frame(b)).reduce((max,v) => Math.max(max,Math.abs(v)),0);
          reelProbe.stops = [1120,1520,1920,2320,2720].map(at => [peak(at-10,at),peak(at,at+14)]);
        }
        return start.apply(this,args);
      };
      AudioBufferSourceNode.prototype.stop = function (...args) {
        if (Math.round(this.buffer?.duration*1000) === 4380) reelProbe.halted = true;
        return stop.apply(this,args);
      };
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (...args) {
        if (this.dataset.cue) this.addEventListener('playing', () => {
          if (!this.paused && !this.loop) reelProbe.media.push(this.dataset.cue);
        }, {once:true});
        return play.apply(this,args);
      };
    });
    const spin = () => page.locator('[data-act=spin]').click();
    for (const id of allIds) {
      await page.goto(pathToFileURL(resolve(web,'index.html')).href + '?test=' + id + '#game-' + id);
      if (id === 0) {
        await page.evaluate(draws => {
          crypto.getRandomValues = array => {
            array.fill(99);
            array.set(draws.shift());
            return array;
          };
        }, [tickets(0,fiveLocked),drop(0)]);
      }
      await spin();
      await page.waitForFunction(() => reelProbe.stops.length === 5);
      const {stops,media} = await page.evaluate(() => reelProbe);
      stops.forEach(([before,peak],x) => {
        const expected = hoofIds.includes(id) ? peak > .4 : peak > .04 && peak < .25;
        assert.ok(before < .03 && expected,names[id] + '第 ' + (x+1) + ' 列音色或落点异常 ' + [before,peak]);
      });
      if (id !== 0) {
        assert.deepEqual(media,[],names[id]);
        continue;
      }
      await page.waitForFunction(() => reelProbe.entry);
      assert.deepEqual(await page.evaluate(() => reelProbe.media),['coin-bucket']);
      await spin();
      await page.waitForFunction(() => reelProbe.media.includes('steam-whistle'));
      assert.ok(await page.evaluate(() => reelProbe.halted),'锁格起转未停止入场汽笛');
      assert.deepEqual(await page.evaluate(() => reelProbe.media),['coin-bucket','steam-whistle']);
    }
    assert.deepEqual(errors,[]);
    console.log('通过 十一台主题音色、五次停轴与列车金币桶、入场和锁格汽笛衔接');
  } finally {
    await page.close();
  }
}

// 每个入口使用独立的临时浏览器环境，只在该环境里做坏档及固定盘面测试。
async function check(browser, { file, preview, touch }) {
  const collection = basename(file) === lobby;
  const context = await browser.newContext({
    hasTouch: touch,
    isMobile: touch,
    viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    reducedMotion: touch ? 'reduce' : 'no-preference'
  });
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.stack || error.message));
    page.on('console', message => {
      if (message.type() === 'warning' && message.text().startsWith('角子机 ')) errors.push(message.text());
    });
    page.on('requestfailed', request => {
      if (request.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(request.url());
    });
    page.on('request', request => {
      if (/^https?:/.test(request.url())) errors.push(request.url());
    });
    await page.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      window.played = [];
      window.longClips = [];
      AudioBufferSourceNode.prototype.start = function (...args) {
        const result = start.apply(this, args);
        if (this.buffer?.getChannelData(0).some(sample => Math.abs(sample) > 0.001)) {
          window.played.push(this.buffer.duration);
          if (this.buffer.duration > 1.9) {
            window.longClips.push({buffer:this.buffer, offset:args[1] ?? 0});
          }
        }
        return result;
      };
      // 循环音频可能不在文档树内，记录实际开始播放的元素。
      const play = HTMLMediaElement.prototype.play;
      window.loops = new Set();
      window.cues = new Map();
      window.marchRequests = 0;
      HTMLMediaElement.prototype.play = function (...args) {
        if (this.dataset.cue === 'march') window.marchRequests++;
        if (this.dataset.cue && window.turnTrace) {
          window.turnTrace.cues.push([this.dataset.cue, window.turnTrace.cells.length]);
        }
        this.addEventListener('playing', () => {
          if (this.loop) window.loops.add(this);
          if (this.dataset.cue && !this.muted && this.volume > 0) window.cues.set(this.dataset.cue, this);
        }, { once: true });
        return play.apply(this, args);
      };
      window.effects = new Set();
      window.maxFalling = 0;
      window.startTrace = () => {
        window.turnTrace = {
          rolling: 0, moving: 0, landings: [], lines: [], secondFlash: [], replays: [], cells: [], sums: [], wins: [], cues: []
        };
      };
      document.addEventListener('animationiteration', event => {
        if (window.turnTrace && event.target.matches('.frame .payline[data-line]')) {
          const trace = window.turnTrace;
          const flashes = event.target.closest('.replaying') ? trace.replays : trace.secondFlash;
          flashes.push(Number(event.target.dataset.line));
        }
      });
      const pushChange = (array, value) => {
        if (array.at(-1) !== value) array.push(value);
      };
      const traceTurn = () => {
        const trace = window.turnTrace;
        if (!trace) return;
        const rolling = [...document.querySelectorAll('.frame .reel.rolling')];
        trace.rolling = Math.max(trace.rolling, rolling.length);
        if (rolling.length || trace.rolling) pushChange(trace.landings, rolling.length);
        if (rolling.length === 5 && trace.moving < 5) {
          trace.moving = Math.max(trace.moving, rolling.filter(reel => {
            const layer = reel.querySelector('.hold-strip');
            return layer?.getAnimations({ subtree: true }).some(animation => animation.playState === 'running' &&
              animation.effect.getKeyframes().some(frame => frame.transform?.includes('translate')));
          }).length);
        }
        if (document.body?.classList.contains('show-lines')) {
          const route = document.querySelector('.frame .payline[data-line]');
          if (route && trace.lines.at(-1)?.id !== Number(route.dataset.line)) {
            trace.lines.push({
              id: Number(route.dataset.line),
              points: route.getAttribute('points'),
              repeats: Number(getComputedStyle(route).animationIterationCount),
              label: document.querySelector('#status').textContent
            });
          }
        }
        if (document.body?.classList.contains('paying')) {
          const cells = [...document.querySelectorAll('.frame .cell')];
          const i = cells.findIndex(cell => cell.classList.contains('collecting'));
          if (i !== -1) pushChange(trace.cells, i);
          const number = selector => Number(document.querySelector(selector).textContent.replace(/,/g, ''));
          pushChange(trace.wins, number('#win'));
          const text = document.querySelector('#status').textContent.replace(/,/g, '');
          const match = text.match(/\d+/g);
          if (match) pushChange(trace.sums, Number(match.at(-1)));
        }
      };
      const ellipse = CanvasRenderingContext2D.prototype.ellipse;
      CanvasRenderingContext2D.prototype.ellipse = function (...args) {
        if (this.canvas.matches('canvas.sparks')) {
          window.effects.add('coin');
          if (window.traceCoins) {
            const y = this.getTransform().f;
            window.firstCoinY ??= y;
            if (window.firstCoinY - y > this.canvas.height * .08) window.effects.add('rising');
          }
        }
        return ellipse.apply(this, args);
      };
      new MutationObserver(() => {
        traceTurn();
        if (document.body?.classList.contains('spinning')) {
          window.spinStarted ??= performance.now();
        } else if (window.spinStarted !== undefined) {
          window.spinTime = performance.now() - window.spinStarted;
          delete window.spinStarted;
        }
        const bowls = [...document.querySelectorAll('.bowl')];
        bowls.forEach((bowl, i) => {
          if (bowl.matches('.impact')) window.effects.add('impact-' + i);
        });
        const gain = document.querySelector('.frame .gain');
        if (gain) window.effects.add(gain.textContent.trim());
        const falling = document.querySelectorAll('.falling:not([hidden]), .pool-flight');
        window.maxFalling = Math.max(window.maxFalling, falling.length);
        const gates = document.querySelectorAll('.frame .gate-pair');
        if (gates.length === 15 && document.querySelectorAll('.frame .cell').length === 15 && [...gates].every(gate =>
          !gate.matches('.opening') && gate.querySelectorAll('i').length === 2)) window.effects.add('palace-closed');
        if (document.querySelector('.gate-pair.opening')) window.effects.add('palace-opening');
        const lastGate = document.querySelector('.last-gate.opening i');
        if (lastGate && window.turnTrace && !window.turnTrace.gate) {
          const timing = lastGate.getAnimations()[0]?.effect.getTiming();
          if (timing) window.turnTrace.gate = [timing.delay, timing.duration];
        }
        for (const selector of ['canvas.sparks', '.track .express', '.celebration', '.free-wave', '.pool-flight', '.empty.flicker',
          '.mystery:not(.revealed)', '.mystery.revealed']) {
          if (document.querySelector(selector)) window.effects.add(selector);
        }
      }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-line'] });
    });
    const button = action => page.locator('[data-act="' + action + '"]:visible').first();
    const press = async action => touch ? button(action).tap() : button(action).click();
    const idle = () => page.locator('body:not(.spinning,.paying,.show-lines) .spin[aria-disabled="false"]')
      .waitFor({ timeout: 45000 });
    const amount = async selector => Number((await page.locator(selector).innerText()).replace(/,/g, ''));
    const assertLanguage = async language => {
      const labels = await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('[title], [aria-label]')];
        return [document.title, document.body.innerText, ...nodes.filter(node => node.getClientRects().length)
          .flatMap(node => [node.getAttribute('title'), node.getAttribute('aria-label')])].join('\n');
      });
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      assert.doesNotMatch(labels, language === 'en' ? /\p{Script=Han}/u : /[A-Za-z]/);
      assert.doesNotMatch(labels, /\b(demo|menu|turbo)\b|演示|菜单|快速旋转|仅限虚拟积分|virtual credits only/i);
      assert.equal(await page.locator('[data-act=demo], [data-act=exit], [data-act=menu], [data-act=fast], [data-act=history]').count(), 0);
    };
    const assertLobby = async (expected = allIds, shelf = 'all') => {
      await page.locator('.lobby:visible').first().waitFor();
      await page.locator('.lobby [data-act="' + shelf + '"][aria-pressed=true]').waitFor();
      assert.equal(fileURLToPath(page.url()), file);
      const actions = await page.locator('.lobby [data-act^="pick-"]:visible')
        .evaluateAll(nodes => nodes.map(node => node.dataset.act));
      assert.deepEqual([...new Set(actions)], expected.map(id => 'pick-' + id));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '大厅超宽');
    };
    const assertGame = async id => {
      await idle();
      assert.equal(await page.locator('body').getAttribute('data-game'), String(id));
      if (collection) {
        assert.equal(fileURLToPath(page.url()), resolve(dirname(file), filenames[id]));
      } else {
        assert.equal(fileURLToPath(page.url()), file);
        assert.equal(new URL(page.url()).hash, '#game-' + id);
      }
    };
    const enter = async id => {
      await press('pick-' + id);
      await assertGame(id);
    };
    const pick = async id => {
      await press('switch');
      await assertLobby();
      await enter(id);
    };
    const assertMeters = async pools => {
      const meters = page.locator('.meters .meter');
      const titles = ['GRAND', 'MAJOR', 'MINOR'];
      if (await page.locator('.machine[data-scene]').count()) titles.push('MINI');
      const values = await meters.locator('b').allTextContents();
      assert.deepEqual(values.map(text => Number(text.replace(/,/g, ''))), titles.map(name => pools[name]));
      if ((await page.locator('html').getAttribute('lang')) === 'en') {
        assert.deepEqual(await meters.locator('small').allTextContents(), titles);
      }
    };
    const valueSymbol = id => id === 0 ? '.symbol.engine-award' : '.symbol.cash';
    const assertTrains = async () => {
      assert.equal(await page.locator('.frame .cash').count(), 0, '金矿快车的金额图案不能再用金币');
      const english = (await page.locator('html').getAttribute('lang')) === 'en';
      if (await page.locator('[data-scene=rail-hold]').count()) {
        assert.equal(await page.locator('[data-engine-row]').count(), 1);
        assert.ok(await page.locator('.engine-award b:visible').count());
        return;
      }
      const labels = await page.locator('.frame .engine-award').evaluateAll(nodes => nodes.map(node => {
        const box = node.getBoundingClientRect();
        const digits = node.querySelector('b').getBoundingClientRect();
        const train = getComputedStyle(node, '::before');
        if (train.backgroundImage === 'none' || !digits.width || digits.top < box.top + box.height / 2) {
          throw Error('黄金火车头应在上，金额应在下');
        }
        return node.getAttribute('aria-label');
      }));
      assert.ok(labels.length);
      for (const label of labels) assert.match(label, english ? /gold locomotive/i : /黄金火车头/);
    };
    const assertLayout = async () => {
      assert.ok(await page.locator('.machine .frame').isVisible(), '机台转轴不可见 ' + page.url());
      const id = Number(await page.locator('body').getAttribute('data-game'));
      assert.equal(await page.locator('.frame .cell').count(), id === 8 ? 20 : 15);
      assert.equal(await page.locator('.machine .rail-lines,.machine .line-count').count(), 0);
      assert.doesNotMatch(await page.locator('.strip').innerText(), /\d+\s*(?:条线|LINES)/i);
      if (id === 3) {
        const top = await page.locator('.marquee').boundingBox();
        const frame = await page.locator('.frame').boundingBox();
        assert.ok(frame.y >= top.y + top.height - 1 && frame.width >= top.width * .98, '秦皇应在转轴上方');
        await button('spin').waitFor();
        const spin = await button('spin').boundingBox();
        assert.ok(spin.y + spin.height <= page.viewportSize().height + 1, '旋转键应完整可见');
      }
      assert.equal(await button('factor').innerText(), '×1');
      const stakes = page.locator('.bets button');
      assert.deepEqual(await stakes.allTextContents(), ['10', '20', '50', '100', '200', '500']);
      assert.equal(await page.locator('.bets [title]').count(), 0);
      const english = await page.locator('html').getAttribute('lang') === 'en';
      assert.deepEqual(await stakes.evaluateAll(keys => keys.map(key => key.getAttribute('aria-label'))),
        engine.bets.map(value => english ? 'Bet ' + value : '押 ' + value + ' 分'));
      assert.equal(await page.locator('.deck div:has(#bet) small').innerText(), english ? 'BET' : '押分');
      const face = (await amount('#bet')) / 5;
      const values = await page.locator('.frame ' + valueSymbol(id) + ' b').allInnerTexts();
      if (id < 8) assert.ok(values.length && values.every(text => Number(text) === face), '初始图案应标出总押分的五分之一');
      if (id === 0) {
        await assertTrains();
        const order = await page.locator('.deck strong').evaluateAll(nodes =>
          nodes.sort((a,b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x).map(n => n.id));
        assert.deepEqual(order, ['balance','win','bet']);
        assert.ok(await page.locator('.frame .mine-rank').count());
      }
      if ([3,9,10].includes(id)) {
        const symbols = await page.locator('.frame .symbol').evaluateAll(nodes => nodes.map(n=>n.getAttribute('aria-label')));
        for (const label of english ? ['Court Ladies','Terracotta Guard','Porcelain Vase','K','Q'] :
          ['双姝','兵马俑','青花瓷','国王牌','王后牌']) assert.ok(symbols.includes(label), names[id] + label);
      }
      const controls = await page.locator('.console .tools [data-act]:visible').evaluateAll(
        buttons => buttons.map(item => item.dataset.act).sort()
      );
      assert.deepEqual(controls, ['audio', 'auto', 'language', 'rules', 'switch']);
      assert.equal(await button('auto').getAttribute('aria-pressed'), 'false');
      assert.ok(await button('credits').isVisible());
      assert.equal(await page.locator('.special-meter').count(), 0);
      if (id !== 2 && id < 8) await assertMeters(engine.pools(engine.fresh(), id, await amount('#bet')));
      const overflow = await page.evaluate(() => {
        const outside = [...document.querySelectorAll('.console button')].filter(key => {
          const rect = key.getBoundingClientRect();
          return !rect.width || rect.left < -1 || rect.right > innerWidth + 1;
        });
        return { width: document.documentElement.scrollWidth - innerWidth, keys: outside.map(key => key.dataset.act) };
      });
      assert.ok(overflow.width <= 1, '页面超出可用宽度');
      assert.deepEqual(overflow.keys, [], '操作按钮超出视口');
    };

    await page.goto(pathToFileURL(file).href);
    if (await page.evaluate(() => document.body.hasAttribute('data-machine'))) {
      const id = filenames.indexOf(basename(file));
      assert.ok(id >= 0, '便携机台文件名与目录编号不符');
      await idle();
      assert.equal(await page.locator('body').getAttribute('data-game'), String(id));
      await assertLayout();
      await assertLanguage('en');
      await press('switch');
      await assertLobby();
      await enter(id);
      await page.goBack();
      await assertLobby();
      assert.deepEqual(errors, []);
      console.log('通过 单机直达与返回', file);
      return;
    }
    await assertLobby();
    assert.equal(await page.evaluate(() => document.body.hasAttribute('data-preview')), preview);
    assert.equal(await page.evaluate(() => document.body.hasAttribute('data-collection')), collection);
    for (const language of ['en', 'zh-CN']) {
      await assertLanguage(language);
      await press('guide');
      await page.locator('#panel[open]').waitFor();
      await assertLanguage(language);
      const rows = await page.locator('#panel tbody tr').evaluateAll(items => items.map(row =>
        [...row.querySelectorAll('td')].map(cell => parseFloat(cell.textContent))
      ));
      assert.equal(rows.length, 8);
      for (const [payout, recovered, profit] of rows) {
        assert.ok(100 >= payout && payout >= recovered && recovered >= profit && profit >= 0,
          '有得分、回本和净赢占比不符合包含关系');
      }
      await page.locator('#close').click();
      await press('language');
    }
    if (touch) {
      await page.setViewportSize({ width: 844, height: 390 });
      await assertLobby();
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await press('recent');
    await assertLobby([], 'recent');
    await press('favorites');
    await assertLobby([], 'favorites');
    await press('all');
    await press('fav-2');
    await press('favorites');
    await assertLobby([2], 'favorites');
    await press('all');
    await page.reload();
    await assertLobby();
    await press('favorites');
    await assertLobby([2], 'favorites');
    // 后退和机台的换机按钮都须返回选中该台时所在的筛选页。
    for (const shelf of ['favorites', 'recent']) {
      if (shelf === 'recent') await press('recent');
      await assertLobby([2], shelf);
      await enter(2);
      await page.goBack();
      await assertLobby([2], shelf);
      await enter(2);
      await press('switch');
      await assertLobby([2], shelf);
    }
    await press('favorites');
    await press('fav-2');
    await assertLobby([], 'favorites');
    await press('all');
    await assertLobby();

    // 合集直接访问每台的独立文件，验证同目录跳转、刷新留在原机和返回大厅。
    if (collection) {
      for (const id of allIds) {
        await enter(id);
        await assertLayout();
        await page.reload();
        await assertGame(id);
        await press('switch');
        await assertLobby();
      }
      // 直接打开 05 文件，避免大厅导航掩盖独立入口加载失败。
      await page.goto(pathToFileURL(resolve(dirname(file), filenames[4])).href);
      await assertGame(4);
      await assertLayout();
      await press('switch');
      await assertLobby();
      assert.deepEqual(errors, []);
      console.log('通过 合集大厅与十一个独立文件', file);
      return;
    }

    await enter(0);
    await assertLayout();
    for (const layer of ['.lantern', '.eyelid']) {
      const actors = page.locator('.marquee ' + layer);
      assert.ok(await actors.count(), '金矿快车缺少 ' + layer);
      const moving = await actors.evaluateAll(nodes => nodes.some(node =>
        node.getAnimations({ subtree: true }).some(animation => animation.playState === 'running')));
      assert.equal(moving, !touch, '矿工动效应响应减少动态效果设置 ' + layer);
    }
    if (touch) {
      await page.setViewportSize({ width: 844, height: 390 });
      await assertLayout();
      await page.setViewportSize({ width: 390, height: 844 });
    }
    assert.equal(await amount('#balance'), 10000);
    assert.equal(await amount('#bet'), 20);
    await press('switch');
    await assertLobby();
    await press('recent');
    await assertLobby([0, 2], 'recent');
    await press('all');
    await enter(0);
    const key = await page.evaluate(suffix => Object.keys(localStorage).find(
      name => name.startsWith('goldrail.') && name.endsWith(suffix)
    ), preview ? '.preview' : '.play');
    assert.ok(key, '未找到对应的本地存档');
    const read = () => page.evaluate(name => JSON.parse(localStorage.getItem(name)), key);
    const restore = async data => {
      await page.evaluate(([name, value]) => localStorage.setItem(name, JSON.stringify(value)), [key, data]);
      await page.reload();
      await idle();
    };
    const baseline = await read();
    assert.ok(baseline.sound && !baseline.seq && !('auto' in baseline) && !('fast' in baseline));
    const fixed = (...draws) => page.evaluate(values => {
      window.startTrace();
      window.effects.clear();
      window.maxFalling = 0;
      window.cues.clear();
      window.marchRequests = 0;
      window.played.length = 0;
      window.longClips.length = 0;
      crypto.getRandomValues = array => {
        array.fill(99);
        array.set(values.length > 1 ? values.shift() : values[0]);
        return array;
      };
    }, draws);
    const spin = async bytes => {
      await fixed(bytes);
      await press('spin');
      await idle();
      return read();
    };
    const startAuto = async (...draws) => {
      await fixed(...draws);
      await press('auto');
      assert.equal(await button('auto').getAttribute('aria-pressed'), 'true');
    };
    const waitSpin = (seq, timeout = 10000) => page.waitForFunction(([key, seq]) => {
      if (document.querySelector('[data-act=auto][aria-pressed=false]')) {
        throw Error(document.querySelector('#notice').textContent || '自动在下一局前意外停止');
      }
      return JSON.parse(localStorage.getItem(key)).seq === seq && document.body.classList.contains('spinning');
    }, [key, seq], { timeout });
    const stopped = async () => {
      await page.locator('[data-act=auto][aria-pressed=false]').waitFor({ timeout: 45000 });
      await idle();
      const state = await read();
      assert.ok(!('auto' in state), '自动状态不应写入存档');
      return state;
    };
    const addCredits = async (value, scope) => {
      const before = await read();
      if (scope) {
        const launch = page.locator(scope + ' [data-act=credits]');
        if (touch) await launch.tap();
        else await launch.click();
      }
      const panel = page.locator('#panel[open]');
      await panel.locator('[data-act=add-1000]').waitFor();
      await assertLanguage(before.cn ? 'zh-CN' : 'en');
      assert.deepEqual(await panel.locator('[data-act^="add-"]').evaluateAll(nodes =>
        nodes.map(node => node.dataset.act)), ['add-1000', 'add-5000', 'add-10000']);
      await press('add-' + value);
      await panel.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('#notice').isVisible(), false, '加分成功不弹提示');
      const after = await read();
      assert.equal(after.balance, before.balance + value);
      assert.equal(await amount(scope === '.lobby' ? '.bank b' : '#balance'), after.balance);
      assert.equal(after.added, before.added + value);
      for (const name of ['id', 'bet', 'seq', 'log', 'progress']) {
        assert.deepEqual(after[name], before[name], '补分改变了原局 ' + name);
      }
      return after;
    };
    const assertBowls = async (counts = [0, 0, 0]) => {
      const bowls = page.locator('.meters .bowl');
      assert.equal(await bowls.count(), 3);
      assert.deepEqual((await bowls.allInnerTexts()).map(text => text.trim()), ['', '', '']);
      assert.equal((await page.locator('.meters').innerText()).trim(), '');
      const positions = await bowls.evaluateAll(nodes => nodes.map(node => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2, width, height,
          label: node.querySelector('.symbol').getAttribute('aria-label') };
      }));
      const english = (await page.locator('html').getAttribute('lang')) === 'en';
      assert.deepEqual(positions.map(item => item.label), english ? ['Red', 'Green', 'Purple'] : ['红碗', '绿碗', '紫碗']);
      const [red, green, purple] = positions;
      assert.ok(green.x < red.x && red.x < purple.x && Math.abs(green.y - purple.y) < 2 &&
        green.y - red.y > red.height / 2 && purple.x - green.x > green.width * .9,
        '三碗需红上、绿左下、紫右下 ' + JSON.stringify(positions));
      const piles = await bowls.evaluateAll(nodes => nodes.map(node => [
        node.querySelectorAll('.bowl-fill i').length, node.classList.contains('full')
      ]));
      assert.deepEqual(piles, counts.map(count => [count, count === engine.bowlSize]));
    };
    const assertSong = active => page.waitForFunction(expected =>
      [...window.loops].filter(sound => !sound.paused && !sound.ended).length === (expected ? 1 : 0), active);
    const assertCue = name => page.waitForFunction(key => window.cues.has(key), name);
    const assertMarch = async id => {
      if (id === 0) {
        assert.equal(await page.evaluate(() => window.marchRequests), 0, '金矿快车不应播放进行曲');
        return;
      }
      await assertCue('march');
      const duration = await page.evaluate(() => window.cues.get('march').duration);
      assert.ok(Math.abs(duration - 16.36) < .1, '核对进行曲单遍高潮时长 ' + duration);
      assert.equal(await page.evaluate(() => window.cues.get('march').loop), false);
    };
    const finishCelebration = async (expected, finale = false) => {
      const stage = page.locator('.celebration');
      await stage.waitFor({ timeout: 10000 });
      assert.equal(await amount('.celebration strong'), expected);
      assert.equal(await stage.evaluate(node => node.classList.contains('finale')), finale);
      assert.equal(await button('spin').getAttribute('aria-disabled'), 'true');
      if (!touch) assert.ok(await page.locator('canvas.sparks').count() >= 1);
      await stage.click();
      await stage.waitFor({ state: 'hidden' });
      await idle();
    };
    // 只检查音轨长度无法发现末蹄提前。直接测每次停稳前后的 PCM 瞬态。
    const assertHooves = async (label, end = 2720, speed = 1) => {
      const stops = [1120,1520,1920,end > 2720 ? 2440 : 2320,end].map(ms => ms*speed);
      const attacks = await page.evaluate(stops => {
        const clips = window.longClips.filter(({buffer}) => Math.abs(buffer.duration*1000 - stops[4] - 120) < 1);
        if (clips.length !== 1) return [];
        const {buffer} = clips[0];
        const pcm = buffer.getChannelData(0);
        const frame = ms => Math.round(ms*buffer.sampleRate/1000);
        const peak = (a,b) => pcm.subarray(frame(a),frame(b)).reduce((v,x) => Math.max(v,Math.abs(x)),0);
        return stops.map(ms => [peak(ms-10,ms),peak(ms,ms+14)]);
      }, stops);
      assert.equal(attacks.length, 5, label + '应仅有一段含末蹄尾音的转轮声');
      attacks.forEach(([before,attack],i) => {
        assert.ok(before < .03 && attack > .4, label + ' 第 ' + (i+1) + ' 列未同步落蹄 ' + [before,attack]);
      });
    };
    const playFreeSpin = async (id, remaining, priorTotal) => {
      const win = priorTotal === 0;
      await fixed(freeDraw(id, win));
      await press('spin');
      if (remaining) await idle();
      else {
        await finishCelebration(priorTotal, true);
        await assertMarch(id);
      }
      const state = await read();
      const row = state.log[0];
      const label = names[id] + '剩余 ' + remaining + ' 次';
      assert.equal(row.cost, 0);
      assert.equal(row.win > 0, win, label);
      assert.equal(engine.freeLeft(state.progress, id), remaining);
      assert.equal(engine.freeTotal(state.progress, id), priorTotal + row.win);
      const { effects, clips } = await page.evaluate(() => ({
        effects: [...window.effects], clips: window.played.map(s => Math.round(s * 1000))
      }));
      assert.ok(effects.includes('.free-wave'), label + '缺少本次免费局动画');
      assert.equal(effects.includes('canvas.sparks'), !touch, label);
      assert.equal(effects.includes('.celebration'), !remaining, label);
      assert.ok(clips.includes(touch ? 420 : 1180), label + '缺少起转声');
      const rollTime = id === 3 && !touch ? (remaining ? 3620 : 4120) : 2720;
      if (hoofIds.includes(id)) await assertHooves(label,rollTime);
      else {
        assert.ok(!clips.includes(rollTime+120),label + '不应有马蹄声');
        if (id === 0) await assertCue('steam-whistle');
      }
      // 常速停轴音与普通结算音都是 580 毫秒，另计一次结算声。
      const stops = clips.filter(n => n === (touch ? 280 : 580));
      assert.equal(stops.length, touch || clips.includes(1200) ? 5 : 6, label + '逐列停转声次数有误');
      assert.ok(clips.includes(580) || clips.includes(1200), label + '缺少结算声');
      if (id === 3 || id === 4) {
        const positions = row.rawGrid.flat().flatMap((code, i) => code === 0 ? [i] : []);
        assert.ok(positions.length > 0);
        assert.deepEqual(row.mysteryCells, positions);
        assert.equal(row.mysterySymbol, 1);
        assert.deepEqual(row.grid.flat(), row.rawGrid.flat().map(code => code || 1));
        if (id === 3) {
          assert.ok(effects.includes('palace-closed'), label + '十五格应先落在双扇宫门上');
          assert.equal(effects.includes('palace-opening'), !touch, label);
          assert.equal(effects.includes('.mystery:not(.revealed)'), false, label);
          assert.ok(clips.includes(touch ? 220 : remaining ? 2530 : 2960), label + '宫门声应跟随末扇开门');
          if (!touch) {
            assert.deepEqual(await page.evaluate(() => window.turnTrace.gate), [1430, remaining ? 1100 : 1530]);
          }
          assert.equal(await page.locator('.gate-pair').count(), 0);
        } else {
          assert.ok(effects.includes('.mystery:not(.revealed)') && effects.includes('.mystery.revealed'), label);
        }
      }
      if (id === 5 || id === 6) {
        assert.equal(engine.weightsFor(id, true)[1], 0);
        assert.equal(row.grid.flat().includes(1), false);
      }
      return state;
    };
    for (const language of ['en', 'zh-CN']) {
      for (const id of [1, 2, 3, 4, 5, 6, 7, 0]) {
        await pick(id);
        if (language === 'en') {
          await page.reload();
          await assertGame(id);
        }
        await assertLayout();
        await assertLanguage(language);
        if (id === 2) {
          await assertBowls();
          if (touch) {
            await page.setViewportSize({ width: 844, height: 390 });
            await assertBowls();
            await page.setViewportSize({ width: 390, height: 844 });
          }
        }
        await press('rules');
        await assertLanguage(language);
        const text = await page.locator('#panel').innerText();
        assert.match(text, language === 'en' ? /\bMINI\b/i : /小奖/);
        if (id === 0) {
          assert.match(text, language === 'en' ? /locomotive/i : /火车头/);
          assert.doesNotMatch(text, /\bcarts?\b|矿车/i);
        }
        if (id >= 3 && id <= 6) {
          assert.match(text, language === 'en' ? /\bcoins?\b/i : /金币/);
          assert.doesNotMatch(text, /\borbs?\b|宝珠/i);
        }
        const tables = page.locator('#panel table');
        assert.deepEqual(await tables.first().locator('thead th').allTextContents(),
          [language === 'en' ? 'Bet' : '押分', '10', '20', '50', '100', '200', '500']);
        assert.deepEqual(await tables.first().locator('tbody td').allTextContents(), ['5', '10', '12', '15', '20', '25']);
        assert.equal(await tables.last().locator('tbody tr').count(), 8);
        const chances = await tables.last().locator('tbody td:first-of-type').evaluateAll(cells =>
          cells.map(cell => cell.textContent.match(/\d+/g).map(Number))
        );
        const order = [5, 4, 3, 2, 1, 0, 6, 7];
        assert.deepEqual(chances, order.map(code => [
          engine.weightsFor(id)[code], engine.weightsFor(id, true)[code]
        ]));
        assert.equal(await page.locator('#panel .patterns > div').count(), engine.lineCount(await amount('#bet')));
        assert.ok(await button('reset').isVisible());
        await page.locator('#close').click();
      }
      await press('language');
    }

    // 按实机界面改变押分，再逐格核对所示线路。第 11、12 线不属于原来的十条线。
    await press('language');
    for (const [index, stake] of [10, 20, 50, 100, 200, 500].entries()) {
      const count = [5, 10, 12, 15, 20, 25][index];
      await press('stake-' + stake);
      assert.equal(await amount('#bet'), stake);
      assert.equal(await page.locator('.machine .rail-lines,.machine .line-count').count(), 0);
      assert.equal(await button('spin').innerText(), '旋转');
      await press('rules');
      const patterns = await page.locator('#panel .patterns > div').evaluateAll(rows =>
        rows.map(row => [...row.querySelectorAll('i')].flatMap((dot, i) => dot.classList.contains('on') ? [i] : [])));
      assert.equal(patterns.length, count);
      assert.deepEqual(patterns, engine.lines.slice(0, count).map(path => path.map((y, x) => y * 5 + x).sort((a, b) => a - b)));
      const stakes = await page.locator('#panel .patterns > div').evaluateAll(rows => rows.map(row => parseInt(row.title)));
      assert.deepEqual(stakes, patterns.map((_, i) => engine.lineStake(stake, i)));
      assert.equal(stakes.reduce((sum, v) => sum + v), stake);
      await page.locator('#close').click();
    }
    for (const [codes, expected] of [
      [diamonds, [[9, 100], [11, 1000], [12, 300]]],
      [picks, [[10, 240], [11, 240], [12, 800]]]
    ]) {
      const start = await read();
      const after = await spin(tickets(0, codes));
      const row = after.log[0];
      assert.deepEqual(row.grid.flat(), codes);
      assert.deepEqual(row.lines.map(line => [line.line + 1, line.amount]), expected);
      assert.equal(row.win, codes === diamonds ? 1400 : 1280);
      assert.equal(after.balance, start.balance - 500 + row.win);
      assert.equal(await amount('#win'), row.win);
      const trace = await page.evaluate(() => window.turnTrace);
      const order = expected.map(([line]) => line);
      assert.deepEqual(trace.lines.map(line => line.id), order, '应逐条展示中奖线');
      if (!touch) {
        assert.deepEqual(trace.lines.map(line => line.repeats), order.map(() => 2));
        assert.deepEqual(trace.secondFlash, order, '每条中奖线均应进入第二次闪烁');
      }
      for (const [i, line] of trace.lines.entries()) {
        const path = engine.lines[line.id - 1].slice(0, row.lines[i].count);
        assert.equal(line.points, path.map((y, x) => [x * 20 + 10, y * 20 + 10].join(',')).join(' '));
        assert.ok(line.label.includes(String(line.id)), '状态栏缺少线号 ' + line.label);
        assert.ok(line.label.replace(/,/g, '').includes(String(expected[i][1])), '状态栏缺少线奖 ' + line.label);
      }
      await page.reload();
      await idle();
      assert.equal(await amount('#balance'), after.balance);
    }
    await restore(baseline);

    // 加分不清档。先在大厅补分，再从只够一局的合法存档连续玩到零分。
    await press('switch');
    await assertLobby();
    await press('language');
    await addCredits(1000, '.lobby');
    await page.reload();
    await assertLobby();
    await press('language');
    await enter(0);
    assert.equal(await amount('#balance'), 11000);
    const low = structuredClone(baseline);
    low.bet = 500;
    seedMisses(low, 19);
    const short = structuredClone(low);
    short.bet = 200;
    seedMisses(short, 2);
    short.bet = 500;
    short.factors = {0: 2};
    await restore(short);
    await press('auto');
    await page.locator('#panel[open] [data-act=remaining-spin]').waitFor();
    assert.equal((await stopped()).balance, 100);
    await page.locator('#close').click();
    assert.equal((await read()).seq, short.seq, '关闭余额提示不应扣分');
    await fixed(tickets(0, diamonds));
    await press('spin');
    await press('remaining-spin');
    await idle();
    const finalStake = await read();
    assert.equal(finalStake.log[0].remainingStake, 100);
    assert.equal(finalStake.seq, short.seq + 1);
    assert.equal(finalStake.balance, 280);
    assert.equal(await amount('#win'), 280);
    await page.reload();
    await idle();
    assert.equal((await read()).balance, 280);
    assert.equal(await amount('#bet'), 1000, '余额局结束恢复原档');
    // 先押 100 赢 91，再用 50、20、20 三次合法空盘留出最后 1 分。
    const one = structuredClone(short);
    one.factors = {};
    const prior = one.progress;
    const win91 = engine.settle(0, 100, prior, [[1,6,0],[2,0,2],[0,2,2],[0,2,0],[1,0,3]]);
    assert.equal(win91.win, 91);
    one.balance += win91.win - win91.cost;
    one.log.unshift({...win91, id:0, bet:100, before:prior, balance:one.balance, seq:++one.seq, time:Date.now()});
    one.progress = win91.state;
    one.bet = 50;
    seedMisses(one, 1);
    one.bet = 20;
    seedMisses(one, 2);
    await restore(one);
    assert.equal(await amount('#balance'), 1);
    await fixed(tickets(0, four));
    await press('spin');
    await press('remaining-spin');
    await idle();
    await page.reload();
    await idle();
    assert.equal(await amount('#balance'), 0);
    assert.equal(await amount('#bet'), 1);
    assert.equal(engine.freeLeft((await read()).progress, 0), 9);
    const gift = await spin(tickets(0, diamonds, true));
    assert.equal(gift.log[0].cost, 0);
    assert.equal(gift.log[0].remainingStake, 1);
    assert.equal(gift.balance, Math.round(gift.log[0].win / 20));
    await page.reload();
    await idle();
    assert.equal(await amount('#balance'), gift.balance);
    assert.equal(engine.freeLeft((await read()).progress, 0), 8);
    await restore(low);
    assert.equal(await amount('#balance'), 500);
    await startAuto(tickets(0, plain));
    await page.locator('#panel[open] [data-act=add-10000]').waitFor();
    const empty = await stopped();
    assert.equal(empty.balance, 0);
    assert.equal(empty.seq, 20);
    assert.equal(await button('remaining-spin').count(), 0, '零余额不能再押');
    await addCredits(10000);
    await page.reload();
    await assertGame(0);
    assert.equal(await amount('#balance'), 10000);
    const continued = await spin(tickets(0, plain));
    assert.equal(continued.balance, 9500);
    assert.equal(continued.log[0].added, 10000);
    assert.equal(continued.added, 0);
    await page.reload();
    await assertGame(0);
    assert.equal(await amount('#balance'), 9500);
    assert.equal((await read()).log.length, 21);
    await press('rules');
    await press('reset');
    await press('confirm');
    const reset = await read();
    assert.equal(reset.balance, 10000);
    assert.equal(reset.added, 0);
    assert.equal(reset.seq, 0);
    assert.deepEqual(reset.log, []);
    assert.deepEqual(reset.progress, engine.fresh());

    // 即使减少动态效果，自动连转也应等提灯矿工笑完。
    await restore(baseline);
    await startAuto(tickets(0, minerLine), tickets(0, plain));
    await assertCue('laugh');
    await waitSpin(2);
    assert.equal(await page.evaluate(() => window.cues.get('laugh').ended), true, '下一转截断了矿工笑声');
    await assertMarch(0);
    await press('auto');
    assert.equal((await stopped()).seq, 2);

    // 从普通局启动，锁格结算后继续下一局。第二局还在转时按下停止。
    await restore(baseline);
    await startAuto(tickets(0, almostFull), drop(0, 14), tickets(0, plain));
    await waitSpin(2, 60000);
    await assertMarch(0);
    await press('auto');
    const manualStop = await stopped();
    assert.equal(manualStop.seq, 2);
    assert.equal(manualStop.log[1].hold.done, true);
    assert.equal(manualStop.log[1].hold.round, 1);
    assert.equal(manualStop.balance, 24006 - 20);

    // 同一局同时中锁格和赠局，先结完锁格。首个赠局中模拟标签页切到后台。
    await restore(baseline);
    await startAuto(tickets(0, withFreeSpins), ...[0, 3, 6, 9].map(i => drop(0, i)), freeDraw(0, false));
    await page.locator('.celebration').click({ timeout: 60000 });
    assert.equal((await read()).log[0].hold.done, true);
    assert.equal((await read()).log[0].hold.round, 4);
    assert.equal(await page.evaluate(() => window.maxFalling), touch ? 0 : 1);
    await waitSpin(2, 20000);
    await assertMarch(0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const background = await stopped();
    assert.equal(background.seq, 2);
    assert.equal(background.log[0].cost, 0);
    assert.equal(engine.freeLeft(background.progress, 0), engine.freeCount(0) - 1);
    await startAuto(freeDraw(0, false));
    await page.goBack();
    await assertLobby();
    await enter(0);
    assert.equal((await stopped()).seq, 3);
    await startAuto(freeDraw(0, false));
    await page.reload();
    assert.equal((await stopped()).seq, 4);
    await startAuto(freeDraw(0, false));
    // 减少动态时两局间隔很短，逐帧等待按钮可点，避免轮询间隔跨过整次停顿。
    await page.waitForFunction(() => document.querySelector('.tools [data-act=rules]:enabled'));
    const help = page.locator('.tools [data-act=rules]');
    if (touch) await help.tap();
    else await help.click();
    await page.locator('#panel[open]').waitFor();
    assert.equal((await stopped()).seq, 5);
    await page.locator('#close').click();

    // 每个机台用真实按键触发赠局。测试数据来自合法结算，只写临时浏览器。
    for (const id of ids) {
      if (id) await pick(id);
      await restore({ ...baseline, id });
      const count = engine.freeCount(id);
      assert.ok(count >= 3);
      let previous = await read();
      if (id === 2) {
        const bowl = 1;
        // 预先在引擎内连续累积到差一格，随后从界面打满、保留和敲落。
        seedMisses(previous, engine.bowlSize - 1, { bowl, roll: 199 });
        await restore(previous);
        await assertBowls(previous.progress.bowls[20]);
        for (const target of [0, 2, 1, 1]) {
          const after = await spin([...tickets(id, plain), target, 199]);
          assert.equal(after.log[0].event.bowl, target);
          const expected = previous.progress.bowls[20].map((value, index) =>
            Math.min(engine.bowlSize, value + Number(index === target)));
          assert.deepEqual(after.progress.bowls[20], expected);
          assert.equal(engine.freeLeft(after.progress, id), 0);
          await assertBowls(expected);
          if (!touch) {
            const effects = await page.evaluate(() => [...window.effects]);
            assert.deepEqual(effects.filter(name => name.startsWith('impact-')), ['impact-' + target]);
            assert.ok(effects.includes('canvas.sparks'));
            assert.ok(effects.includes('coin'));
          }
          previous = after;
        }
      }

      await fixed(id === 2 ? [...tickets(id, plain), 1, 0] : tickets(id, four));
      await press('spin');
      await finishCelebration(count);
      let award = await read();
      const row = award.log[0];
      assert.equal(row.ruleVersion, 9);
      assert.equal(row.freeAdded, count, names[id]);
      assert.equal(engine.freeLeft(award.progress, id), count);
      assert.equal(engine.freeBet(award.progress, id), 20);
      assert.equal(award.balance, previous.balance - 20 + row.win);
      if (id === 2) {
        assert.deepEqual(award.progress.bowls[20], [1, 0, 1]);
        await assertBowls([1, 0, 1]);
      }
      assert.ok(await button('stake-500').isDisabled());
      assert.ok(await page.locator('body.free-mode').count());
      if (!touch) {
        await assertSong(true);
        if (id === 0) {
          await press('audio');
          await assertSong(false);
          await press('audio');
          await assertSong(true);
        }
      }
      if (id === 2) {
        award = await addCredits(5000, '.machine');
        await page.reload();
        await assertGame(id);
        assert.equal(await amount('#balance'), award.balance);
        assert.equal(engine.freeLeft((await read()).progress, id), count);
        await assertBowls([1, 0, 1]);
      }
      const free = await playFreeSpin(id, count - 1, 0);
      assert.match(await page.locator('.round-total').innerText(), new RegExp('\\b' + free.log[0].win + '$'));
      assert.equal(free.balance, award.balance + free.log[0].win);
      await page.reload();
      await assertGame(id);
      assert.equal(engine.freeLeft((await read()).progress, id), count - 1);
      assert.ok(await button('stake-500').isDisabled());

      // 各机台都查零分回合。各选一台核对有、无进行曲的整组赠局结算。
      const until = id === 0 || (id === 1 && preview) ? 0 : count - 2;
      let tail;
      for (let remaining = count - 2; remaining >= until; remaining--) {
        const state = await playFreeSpin(id, remaining, free.log[0].win);
        assert.equal(state.balance, free.balance);
        if (remaining === 2) tail = state;
      }
      if (id === 3 && !touch) {
        const last = await read();
        seedMisses(last, engine.freeLeft(last.progress, id) - 1, {reveal:1});
        await restore(last);
        await playFreeSpin(id, 0, free.log[0].win);
      }
      if (id === 0) {
        assert.equal(await page.locator('body.free-mode').count(), 0);
        assert.ok(await button('stake-500').isEnabled());
        await assertSong(false);
        // 回到最后两次赠局，从此处开启自动不会接着扣下一局的分。
        await restore(tail);
        await startAuto(freeDraw(0, false));
        await page.locator('.celebration.finale').click({ timeout: 10000 });
        const end = await stopped();
        assert.equal(end.seq, tail.seq + 2);
        assert.equal(end.balance, tail.balance);
        await assertMarch(id);
        assert.equal(engine.freeLeft(end.progress, id), 0);
      }
      await restore({ ...baseline, id });
    }

    // 单独核对月、竹、佛三种主题计奖。
    for (const id of [4, 5, 6]) {
      await pick(id);
      const turn = await spin(tickets(id, special[id - 4]));
      assert.equal(turn.log[0].hold, null);
      if (id === 4 && !touch) {
        const repeats = await page.locator('.frame .hot .symbol').evaluateAll(nodes =>
          nodes.map(node => getComputedStyle(node).animationIterationCount));
        assert.ok(repeats.length >= 3 && repeats.every(count => count === '3'), '中奖格应连续强调三次');
      }
      assert.equal(await amount('#win'), [90, 40, 200][id - 4]);
      assert.equal(turn.log[0].featureCount, id === 6 ? 2 : 3);
      if (id === 6 && !touch) {
        // 同样的中奖盘面，手动可继续，自动须等整段进行曲播完。
        await assertMarch(id);
        const song = await page.evaluateHandle(() => window.cues.get('march'));
        const next = await spin(tickets(id, plain));
        assert.ok(await song.evaluate(sound => sound.paused && !sound.ended), '手动下一局应中止本次庆祝');
        assert.equal(await page.locator('canvas.fireworks').count(), 0);
        await song.dispose();
        await startAuto(tickets(id, special[2]), tickets(id, plain));
        await assertMarch(id);
        await page.waitForFunction(() => window.cues.get('march').currentTime >= 13, null, { timeout: 23000 });
        assert.ok(await page.locator('canvas.fireworks').isVisible(), '进行曲仍在播放，礼花却已提前结束');
        await waitSpin(next.seq + 2, 20000);
        assert.ok(await page.evaluate(() => window.cues.get('march').ended), '自动连转截断了进行曲');
        assert.equal(await page.evaluate(() => window.marchRequests), 1);
        await press('auto');
        const afterMusic = await stopped();
        assert.equal(afterMusic.seq, next.seq + 2);
        assert.equal(afterMusic.progress.poolCounts[id][0], turn.progress.poolCounts[id][0] + 3);
        // 音乐测试多转了三局。恢复测试前的奖池，让后面的满格算例在各端起点相同。
        await restore(turn);
      }
    }
    // 按秦皇截图复现双线中奖。轮播只切换线框与文字，不再计奖。
    if (!touch) {
      const saved = await read();
      await pick(3);
      await press('stake-500');
      const before = await read();
      const dual = await spin(tickets(3, [4,3,3,0,4,1,7,4,0,2,2,5,2,1,2]));
      await assertHooves('秦皇普通局');
      await assertMarch(3);
      assert.deepEqual(dual.log[0].lines.map(a => [a.line+1, a.amount]), [[11,300],[12,300]]);
      await page.waitForFunction(() => window.turnTrace.replays.length >= 4);
      assert.deepEqual(await page.evaluate(() => window.turnTrace.replays.slice(0,4)), [11,12,11,12]);
      assert.equal(await amount('#win'), 600);
      assert.equal(await amount('#balance'), before.balance - 500 + 600);
      assert.deepEqual(await read(), dual);
      await press('audio');
      assert.equal(await page.locator('.replaying').count(), 0);
      assert.ok(await page.evaluate(() => window.cues.get('march').paused));
      await press('audio');
      // 截图中两条线的前三格重合，另用两排不同图案核对线框、中奖格和金额。
      await press('stake-10');
      await spin(tickets(3, [4,3,2,4,3,0,4,3,1,1,0,1,0,0,2]));
      for (const [id, y, score] of [[1,1,24],[2,0,30],[1,1,24]]) {
        await page.waitForFunction(line => document.querySelector('.replaying .payline')?.dataset.line === String(line), id);
        const route = page.locator('.replaying .payline');
        assert.equal(await route.getAttribute('points'), [10,30,50].map(x => x + ',' + (10+y*20)).join(' '));
        assert.deepEqual(await page.locator('.frame .cell').evaluateAll(cells =>
          cells.flatMap((cell,i) => cell.matches('.hot') ? [i] : [])), [y,y+3,y+6]);
        assert.ok((await page.locator('#status').innerText()).includes('+' + score));
        assert.equal(await amount('#win'), 54);
      }
      await press('stake-500');
      await spin(tickets(3, [0,4,0,1,4,1,2,4,2,3,3,3,1,1,1]));
      await page.waitForFunction(() => window.turnTrace.replays.length >= 2);
      assert.deepEqual(await page.evaluate(() => window.turnTrace.replays.slice(0,2)), [1,1]);
      // 模拟大缓冲设备冷启动，先返回两帧零时钟，再报告 240 毫秒输出延迟。
      await page.evaluate(() => {
        const proto = AudioContext.prototype;
        const getTime = proto.getOutputTimestamp;
        const latency = Object.getOwnPropertyDescriptor(proto,'baseLatency');
        Object.defineProperty(proto,'baseLatency',{configurable:true,value:.09});
        let attempts = 0;
        proto.getOutputTimestamp = function () {
          if (++attempts <= 2) return {contextTime:0, performanceTime:0};
          Object.defineProperty(proto,'baseLatency',latency);
          proto.getOutputTimestamp = getTime;
          return {contextTime:this.currentTime-.24, performanceTime:performance.now()};
        };
      });
      await spin(tickets(3, plain));
      const offset = await page.evaluate(() => window.longClips[0].offset);
      assert.ok(offset >= .23 && offset < 1.12, '设备冷启动时未正确补偿输出延迟 ' + offset);
      await assertHooves('慢输出普通局');
      assert.equal(await page.locator('.replaying,.frame .payline').count(), 0);
      await pick(saved.id);
      await restore(saved);
    }
    const assertLocked = async hold => {
      if (hold.id === 0) await assertTrains();
      const cells = await page.locator('.frame .cell').evaluateAll((nodes, selector) => nodes.map(cell => {
        const award = cell.querySelector(selector);
        if (cell.matches('.empty')) {
          const before = getComputedStyle(cell, '::before');
          if (cell.childElementCount || !['none', 'normal'].includes(before.content) || before.animationName !== 'none') {
            throw Error('重转空格中不应有占位图案或闪动');
          }
        }
        return [award ? Number(award.querySelector('b').innerText.replace(/,/g, '')) : 0,
          award?.querySelector('small')?.innerText || '', cell.matches('.empty')];
      }), valueSymbol(hold.id));
      assert.deepEqual(cells.map(([amount]) => amount), hold.cells.flat(), names[hold.id] + '格内金额与结算不一致');
      assert.deepEqual(cells.map(([,tier]) => tier), hold.bonuses.flat());
      assert.deepEqual(cells.map(([,,empty]) => empty), hold.cells.flat().map(value => !value));
      assert.equal(await page.evaluate(() => window.effects.has('.empty.flicker')), false);
      if (!hold.done) {
        assert.equal(await amount('#status .tries'), hold.left);
        if (hold.id === 3) {
          assert.equal(await amount('.sun-medallion b:visible'), hold.cells.flat().filter(Boolean).length);
          assert.equal(await page.locator('.gate-pair').count(), 0);
        }
        if (hold.id === 0 || hold.id === 3) {
          assert.equal(await amount('.scene-left b:visible'), hold.left);
          assert.equal(await amount('.scene-counter'), hold.total);
        }
        const english = await page.locator('html').getAttribute('lang') === 'en';
        assert.equal(await button('spin').innerText(), english ? 'SPIN' : '旋转');
        assert.doesNotMatch(await page.locator('.strip').innerText(), /re-spin|重转|记录|history/i);
      }
      assert.equal(await button('switch').isDisabled(), !hold.done);
    };
    const assertPayout = async (start, state, round, jackpot) => {
      const hold = state.log[0].hold;
      assert.equal(hold.done, true);
      assert.equal(hold.round, round);
      assert.equal(hold.jackpot, jackpot);
      assert.equal(hold.tier, jackpot ? 'GRAND' : '');
      assert.equal(hold.total, hold.cells.flat().reduce((sum, value) => sum + value, jackpot));
      assert.equal(state.seq, start.seq);
      assert.equal(state.balance, start.balance + hold.total);
      assert.equal(await amount('#win'), start.log[0].win + hold.total);
      const cells = hold.cells.flat().flatMap((value, index) => value ? [index] : []);
      const trace = await page.evaluate(() => window.turnTrace);
      assert.deepEqual([...trace.cells].sort((a, b) => a - b), cells, '应逐个展示全部有金额的格子');
      assert.equal(trace.sums.at(-1), hold.total, '最后一笔应包含实际开出的奖池');
      assert.equal(trace.wins.at(-1), start.log[0].win + hold.total);
      const cue = hold.id === 0 ? 'rail-win' : 'march';
      assert.deepEqual(trace.cues.filter(([name]) => name === cue), [[cue, cells.length]]);
      await assertMarch(hold.id);
      await assertLocked(hold);
    };
    const assertRoll = async () => {
      const trace = await page.evaluate(() => window.turnTrace);
      assert.equal(trace.rolling, 5, '锁格时五列应同时起转');
      assert.equal(trace.moving, touch ? 0 : 5, '正常动效下所有列都应实际滚动，包括已锁满的列');
      assert.deepEqual(trace.landings, [5, 4, 3, 2, 1, 0], '停轴应逐列完成');
      assert.equal(await page.locator('.frame .hold-strip,.frame .reel.rolling').count(), 0);
      return trace;
    };
    // 第八版原盘中 1,250 分。新版启用更多中奖线。同一组车头均应只加 1,750 分。
    await pick(0);
    const beforeRail = await read();
    const rail = railBeforeLast(baseline, engine.settleV8);
    const currentRail = railBeforeLast(baseline, engine.settle);
    for (const saved of [rail, currentRail]) {
      await restore(saved);
      await assertLocked(saved.log[0].hold);
      const result = await spin(drop(0));
      await assertCue('steam-whistle');
      assert.ok(await page.evaluate(() => {
        const horn = window.cues.get('steam-whistle');
        return horn.duration / horn.playbackRate < 2.72*.68 && horn.ended &&
          !window.cues.has('coin-bucket') && !window.played.some(s => Math.abs(s-3.6)<.01 || Math.abs(s-1.9696)<.01);
      }),'列车锁格末转应仅鸣一次双汽笛，并在末轴前收尾');
      const total = saved === rail ? 3000 : 3750;
      assert.equal(result.log[0].hold.total, 1750);
      assert.equal(result.balance, saved.balance + 1750);
      assert.equal(await amount('#win'), total);
      assert.equal(await amount('#balance'), result.balance);
      await assertCue('rail-win');
      await assertMarch(0);
      const trace = await assertRoll();
      const cells = saved.log[0].hold.cells.flat();
      assert.deepEqual([...trace.cells].sort((a, b) => a - b), cells.flatMap((v, i) => v ? [i] : []));
      assert.deepEqual(trace.cues.filter(([name]) => name === 'rail-win'), [['rail-win', 9]]);
      let sum = 0;
      for (const i of trace.cells) {
        sum += cells[i];
        assert.ok(trace.sums.includes(sum), '锁格合计缺少 ' + sum + '，实际 ' + trace.sums);
        assert.ok(trace.wins.includes(sum + saved.log[0].win), '本局赢分缺少 ' + (sum + saved.log[0].win));
      }
      assert.ok(trace.wins.every((v, i) => !i || v >= trace.wins[i - 1]), '派奖不能先亮最终总额再回退');
      const song = await page.evaluateHandle(() => window.cues.get('rail-win'));
      const next = await spin(tickets(0, plain));
      assert.ok(await song.evaluate(sound => sound.paused && !sound.ended), '下一局须中止开奖音乐');
      await song.dispose();
      assert.equal(next.seq, 2);
      assert.equal(next.log[0].cost, 500);
      assert.equal(next.balance, result.balance - 500);
    }

    // 派奖中按一次旋转应马上开下一局。直接刷新则仅恢复已经入账的奖。
    for (const skip of [true, false]) {
      await restore(currentRail);
      await fixed(drop(0), tickets(0, plain));
      await press('spin');
      await page.locator('body.paying .frame .cell.collecting').first().waitFor();
      const saved = await read();
      assert.equal(saved.balance, currentRail.balance + 1750);
      if (skip) {
        await press('spin');
        await idle();
        const next = await read();
        assert.equal(next.seq, 2);
        assert.equal(next.balance, saved.balance - 500);
        assert.equal(next.log[0].cost, 500);
        assert.equal(next.log[1].hold.total, 1750);
        assert.equal(await page.evaluate(() => window.cues.has('rail-win')), false);
      }
      await page.reload();
      await idle();
      assert.equal(await amount('#balance'), saved.balance - (skip ? 500 : 0));
      assert.equal(await amount('#win'), skip ? 0 : 3750);
      assert.equal(await page.locator('.cell.collecting').count(), 0);
      assert.equal(await page.evaluate(() => window.cues.size), 0);
    }
    await restore(beforeRail);
    // 逐转核对实际盘面。首盘可锁多格，之后每次只允许一格新增或复加。
    assert.deepEqual(ids.map(id => engine.respinCount(id)), [5, 8, 20, 3, 3, 3, 3, 8]);
    for (const id of ids) {
      await pick(id);
      const rounds = engine.respinCount(id);
      const extended = id === 4 || (id === 2 && preview);
      const prizes = id === 0 || extended;
      if (id === 4) {
        const history = await read();
        seedMisses(history, 10);
        await restore(history);
        const pots = engine.pools(history.progress, id, 20);
        assert.ok(pots.MAJOR > 1000 && pots.GRAND > 10000);
        await assertMeters(pots);
      }
      const initial = prizes ? fiveLocked : almostFull.with(1, 0);
      const start = await spin([...tickets(id, initial), 0, 199]);
      const original = start.log[0].hold;
      assert.equal(start.log[0].ruleVersion, 9);
      assert.equal(original.version, 9);
      assert.equal(original.left, rounds);
      assert.deepEqual(original.cells.flat(), initial.map(code => code === 5 ? 4 : 0));
      await assertLocked(original);
      await assertMeters(original.pools);
      let state = start;
      const respin = async (index, offset, delta) => {
        const before = state.log[0].hold;
        const values = before.cells.flat();
        const added = index !== undefined && !values[index];
        if (index !== undefined) values[index] += delta;
        state = await spin(drop(id, index, offset));
        const hold = state.log[0].hold;
        assert.equal(hold.round, before.round + 1);
        assert.equal(hold.events.length, hold.round);
        assert.equal(hold.events.at(-1), index === undefined ? 9999 : index * engine.dropTickets(id) + offset);
        assert.equal(hold.left, hold.done ? 0 : added ? rounds : before.left - 1);
        assert.deepEqual(hold.initial, original.cells);
        assert.deepEqual(hold.cells.flat(), values, names[id] + '单次重转只能改变选定的一格');
        assert.equal(await page.evaluate(() => window.maxFalling), touch || index === undefined ? 0 : 1,
          names[id] + '同一时刻只允许一个图案落下');
        await assertRoll();
        if (!hold.done) assert.equal(state.balance, start.balance);
        await assertLocked(hold);
        return hold;
      };

      await respin(0, 49, 2);
      assert.ok(await page.evaluate(() => window.effects.has('+2')), names[id] + '缺少原位加分提示');
      if (id === 0) {
        const repeat = await respin(0, 49, 2);
        assert.equal(repeat.cells[0][0], 8);
        assert.equal(repeat.total, 24);
        await page.reload();
        await assertGame(id);
        await assertLocked(repeat);
        assert.equal(await page.locator('.frame .gain').count(), 0);
      }
      await respin(1, 51, 6);
      if (prizes) {
        await respin(2, 52, 12);
        await respin(3, 72, 20);
      }

      if (extended) {
        const regularTime = await page.evaluate(() => window.spinTime);
        // 到最后一转分两路，旧格加值结算，或在空格落下小奖并续转。
        for (let remaining = rounds - 1; remaining >= 1; remaining--) {
          const miss = await respin();
          assert.equal(miss.left, remaining);
        }
        await page.reload();
        await assertGame(id);
        await assertLocked(state.log[0].hold);
        const last = state;
        const end = await respin(0, 49, 2);
        const lastTime = await page.evaluate(() => window.spinTime);
        assert.ok(lastTime > 0 && lastTime < regularTime, '最后一转应加速 ' + [regularTime, lastTime]);
        assert.equal(end.total, 62);
        await assertPayout(start, state, rounds + 4, 0);
        await restore(last);
        state = last;
      }

      if (prizes) {
        await respin(5, 76, 40);
        assert.ok(await page.locator('.tries.renewed').isVisible());
        await respin(6, 78, 200);
        await respin(7, 79, original.pools.MAJOR);
        const renewed = await respin(10, 79, 1000);
        assert.deepEqual(renewed.bonuses.flat().filter(Boolean), ['MINI', 'MINOR', 'MAJOR', 'MAJOR']);
        assert.equal(await page.evaluate(() => window.effects.has('.pool-flight')), !touch);
        assert.equal(engine.pools(state.progress, id, 20).MAJOR, 1000);
        await assertMeters(engine.pools(state.progress, id, 20));
        await page.reload();
        await assertGame(id);
        await assertLocked(renewed);
        await respin(11, 72, 20);
        await respin(12, 72, 20);
      }
      const full = await respin(14, 72, 20);
      await assertPayout(start, state, extended ? rounds + 10 : id === 0 ? 12 : 3, original.pools.GRAND);
      assert.equal(full.total, id === 4 ? 12363 : id === 0 ? 12362 : extended ? 12360 : 10080);
      if (id === 4) await assertMeters(engine.pools(engine.fresh(), id, 20));
      if (id === 2) await assertBowls(state.progress.bowls[20]);
    }

    await pick(0);
    await restore(baseline);
    await page.evaluate(() => { window.traceCoins = true; });
    const miners = await spin(tickets(0, minerLine));
    assert.deepEqual(miners.log[0].lines, [{ line: 0, symbol: 4, count: 3, amount: 30 }]);
    const icons = page.locator('.frame .hot .miner-icon');
    assert.equal(await icons.count(), 3);
    const cheers = await icons.evaluateAll(nodes => nodes.map(node => {
      const active = node.getAnimations({ subtree: true });
      const enlarged = active.some(action => action.animationName === 'cheer' &&
        action.effect.getKeyframes().some(frame => /scale\(1\.\d+/.test(frame.transform)));
      return enlarged && active.some(action => action.animationName === 'laugh');
    }));
    assert.deepEqual(cheers, Array(3).fill(!touch), '矿工连线应放大并笑，减少动态时关闭');
    await assertCue('laugh');
    await assertMarch(0);
    assert.equal(await page.locator('canvas.fireworks').isVisible(), !touch);
    if (!touch) await page.waitForFunction(() => window.effects.has('rising'));
    await press('audio');
    await page.waitForFunction(() => [...window.cues.values()].every(sound => sound.paused || sound.ended));
    await restore(baseline);
    await spin(tickets(0, fiveLocked));
    assert.equal(await page.locator('.frame .held').count(), 5);
    if (!touch) {
      assert.ok(await page.evaluate(() => window.effects.has('.track .express')));
      const reaction = await page.locator('.miner :is(.nod,.lift,.swing)').evaluateAll(nodes =>
        nodes.filter(node => node.getAnimations().some(animation => animation.playState === 'running')).length);
      assert.equal(reaction, 3, '触发列车时矿工应点头、提灯并摆灯');
    }
    assert.ok(await page.evaluate(() => window.played.some(duration => Math.abs(duration - 4.38) < .01)),
      '未检测到奖励局的专用汽笛声');
    await press('audio');
    const muted = await read();
    assert.equal(muted.sound, false);

    // 普通局触发锁格后立即刷新，确认不重复扣分。
    await restore({ ...baseline, sound: false });
    assert.equal(await button('audio').getAttribute('aria-pressed'), 'false');
    await fixed(tickets(0, almostFull));
    await press('spin');
    // 直接读五条动画的时长，避免用测试机的帧率判断停轴顺序。
    const durations = await page.locator('.reels .reel').evaluateAll(reels =>
      reels.map(reel => reel.firstElementChild.getAnimations()[0]?.effect.getTiming().duration ?? 0));
    assert.deepEqual(durations, touch ? [0,0,0,0,0] : [1120,1520,1920,2320,2720]);
    await page.reload();
    await idle();
    assert.equal(await amount('#balance'), 13930);
    assert.equal(await page.locator('.frame .held').count(), 14);
    assert.ok(await button('switch').isDisabled());
    await press('language');
    await page.reload();
    await assertLanguage('zh-CN');
    assert.equal(await page.locator('.frame .held').count(), 14);
    await assertTrains();
    await press('language');
    await assertLanguage('en');
    await startAuto(drop(0, 14));
    const full = await stopped();
    assert.equal(await page.evaluate(() => window.cues.size), 0);
    assert.equal(full.seq, 1);
    assert.equal(engine.freeLeft(full.progress, 0), 0);
    assert.equal(full.log[0].hold.jackpot, 10000);
    assert.equal(full.balance, 24006);
    await page.reload();
    assert.equal(await amount('#balance'), full.balance);
    await assertLocked(full.log[0].hold);
    assert.equal(await amount('#win'), 14026);
    const paid = await spin(tickets(0, plain));
    assert.equal(paid.log[0].cost, 20);
    assert.equal(paid.balance, full.balance - 20);
    assert.deepEqual(await page.evaluate(() => window.played), []);
    // 刷新还原真实随机源。连续触发三次，只容许新增一局并据盘面复算。
    await page.reload();
    await pick(1);
    await press('stake-50');
    assert.equal(await amount('#bet'), 50);
    await button('spin').evaluate(node => {
      node.click();
      node.click();
      node.click();
    });
    await idle();
    const random = await read();
    assert.equal(random.seq, 3);
    const result = engine.settle(1, 50, paid.progress, random.log[0].grid);
    assert.equal(random.log[0].cost, 50);
    assert.equal(random.log[0].win, result.win);
    assert.equal(random.balance, paid.balance - result.cost + result.win);
    assert.equal(await amount('#balance'), random.balance);
    assert.equal(await amount('#win'), result.win);

    random.log[0].lines = null;
    await restore(random);
    await press('rules');
    assert.ok(await page.locator('#panel .mini.reels').count());
    await page.locator('#close').click();
    await press('audio');
    assert.deepEqual((await read()).log[0].lines, result.lines);
    assert.equal(await page.locator('#notice').isVisible(), false);
    await restore({ ...random, balance: random.balance + 1 });
    assert.equal(await amount('#balance'), 10000);
    assert.ok(await page.locator('#notice').isVisible());

    // 二、五版连续两次落空即结束，六版固定五次。七、八版续转也只抽一格。
    await pick(4);
    const grid = [[5, 7, 1], [2, 5, 7], [7, 4, 5], [5, 1, 0], [2, 5, 4]];
    const start = engine.fresh();
    for (const [version, settle] of [[2, engine.settleLegacy], [5, engine.settleV5], [6, engine.settleV6],
      [7, engine.settleV7], [8, engine.settleV8]]) {
      const old = settle(4, 20, start, grid);
      const balance = 10000 - old.cost + old.win;
      const row = { id: 4, seq: 1, time: Date.now(), bet: 20, balance, before: start, grid,
        cost: old.cost, win: old.win, hold: old.hold };
      if (version >= 5) Object.assign(row, old);
      await restore({ id: 4, seq: 1, bet: 20, balance, sound: false, fast: true, progress: old.state, log: [row] });
      assert.equal(await page.locator('.frame .held').count(), 5);
      const rounds = version >= 7 ? 4 : version === 6 ? 5 : 2;
      let resumed;
      for (let round = 1; round <= rounds; round++) {
        resumed = await spin(version >= 7 ? drop(4, round === 1 ? 1 : undefined, 51) : []);
        assert.equal(resumed.log[0].hold.round, round);
        assert.equal(resumed.log[0].hold.done, round === rounds);
        if (version >= 7) {
          const hold = resumed.log[0].hold;
          assert.equal(hold.version, version);
          assert.deepEqual(hold.cells.flat(), old.hold.cells.flat().with(1, 6));
          assert.equal(hold.left, rounds - round);
          await assertLocked(hold);
        }
      }
      assert.ok(!('fast' in resumed));
      assert.equal(await button('auto').getAttribute('aria-pressed'), 'false');
      assert.equal(resumed.log[0].ruleVersion, version);
      assert.equal(resumed.balance, balance + (version >= 7 ? 26 : 20));
      await spin(tickets(4, plain));
      await page.reload();
      await assertGame(4);
      assert.deepEqual((await read()).log.map(record => record.ruleVersion), [9, version]);
      assert.equal(await page.locator('#notice').isVisible(), false);
    }

    // 历史赠局按当时的次数恢复，下一转采用当前的盘面与结算规则。
    await pick(0);
    for (const [version, settle, count] of [[3, engine.settleV3, 5], [4, engine.settleV4, 20]]) {
      const legacyGrid = [[1, 7, 1], [2, 4, 7], [7, 4, 4], [3, 1, 0], [2, 5, 4]];
      if (version === 4) legacyGrid[3][0] = 7;
      const legacy = settle(0, 20, start, legacyGrid);
      const credits = 10000 - legacy.cost + legacy.win;
      const oldRow = { ...legacy, id: 0, seq: 1, time: Date.now(), bet: 20, balance: credits, before: start };
      delete oldRow.rawGrid;
      await restore({ ...baseline, seq: 1, balance: credits, progress: legacy.state, log: [oldRow] });
      assert.equal(engine.freeLeft((await read()).progress, 0), count);
      await playFreeSpin(0, count - 1, 0);
      await page.reload();
      await assertGame(0);
      assert.deepEqual((await read()).log.map(record => record.ruleVersion), [9, version]);
      assert.equal(await page.locator('#notice').isVisible(), false);
    }
    assert.deepEqual(errors, []);
    console.log('通过', touch ? '触控 390×844' : '桌面 1440×900', file);
  } catch (error) {
    const failure = [file, ...errors, error.stack].join('\n');
    console.error('入口未通过', failure);
    throw new Error(failure);
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    console.log('Chrome', browser.version());
    await checkMobileAudio(browser);
    await checkReelAudio(browser);
    const errors = [];
    // 便携文件内嵌多张图集，批量验收时限制解码并发。
    for (let i = 0; i < entries.length; i += 4) {
      const checks = await Promise.allSettled(entries.slice(i, i + 4).map(entry => check(browser, entry)));
      errors.push(...checks.filter(item => item.status === 'rejected').map(item => item.reason));
    }
    if (errors.length) throw new AggregateError(errors, '浏览器回归失败');
  } finally {
    await browser.close();
  }
}

// macOS 上 Chrome 的崩溃报告进程可能继续持有输出管道。等全部断言及浏览器关闭完成后收尾。
main().then(
  () => process.stdout.write((audioOnly ? '音频专项' : '全部入口') + '验收通过，浏览器已关闭。\n', () => process.exit(0)),
  error => {
    console.error(error);
    process.stderr.write('', () => process.exit(1));
  }
);
