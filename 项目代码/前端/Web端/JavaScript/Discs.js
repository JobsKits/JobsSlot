(() => {
  'use strict';

  const repeat = (n, f) => Array.from({length:n}, (_,i) => f(i)).join('');
  const svg = (view, body) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">${body}</svg>`
  ).replace(/[()']/g,c => '%' + c.charCodeAt(0).toString(16));
  const gradient = (name,...colors) => `<linearGradient id="${name}" x2="0%" y2="100%">${colors.map((c,i)=>
    `<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const trim = gradient('trim','#fffadd','#ffae28','#fffcb1','#ffb928','#a34609','#ffcb53');
  const jewel = gradient('jade','#cdffff','#18b881','#006553','#28eba4','#bfffc1');
  const crest = gradient('crest','#ffd690','#ff6934','#c81d18','#73102d');
  const paints = `<defs>${trim}${jewel}${crest}</defs>`;
  const ring = jade => svg('0 0 240 240',`${paints}
    <g stroke="url(#trim)" fill="none">
      <circle cx="120" cy="120" r="116" stroke-width="5"/>
      <circle cx="120" cy="120" r="91" stroke-width="4"/>
      <circle cx="120" cy="120" r="84" stroke-width="1.8"/>
      ${jade ? '<circle cx="120" cy="120" r="104" stroke-width="2" opacity=".6" />'
        : '<circle cx="120" cy="120" r="99" stroke-width="11" stroke-dasharray="2.5 3.72"/>'}
    </g>
    ${repeat(jade?12:16,i=>`<g transform="rotate(${i*(jade?30:22.5)} 120 120)">
      ${jade ? '<path fill="url(#trim)" d="M120 1L138 16L120 31L102 16Z"/><path fill="#006553" d="M120 8L129 16L120 24L111 16Z"/><path fill="#bbfff6" d="M120 9L121 15L127 16L118 19Z"/>'
        : '<circle cx="120" cy="15" r="7" fill="#632008"/><circle cx="120" cy="14" r="6.2" fill="url(#trim)"/><circle cx="118" cy="12" r="2.1" fill="#fffad9"/>'}
      </g>`)}
    <path d="M22 74A109 109 0 0 1 102 11M212 172A109 109 0 0 1 141 226" fill="none" stroke="#fffdd2" stroke-width="5" opacity=".68"/>
    <path fill="#fffdda" d="M46 25L49 41L70 46L49 49L46 67L42 49L26 46L42 41Z"/>`);
  const rings = [ring(false),ring(true)];
  const titles = [['Thunder Gongs','雷鸣金锣'], ['Jade Fortune','福寿玉盘']];
  const palette = {
    red:['Red','红'], green:['Green','绿'], gold:['Gold','金'], yellow:['Yellow','黄'],
    extra:['Extra spin','加转'], wild:['Wild','百搭'],goldWild:['Golden wild','金百搭']
  };

  function symbol(id,kind,amount,cn) {
    const jade = id === 10;
    const text = kind === 'extra' ? '+1' : kind === 'goldWild' ? '×4' :
      kind === 'wild' ? (cn ? '百搭':'WILD') : String(amount ?? '');
    const name = kind === 'extra' || kind === 'wild' || kind === 'goldWild' ? palette[kind][+cn] :
      palette[kind][+cn] + (cn ? (jade ? '玉盘' : '锣') : (jade ? ' jade' : ' gong'));
    const size = Math.min(36, Math.round(112 / Math.max(1, text.length)));
    return `<span role="img" aria-label="${name} ${text}" class="symbol disc-face ${jade?'jewel':'bronze'} disc-${kind}"
        style="--size:${size}cqw">
      <img alt="" src="${rings[+jade]}">
      ${text ? `<b>${text}</b>` : '<i></i>'}
    </span>`;
  }

  const cloud = `<path d="M0 23Q-7 8 11 11Q29 -14 47 9Q68 4 72 17H110Q68 23 18 19L62 25H0Z"/>`;
  function scene(jade) {
    const sky = jade ? ['#08797a','#52c7a7','#fffaa8','#ffa86e'] : ['#97092b','#e53b28','#fb7e24','#febb31'];
    return svg('0 0 1000 300', `${paints}
      <defs>${gradient('sky',...sky)}</defs>
      <rect width="1000" height="300" fill="url(#sky)"/>
      <circle cx="778" cy="131" r="119" fill="#fff9a5" opacity=".35"/>
      <circle cx="778" cy="131" r="105" fill="#fff3a0"/>
      <g fill="#fff1b6" opacity=".56">
        ${repeat(9,i=>`<g transform="translate(${i*123-50} ${(i*93)%153+5}) scale(${1+(i%3)*.55})">${cloud}</g>`)}
      </g>
      <path fill="${jade?'#4da58b':'#d1411b'}" d="M0 200L39 132L73 140L93 106L144 192L244 112L271 151L312 133L371 214L456 129L555 176L597 127L622 159L693 86L773 169L820 110L880 135L915 86L950 101L971 50L1000 98V300H0Z"/>
      <g fill="${jade?'#116866':'#82232b'}">
        <path d="M0 186Q106 273 202 224T431 206L631 245L740 196L849 228L982 131L1000 139V300H0Z"/>
        ${repeat(3,i=>`<g transform="translate(${[67,362,920][i]} ${[128,169,112][i]})">
          <path d="M0 0L4 20H-4Z"/>
          ${repeat(4,n=>`<g transform="translate(0 ${n*30+18}) scale(${.85+n*.18})">
            <path d="M-41 9Q-27 16 -5 0H5Q27 16 41 9Q35 19 22 21V53H-22V21Q-35 19 -41 9Z"/>
            <path stroke="#ffc573" stroke-width="2" fill="none" d="M-41 9Q-27 16 -5 0H5Q27 16 41 9"/>
            <path stroke="#ffd675" stroke-width="5" d="M-12 25V36M0 25V36M12 25V36"/>
          </g>`)}
        </g>`)}
      </g>
      <path fill="${jade?'#06363f':'#5f1321'}" d="M0 219Q101 261 182 230T368 238Q485 276 586 243T823 259Q934 268 1000 213V300H0Z"/>
      <g fill="#fef372" opacity=".65">${repeat(27,i=>`<ellipse cx="${(i*163)%1001}" cy="${275+(i*7)%25}" rx="${8+i%9*3}" ry="1.1"/>`)}</g>`);
  }
  const scenes = [scene(false),scene(true)];
  const flourish = svg('0 0 300 160',`${paints}
    ${repeat(13,i=>`<path transform="rotate(${i*13-78} 150 150)" d="M150 8Q91 96 150 151Q209 96 150 8Z" fill="url(#jade)" stroke="url(#trim)" stroke-width="3"/>`)}
    <ellipse cx="150" cy="149" rx="122" ry="10" fill="url(#trim)"/>`);
  const frame = svg('0 0 304 286',`${paints}
    <path stroke="url(#trim)" stroke-width="5" fill="#84192b" d="M26 262V43H13L4 10L33 21H271L300 10L291 43H278V262H261V46H43V262Z"/>
    <path stroke="url(#trim)" stroke-width="6" d="M78 45L121 85M226 45L183 85"/>
    <path fill="url(#trim)" d="M18 248H52V263H66V275H6V263H18ZM252 248H286V263H298V275H238V263H252Z"/>
    <path fill="none" stroke="url(#trim)" stroke-width="4" d="M24 36H280M34 31V20M270 31V20M128 36L152 7L176 36"/>
    ${repeat(8,i=>`<circle cx="${52+28*i}" cy="29" r="4" fill="#fff6c7"/>`)}`);
  function centerpiece(id,cn) {
    const jade = id === 10;
    return `<span class="disc-emblem">
      <img class="disc-stand" alt="" src="${jade ? flourish : frame}">
      ${symbol(id,jade?'green':'gold','',cn)}
      <i class="disc-shine"></i>
    </span>`;
  }
  function cover(id,cn) {
    return `<span class="disc-cover ${id===10?'lotus':'gong'}" style="background-image:url('${scenes[id-9]}')">
      ${centerpiece(id,cn)}
    </span>`;
  }
  // 罐内只画最近 18 枚，合盖完全由当转抽取决定。
  const urn = svg('0 0 300 260',paints+`
    <defs><linearGradient id="glaze"><stop stop-color="#012123"/><stop offset=".15" stop-color="#0ed8ae"/>
      <stop offset=".32" stop-color="#baffe1"/><stop offset=".43" stop-color="#03ac83"/>
      <stop offset=".8" stop-color="#003a39"/><stop offset="1" stop-color="#047572"/></linearGradient></defs>
    <g stroke="url(#trim)" stroke-width="6">
      <path d="M64 112C-5 61 1 177 59 164M236 112C305 61 299 177 241 164" fill="none" stroke-width="18"/>
      <path d="M85 215H215L229 242Q150 266 71 242Z" fill="#00674a"/>
      <path d="M56 90Q74 110 46 136C0 268 300 268 254 136Q226 110 244 90Z" fill="url(#glaze)"/>
      <path d="M44 91Q150 119 256 91L242 115Q150 136 58 115Z" fill="url(#trim)"/>
      <path d="M44 91Q150 63 256 91Q150 119 44 91Z" fill="#592309"/>
      <path d="M50 174Q94 189 135 173M250 174Q206 189 165 173" fill="none"/>
      <circle cx="150" cy="175" r="52" fill="url(#crest)"/>
      <circle cx="150" cy="175" r="45" stroke-width="2" fill="none"/>
    </g>`);
  const lid = svg('0 0 300 110',paints+`
    <g stroke="url(#trim)" stroke-width="6">
      <path d="M40 88Q150 4 260 88Q150 123 40 88" fill="url(#jade)"/>
      <path d="M40 88Q150 111 260 88" stroke-width="12"/>
      <path d="M123 38L150 10L177 38L150 68Z" fill="url(#crest)"/>
    </g>`);
  function pot(cn,coins,closed) {
    const pile = repeat(Math.min(coins,18),i=>{
      const row = Math.floor(i/6);
      const x = (i*5+2)%6;
      return `<i style="left:${18+x*9.8+row*1.5}%;top:${30-7*row+Math.abs(x-2)*1.6}%;--tilt:${i*53%65-32}deg"></i>`;
    });
    return `<div class="jade-pot${closed?' shut':''}" aria-hidden="true">
      <img alt="" src="${urn}">${pile}<img alt="" class="jade-lid" src="${lid}">
      <span>${cn?'福':'✦'}</span>
    </div>`;
  }
  const tier = (cn,i) => (cn ? ['小奖','次奖','大奖','特奖'] : ['MINI','MINOR','MAJOR','GRAND'])[i];
  function jadeTop({cn,mode,options,bank,fmt,grand,base,left,count,coins,goldFaces,awards}) {
    const free = mode==='free' || mode==='shine';
    const pick = mode==='pick';
    const title = {jade:['Rising Jade','节节高'],free:['Fortune','福运'],shine:['Gilded','金辉'],
      choose:['Red total','红盘合计'],base:['GRAND','特奖']}[mode]?.[+cn];
    const amount = fmt(mode==='base'?grand:bank);
    const desc = free ? (cn?'黄盘每枚 ':'EACH ')+fmt(base) :
      mode==='jade' ? count+' / 15' : '';
    const tally = awards.map((v,i)=>
      `<span class="jade-tier tier-${i}">${tier(cn,i)}<b>${fmt(v)}</b></span>`).join('');
    const gold = (cn ? '金饰 ' : 'GOLD ')+options.gold;
    return `<div class="disc-scene lotus jade-scene" style="background-image:url('${scenes[1]}')">
      <div class="disc-title">${titles[1][+cn]}</div>
      <button type="button" data-act="jade-gold" aria-label="${cn?'切换金饰档位':'Switch gold level'} · ${gold}">
        <b>${gold}<em>›</em></b><span>${goldFaces}</span>
      </button>
      ${pick?'<div class="jade-tiers">'+tally+'</div>':
        `<div class="disc-score">
          <span>${title}</span><strong style="--digits:${amount.length}">${amount}</strong>
          ${desc?`<small>${desc} · ${cn?'剩余':'LEFT'} ${left}</small>`:''}
        </div>`}
      ${pot(cn,coins,pick)}
    </div>`;
  }
  function art(config) {
    const {id,cn,fmt,grand,mode,base,total,left,count} = config;
    if (id===10 && config.options) return jadeTop(config);
    const jade = id === 10;
    const bonus = mode && mode !== 'base';
    const caption = {
      red:['Red Gongs','红锣锁格'], gold:['Gold Gongs','金锣复加'], jade:['Rising Jade','玉盘节节高']
    };
    const badge = bonus ? caption[mode][+cn] : (cn ? '特奖' : 'GRAND');
    const unit = mode === 'gold' ? (cn ? '每锣' : 'EACH') : (cn ? '黄盘' : 'YELLOW');
    const hint = mode === 'red' ? `${count} / 15` : `${unit} ${fmt(base || 0)}`;
    return `<div class="disc-scene ${jade?'lotus':'gong'}${bonus?' in-prize':''}"
      style="background-image:url('${scenes[id-9]}')">
      <div class="disc-lamps"><i></i><i></i><i></i></div>
      <div class="disc-title">${titles[id-9][+cn]}</div>
      <div class="disc-score">
        <span>${badge}</span><strong style="--digits:${String(fmt(bonus?total:grand)).length}">${fmt(bonus?total:grand)}</strong>
        ${bonus ? `<small>${hint} · ${cn?'剩余':'LEFT'} ${left}</small>`:''}
      </div>
      ${centerpiece(id,cn)}
    </div>`;
  }
  window.Discs = {art,symbol,cover,tier};
})();
