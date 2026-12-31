// 动画只读取本局结算。粒子位置与盘面随机源相互独立。
(() => {
  'use strict';

  const fx = window.SlotFX;
  const jobs = new Set();
  const pick = (min,max) => min + Math.random()*(max-min);
  const tau = 2*Math.PI;
  const colors = ['#ff3932','#49ff96','#ce74ff'];
  const coinSpots = [
    [48,40,15],[33,39,-24],[63,39,27],[21,37,-27],[76,36,26],[54,35,-12],
    [40,33,24],[69,32,-7],[28,31,18],[48,29,-18],[62,27,30],[36,25,-19],
    [20,33,-35],[80,32,36],[48,23,11],[31,26,-20],[60,21,32],[43,19,-12],
    [69,25,23],[56,15,-23],[49,11,-10]
  ];

  function bowl(sprite,count,limit) {
    const pile = coinSpots.slice(0, count).map(([x,y,a],i) =>
      '<i style="left:' + x + '%;top:' + y + '%;--tilt:' + a + 'deg;--size:' + (17 + i%5) + '%"></i>'
    ).join('');
    return '<div class="bowl' + (count === limit ? ' full':'') + '">' + sprite +
      '<div class="bowl-fill" aria-hidden="true">' + pile + '</div></div>';
  }

  // 统一结束帧、超时和路由中断，后台标签页不等待下一次绘制。
  function timeline(ms,draw,cleanup,skip) {
    return new Promise(resolve => {
      let frame;
      function finish() {
        if (!jobs.delete(finish)) return;
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        cleanup();
        resolve();
      }
      jobs.add(finish);
      const start = performance.now();
      const timer = setTimeout(finish,ms+80);
      if (skip) skip.onclick = finish;
      function render(now) {
        const u = Math.min(1,(now-start)/ms);
        draw(u);
        if (u < 1) frame = requestAnimationFrame(render);
        else finish();
      }
      render(start);
    });
  }

  function stage() {
    const canvas = document.createElement('canvas');
    const ratio = Math.min(devicePixelRatio || 1,2);
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
    canvas.className = 'sparks';
    canvas.setAttribute('aria-hidden','true');
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio,ratio);
    return ctx;
  }

  function glow(ctx,x,y,r,color) {
    const light = ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'#ffffef');
    light.addColorStop(.22,color);
    light.addColorStop(1,color + '00');
    ctx.fillStyle = light;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  }

  // 金币按旋转角度投影成椭圆，边缘保留厚度。
  function coin(ctx,x,y,r,angle,spin) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(r,r);
    const face = Math.abs(Math.cos(spin));
    const width = Math.max(.045,face);
    ctx.fillStyle = '#a34603';
    ctx.beginPath();
    ctx.ellipse(0,.15,1,width,0,0,tau);
    ctx.fill();
    ctx.scale(1,width);
    const gold = ctx.createLinearGradient(-.7,-.85,.7,.85);
    ['#fffddd','#ffca36','#ff9205','#fff5a2','#d16900'].forEach((c,i)=>gold.addColorStop(i/4,c));
    ctx.fillStyle = gold;
    ctx.strokeStyle = '#ffdb64';
    ctx.lineWidth = .095;
    ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fill();ctx.stroke();
    ctx.strokeStyle = '#c97504';
    ctx.beginPath();ctx.arc(0,0,.78,0,tau);ctx.stroke();
    ctx.fillStyle = '#fff293';
    ctx.beginPath();
    for (let i=0;i<10;i++) {
      const a = i*tau/10 - Math.PI/2;
      const radius = i % 2 ? .27 : .66;
      ctx.lineTo(Math.cos(a)*radius,Math.sin(a)*radius);
    }
    ctx.closePath();ctx.fill();
    ctx.restore();
  }

  function burst(ctx,x,y,r,color,count) {
    const rays = Array.from({length:count},(_,i) => ({
      a:tau*i/count + pick(-.15,.15), v:pick(.24,1.04), width:pick(.005,.023),
      color:i%3 ? color : '#ffea8e'
    }));
    return u => {
      if (u < 0 || u >= 1) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1-u;
      glow(ctx,x,y,r*(.6*(1-u)+.1),color);
      for (const ray of rays) {
        const dx = Math.cos(ray.a)*ray.v*r;
        const dy = Math.sin(ray.a)*ray.v*r;
        const s = 1-(1-u)**3;
        const tail = s-.15*(1-u);
        ctx.strokeStyle = ray.color;
        ctx.lineWidth = Math.max(1,ray.width*r*(1-u));
        ctx.beginPath();
        ctx.moveTo(x+dx*tail,y+dy*tail + .2*r*u*u);
        ctx.lineTo(x+dx*s,y+dy*s + .2*r*u*u);
        ctx.stroke();
      }
      ctx.restore();
    };
  }

  function strike(row,fast,reduce) {
    const index = row.event.bowl;
    const bowl = document.querySelectorAll('.bowl')[index];
    const award = !!row.freeAdded;
    const rect = bowl.getBoundingClientRect();
    const r = rect.width;
    const x = rect.left + r*.5;
    const y = rect.top + rect.height*.36;
    const color = colors[index];
    const ctx = reduce ? null : stage();
    const fire = reduce ? null : burst(ctx,x,y,r*.94,color,68);
    const strip = document.querySelector('.frame').getBoundingClientRect();
    const from = strip.left + strip.width*(.1+.2*(row.seq%5));
    const base = strip.top + strip.height*.83;
    const coins = Array.from({length:award ? 46 : 14},() => ({
      vx:pick(-1,1), h:pick(.21,Math.min(.68,y/r-.08)), size:pick(.045,.096),
      tilt:pick(-1,1), spin:pick(5,14), delay:pick(0,.18)
    }));
    const flight = reduce ? 0 : fast ? 180 : 440;
    const duration = flight + (reduce ? 160 : fast ? 340 : award ? 1150 : 730);
    let hit = false;
    function impact() {
      if (hit) return;
      hit = true;
      fx.impact(index,award);
      bowl.classList.add('impact');
      if (award) bowl.classList.add('released');
    }
    if (!reduce) fx.launch(fast);
    return timeline(duration,u => {
      const elapsed = duration*u;
      if (elapsed >= flight) impact();
      if (!ctx) return;
      ctx.clearRect(0,0,innerWidth,innerHeight);
      if (!hit) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i=41;i>=0;i--) {
          const t = Math.max(0,elapsed/flight-i*.007);
          const spread = i===0 ? 0 : r*i*.00135;
          const px = from+(x-from)*t + Math.sin(t*Math.PI)*r*.45 + pick(-spread,spread);
          const py = base+(y-base)*t*t + pick(-spread,spread);
          ctx.globalAlpha = 1-i/42;
          glow(ctx,px,py,r*(i ? pick(.009,.047) : .116), i%3 ? '#ffbc29':color);
        }
        ctx.restore();
        return;
      }
      const progress = (elapsed-flight)/(duration-flight);
      fire(progress*1.35);
      for (const c of coins) {
        const p = (progress-c.delay)/(1-c.delay);
        if (p < 0) continue;
        const vx = c.vx*r*(award ? 1.85 : .73);
        const cx = x + vx*p*(award ? 1 : 2.6*(1-p)+.16);
        const cy = y - 4*c.h*r*p*(1-p) + (award ? strip.height*1.2 : r*.075)*p*p;
        ctx.globalAlpha = Math.min(1,(1-p)*7);
        coin(ctx,cx,cy,c.size*r,c.tilt+p*3,c.spin*p);
      }
      ctx.globalAlpha = 1;
    },() => ctx?.canvas.remove());
  }

  function rain(ctx) {
    const w = innerWidth;
    const h = innerHeight;
    const unit = Math.min(w,h);
    const coins = Array.from({length:116},()=>({
      x:pick(-.1,1.1), speed:pick(-.16,.16), r:pick(.012,.051),
      tilt:pick(-1,1), spin:pick(6,23), delay:pick(-.2,.65)
    }));
    const sparks = Array.from({length:9},(_,i) =>
      burst(ctx,w*(i%2 ? pick(.05,.32):pick(.68,.95)),h*pick(.08,.86),unit*pick(.22,.52),
        ['#ffb836','#ffe683','#fb6889','#7fefff'][i%4],75));
    return u => {
      ctx.clearRect(0,0,w,h);
      sparks.forEach((fire,i) => fire((u-i*.092)*3.1));
      for (const c of coins) {
        const v = (u-c.delay)*2.24;
        if (v < 0 || v > 1.1) continue;
        ctx.globalAlpha = Math.min(1,(1-u)*7);
        coin(ctx,(c.x+v*c.speed)*w,(1.26*v*v-.11)*h,unit*c.r,c.tilt+v*5,v*c.spin);
      }
      ctx.globalAlpha = 1;
    };
  }

  // 两束金币从屏幕下沿发射，分别按抛物线、景深与翻面速度绘制。
  function fountain(reduce, big) {
    if (reduce) return;
    const ctx = stage();
    const w = innerWidth;
    const h = innerHeight;
    const unit = Math.min(w,h);
    const bits = Array.from({length:big ? 104 : 36},(_,i) => {
      const side = i % 2 ? 1 : -1;
      const rise = h * pick(.34, big ? 1.04 : .78);
      return {
        x:w*(.5 + side*pick(.09,.27)), dx:w*pick(-.38,.38),
        time:Math.sqrt(rise/h)*.86, delay:pick(0,big ? .40 : .29), rise,
        r:unit*pick(.011,.033), spin:pick(10,22), tilt:pick(-1.2,1.2)
      };
    });
    return timeline(big ? 1940 : 1380,u => {
      ctx.clearRect(0,0,w,h);
      for (const c of bits) {
        const v = (u-c.delay)/c.time;
        if (v < 0 || v > 1) continue;
        const y = h + c.r - 4*c.rise*v*(1-v);
        ctx.globalAlpha = Math.min(1, (1-u)*6);
        coin(ctx,c.x+c.dx*v, y, c.r,c.tilt+v*3, v*c.spin);
      }
      ctx.globalAlpha = 1;
    },() => ctx.canvas.remove());
  }

  // 礼花在画面两侧交替升空。爆开后各粒子按阻力减速，重力使金色尾迹下垂。
  let showActive = false;
  function fireworks(march,big) {
    const ctx = stage();
    const w = innerWidth;
    const h = innerHeight;
    const unit = Math.min(w,h);
    const palette = ['#ffc340','#ff607a','#74eaff','#ffc340','#dc83ff','#fff4bd'];
    const duration = march ? fx.marchLength() : big ? 8200 : 3200;
    const salvos = [];
    const add = (time,side,index,accent) => {
      const x = w * (0.5 + side * pick(.22,.40));
      const y = h * pick(.15,.48);
      const size = unit * (accent ? .32 : .22) * pick(.85,1.2);
      const color = palette[index % palette.length];
      const stars = Array.from({length:accent ? 60 : 36},(_,i) => {
        const angle = tau * i / (accent ? 60 : 36) + pick(-.06,.06);
        const radius = size * pick(.67,1.07) * (i%4 ? 1 : .56);
        return {
          dx:Math.cos(angle)*radius, dy:Math.sin(angle)*radius,
          color:i%5 ? color : '#fff9b0', life:pick(950,accent ? 1850 : 1450)
        };
      });
      salvos.push({time,x,y,size,color,stars,side});
    };
    // 两句各奏一次，最后一组礼花落在收束和弦上。
    const accents = march ? [459,2152,3837,6129,7152,8884,10656,12417,13653] :
      big ? [340,3510,6350] : [340,1500];
    accents.forEach((time,i) => {
      add(time,-1,i,true);
      add(time+85,1,i,true);
    });
    const lastBurst = march ? accents.at(-1) - 1700 : duration - 1700;
    for (let time=1040,i=0;time<lastBurst;time+=march ? 1030 : big ? 580 : 850,i++) {
      if (accents.every(t => Math.abs(t-time)>365)) add(time,i%2 ? -1 : 1,i+2,false);
    }
    ctx.canvas.classList.add('fireworks');
    ctx.lineCap = 'round';
    showActive = true;
    timeline(duration,u => {
      ctx.clearRect(0,0,w,h);
      ctx.globalCompositeOperation = 'lighter';
      for (const {time,x,y,size,color,stars,side} of salvos) {
        const age = duration*u-time;
        if (age < -440 || age >= 1850) continue;
        if (age < 0) {
          const t = -age/440;
          const px = x + side*size*.35*t;
          const py = y + (h-y)*t*t;
          ctx.globalAlpha = 1-t;
          ctx.strokeStyle = '#ffe7a3';
          ctx.lineWidth = Math.max(1.3, unit*.0025);
          ctx.beginPath();
          ctx.moveTo(px,py);
          ctx.lineTo(px+side*size*.04,py+size*.27);
          ctx.stroke();
          glow(ctx,px,py,unit*.018,'#ffbd39');
          continue;
        }
        if (age < 260) {
          ctx.globalAlpha = 1-age/260;
          glow(ctx,x,y,size*.42,color);
        }
        for (const star of stars) {
          if (age >= star.life) continue;
          const t = age/star.life;
          const tail = Math.max(0,t-.075);
          const radius = 1-(1-t)**4;
          const from = 1-(1-tail)**4;
          ctx.globalAlpha = (1-t*t)*(.83+.17*Math.cos(27*t+star.dx));
          ctx.strokeStyle = star.color;
          ctx.lineWidth = Math.max(1.05, size*.013*(1-t*.7));
          ctx.beginPath();
          ctx.moveTo(x+star.dx*from,y+star.dy*from+size*.63*tail*tail);
          ctx.lineTo(x+star.dx*radius,y+star.dy*radius+size*.63*t*t);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    },() => {
      ctx.canvas.remove();
      showActive = false;
    });
  }

  function shower(reduce) {
    if (reduce) return;
    const ctx = stage();
    return timeline(1440,rain(ctx),()=>ctx.canvas.remove());
  }

  function celebrate({start,number,t,reduce,title,fast,subtitle}) {
    const el = document.createElement('div');
    el.className = 'celebration' + (start ? '' : ' finale');
    el.setAttribute('role','status');
    el.innerHTML = '<div class="sunburst"></div><div class="wreath">' + title +
      '<div class="ribbon">' + (start ? t('FREE SPINS','免费旋转') : t('TOTAL WON','免费旋转总赢分')) +
      '</div><strong>' + number + '</strong><div class="bonus-line">' +
      (start ? subtitle : t('FREE SPINS COMPLETE','免费旋转结束')) + '</div></div>';
    document.body.append(el);
    const ctx = reduce ? null : stage();
    fx.bonus(1);
    return timeline(reduce ? 1700 : fast ? 2250 : 3450,ctx ? rain(ctx) : () => {}, () => {
      ctx?.canvas.remove();
      el.remove();
    },el);
  }

  // 同一时钟驱动两侧光带与停轴碎光，不用动画帧决定得分或停轴时间。
  function freeWave(reels,fast,spinDuration) {
    fx.freeStart(fast);
    const frame = reels.parentElement;
    const wave = document.createElement('div');
    wave.className = 'free-wave';
    wave.setAttribute('aria-hidden','true');
    frame.append(wave);
    const rect = reels.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const ctx = fast ? null : stage();
    const duration = spinDuration + 400;
    const stops = [];
    const sparks = [];
    const palette = ['#ffbe34','#61efff','#ff77d5','#fff08e','#ffbe34'];
    function stop(i) {
      fx.freeStop(i,fast);
      const reel = reels.children[i];
      reel.classList.add('free-land');
      if (!ctx) return;
      const x = rect.left + (i+.5)*w/5;
      stops.push({x,start:performance.now(),color:palette[i]});
      for (const edge of [0,1]) {
        sparks.push({effect:burst(ctx,x,rect.top + h*edge,w*.105,palette[i],26),start:performance.now()});
      }
    }
    timeline(duration,u => {
      if (!ctx) return;
      ctx.clearRect(0,0,innerWidth,innerHeight);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const now = performance.now();
      for (let i=0;i<31;i++) {
        const phase = (u*1.28-i*.004);
        if (phase < 0 || phase > 1) continue;
        ctx.globalAlpha = 1-i/31;
        for (const side of [0,1]) {
          const x = rect.left + (side ? phase : 1-phase)*w;
          const y = rect.top + h*side + Math.sin(phase*31)*w*.004;
          glow(ctx,x,y,w*(i ? .012 : .04),side ? '#ffca41' : '#73c5ff');
        }
      }
      for (const {x,start,color} of stops) {
        const p = (now-start)/(fast ? 140 : 300);
        if (p > 1) continue;
        ctx.globalAlpha = .6*(1-p);
        for (const side of [-1,1]) {
          const cx = x + side*w*.099;
          const cy = rect.top + h*p;
          glow(ctx,cx,cy,w*.04,color);
          ctx.fillStyle = color;
          ctx.fillRect(cx-w*.001,rect.top,w*.002,cy-rect.top);
        }
      }
      ctx.restore();
      for (const spark of sparks) spark.effect((now-spark.start)/(fast ? 190 : 360));
    },() => {
      wave.remove();
      ctx?.canvas.remove();
    });
    return stop;
  }

  window.SlotBonus = Object.freeze({
    freeWave,
    bowl, strike, celebrate, shower, fountain, fireworks,
    celebrating: () => showActive,
    cancel: () => [...jobs].forEach(finish=>finish())
  });
})();
