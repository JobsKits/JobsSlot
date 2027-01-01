'use strict';

const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const root = resolve(__dirname, '../../../../../..');
const entry = pathToFileURL(resolve(root, '项目代码/前端/Web端/JavaScript/index.html')).href;
const evidence = resolve(root, '.项目相关报告/机台实测');
const button = (page, name) => page.locator('[data-act="' + name + '"]');
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('goldrail.v2.play')));
const number = async (page, selector) => Number((await page.locator(selector).innerText()).replaceAll(',', ''));
const range = n => Array.from({length:n}, (_,i) => i);
const wide = n => [n >> 8, n & 255];
const miss = n => range(n).flatMap(() => wide(999));

async function open(browser, id, stake) {
  const page = await browser.newPage({
    viewport:id === 8 ? {width:480,height:945} : {width:1180,height:950},
    deviceScaleFactor:2, reducedMotion:'reduce'
  });
  page.setDefaultTimeout(7000);
  page.on('pageerror', e => console.error(e));
  page.on('console', m => { if (m.type() === 'warning') console.warn(m.text()); });
  await page.goto(entry);
  await button(page, 'language').click();
  await button(page, 'pick-'+id).click();
  await button(page, 'stake-'+stake).click();
  assert.equal(await number(page, '#bet'), stake);
  return page;
}

// 仅替换当前隔离页面的一次抽取源，跨 32 字节缓冲区依次续读。结算和动画均走正式按钮。
async function spin(page, bytes, action='spin') {
  const prior = await saved(page);
  await page.evaluate(input => {
    let at = 0;
    Object.defineProperty(crypto, 'getRandomValues', {
      configurable:true,
      value(target) {
        if (at >= input.length) throw Error('测试票据用尽');
        target.fill(0);
        target.set(input.slice(at, at + target.length));
        at += target.length;
        return target;
      }
    });
  }, bytes);
  await button(page, action).click();
  await page.waitForSelector('[data-act="rules"]:enabled');
  await page.evaluate(() => { delete crypto.getRandomValues; });
  const state = await saved(page);
  const row = state.log[0];
  assert.equal(state.seq, prior.seq + 1, '每次按键仅推进一局');
  assert.equal(await number(page, '#win'), row.win * row.stakeFactor);
  assert.equal(await number(page, '#balance'), state.balance);
  assert.equal(state.balance, prior.balance + (row.win - row.cost) * row.stakeFactor);
  return row;
}

async function refresh(page) {
  const before = await saved(page);
  await page.reload();
  await page.waitForSelector('[data-act="rules"]:enabled');
  const after = await saved(page);
  assert.equal(after.seq, before.seq);
  assert.equal(after.balance, before.balance);
  assert.deepEqual(after.progress, before.progress);
  assert.equal(await number(page, '#balance'), before.balance, '刷新不可重复入账或回退余额');
}

async function capture(page, name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, image => image.decode()));
  });
  await page.locator('.machine').screenshot({
    path:resolve(evidence,name+'.jpg'), quality:94, animations:'disabled'
  });
}

const reds = [0,2,4,7,11,14];
const plain = i => [...wide(500),Math.floor(i/3)];
const sixReds = range(15).flatMap(i=>reds.includes(i) ? [...wide(0),i===14?4:0] : plain(i));
async function jade(browser) {
  const page = await open(browser, 10, 100);
  const offer = await spin(page,sixReds);
  assert.equal(offer.ruleVersion,11);
  assert.equal(offer.feature.mode,'choose');
  assert.equal(await button(page,'spin').isDisabled(),true);
  assert.equal(await button(page,'auto').isDisabled(),true);
  await refresh(page);
  await capture(page,'11-福寿玉盘-三项奖励');
  const first = await spin(page,[],'jade-lock');
  assert.equal(first.cost,0);
  assert.equal(first.feature.mode,'jade');
  assert.equal(first.feature.base,100);
  assert.equal(first.gifts,6);
  assert.equal(first.balance,9900);
  assert.equal(await page.locator('.held .disc-red').count(),6);
  assert.equal(await button(page,'factor').isDisabled(),true);
  // 空格 3、10 先抽到绿，12 最后才抽到黄。实际结算必须先给黄盘 100，再依次复制 200、400。
  const landings = range(15).filter(i=>!reds.includes(i)).flatMap(i=>wide(i===12?0:[3,10].includes(i)?50:999));
  const second = await spin(page,landings);
  assert.deepEqual(second.gains.map(g=>[g.i,g.kind,g.value]),[[12,'yellow',100],[3,'green',200],[10,'green',400]]);
  assert.equal(second.balance,9900);
  assert.equal(second.feature.left,5);
  assert.equal(await number(page,'.disc-score strong'),800);
  await refresh(page);
  assert.equal(await number(page,'.disc-score strong'),800);
  assert.equal(await page.locator('.held').count(),9);
  assert.equal(await page.locator('.round-total').innerText(),'累计 800');
  await capture(page,'11-福寿玉盘-逐次复加');
  for (let left=4;left>=0;left--) {
    const row = await spin(page,miss(6));
    assert.equal(row.feature.left,left);
    assert.equal(row.cost,0);
    assert.equal(row.bonus,left ? 0 : 800);
    assert.equal(row.balance,left ? 9900 : 10700);
  }
  await refresh(page);
  assert.equal((await saved(page)).progress.extras[10].feature,null);
  assert.equal(await number(page,'#win'),800);
  assert.equal(await button(page,'factor').isEnabled(),true);
  console.log('11 通过，六红 100，黄盘后绿盘复加到 800，最终余额 10,700');
  await page.close();
}

