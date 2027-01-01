// 离线拟音。首次点按才创建音频上下文，每种声音只处理一次。
(function () {
  'use strict';

  let context;
  let enabled = false;
  let trainSource;
  let reelSource;
  let reelFrame;
  let coinBucket;
  let steamWhistle;
  let fanfare;
  let march;
  let railWin;
  let laugh;
  let trainLevel;
  let previousSession;
  const prepared = new Set();

  function mediaSession(active) {
    try {
      const session = navigator.audioSession;
      if (!session) return;
      if (active) {
        previousSession ??= session.type;
        if (session.type !== 'playback') session.type = 'playback';
      } else if (previousSession != null) {
        if (session.type === 'playback') session.type = previousSession;
        previousSession = undefined;
      }
    } catch {
      // 部分浏览器只允许由宿主管理音频会话。
    }
  }

  function playMedia(clip, prime = false) {
    const request = clip.play();
    if (prime) clip.pause();
    request.catch(error => {
      // 点按时同步暂停会主动中断请求。真正被拒的元素留到下一次点按重试。
      if (error.name === 'AbortError') return;
      prepared.delete(clip);
      if (!prime && clip.paused) clip.onended?.();
      console.warn('Audio playback failed', clip.dataset.cue || 'music', error.name);
    });
  }

  function prepareMedia() {
    // Safari 按元素授权。免费局循环和金矿结算虽共用文件，也要分别解锁。
    fanfare ??= new Audio(window.slotMusic || 'Assets/Fanfare.mp3');
    fanfare.loop = true;
    railWin ??= new Audio(window.slotMusic || 'Assets/Fanfare.mp3');
    march ??= new Audio(window.slotMarch || 'Assets/March.mp3');
    laugh ??= new Audio(window.slotLaugh || 'Assets/Laugh.mp3');
    coinBucket ??= new Audio(window.slotCoinBucket || 'Assets/CoinBucket.mp3');
    steamWhistle ??= new Audio(window.slotSteamWhistle || 'Assets/SteamWhistle.mp3');
    for (const clip of [fanfare,railWin,march,laugh,coinBucket,steamWhistle]) {
      if (prepared.has(clip) || !clip.paused) continue;
      prepared.add(clip);
      playMedia(clip,true);
    }
  }

  function silenceCues() {
    stopReels();
    haltTrain();
    for (const clip of [march,laugh,railWin]) {
      if (clip && !clip.paused) clip.pause();
    }
    if (trainLevel) trainLevel.gain.value = 1;
    if (fanfare) fanfare.volume = .38;
  }

  function cue(name,clip,level) {
    clip.dataset.cue = name;
    clip.currentTime = 0;
    clip.volume = level;
    playMedia(clip);
  }

  function payout(withMarch,withLaugh,withRailWin = false) {
    if (!enabled || document.hidden) return;
    if (withRailWin) {
      music(false);
      cue('rail-win',railWin,.56);
    }
    if (withMarch) {
      // 免费局开场或结算与进行曲重合时只保留一个主旋律。
      if (fanfare) fanfare.volume = 0;
      march.onended = () => { if (fanfare) fanfare.volume = .38; };
      cue('march',march,.60);
    }
    if (withLaugh) {
      if (trainLevel) trainLevel.gain.value = .26;
      if (fanfare) fanfare.volume = .08;
      laugh.onended = () => {
        if (fanfare) fanfare.volume = .38;
        if (trainLevel) trainLevel.gain.value = 1;
      };
      cue('laugh',laugh,1);
    }
    return withMarch ? march : null;
  }

  function laughing() {
    return !!laugh && !laugh.paused && !laugh.ended;
  }

  // 元数据尚未加载或静音时，按本地乐谱的演奏时长安排画面。
  function marchLength() {
    return Number.isFinite(march?.duration) && march.duration > 0 ? Math.ceil(march.duration*1000) : 16360;
  }

  function marching() {
    return !!march && !march.paused && !march.ended;
  }

  function railPlaying() {
    return !!railWin && !railWin.paused && !railWin.ended;
  }

  function music(active) {
    if (!fanfare || (active && railPlaying())) return;
    if (active && enabled && !document.hidden) {
      fanfare.volume = marching() ? 0 : laughing() ? .08 : .38;
      if (fanfare.paused) playMedia(fanfare);
    } else if (!fanfare.paused) {
      fanfare.pause();
      fanfare.currentTime = 0;
    }
  }
  const clips = new Map();
  const playing = new Set();
  const wave = cycles => Math.sin(2 * Math.PI * cycles);
  const noise = () => Math.random() * 2 - 1;

  function enable(on, gesture = true) {
    enabled = false;
    if (!on || document.hidden) {
      mediaSession(false);
      music(false);
      silenceCues();
      for (const sound of playing) sound.stop();
      playing.clear();
      return;
    }
    // 从后台返回只恢复已经由用户启动的音频，不在首次展示时抢占播放。
    if (!gesture && !context) return;
    mediaSession(true);
    try {
      if (!context || context.state === 'closed') {
        context = new (window.AudioContext || window.webkitAudioContext)();
        trainLevel = context.createGain();
        trainLevel.connect(context.destination);
        clips.clear();
      }
      if (context.state !== 'running') {
        context.resume().catch(error => console.warn('Audio resume failed', error.name));
      }
      if (gesture) prepareMedia();
      enabled = true;
    } catch (error) {
      mediaSession(false);
      console.warn('Audio initialization failed', error.name);
    }
  }

  function play(key, duration, draw, rate = context?.sampleRate) {
    return playBuffer(key, () => {
      const clip = context.createBuffer(1, Math.ceil(rate * duration), rate);
      const data = clip.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        const edge = Math.min(1, t * 1800, (duration - t) * 100);
        data[i] = 0.17 * edge * Math.tanh(draw(t, i, data));
      }
      return clip;
    });
  }

  function playBuffer(key, make, offset = 0) {
    if (!enabled || document.hidden || context.state === 'closed') return;
    try {
      if (!clips.has(key)) clips.set(key, make());
      const sound = context.createBufferSource();
      sound.buffer = clips.get(key);
      sound.connect((key === 'train' || key === 'feature-whistle') ? trainLevel : context.destination);
      sound.onended = () => {
        playing.delete(sound);
        if (trainSource === sound) trainSource = null;
        if (reelSource === sound) reelSource = null;
      };
      if (offset) sound.start(0,offset);
      else sound.start();
      playing.add(sound);
      return sound;
    } catch {
      enable(false);
    }
  }

  function latch(t, hz) {
    return Math.exp(-120 * t) * (0.6 * noise() + wave(hz * t))
      + 0.65 * Math.exp(-55 * t) * wave(hz * 0.28 * t);
  }

  function coins(count) {
    play('coins' + count, count * 0.053 + 0.21, t => {
      let sum = 0;
      for (let i = 0; i < count; i++) {
        const age = t - i * 0.048 - (i % 2) * 0.013;
        if (age < 0) continue;
        const phase = age * (1380 + (i * 317) % 714);
        sum += Math.exp(-26 * age) * (wave(phase) + 0.36 * wave(phase * 1.67))
          + Math.exp(-175 * age) * noise();
      }
      return 0.45 * sum;
    });
  }

  function haltTrain() {
    if (!trainSource) return;
    try {
      trainSource.stop();
    } catch {
      // 上下文中断时也要丢弃旧车次。
    }
    playing.delete(trainSource);
    trainSource = null;
  }

  // 两组轮轴先后过轨缝。低频撞击、钢轨余振和泄汽各有自己的衰减。
  const railRate = 24000;
  let clang;
  function joint(age, force) {
    if (age < 0 || age >= 0.24) return 0;
    if (!clang) {
      clang = new Float32Array(railRate * 0.24);
      for (let i = 0; i < clang.length; i++) {
        const t = i / railRate;
        const impact = wave(98 * t + 0.88 * (1 - Math.exp(-140 * t)))
          + 0.54 * wave(273 * t) + 0.25 * wave(1277 * t);
        clang[i] = Math.min(1, t * 1900) * (
          Math.exp(-35 * t) * impact
          + Math.exp(-97 * t) * (0.67 * wave(922 * t) + 1.4 * noise())
          + Math.exp(-18 * t) * (0.11 * wave(1823 * t) + 0.18 * noise())
        );
      }
    }
    return force * clang[Math.floor(age * railRate)];
  }

  // 不同管长共用一股蒸汽，随阀门开合滑音，松阀后先落调再消散。
  function whistle() {
    let phase = 0;
    let pressure = 0;
    return (age, length, air) => {
      if (age < 0 || age > length + 0.32) return 0;
      const release = Math.max(0, age - length);
      const valve = 1 - Math.exp(-17 * age);
      pressure += 0.003 * (noise() - pressure);
      phase += (0.84 + 0.16 * valve - 0.32 * release + 0.09 * pressure
        + 0.005 * wave(age * 4.6) + air * 0.023) / railRate;
      const pipes = wave(251 * phase) + 0.58 * wave(313.8 * phase)
        + 0.51 * wave(373.5 * phase) + 0.27 * wave(459 * phase)
        + 0.19 * wave(503 * phase) + 0.08 * wave(751 * phase);
      return valve * Math.exp(-10 * release) * (
        0.42 * pipes * (valve + air * 0.13) + 0.32 * air
      );
    };
  }

  // 奖励局的拉阀声先短促试气两次，再升压长鸣。放阀后留下山谷回声。
  function featureWhistle() {
    haltTrain();
    let air = 0, phase = 0;
    const horn = whistle();
    trainSource = play('feature-whistle',4.38,(t,i,data) => {
      air += .34*(noise()-air);
      const age = t-.91;
      const pull = Math.min(1,Math.max(0,age*2.8));
      const release = Math.max(0,age-2.28);
      phase += (.8 + .29*pull - .26*release + .008*wave(4.8*t) + air*.013)/railRate;
      const pipes = wave(316*phase) + .56*wave(395*phase) + .46*wave(475*phase) + .12*wave(944*phase);
      const call = pull*Math.exp(-5*release)*(.51*pipes+.44*air);
      const echo = (i>=5520 ? 1.87*data[i-5520] : 0) + (i>=9840 ? 1.05*data[i-9840] : 0);
      return horn(t-.03,.20,air) + horn(t-.46,.2,air) + call + echo +
        .23*air*Math.exp(-4*Math.abs(age)) + .58*joint(t%(.42),.5)*Math.exp(-t*.6);
    },railRate);
  }

  function stopReels() {
    if (coinBucket && !coinBucket.paused) coinBucket.pause();
    if (steamWhistle && !steamWhistle.paused) steamWhistle.pause();
    if (reelFrame != null) {
      cancelAnimationFrame(reelFrame);
      reelFrame = null;
    }
    if (!reelSource) return;
    reelSource.stop();
    playing.delete(reelSource);
    reelSource = null;
  }

  // 仅中式机台使用马蹄。新主题未指定音色时使用轻机械声。
  const hoofThemes = new Set([2,3,4,5,6,9,10]);
  function reelBed(columns,id,freeSpin) {
    stopReels();
    if (!enabled || document.hidden) return;
    const origin = performance.now();
    if (id === 0) {
      if (freeSpin) {
        // 锁格末转较短，两声汽笛都要在最后一列停稳前收住。
        steamWhistle.playbackRate = Math.max(1,2400/(columns[4].end-60));
        cue('steam-whistle',steamWhistle,.72);
        return;
      }
      cue('coin-bucket',coinBucket,.82);
    }
    // 用输出时间戳补偿大缓冲设备，保留五个停轴重音。
    function sync() {
      reelFrame = null;
      const stamp = context.getOutputTimestamp?.();
      const now = performance.now();
      const elapsed = (now-origin)/1000;
      const ready = stamp?.contextTime >= .01 && stamp.performanceTime > 0 &&
        now-stamp.performanceTime < 200;
      // 大缓冲设备刚解锁时可能连续几帧仍在零点。只让声音等，转轮立即起动。
      if (stamp && !ready && context.baseLatency > .04 && elapsed < .4) {
        reelFrame = requestAnimationFrame(sync);
        return;
      }
      const lead = ready ? context.currentTime-stamp.contextTime+(stamp.performanceTime-origin)/1000
        : elapsed + (context.outputLatency || 0);
      const limit = columns[0].end/1000-.08;
      const offset = lead > .045 ? Math.min(limit,lead-.008) : 0;
      if (hoofThemes.has(id)) playHooves(columns,offset);
      else playReelStops(columns,id === 0,offset);
    }
    sync();
  }

  // 金币桶只在起转时落地一次。五列依次停住时，各补一小串不等间隔的碰撞。
  function playReelStops(columns,gold,offset) {
    const stops = columns.map(column => column.end);
    reelSource = playBuffer((gold ? 'gold-' : 'reel-') + stops.join('-'), () => {
      const frame = ms => Math.round(ms*railRate/1000);
      const clip = context.createBuffer(1,frame(stops[4]+180),railRate);
      const data = clip.getChannelData(0);
      function strike(ms,hz,volume) {
        const start = frame(ms);
        const length = frame(gold ? 110 : 75);
        for (let i=0;i<length;i++) {
          const t = i/railRate;
          const metal = gold ? Math.exp(-44*t)*(wave(hz*t)+.42*wave(1.73*hz*t))
            + .29*Math.exp(-230*t)*noise() : latch(t,hz);
          data[start+i] += volume*metal*(1-i/length);
        }
      }
      if (!gold) strike(0,860,.065);
      stops.forEach((ms,i) => {
        if (!gold) {
          strike(ms,510+31*i,.085);
          strike(ms+23,880,.032);
          return;
        }
        const hz = [2130,1680,2380,1830,2040][i];
        strike(ms,hz,.074);
        strike(ms+[28,46,19,36,22][i],hz*1.27,.042);
        if (i%2 === 0) strike(ms+65-i*3,hz*.85,.027);
      });
      return clip;
    },offset);
  }

  // 蹄铁触地、蹄腔和抬蹄擦地取自六次独立拟音。只移动落点，快转也不改变音高。
  let shoes;
  function playHooves(columns,offset) {
    const stops = columns.map(col => col.end);
    reelSource = playBuffer('hooves-' + stops.join('-'), () => {
      shoes ??= hoofPCM.map(encoded => {
        const bytes = atob(encoded);
        const samples = new Float32Array(bytes.length/2);
        const pcm = new DataView(Uint8Array.from(bytes, c => c.charCodeAt(0)).buffer);
        for (let i = 0; i < samples.length; i++) samples[i] = pcm.getInt16(i*2,true)/32768;
        return samples;
      });
      const {distance,ramp,brake,settle,end,extra} = columns[4];
      // 首格用于加速，末三格用于减速。锁格末转过格太快时每步少排一声轻蹄。
      const tile = (brake-ramp)/(distance-4);
      const fast = tile < 50;
      const frame = ms => Math.round(ms*railRate/1000);
      const clip = context.createBuffer(1,frame(end)+shoes[0].length,railRate);
      const data = clip.getChannelData(0);
      function strike(at,index,volume) {
        const start = frame(at);
        const shoe = shoes[index];
        for (let i = 0; i < shoe.length; i++) data[start+i] += shoe[i]*volume;
      }
      // 奔跑时轻重分组，停轴后重新对齐下一步，避免独立循环累积误差。
      function stride(at,step) {
        if (fast) return strike(at+2.5*tile,step%2 ? 0 : 3,.29);
        strike(at+1.5*tile,step%2 ? 0 : 5,.24);
        strike(at+3*tile,step%2 ? 3 : 1,.38);
      }
      strike(0,4,.4);
      strike(ramp,0,.24);
      if (!fast) strike(ramp+1.5*tile,3,.28);
      strike(ramp+5*tile,2,.38);
      stride(ramp+5*tile,1);
      strike(ramp+12*tile,1,.38);
      strike(ramp+14*tile,0,.21);
      const accents = [4,1,2,4,1];
      stops.forEach((at,i) => {
        strike(at,accents[i],i === 4 ? .58 : .5);
        if (i === 4) return;
        if (i === 3 && extra) {
          // 宫门尾轴缓动曲线上，分别滑过约 2 格和 2.75 格时落轻蹄。
          strike(brake+(settle-brake)*.266,2,.32);
          strike(brake+(settle-brake)*.576,4,.28);
        } else stride(at,i);
      });
      return clip;
    },offset);
  }

  function locomotive() {
    if (!enabled) return;
    haltTrain();
    const duration = 3.6;
    const horn = whistle();
    let rumble = 0;
    let air = 0;
    let strike = 0.05;
    let gap = 0.53;
    trainSource = play('train', duration, (t, i, data) => {
      if (t >= strike + gap) {
        strike += gap;
        gap = 0.52 - 0.19 * strike / duration;
      }
      const age = t - strike;
      rumble += 0.035 * (noise() - rumble);
      air += 0.36 * (noise() - air);
      const roll = joint(age, 1.08) + joint((age - gap * 0.36) * 1.12, 0.86)
        + rumble * 1.45 + air * (0.21 + 0.16 * wave(age / gap - 0.25));
      const steam = horn(t - 0.15, 0.87, air) + horn(t - 1.44, 1.25, air);
      // 两次短反射让汽笛和车轮处于同一条矿道里。
      const echo = (i >= 2040 ? data[i - 2040] * 1.36 : 0)
        + (i >= 4560 ? data[i - 4560] * 0.89 : 0);
      return Math.min(1, t * 25, (duration - t) * 5) * (roll + steam + echo);
    }, railRate);
  }

  function bonus(theme) {
    if (theme === 0) {
      play('steam', 0.85, t => {
        const air = Math.min(1, t * 8, (0.85 - t) * 3);
        const phase = t * 402 + Math.exp(-23 * t) * 3 + wave(t * 4) * 0.09;
        return air * (0.42 * wave(phase) + 0.24 * wave(phase * 1.04)
          + 0.11 * wave(phase * 2.01) + 0.17 * noise());
      });
    } else if (theme === 1) {
      coins(10);
    } else if (theme === 2) {
      play('porcelain', 0.66, t => Math.exp(-8 * t)
        * (0.75 * wave(972 * t) + 0.4 * wave(987 * t) + 0.25 * wave(2308 * t)));
    } else if (theme === 3) {
      play('gong', 1.15, t => Math.exp(-4.5 * t)
        * (wave(t * 198 + Math.exp(-10 * t) * 2) + 0.6 * wave(328 * t)
          + 0.4 * wave(337 * t) + 0.18 * wave(819 * t)));
    }
  }

  // 免费局只留轻微的气流和锁轴余音，以免盖住同步落蹄。
  function freeStart(fast) {
    const length = fast ? .42 : 1.18;
    let air = 0;
    play('lift' + length, length, t => {
      const u = t/length;
      air += (.03 + .27*u) * (noise()-air);
      return Math.sin(Math.PI*u) * (.28*air + .03*noise());
    });
  }

  function freeStop(index,fast) {
    const length = fast ? .28 : .58;
    const hz = 630 + 92*index;
    play('impact' + index + length, length, t => {
      const ring = wave(hz*t)+.48*wave(hz*t*1.024)+.23*wave(hz*t*2.47);
      return .11*ring*Math.exp(-10*t);
    });
  }

  function freeFinish(won,large) {
    // 末轴还没落完就结算时，避开同一时刻的低频撞击。
    const landing = !!reelSource;
    play('settle' + won + large + landing, large ? 1.2 : .58, t => {
      const slam = wave(t*62 + .9*(1-Math.exp(-54*t))) + .4*wave(t*122);
      const tail = won ? .37*wave(1374*t) + .23*wave(1931*t) : .15*noise();
      const impact = landing ? 0 : (slam + .6*noise())*Math.exp(-12*t);
      return impact + tail*Math.exp(-(large ? 3 : 8)*t);
    });
    if (won) coins(large ? 19 : 7);
  }

  window.SlotFX = Object.freeze({
    enable, music, reelBed, payout, laughing, marching, marchLength, featureWhistle, railPlaying, silenceCues, freeStart, freeStop, freeFinish,
    // 不谐和分音加短促锤击，三色对应不同尺寸的铜锣，玉盘用短余响。
    gong(kind) {
      const pitch = {red:145,green:220,gold:182,jade:425,yellow:540,extra:615,wheel:270}[kind] || 185;
      const time = pitch>400 ? .87 : 1.72;
      play('strike-'+kind,time,t=>{
        if (kind==='wheel') return .6*latch((t*(2.7-.63*t))%.075,940);
        const u=pitch*t+.8*(1-Math.exp(-t*15));
        return .42*noise()*Math.exp(-72*t) + .3*wave(u*.52)*Math.exp(-t*2.9) +
          Math.exp(-3*t/time)*(.63*wave(u)+.34*wave(u*1.016)+.24*wave(u*2.71)+.16*wave(u*4.08));
      });
    },
    launch: fast => {
      const length = fast ? .18 : .44;
      play('rocket' + length, length, t => {
        const u = t / length;
        return Math.sin(Math.PI*u) * (.42 * wave(t * (390 + 520*u)) + .24 * noise());
      });
    },
    impact: (index, awarded) => {
      const hz = [908,1091,1341][index];
      play('bowl' + index, .83, t =>
        Math.exp(-6*t) * (.77*wave(hz*t) + .36*wave(hz*t*1.018) + .24*wave(hz*t*2.31))
        + Math.exp(-18*t) * (wave(t*137) + .69*noise()));
      coins(awarded ? 17 : 6);
    },
    train: locomotive,
    haltTrain,
    // 门环随五列依次碰响，右下角先试开一线，再推开落闩。
    palace(beats,fast) {
      const [peekAt,pushAt,end] = beats.slice(5).map(ms => ms/1000);
      const duration = fast ? .22 : end;
      return play('palace-' + duration,duration,t => {
        let sound = .7*latch(t,385);
        if (fast) return sound;
        for (let column=0;column<5;column++) {
          const age = t-beats[column]/1000;
          if (age<0) break;
          if (age>.4) continue;
          sound += .42*latch(age,730) + .24*wave(age*124)*Math.exp(-18*age)
            + .18*wave(age*(1240+column*57))*Math.exp(-9*age)
            + .22*noise()*Math.sin(Math.PI*age/.4)*Math.exp(-6*age);
        }
        const peek = t-peekAt;
        if (peek >= 0 && peek < .33) {
          const hinge = peek*(179+73*peek) + .12*wave(17*peek);
          const creak = (.17*wave(hinge)+.1*wave(2.04*hinge)+.15*noise()) * (.78+.22*wave(47*peek));
          sound += .44*latch(peek,1270) + creak*Math.sin(Math.PI*peek/.33);
        }
        const push = t-pushAt;
        if (push >= 0) {
          sound += .86*latch(push,475) + .69*wave(push*94)*Math.exp(-10*push)
            + .35*wave(push*1400)*Math.exp(-8*push) + .58*noise()*Math.exp(-12*push);
        }
        return sound;
      },railRate);
    },
    click: () => play('click', 0.07, t => 0.45 * latch(t, 1290)),
    coin: index => play('land' + index,.34,t =>
      Math.exp(-13*t) * (.75*wave(t*(1150+index*120)) + .39*wave(t*(2110+index*85))) + .35*latch(t,620)),
    win: () => coins(4),
    bonus
  });

  // 原创 Sound 拟音，单声道 PCM16LE，24 kHz，每段 120 ms。内嵌供离线首转同步使用。
  const hoofPCM = [
    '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'
  ];
})();
