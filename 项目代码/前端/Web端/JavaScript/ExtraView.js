(() => {
  'use strict';
  const F = window.Features;
  const q = selector => document.querySelector(selector);
  const discs = ['red','green','gold','yellow','extra','wild','goldWild'];
  function icon(c,item) {
    if (!item) return '';
    const {kind,value,star} = item;
    if (c.id === 8 && !/^(9|10|[JQKA])$/.test(kind)) {
      return window.Moon.symbol(kind,c.cn) + (star ? '<i class="pack-star">★</i>' : '');
    }
    if (discs.includes(kind)) return window.Discs.symbol(c.id,kind,value ? c.fmt(value*c.factor) : '',c.cn);
    // 存档按原图案键回放，画面和奖表按相同赔率档位选用秦皇图集。
    const rank = F.faces[c.id-8].indexOf(kind);
    return c.sprite(c.id === 8 ? kind : c.tiles[rank]);
  }

  function idle({id,bet}) {
    const pool = F.faces[id-8];
    const cells = Array.from({length:5*F.rows(id)},(_,i)=>({kind:pool[(i*5+Math.floor(i/3))%pool.length]}));
    if (id===8) {
      ['white','K','A','totem','10','bonus','J','Q','gray','totem','9','A','K','wheel','white','10','wild','wild','wild','wild']
        .forEach((kind,i)=>cells[i]={kind});
    } else {
      [4,0,2,4,1,2,1,3,0,4,1,2,5,4,3].forEach((rank,i)=>cells[i]={kind:pool[rank]});
      cells[12]={kind:'red',value:bet};
      cells[8]={kind:id===9?'green':'red',value:bet*2};
      cells[11]={kind:'wild'};
      cells[13]={kind:'red',value:bet/2};
    }
    return cells;
  }

  function panel(c,f) {
    const {id,cn,bet,factor,state,fmt} = c;
    const config = {id,cn,fmt,grand:F.grand(bet*factor)};
    if (id===8) return window.Moon.art({...config,meters:F.meters(state,c.bucket ?? bet*factor),free:f?.left,stacks:f?.stacks});
    const locked = f?.cells || [];
    if (id===10 && (!f?.left || f.v11)) {
      const gold = f?.left ? f.gold : c.gold;
      const goldFaces = c.tiles.slice(1,6).reverse().map((name,i)=>
        '<i'+(i<gold?' class="enabled"':'')+'>'+c.sprite(name)+'</i>').join('');
      return window.Discs.art({...config,options:{gold},mode:f?.left ? f.mode : 'base',goldFaces,
        bank:(f?.bank||0)*factor,base:(f?.base||0)*factor,count:F.count(locked),left:f?.left,
        coins:state.extras?.[10]?.pot || 0,awards:F.jadeAwards.map(n=>bet*factor*n)});
    }
    return window.Discs.art({...config,mode:f?.mode || 'base',base:(f?.base||0)*factor,
      total:(f?.mode==='gold' ? f.total : F.sum(locked))*factor,left:f?.left,count:F.count(locked)});
  }

  function board(c,cells,mode,line) {
    const n = F.rows(c.id);
    const {scored,overlay} = c.marks(line ? {id:c.id,lines:[line]} : null);
    const locked = ['jade','red'].includes(mode);
    const reels = Array.from({length:5},(_,x)=> {
      const strip = cells.slice(x*n,x*n+n).map((cell,y)=>{
        const held = locked && cell?.value;
        const marked = scored.has(x*n+y);
        return '<div class="cell' + (held?' held':'') + (marked?' hot special':'') +
          (cell?.gilded?' gilded':'') + '" data-kind="' + (cell?.kind || '') + '">' +
          icon(c,cell) + (cell?.gilded ? '<i class="jade-boost">×2</i>':'') + '</div>';
      }).join('');
      return '<div class="reel"><div>'+strip+'</div></div>';
    }).join('');
    return reels + overlay;
  }

  function tileContent(c,tier) {
    return tier === null ? '<span aria-hidden="true">✦</span>' :
      '<span class="tier-'+tier+'">'+window.Discs.tier(c.cn,tier)+'</span>';
  }

  function jadeDecision(c,f) {
    const {t,fmt,factor} = c;
    if (f.mode==='pick') {
      const tiles = f.revealed.map((tier,i)=>{
        const label = tier===null ? t('Reveal ','翻开 ')+(i+1) : window.Discs.tier(c.cn,tier);
        return '<button data-act="jade-pick-'+i+'" aria-label="'+label+'"'+(tier===null?'':' disabled')+'>'+
          tileContent(c,tier)+'</button>';
      }).join('');
      return '<div class="jade-decision jade-picks" role="group" aria-label="'+
        t('Match three prizes','翻出三个同奖')+'">'+tiles+'</div>';
    }
    const options = [
      ['free',t('Fortune','福运'),t('Full reels','整盘旋转'),'yellow'],
      ['shine',t('Gilded','金辉'),t('More gold','金饰增强'),'gold']
    ];
    if (f.cells.some(c=>c.kind!=='red')) options.push(['lock',t('Rising Jade','节节高'),t('Hold reds','锁定红盘'),'green']);
    const cards = options.map(([name,label,caption,kind])=>{
      const icon = window.Discs.symbol(10,kind,kind==='gold'?'✦':kind==='green'?'×2':fmt(f.base*factor),c.cn);
      return '<button data-act="jade-'+name+'">'+icon+'<b>'+label+'</b><strong>'+F.jadeModes[name]+
        '<small>'+t(' SPINS',' 转')+'</small></strong><span>'+caption+'</span></button>';
    }).join('');
    return '<div class="jade-decision jade-choices" role="group" aria-label="'+
      t('Choose a bonus','选择奖励')+'">'+cards+'</div>';
  }

  function paint(c,r) {
    const {id,state,fmt,t,factor} = c;
    const active = F.feature(state,id);
    const f = active || r?.feature;
    const swapped = r?.stage==='gold' && active?.mode==='red';
    const locking = r?.cost && ['red','jade'].includes(active?.mode);
    const cells = swapped || locking ? active.cells : (r?.cells || active?.cells || idle(c));
    q('.extra-hero').innerHTML = panel(c,f);
    const grid = q('.frame .reels');
    q('.jade-decision')?.remove();
    grid.classList.remove('paying');
    grid.innerHTML = board(c,cells,f?.mode,locking ? null : r?.lines.at(-1));
    if (active?.v11 && ['choose','pick'].includes(active.mode)) {
      grid.insertAdjacentHTML('afterend',jadeDecision(c,active));
    }
    const messages = [
      t('Pair two moons with a wheel or tier','两枚奖励章配转盘或奖章'),
      t('6 red to hold · 3 green to repeat','六红锁格 · 三绿连响'),
      t('6 red discs unlock a choice','六枚红盘可选奖励')
    ];
    let label = messages[id-8];
    if (r) label = r.win ? t('Win +','本转赢分 +')+fmt(r.win) : t('No win','本局未中奖');
    if (active) {
      label = t('Free spins left ','剩余免费旋转 ')+active.left;
      if (swapped) label = t('Gold complete · Red gongs','金锣结束 · 红锣锁格');
      else if (r?.gifts && !r.cost) label += t(' · Extra +',' · 加送 +')+r.gifts;
      else if (r?.gains.length) label += t(' · Added +',' · 新增 +')+fmt(F.sum(r.gains)*factor);
    } else if (f) label = t('Bonus total ','奖励合计 ')+fmt(r.remainingStake ? r.freeWinnings : f.total*factor);
    if (r?.jackpot) label = t('GRAND +','特奖 +') + fmt(r.jackpot*factor);
    if (active?.mode==='choose') label = (r?.jackpot ? label+' · ':'')+t('Choose a bonus','选择奖励');
    if (active?.mode==='pick') label = t('Reveal three of a kind','翻开玉牌，集齐三个同奖');
    if (r?.stage==='pick' && r.match!==null) {
      label = window.Discs.tier(c.cn,r.match)+' +'+fmt(r.win)+(active?t(' · Choose a bonus',' · 选择奖励'):'');
    }
    q('#status').textContent = label;
  }

  async function jadeAction(c,r) {
    document.body.classList.remove('spinning');
    const card = q('[data-act="jade-'+(r.stage==='pick'?'pick-'+r.options.pick:r.options.choice)+'"]');
    if (card && r.stage==='pick') {
      card.disabled = true;
      card.innerHTML = tileContent(c,r.feature.revealed[r.options.pick]);
      c.fx.coin(r.options.pick%5);
      if (!c.short) {
        card.animate([{transform:'rotateY(90deg)'},{transform:'rotateY(0deg)'}],{duration:290});
        await c.wait(300);
      }
      if (!c.alive()) return;
      if (r.match!==null) {
        q('.jade-picks').querySelectorAll('.tier-'+r.match).forEach(tile=>tile.classList.add('matched'));
        q('#status').textContent = window.Discs.tier(c.cn,r.match)+' +'+c.fmt(r.win);
        c.fx.payout(true,false);
        c.bonus.fountain(c.short,true);
        await c.wait(c.short?100:1350);
      }
    } else {
      c.fx.gong(r.options.choice==='shine'?'yellow':'jade');
    }
    if (c.alive()) c.paint();
  }

  async function collectPot(c,r,cells) {
    const pot = q('.jade-pot');
    if (!pot) return;
    const target = pot.getBoundingClientRect();
    const sources = cells.filter(node=>['wild','goldWild'].includes(node.dataset.kind));
    if (!sources.length) return;
    c.fx.gong('jade');
    if (c.short) return;
    const flights = sources.map((node,index)=>{
      const rect = node.getBoundingClientRect();
      const fly = document.createElement('i');
      fly.className = 'jade-flight';
      fly.style.left = (rect.x+rect.width/2)+'px';
      fly.style.top = (rect.y+rect.height/2)+'px';
      const x = target.x+target.width/2-rect.x-rect.width/2;
      const y = target.y+target.height*.3-rect.y-rect.height/2;
      document.body.append(fly);
      fly.animate([{transform:'scale(.55)'},{transform:'translate('+x*.54+'px,'+(y*.66-34)+'px) scale(1.25)'},
        {transform:'translate('+x+'px,'+y+'px) scale(.36)'}],{duration:560,delay:index*60,fill:'both'});
      return fly;
    });
    await c.wait(560+flights.length*60);
    flights.forEach(node=>node.remove());
    if (c.alive() && r.feature?.mode==='pick') {
      pot.classList.add('shut');
      c.fx.gong('gold');
      await c.wait(390);
    }
  }

  async function roll(c,r,grid) {
    const n = F.rows(c.id);
    const held = F.feature(r.before,c.id);
    const locked = held && ['red','jade'].includes(held.mode);
    const targets = document.createElement('div');
    targets.innerHTML = board(c,r.cells,r.feature?.mode);
    grid.querySelector('.routes')?.remove();
    grid.classList.remove('paying');
    const cycle = c.reelCycle(locked && held.left === 1);
    if (held) c.fx.freeStart(c.short);
    const pool = F.faces[c.id-8];
    await Promise.all([...grid.children].map(async (reel,x)=>{
      const final = targets.children[x].firstElementChild;
      if (locked) {
        const clear = c.rollBehind(reel,x,cycle,i => (x+i)%3 ?
          icon(c,{kind:held.mode==='jade'?'yellow':'red'}) : '');
        await cycle.land(x);
        clear();
        reel.replaceChildren(final);
      } else {
        await c.rollStrip(reel,final,x,n,cycle,i=>{
          const kind = held?.mode==='gold' ? 'gold' : pool[(x+i)%pool.length];
          return '<div class="cell">' + icon(c,{kind}) + '</div>';
        });
      }
      if (!c.alive()) return;
      if (held) c.fx.freeStop(x,c.short);
    }));
  }

  async function spin(c,r) {
    if (r.stage==='choose' || r.stage==='pick') return jadeAction(c,r);
    const {factor,fmt,t,fx} = c;
    const grid = q('.frame .reels');
    const label = q('#status');
    const win = q('#win');
    await roll(c,r,grid);
    if (!c.alive()) return;
    document.body.classList.remove('spinning');
    if (r.wheel !== null) {
      fx.gong('wheel');
      await window.Moon.turn(r.wheel,c.short);
      if (!c.alive()) return;
    }
    const cells = [...grid.querySelectorAll('.cell')];
    if (r.ruleVersion===11 && r.cost) {
      await collectPot(c,r,cells);
      if (!c.alive()) return;
    }
    const paying = r.feature && !r.feature.left && ['jade','red'].includes(r.feature.mode);
    if (r.gifts || r.gains.length || r.lines.length || paying) c.presentation('collect');
    const amounts = r.gains.filter(g=>g.value);
    const total = q('.disc-score strong');
    let running = r.feature?.v11 ? (F.feature(r.before,c.id)?.bank||0)*factor :
      ((r.stage==='gold' ? r.feature?.total : F.sum(r.cells)) - F.sum(amounts))*factor;
    for (const gain of r.gains) {
      const node = cells[gain.i];
      node.classList.add('collecting');
      fx.gong(gain.kind);
      const value = gain.value*factor;
      label.textContent = value ? '+'+fmt(value) : t('+1 SPIN','加送 1 转');
      if (total && value) await c.countValue(running,value,v=>total.textContent=fmt(v));
      else await c.wait(c.short?65:390);
      if (!c.alive()) return;
      running += value;
      node.classList.remove('collecting');
    }
    if (paying) {
      let sum = 0;
      for (const [i,cell] of r.cells.entries()) {
        if (!cell?.value) continue;
        const value = cell.value*factor;
        cells[i].classList.add('collecting');
        fx.coin(i%5);
        label.textContent = t('Collect +','派奖 +')+fmt(value);
        await c.countValue(sum,value,v=>{
          win.textContent=fmt(v);
          c.balanceText(c.balance-r.win+v);
        });
        if (!c.alive()) return;
        sum += value;
        cells[i].classList.remove('collecting');
        cells[i].classList.add('collected');
      }
    }
    if (r.lines.length) c.presentation('lines');
    for (const [i,line] of r.lines.entries()) {
      label.textContent=c.lineLabel(line,i,r.lines.length);
      grid.innerHTML = board(c,r.cells,r.feature?.mode,line);
      grid.classList.add('paying');
      fx.coin(line.line%5);
      await c.wait(c.short ? 130 : 1100);
      if (!c.alive()) return;
    }
    c.presentation(null);
    c.paint();
    if (r.gifts) fx.gong(c.id===8?'wheel':r.feature.mode);
    if (!r.cost) fx.freeFinish(!!r.win,!!r.jackpot);
    if (r.jackpot || (r.feature && !r.feature.left && r.feature.total)) {
      c.replayLines(r,fx.payout(true,false));
      c.bonus.fountain(c.short,true);
      if (!c.short) c.bonus.fireworks(true,true);
    } else if (r.win) fx.win();
  }

  function jadeRules(c,r) {
    const {t,bet,fmt,factor,gold} = c;
    const awards = F.jadeAwards.map((n,i)=>window.Discs.tier(c.cn,i)+' ×'+n).join(' · ');
    const rows = F.faces[2].map((kind,rank)=>{
      const pays = [3,4,5].map(n=>'<td>'+fmt(F.jadePay(rank,n,bet)*factor)+'</td>').join('');
      return '<tr><th>'+icon(c,{kind})+'</th>'+pays+'</tr>';
    }).join('');
    return '<p>'+t('From reel one, match any row across at least three adjacent reels. Each path pays its longest match. The table shows one plain path at this stake.',
      '从第一列起，相邻列任意行连上三个或更多相同图案，每条路径只计最长组合。下表为当前押分下单条普通路径的赢分。')+'</p>'+
      '<table><thead><tr><th>'+t('Symbol','图案')+'</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p>'+t('Tap GOLD to cycle five groups. More groups spread gold across more symbols. The current maximum red disc is ',
        '点上屏金饰键切换五档。点亮的图案越多，金饰越分散。当前红盘单枚最高 ')+fmt((gold+4)*bet*factor/10)+t('. ','。')+
      t('A gilded symbol doubles a path once. Wilds on reels 2–4 replace ordinary symbols. A gold wild on reel 3 pays 4× instead of 2×.',
        '路径中有金饰即翻倍，多枚只算一次。普通局第 2 到 4 列的百搭能替代普通图案。含第三列金百搭的路径直接按 4 倍计。')+'</p>'+
      '<p>'+t('On paid spins with wilds, the pot can close regardless of its fill. Reveal matching prizes three times for one award.',
        '普通局出现百搭时有机会合盖，罐里金币多少不影响概率。翻出三个相同奖级即得该奖。')+' '+awards+'</p>'+
      '<p>'+t('Six or more reds open the bonus choices. With fifteen, Grand pays first and only full reels are offered. If the pot closes too, finish the picks first.',
        '至少六枚红盘可以选择奖励。十五枚先派特奖，只能选整盘旋转。同时合盖时先翻牌再选择。')+'</p>'+
      '<p>'+t('Fortune gives 8 spins. Gilded gives 6 with more gilded symbols. Yellows on reels 2–4 substitute and each adds the initial red sum again. Three or more add 3 spins. Path wins pay every spin. The initial sum and all yellow awards pay once at the end.',
        '福运送 8 转，金辉送 6 转且金饰更常见。第 2 到 4 列的黄盘参与替代，每枚再存入一份初始红盘总和，单转三枚起再送 3 转。路径奖每转派，初始红盘和新增黄盘最后合计派一次。')+'</p>'+
      '<p>'+t('Rising Jade holds reds for 6 spins. Each yellow copies the initial red sum. Each green then copies the updated total. +1 adds a spin without locking during the first 12 turns. Collect all held values at the end. Filling all 15 ends the round with an extra Grand.',
        '节节高锁住红盘送 6 转。先算黄盘，每枚等于初始红盘总和，绿盘再逐枚复制最新合计。前 12 转可出现加一次，不占格。结束派发全盘合计，锁满十五格提前结束并另加特奖。')+'</p>'+
      (r?'<p>'+t('Last action · Cost ','上次操作实扣 ')+fmt(r.cost)+t(' · Won ',' · 赢分 ')+fmt(r.win)+'</p>':'');
  }

  function rules(c,r) {
    const {id,t,fmt} = c;
    const f = F.feature(c.state,id);
    if (id===10 && (!f || f.v11)) return jadeRules(c,r);
    const descriptions = [
      t('Bonus on reels 2 and 3 pairs with a tier or wheel on reel 4. A tier on reel 4 grows its counter for this stake. A collected tier resets its counter. Mini, Minor, Major and Mega grant at least 1, 2, 3 and 3 full wild reels. A wheel may award a tier, 5 spins or Grand. Two or three stars add 3 or 10 turns.',
        '第二、三列都出现奖励章，再配第四列奖章或转盘即可触发。第四列奖章为当前总押分的对应次数加一，领取后该档复位。四档从低到高保底 1、2、3、3 列百搭。转盘可得四档奖励之一、5 转或特奖。免费局两颗星再加 3 转，三颗加 10 转。'),
      t('Six red gongs hold for 3 turns. New red gongs reset to 3. Three green gongs pay the displayed green amount once and start 3 turns. Each gold gong pays that same amount again and resets to 3. In either mode, three initial misses grant 3 more turns once. If both trigger, the red sum is added to the green prize and the red round follows.',
        '六红开启 3 次锁格，新红锣恢复到 3 次。三绿先发一次绿锣面额，送 3 转，每落一枚金锣再发同额并恢复至 3 次。两个阶段各自前三转全空时补 3 次，仅补一次。同时触发时先把红锣总和计入每次金锣奖，连响结束后再玩红锣锁格。'),
      t('Six or more red discs start 6 turns. Each yellow repeats the initial red sum. Each green copies the entire current sum including earlier greens. Yellow resolves first. +1 adds a turn without taking a spot and can land only in the first 12 turns.',
        '六枚以上红盘开启 6 次节节高。每枚黄盘取得初始红盘总和，每枚绿盘取得当前全盘总额，包括之前的绿盘。同转先算黄盘再逐枚算绿盘。前 12 转可出现加一次，不占格。')
    ];
    const values = F.faces[id-8].map((kind,i)=>'<tr><th>'+icon(c,{kind})+'</th><td>'+(i+2)+'</td><td>'+((i+2)*3)+'</td><td>'+((i+2)*8)+'</td></tr>').join('');
    return '<p>'+descriptions[id-8]+'</p><p>'+(id===8?'':t('Locked prizes pay once at the end. All 15 add Grand. ','锁格结束时按格合计一次，满 15 格另加特奖。'))+
      t('Grand is 500×. Paylines start on the left. Multiply the table by each line stake and the selected bet multiplier. Bonus turns are free.',
      '特奖为总押分的 500 倍。连线从最左列算起，按每线基础分、下表赔率与所选倍数相乘。奖励转不扣分。')+'</p>'+
      '<table><thead><tr><th>'+t('Symbol','图案')+'</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>'+values+'</tbody></table>'+
      (r?'<p>'+t('Last spin · Cost ','上局实扣 ')+fmt(r.cost)+t(' · Won ',' · 赢分 ')+fmt(r.win)+'</p>':'');
  }
  window.ExtraView = {spin,paint,rules};
})();