async function jadeFull(browser) {
  const page = await open(browser,10,100);
  await page.setViewportSize({width:390,height:844});
  for (let i=0;i<4;i++) await button(page,'jade-gold').click();
  await refresh(page);
  assert.equal((await saved(page)).jadeGold,5);
  const full = await spin(page,range(15).flatMap(()=>[...wide(0),0]));
  assert.equal(full.jackpot,50000);
  assert.equal(full.balance,59900);
  assert.equal(await button(page,'jade-lock').count(),0);
  assert.equal(await button(page,'jade-gold').isDisabled(),true);
  await refresh(page);
  const chosen = await spin(page,[],'jade-shine');
  assert.equal(chosen.feature.left,6);
  assert.equal(chosen.feature.bank,150);
  assert.equal(chosen.balance,59900);
  await refresh(page);
  const enhanced = await spin(page,range(15).flatMap(i=>[...wide(100),Math.floor(i/3)]));
  assert.equal(enhanced.cells.filter(c=>c.gilded).length,12);
  assert.equal(await page.locator('.gilded').count(),12);
  console.log('11 通过，满盘先派特奖，只能选整盘。金辉 6 转保留金档和初始总额');
  await page.close();
}

async function jadeFree(browser) {
  const page = await open(browser,10,100);
  await button(page,'factor').click();
  await spin(page,sixReds,'auto');
  assert.equal(await button(page,'auto').getAttribute('aria-pressed'),'false');
  const chosen = await spin(page,[],'jade-free');
  assert.equal(chosen.gifts,8);
  assert.equal(chosen.balance,9800);
  const row = await spin(page,range(15).flatMap(i=>[4,7,10].includes(i)?wide(999):plain(i)));
  assert.equal(row.gifts,3);
  assert.equal(row.feature.left,10);
  assert.equal(row.feature.bank,400);
  assert.equal(row.bonus,0);
  assert.equal(await number(page,'.disc-score strong'),800);
  assert.equal(await page.locator('.cell .disc-yellow').count(),3);
  assert.equal(row.lines[0].paths.length,3);
  assert.equal(row.win,90);
  assert.equal(row.balance,9980);
  await refresh(page);
  await capture(page,'11-福寿玉盘-整盘续转');
  for (let n=9;n>=0;n--) {
    const last = await spin(page,range(15).flatMap(plain));
    assert.equal(last.feature.left,n);
    assert.equal(last.cost,0);
    assert.equal(last.win,n?0:400);
    assert.equal(last.balance,n?9980:10780);
  }
  await refresh(page);
  assert.equal((await saved(page)).progress.extras[10].feature,null);
  console.log('11 通过，自动暂停，福运八转，三黄续三转，倍率与期末一次结算');
  await page.close();
}

