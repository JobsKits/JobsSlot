// 新机台按每次按键保存抽取序列。动画、回放和刷新都不再抽取。
(function () {
  'use strict';
  const E = typeof module !== 'undefined' ? require('./Engine.js') : window.SlotEngine;
  const factors = [1,2,3,5];
  const tiers = ['mini','minor','major','mega'];
  const initialMeters = [5,5,5,16];
  const rows = id => id === 8 ? 4 : 3;
  const routes = [[1,1,1,1,1],[2,2,2,2,2],[0,0,0,0,0],[3,3,3,3,3],[0,1,2,1,0],
    [3,2,1,2,3],[1,0,1,0,1],[2,3,2,3,2],[0,1,2,3,3],[3,2,1,0,0],
    [2,1,0,1,2],[1,2,3,2,1],[0,0,1,0,0],[3,3,2,3,3],[1,2,1,2,1],
    [2,1,2,1,2],[0,1,1,1,0],[3,2,2,2,3],[1,0,0,0,1],[2,3,3,3,2],
    [1,1,2,1,1],[2,2,1,2,2],[0,0,1,2,3],[3,3,2,1,0],[1,2,2,2,1]];
  const faces = [
    ['9','10','J','Q','K','A','totem','white','gray'],
    ['如意结','灯笼','元宝','金龙','宝珠','招财猫'],
    ['青竹','莲花','玉璧','陶俑','金龙','玉玺']
  ];
  const sum = cells => cells.reduce((v,c) => v + (c?.value || 0),0);
  const count = cells => cells.filter(Boolean).length;
  const paths = id => id === 8 ? routes : E.lines;
  const feature = (state,id) => state.extras?.[id]?.feature || null;
  const meters = (state,amount) => state.extras?.[8]?.meters?.[amount] || initialMeters;
  const progress = (mode,left,bet,factor,cells,base=0) =>
    ({mode,left,bet,factor,cells,base,turn:0,landed:0,total:0});
  const grand = bet => bet * 500;

  function linesFor(id,cells,bet) {
    const lines = [];
    const ranks = faces[id-8];
    paths(id).slice(0,E.lineCount(bet)).forEach((path,line) => {
      const sequence = path.map((y,x) => cells[x*rows(id)+y]?.kind);
      const kind = sequence.find(k => k !== 'wild') || ranks.at(-1);
      const rank = ranks.indexOf(kind);
      if (rank < 0) return;
      let length = 0;
      while (length < 5 && [kind,'wild'].includes(sequence[length])) length++;
      if (length < 3) return;
      const pay = (rank+2)*[1,3,8][length-3];
      lines.push({line,count:length,symbol:kind,amount:pay*E.lineStake(bet,line)});
    });
    return lines;
  }

  // 玉盘以同一转的全部黄盘为先，绿盘按逐列、由上到下的顺序取实时合计。
  function topUp(f,landings) {
    const cells = f.cells.slice();
    const gains = [];
    let left = f.left - 1;
    for (const kind of ['yellow','green','extra']) {
      landings.forEach((item,i) => {
        if (item !== kind || cells[i]) return;
        if (kind === 'extra') {
          if (f.turn < 12) { left++; gains.push({i,kind,value:0}); }
          return;
        }
        const value = kind === 'yellow' ? f.base : sum(cells);
        cells[i] = {kind,value};
        gains.push({i,kind,value});
      });
    }
    return {cells,gains,left:count(cells) === 15 ? 0 : left};
  }

  // 每种金档总权重相近，窄档集中在高阶图案，宽档可出现更多种金饰和更大的红盘。
  const jadeReds = [[1,2,3,4,5],[1,1,3,4,6],[1,1,2,4,7],[1,1,2,3,8],[1,1,1,3,9]];
  const jadeAwards = [5,15,50,500];
  const jadeModes = {free:8,shine:6,lock:6};
  const wild = c => ['wild','goldWild','yellow'].includes(c.kind);
  const jadePay = (rank,count,bet,multiplier=1) =>
    Math.floor((rank+2)*[1,3,8][count-3]*bet*multiplier/20);

  // 第一列没有替代符。逐个首格向右延伸到首个断列，只结算最长路径。
  function jadeWays(cells,bet) {
    const groups = new Map();
    for (let y=0;y<3;y++) {
      const symbol = cells[y].kind;
      const rank = faces[2].indexOf(symbol);
      if (rank < 0) continue;
      let ways = [[y]];
      for (let x=1;x<5;x++) {
        const matches = [0,1,2].filter(i => {
          const c = cells[x*3+i];
          return c.kind === symbol || wild(c);
        });
        if (!matches.length) break;
        ways = ways.flatMap(path=>matches.map(i=>path.concat(i)));
      }
      const count = ways[0].length;
      if (count < 3) continue;
      for (const path of ways) {
        const route = path.map((row,x)=>cells[3*x+row]);
        const goldWild = route.some(c=>c.kind==='goldWild');
        const gilded = goldWild || route.some(c=>c.gilded);
        const multiplier = goldWild ? 4 : gilded ? 2 : 1;
        const key = rank+'-'+multiplier;
        if (!groups.has(key)) groups.set(key,{line:groups.size,symbol,count,multiplier,paths:[],amount:0});
        const group = groups.get(key);
        group.paths.push(path);
        group.amount += jadePay(rank,count,bet,multiplier);
      }
    }
    return [...groups.values()];
  }

  function jadeGrid(take,bet,gold,stage,base) {
    const paid = stage === 'base';
    const cutoff = Math.round((stage === 'shine' ? 660 : 300)/gold);
    return Array.from({length:15},(_,i)=>{
      const middle = i>=3 && i<12;
      const n = take(1000);
      if (paid && n<149) {
        const units = [1,2,3,4,5,...jadeReds[gold-1]];
        return {kind:'red',value:units[take(units.length)]*bet/10};
      }
      if (paid && middle && n>=975) {
        return {kind:i>=6 && i<9 && n>=993 ? 'goldWild':'wild'};
      }
      if (!paid && middle && n>=915) return {kind:'yellow',value:base};
      const rank = take(faces[2].length);
      const kind = faces[2][rank];
      return rank>=6-gold && n<(paid ? 149:0)+cutoff ? {kind,gilded:true} : {kind};
    });
  }

  function jadeLock(prior,take) {
    return topUp(prior,prior.cells.map(c => {
      if (c) return null;
      const n = take(1000);
      return n < 48 ? 'yellow' : n < 66 ? 'green' : n < 89 && prior.turn < 12 ? 'extra' : null;
    }));
  }

  // 翻牌和选赠局各有一条零押分记录，刷新时连同已翻位置、黄盘基数和待付金额一起复算。
  function playJade(bet,previous,factor,options,take) {
    const slot = previous.extras?.[10] || {};
    const prior = slot.feature;
    const stage = prior?.mode || 'base';
    const {gold,choice,pick} = options || {};
    if (![1,2,3,4,5].includes(gold) || (prior && (!prior.v11 || gold !== prior.gold)) ||
        (stage === 'choose') !== (choice !== undefined) || (stage === 'pick') !== (pick !== undefined)) {
      throw Error('玉盘选项或金档无效');
    }
    let pot = slot.pot || 0;
    let cells = prior?.cells;
    let f = prior ? {...prior} : null;
    let bonus = 0;
    let jackpot = 0;
    let gifts = 0;
    let gains = [];
    let lines = [];
    let match = null;
    const saved = {gold};
    if (stage === 'base') {
      cells = jadeGrid(take,bet,gold,stage);
      lines = jadeWays(cells,bet);
      const reds = cells.filter(c=>c.kind==='red');
      const wilds = cells.filter(wild).length;
      pot = Math.min(18,pot+wilds);
      const closed = wilds>0 && take(1000)<27;
      if (reds.length===15) jackpot = grand(bet);
      if (reds.length>=6 || closed) {
        const base = reds.length>=6 ? sum(reds) : 0;
        f = {...progress(closed?'pick':'choose',1,bet,factor,cells,base),v11:true,gold,bank:base};
        if (closed) f.revealed = Array(12).fill(null);
      }
    } else if (stage === 'pick') {
      if (!Number.isInteger(pick) || pick<0 || pick>=12 || prior.revealed[pick]!==null) {
        throw Error('请翻开未选玉牌');
      }
      saved.pick = pick;
      const n = take(1000);
      const tier = n<660 ? 0 : n<890 ? 1 : n<980 ? 2 : 3;
      f.revealed = prior.revealed.slice();
      f.revealed[pick] = tier;
      if (f.revealed.filter(v=>v===tier).length===3) {
        match = tier;
        if (tier===3) jackpot = grand(bet);
        else bonus = jadeAwards[tier]*bet;
        pot = 0;
        if (f.base) f.mode = 'choose';
        else f.left = 0;
      }
    } else if (stage === 'choose') {
      if (!['free','shine','lock'].includes(choice) || (choice==='lock' && cells.every(c=>c.kind==='red'))) {
        throw Error('此奖励不可选');
      }
      saved.choice = choice;
      delete f.revealed;
      f.mode = choice === 'lock' ? 'jade' : choice;
      gifts = f.left = jadeModes[choice];
      if (choice==='lock') cells = f.cells = cells.map(c=>c.kind==='red'?c:null);
    } else if (stage === 'jade') {
      const step = jadeLock(prior,take);
      f.turn++;
      f.cells = step.cells;
      f.bank = sum(step.cells);
      f.left = step.left;
      gains = step.gains;
      cells = f.cells.slice();
      for (const g of gains) if (g.kind==='extra') { cells[g.i]={kind:'extra'}; gifts++; }
      if (count(f.cells)===15) jackpot = grand(bet);
    } else if (stage === 'free' || stage === 'shine') {
      f.turn++;
      cells = f.cells = jadeGrid(take,bet,gold,stage,f.base);
      lines = jadeWays(cells,bet);
      cells.forEach((c,i)=>{ if (c.kind==='yellow') gains.push({i,...c}); });
      f.bank += sum(gains);
      if (gains.length>=3) gifts = 3;
      f.left += gifts - 1;
    } else throw Error('无效玉盘阶段');
    if (f && !f.left) {
      bonus += f.bank;
      f.bank = 0;
    }
    bonus += jackpot;
    const win = lines.reduce((v,l)=>v+l.amount,bonus);
    if (f) f.total += prior ? win : bonus;
    const next = {...slot,pot,feature:f?.left ? f : null};
    const state = {...previous,extras:{...previous.extras,10:next}};
    return {ruleVersion:11,options:saved,cost:prior ? 0 : bet,win,bonus,lines,state,
      cells,gains,stage,feature:f,wheel:null,gifts,jackpot,match};
  }

  function play(id,bet,previous,event=null,factor=1,draw=E.randomTickets(),options) {
    if (![8,9,10].includes(id) || !E.bets.includes(bet) || !factors.includes(factor) ||
        (event !== null && !Array.isArray(event))) throw Error('无效机台或押分');
    const slot = previous.extras?.[id] || {};
    const prior = slot.feature;
    if (prior && (prior.bet !== bet || prior.factor !== factor || prior.left < 1)) throw Error('赠局档位不符');
    const tape = [];
    function take(n) {
      const value = event === null ? draw(n) : event[tape.length];
      if (!Number.isInteger(value) || value < 0 || value >= n) throw Error('抽取记录错误');
      tape.push(value);
      return value;
    }
    if (id===10 && options!==undefined) {
      const result = playJade(bet,previous,factor,options,take);
      if (event !== null && tape.length !== event.length) throw Error('抽取记录不完整');
      return {...result,event:tape};
    }
    if (id===10 && prior?.v11) throw Error('新版玉盘需要金档');
    const size = 5*rows(id);
    const bucket = bet*factor;
    const next = {...slot,feature:null};
    const regular = () => {
      const set = faces[id-8];
      return {kind:set[take(set.length)]};
    };
    const amount = () => (1 + take(5))*bet/10;
    let cells = Array(size).fill(null);
    let f = prior ? {...prior,turn:prior.turn+1,left:prior.left-1,cells:prior.cells.slice()} : null;
    let bonus = 0;
    let jackpot = 0;
    let wheel = null;
    let gifts = 0;
    let gains = [];
    let stage = prior?.mode || 'base';
    if (id === 8) {
      cells = cells.map(regular);
      const values = meters(previous,bucket).slice();
      if (prior) {
        const columns = [0,1,2,3,4];
        for (let s=0;s<f.stacks;s++) {
          const x = columns.splice(take(columns.length),1)[0];
          for (let y=0;y<4;y++) cells[x*4+y] = {kind:'wild'};
        }
        let bonusCount = 0;
        for (const x of [1,2,3]) {
          if (take(100) < 8) {
            const index = x*4+take(4);
            cells[index] = {kind:cells[index].kind === 'wild' ? 'wild' : 'bonus',star:true};
            bonusCount++;
          }
        }
        gifts = bonusCount === 3 ? 10 : bonusCount === 2 ? 3 : 0;
        f.left += gifts;
      } else {
        for (const x of [1,2]) if (take(100)<23) cells[x*4+take(4)] = {kind:'bonus'};
        if (take(100)<26) {
          const ticket = take(100);
          const k = ticket < 20 ? 0 : ticket < 30 ? 1 : ticket < 34 ? 2 : ticket < 35 ? 3 : 4;
          cells[12+take(4)] = {kind:tiers[k] || 'wheel'};
          if (k < 4) values[k] = Math.min(999,values[k]+1);
          if (cells.filter(c=>c.kind==='bonus').length === 2) {
            let selected = k;
            if (k === 4) {
              const result = take(1000);
              wheel = result < 480 ? 4 : result < 800 ? 0 : result < 946 ? 1 : result < 991 ? 2 : result < 999 ? 3 : 5;
              selected = wheel;
            }
            if (selected === 5) jackpot = grand(bet);
            else {
              gifts = values[selected] || 5;
              f = progress('pack',gifts,bet,factor,[]);
              f.stacks = [1,2,3,3,1][selected];
              if (selected < 4) values[selected] = initialMeters[selected];
            }
          }
        }
        next.meters = {...slot.meters,[bucket]:values};
      }
    } else if (!prior) {
      const greenValue = bet*(1+take(3));
      cells = cells.map(() => {
        const roll = take(1000);
        if (roll < (id===9 ? 141 : 149)) return {kind:'red',value:amount()};
        if (id===9 && roll<181) return {kind:'green',value:greenValue};
        return roll >= 975 ? {kind:'wild'} : regular();
      });
      const reds = cells.map(c => c.kind==='red' ? c : null);
      const redCount = count(reds);
      const green = cells.filter(c=>c.kind==='green').length;
      if (id === 10 && redCount >= 6) {
        f = progress('jade',6,bet,factor,reds,sum(reds));
        if (redCount===15) f.left = 0;
      } else if (id === 9 && green >= 3) {
        const combined = redCount >= 6;
        bonus = greenValue + (combined ? sum(reds) : 0);
        f = progress('gold',3,bet,factor,Array(15).fill(null),bonus);
        if (combined) f.reserve = reds;
      } else if (id === 9 && redCount >= 6) {
        f = progress('red',redCount===15 ? 0 : 3,bet,factor,reds);
      }
      // 保留触发盘面，普通连线与锁格奖励可在同一局获奖。
      if (f) gifts = f.left;
    } else if (stage === 'jade') {
      const step = jadeLock(prior,take);
      f.cells = step.cells;
      f.left = step.left;
      gains = step.gains;
      cells = f.cells.slice();
      for (const g of gains) if (g.kind === 'extra') { cells[g.i]={kind:'extra'}; gifts++; }
    } else {
      const gold = stage === 'gold';
      cells = prior.cells.map((c,i) => {
        if (!gold && c) return c;
        if (take(1000) >= (gold ? 20 : 51)) return null;
        const value = gold ? f.base : amount();
        const kind = stage;
        gains.push({i,kind,value});
        if (gold) bonus += value;
        return {kind,value};
      });
      f.cells = cells.slice();
      f.landed += gains.length;
      if (gains.length) f.left = 3;
      else if (f.turn === 3 && !f.landed) { f.left = 3; gifts = 3; }
      if (!gold && count(cells)===15) f.left = 0;
    }
    const lines = !prior || id===8 ? linesFor(id,cells,bet) : [];
    if (f?.mode === 'gold' && !f.left && f.reserve) {
      f = progress('red',3,bet,factor,f.reserve);
      gifts = 3;
    }
    if (f && ['red','jade'].includes(f.mode) && !f.left) {
      bonus += sum(f.cells);
      if (count(f.cells)===15) jackpot = grand(bet);
    }
    const win = lines.reduce((s,l)=>s+l.amount,bonus+jackpot);
    if (f) {
      f.total = (prior?.total || 0) + (prior ? win : bonus+jackpot);
      next.feature = f.left ? f : null;
    }
    if (event !== null && tape.length !== event.length) throw Error('抽取记录不完整');
    const state = {...previous,extras:{...previous.extras,[id]:next}};
    return {ruleVersion:10,event:tape,cost:prior ? 0 : bet,win,bonus:bonus+jackpot,lines,state,
      cells,gains,stage,feature:f,wheel,gifts,jackpot};
  }

  const api = {play,topUp,feature,meters,rows,paths,faces,sum,count,grand,factors,
    jadePay,jadeAwards,jadeModes,jadeWays,jadeReds};
  if (typeof module !== 'undefined') module.exports = api;
  else window.Features = api;
})();
