(() => {
  'use strict';

  const tiers = ['mini','minor','major','mega'];
  const colors = ['#06c9dc','#b65df9','#fa4928','#40cc67','#4080ff','#e99619'];
  const labels = {
    gray:['Timber wolf','灰狼'], white:['Arctic wolf','白狼'], totem:['Owl','猫头鹰图腾'],
    wild:['WILD','百搭'], bonus:['BONUS','奖励'], wheel:['WHEEL','转盘'],
    mini:['MINI','小奖'], minor:['MINOR','次奖'], major:['MAJOR','大奖'], mega:['MEGA','巨奖'],
    grand:['GRAND','特奖'], free:['+5','+5']
  };
  const label = (key, cn) => labels[key][cn ? 1 : 0];
  const both = side => side + '<g transform="translate(200) scale(-1 1)">' + side + '</g>';
  const repeat = (count, draw) => Array.from({length:count}, (_,i) => draw(i)).join('');
  const svg = (w,h,art) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${art}</svg>`
  ).replace(/[()']/g, c => '%' + c.charCodeAt(0).toString(16));
  const gradient = (id, ...stops) => `<linearGradient id="${id}" x2="0%" y2="100%">${stops.map(
    (c,i) => `<stop offset="${i/(stops.length-1)}" stop-color="${c}"/>`
  ).join('')}</linearGradient>`;
  const brass = gradient('brass','#fffddd','#ffb432','#ffef99','#a8410e','#fff09c');

  const duo = () => window.Artwork.asset('MoonDuo');

  const sky = `<defs>${gradient('sky','#070d3c','#2754a0','#775dc6','#f3acb4')}
    ${gradient('moon','#fffadb','#ffe189','#df8529')}</defs>
    <rect width="400" height="250" fill="url(#sky)"/>
    ${repeat(52,i=>`<circle cx="${(i*157)%399}" cy="${i*i%156}" r="${i%4 ? .62 : 1.25}" fill="#fffeec"/>`)}
    <circle cx="200" cy="95" r="91" fill="#90deff" opacity=".16"/>
    <circle cx="200" cy="95" r="83" fill="url(#moon)" stroke="#fffbea" stroke-width="3"/>
    <path fill="#ffd270" opacity=".45" d="M140 50L165 32L179 42L176 59L155 64ZM236 31L259 52L265 88L247 91L237 65L220 60Z"/>
    <path fill="#152555" d="M0 149L58 85L110 148L178 101L253 165L332 87L400 130V250H0Z"/>
    <path fill="#a3c5fb" d="M20 127L58 85L85 117L64 106L60 119L50 105ZM291 129L332 87L376 115L341 104L348 120L325 107Z"/>
    ${repeat(35,i => `<path transform="translate(${i*12} ${114+(i*i)%90}) scale(${.5+i%5*.14})" fill="#091235" d="M0 0L-9 24L-4 22L-16 47L-6 43L-22 71L-10 64L-23 98V270H23V98L10 64L22 71L6 43L16 47L4 22L9 24Z"/>`)}`;
  const twilight = svg(400,250,sky);
  const tiles = Object.create(null);
  tiles.totem = svg(200,210,`<defs>${brass}${gradient('wood','#ed7338','#831f17','#ee5032')}</defs>
    <path fill="url(#wood)" stroke="#44170e" stroke-width="6" d="M20 12L67 29L100 20L133 29L180 12L174 100Q209 193 100 204Q-9 193 26 100Z"/>
    ${both(`<path fill="#102c43" stroke="url(#brass)" stroke-width="6" d="M25 36Q56 34 100 66V105Q26 123 25 36Z"/>
      <circle cx="62" cy="73" r="23" fill="#fefed1"/><circle cx="62" cy="73" r="15" fill="#131528"/><circle cx="56" cy="67" r="5" fill="#87f8fc"/>
      <path fill="#168888" stroke="url(#brass)" stroke-width="6" d="M29 112Q65 112 95 192Q13 176 29 112Z"/>
      <path fill="#faf9da" d="M38 130Q45 150 67 168L52 140Z"/>`)}
      <path fill="url(#brass)" stroke="#60311d" stroke-width="4" d="M78 99L100 76L122 99L100 139Z"/>`);
  tiles.wild = svg(222,185,`<g transform="translate(-45) scale(.78)">${sky}</g>
    <path fill="#0b0d26" d="M39 185L61 111L81 84L83 52L103 64L125 48L137 33L145 19L158 26L157 34L141 48L140 72L156 104L175 185Z"/>
    <rect x="3" y="3" width="216" height="179" rx="9" stroke="#54dcff" stroke-width="6" fill="none"/>`);
  function dial(i) {
    return svg(200,200,`<defs>${brass}${gradient('enamel',colors[i] || '#1680d3','#260e55','#140f35',colors[i] || '#42e1cd')}</defs>
      <circle cx="100" cy="100" r="94" fill="url(#enamel)" stroke="url(#brass)" stroke-width="10"/>
      <circle cx="100" cy="100" r="81" fill="none" stroke="#ffefbc" stroke-width="7" stroke-dasharray="4 12"/>
      <circle cx="100" cy="100" r="73" fill="none" stroke="url(#brass)" stroke-width="5"/>
      ${repeat(12,j=>`<path transform="rotate(${j*30} 100 100)" fill="#fffbc6" opacity=".21" d="M100 100L95 27L111 28Z"/>`)}
      <path fill="url(#brass)" d="M72 49L89 56L100 38L111 56L128 49L122 69H78ZM86 146L100 133L114 146L100 162Z"/>`);
  }
  tiers.forEach((name,i) => { tiles[name] = dial(i); });
  tiles.bonus = dial(5);
  tiles.wheel = dial(4);

  function symbol(name,cn) {
    const wolf = name === 'gray' || name === 'white';
    if (!wolf && !tiles[name]) return '';
    const text = label(name,cn);
    const caption = ['gray','white','totem'].includes(name) ? '' : `<b>${text}</b>`;
    return `<span class="symbol pack-icon pack-${name}" role="img" aria-label="${text}">
      <img src="${wolf ? duo() : tiles[name]}" alt="">${caption}</span>`;
  }

  function logo(cn) {
    return `<span class="pack-logo">${cn ? '月影狼谷' : 'Moonlit Pack'}</span>`;
  }

  function art({cn,meters,grand,free,stacks,fmt}) {
    const sectors = [...tiers,'free','grand'];
    const prize = label('grand',cn);
    const panel = tiers.map((name,i) =>
      `<div style="--gem:${colors[i]}"><b>${label(name,cn)}</b><strong>${fmt(meters[i])}</strong>
        <small>${cn ? '免费转' : 'SPINS'}</small></div>`).reverse().join('');
    const wheel = sectors.map((name,i) =>
      `<span style="--at:${i*60}deg">${label(name,cn)}</span>`).join('');
    const message = free > 0 ?
      (cn ? `剩余 ${free} 转 · 至少 ${stacks} 列百搭` : `${free} LEFT · ${stacks}+ WILD ${stacks===1?'STACK':'STACKS'}`) :
      (cn ? '免费转至少 1 列百搭' : '1+ WILD STACK PER FREE SPIN');
    return `<div class="pack-scene" style="--pack-sky:url('${twilight}')">
      <div class="pack-stars"></div>
      ${logo(cn)}
      <div class="pack-grand"><b>${prize}</b><strong>${fmt(grand)}</strong></div>
      <div class="pack-meters">${panel}</div>
      <img class="pack-duo" src="${duo()}" alt="">
      <div class="pack-wheel-box">
        <div class="pack-rotor" style="--slices:${colors.map((c,i)=>c+' '+i*60+'deg '+(i+1)*60+'deg').join(',')}">${wheel}</div>
      </div>
      <div class="pack-note">${message}</div>
    </div>`;
  }

  async function turn(index,reduced) {
    const wheel = document.querySelector('.pack-rotor');
    if (!wheel || !Number.isInteger(index) || index < 0 || index > 5) return;
    wheel.querySelector('.pack-picked')?.classList.remove('pack-picked');
    const box = wheel.parentElement;
    box.classList.add('in-play');
    const start = Number(wheel.dataset.angle || 0);
    const end = start + 1440 + ((360 - (start % 360) - index*60) % 360 + 360) % 360;
    wheel.dataset.angle = end;
    const from = `rotate(${start}deg)`;
    const to = `rotate(${end}deg)`;
    wheel.style.transform = to;
    if (!reduced && wheel.animate) {
      try {
        await wheel.animate([{transform:from},{transform:to}],{
          duration:2850,easing:'cubic-bezier(.2,.02,.08,1)'
        }).finished;
      } catch { box.classList.remove('in-play'); return; }
    }
    wheel.querySelectorAll('span').forEach((s,i) => s.classList.toggle('pack-picked', i === index));
    if (!reduced) await new Promise(resolve => setTimeout(resolve,760));
    box.classList.remove('in-play');
  }

  window.Moon = {art,symbol,turn,logo,get cover() { return duo(); }};
})();