async function jadePick(browser) {
  const page = await open(browser,10,100);
  await page.setViewportSize({width:390,height:844});
  const board = range(15).flatMap(i=>i===7?wide(998):plain(i));
  const offer = await spin(page,[...board,...wide(0)]);
  assert.equal(offer.feature.mode,'pick');
  assert.equal(await page.locator('.jade-picks button').count(),12);
  await spin(page,wide(940),'jade-pick-11');
  await spin(page,wide(5),'jade-pick-3');
  await spin(page,wide(930),'jade-pick-8');
  await refresh(page);
  assert.equal(await page.locator('.jade-picks button:disabled').count(),3);
  await capture(page,'11-福寿玉盘-翻牌');
  const paid = await spin(page,wide(955),'jade-pick-0');
  assert.equal(paid.match,2);
  assert.equal(paid.win,5000);
  assert.equal(paid.balance,14900);
  assert.equal(await button(page,'spin').isEnabled(),true);
  await refresh(page);
  assert.equal((await saved(page)).progress.extras[10].pot,0);
  console.log('11 通过，合盖翻牌，刷新保留已翻牌面，三个大奖仅派一次');
  await page.close();
}

async function gongs(browser) {
  const page = await open(browser,9,100);
  const seed = [1,...range(15).flatMap(i=>[1,6,11].includes(i)?wide(150):[...wide(500),Math.floor(i/3)])];
  const initial = await spin(page,seed);
  assert.equal(initial.feature.mode,'gold');
  assert.equal(initial.feature.base,200);
  assert.equal(initial.balance,10100);
  assert.equal(initial.gifts,3);
  const blank = await spin(page,miss(15));
  assert.equal(blank.feature.left,2);
  const repeat = await spin(page,range(15).flatMap(i=>wide([4,10].includes(i)?0:999)));
  assert.deepEqual(repeat.gains.map(g=>g.value),[200,200]);
  assert.equal(repeat.feature.left,3);
  assert.equal(repeat.balance,10500);
  assert.equal(await page.locator('.cell .disc-gold').count(),2);
  assert.equal(await number(page,'.disc-score strong'),600);
  await capture(page,'10-雷鸣金锣-双锣复加');
  await refresh(page);
  for (let left=2;left>=0;left--) {
    const row = await spin(page,miss(15));
    assert.equal(row.feature.left,left);
    assert.equal(row.balance,10500);
  }
  await refresh(page);
  assert.equal((await saved(page)).progress.extras[9].feature,null);
  console.log('10 通过，三绿开局 200，两枚金锣追加 400，最终余额 10,500');
  await page.close();
}

async function pack(browser) {
  const page = await open(browser,8,10);
  await button(page,'factor').click();
  assert.equal(await number(page,'#bet'),20);
  const ranks = [3,4,5,0, 1,2,6,7, 8,7,6,2, 0,1,3,4, 5,6,2,1];
  const first = await spin(page,[...ranks,0,1,0,1,0,90,2,...wide(830)]);
  assert.equal(first.wheel,1);
  assert.equal(first.gifts,5);
  assert.equal(first.feature.stacks,2);
  assert.equal(first.balance,9980);
  assert.equal(await button(page,'factor').isDisabled(),true);
  const next = await spin(page,[...ranks,0,0,99,99,99]);
  assert.equal(next.cost,0);
  assert.equal(next.feature.left,4);
  assert.equal(await page.locator('.reel:has(.pack-wild)').count(),2);
  assert.equal(await page.locator('.cell .pack-wild').count(),8);
  // 五条启用线每条各押 2，第三列命中白狼、图腾、灰狼、J、图腾。
  assert.deepEqual(next.lines.map(line=>line.amount),[18,16,20,8,16]);
  assert.equal(next.win,78);
  assert.equal(await number(page,'#win'),156);
  assert.equal(next.balance,10136);
  await capture(page,'09-月影狼谷-双列百搭');
  await refresh(page);
  assert.equal(await number(page,'#bet'),20);
  assert.equal(await page.locator('.cell .pack-wild').count(),8);
  for (let left=3;left>=0;left--) {
    const row = await spin(page,[...ranks,3,3,99,99,99]);
    assert.equal(row.feature.left,left);
    assert.equal(row.cost,0);
    assert.equal(row.balance,10136);
    assert.equal(await page.locator('.reel:has(.pack-wild)').count(),2);
    assert.equal(await page.locator('.cell .pack-wild').count(),8);
  }
  await refresh(page);
  assert.equal((await saved(page)).progress.extras[8].feature,null);
  assert.equal(await button(page,'factor').isEnabled(),true);
  console.log('09 通过，转盘送 5 次，每次保底 2 列，首转 78 × 2 = 156');
  await page.close();
}

(async()=>{
  mkdirSync(evidence,{recursive:true});
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    await Promise.all([jade(browser),jadeFree(browser),jadePick(browser),jadeFull(browser)]);
    await gongs(browser);
    await pack(browser);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
