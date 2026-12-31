// 以原画坐标拆开肩颈、帽檐、眼睑与手提灯，关节运动不改变上屏的取景。
(() => {
  'use strict';
  const {asset} = window.Artwork;
  function miner() {
    // 合集有 base 标签，片段引用要留在当前文档。
    const page = location.href.split('#')[0].replaceAll('&','&amp;').replaceAll('"','%22');
    const ref = id => 'url(' + page + '#' + id + ')';
    const texture = '<image href="' + asset('Rail') + '" width="2172" height="724"/>';
    const clean = '<image href="' + asset('Prospector') + '" width="2172" height="724"/>';
    const cut = id => '<g clip-path="' + ref(id) + '">' + texture + '</g>';
    return `<svg class="miner" viewBox="0 0 600 724" aria-hidden="true">
      <defs>
        <clipPath id="prospector"><path d="M0 0H586V311L472 325L390 478L80 460L0 400Z"/></clipPath>
        <clipPath id="beard"><path d="M322 317Q392 324 427 340L446 366L444 410L349 411L323 366Z"/></clipPath>
        <clipPath id="sleeve"><path d="M0 116L41 66Q50 42 72 51L121 27Q143 20 166 72L168 87Q193 96 168 123L140 135L132 151L113 163L74 168L50 227L22 345L0 370Z"/></clipPath>
        <clipPath id="light"><path d="M52 220L68 209L77 209L76 199Q46 170 114 160L120 152L135 156L136 161Q196 175 155 204L168 211L171 234L183 245L171 264L162 260L181 376L168 394L168 418L188 434L193 466Q237 514 100 509Q-14 503 29 465L34 423L53 417L57 389L43 377L47 327L65 265L54 257Z"/>
        <path d="M42 206Q64 197 58 231L26 372Q24 411 58 401L58 415L33 423Q-1 400 7 364L36 230Q28 212 42 206ZM167 229Q196 216 194 255L208 401Q208 421 187 434L165 419L166 409Q195 413 185 370Z"/></clipPath>
        <radialGradient id="wick"><stop stop-color="white"/><stop offset=".18" stop-color="#fffc8d" stop-opacity=".87"/><stop offset=".46" stop-color="#ffb619" stop-opacity=".63"/><stop offset="1" stop-color="#ff7300" stop-opacity="0"/></radialGradient>
        <linearGradient id="lid" x2="0" y2="1"><stop stop-color="#88300c"/><stop offset=".6" stop-color="#ef8a50"/><stop offset="1" stop-color="#86300f"/></linearGradient>
      </defs>
      <g class="breath">
        <g class="nod">
          <g clip-path="${ref('prospector')}">${clean}</g>
          <g class="mouth">
            <path fill="#441009" d="M336 319Q380 326 420 332Q401 372 336 319Z"/>
            <path fill="#ec795e" d="M361 340Q382 331 410 346Q380 355 361 340Z"/>
          </g>
          <g class="jaw"><g clip-path="${ref('beard')}">${clean}</g></g>
          <g class="eyelid">
            <path fill="${ref('lid')}" d="M315 225Q340 204 363 217L374 233L352 231L328 228ZM410 240Q423 226 438 246L438 253L418 247Z"/>
            <path fill="none" stroke="#501905" stroke-width="4" stroke-linecap="round" d="M321 224Q342 231 366 228M413 239Q419 246 435 248"/>
          </g>
          <ellipse class="reflection" cx="265" cy="290" rx="148" ry="245" fill="${ref('wick')}"/>
        </g>
        <g class="lift">
          <g id="carry">
          ${cut('sleeve')}
          <g class="lantern">
            <g class="swing">
              <path d="M45 214Q49 162 64 147M163 111Q202 136 189 174L189 243" fill="none" stroke="#471e0a" stroke-width="8"/>
              <path d="M44 213Q48 161 63 146M162 110Q201 135 188 174L188 243" fill="none" stroke="#f9bc58" stroke-width="3"/>
              ${cut('light')}
              <g fill="${ref('wick')}" class="flame"><ellipse cx="118" cy="329" rx="99" ry="112"/><circle cx="119" cy="339" r="174" opacity=".35"/></g>
              <path class="tongue" fill="#fffdbc" d="M119 360Q99 349 115 327Q122 318 118 300Q137 335 127 353Z"/>
            </g>
          </g>
          </g>
        </g>
      </g>
    </svg>
    <div class="sunset" aria-hidden="true"></div><div class="engine-light" aria-hidden="true"><i></i><i></i><i></i></div>`;
  }

  function portrait(label) {
    const page = location.href.split('#')[0].replaceAll('&','&amp;').replaceAll('"','%22');
    return `<span class="symbol miner-icon" role="img" aria-label="${label}">
      <svg viewBox="-5 -4 575 575" aria-hidden="true">
        <image href="${asset('Prospector')}" width="2172" height="724"/>
        <g class="mouth">
          <path fill="#390704" d="M336 319Q380 326 420 332Q401 399 336 319Z"/>
          <path fill="#ec795e" d="M361 346Q382 334 410 349Q380 364 361 346Z"/>
        </g>
        <g class="jaw"><g clip-path="url(${page}#beard)"><image href="${asset('Prospector')}" width="2172" height="724"/></g></g>
        <g class="raise"><use href="${page}#carry"/></g>
      </svg>
    </span>`;
  }

  function render(id) {
    const specs = ['dust','glitter','petal','ember','petal','leaf','glitter','streak'];
    const particles = Array.from({length:12},(_,i) => {
      const left = (i*37+7)%100;
      return '<i style="left:' + left + '%;--delay:-' + (i*1.37).toFixed(2) + 's;--time:' + (4+i%6) + 's;--drift:' + (i%2 ? -1 : 1)*(3+i%5) + 'cqw"></i>';
    }).join('');
    return (id === 0 ? miner() : '') + '<div class="air ' + specs[id] + '" aria-hidden="true">' + particles + '</div>';
  }
  function react(win) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (selector,frames) => {
      const layer = document.querySelector(selector);
      if (!layer?.animate) return;
      const start = getComputedStyle(layer).transform;
      layer.getAnimations().forEach(action => action.cancel());
      layer.animate([{transform:start}, ...frames.map(([transform,offset]) => ({
        transform,offset,easing:'cubic-bezier(.34,0,.24,1)'
      }))],{duration:win ? 1680 : 1290});
    };
    // 手先下落，灯芯随提环摆动。到达低点停留，反向提起时灯座滞后。
    move('.nod',win ?
      [['translateY(-7px)',.28],['translateY(9px)',.55],['translateY(-3px)',.8],['none',1]] :
      [['translateY(8px)',.43],['none',1]]);
    move('.lift',win ?
      [['translate(-9px,201px) rotate(7deg)',.29],['translate(-4px,214px) rotate(5deg)',.42],
       ['translate(-1px,-15px) rotate(-2deg)',.71],['translateY(18px)',.87],['none',1]] :
      [['translate(-9px,130px) rotate(5deg)',.21],['translate(-12px,273px) rotate(9deg)',.43],
       ['translate(-10px,272px) rotate(9deg)',.59],['translate(-5px,12px)',.92],['none',1]]);
    move('.swing',win ?
      [['rotate(-14deg)',.24],['rotate(7deg)',.48],['rotate(-17deg)',.71],['rotate(6deg)',.85],['none',1]] :
      [['rotate(-16deg)',.27],['rotate(-5deg)',.51],['rotate(-19deg)',.69],['rotate(6deg)',.89],['none',1]]);
  }
  window.SlotStage = {render,react,portrait};
})();
