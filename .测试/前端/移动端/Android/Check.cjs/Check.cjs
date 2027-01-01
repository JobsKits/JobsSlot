'use strict';

// 只运行本工程 Debug 包。每组命令均限定到已选设备及本应用的 WebView。
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {once} = require('node:events');
const {setTimeout: delay} = require('node:timers/promises');
const {createInterface} = require('node:readline/promises');
const {homedir} = require('node:os');
const root = path.resolve(__dirname,'../../../../..');
const front = path.join(root,'项目代码/前端');
const project = path.join(front,'移动端/Android');
const source = path.join(front,'Web端/JavaScript');
const apk = path.join(root,'.发布包/Android/JobsSlots-debug.apk');
const pkg = 'com.jobs.slots.debug';
const entry = 'https://appassets.androidplatform.net/game/index.html';
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(homedir(),'Library/Android/sdk');
const [mode,serial] = process.argv.slice(2);
const read = (cmd,args,opts = {}) => execFileSync(cmd,args,{
  encoding:'utf8',timeout:45000,maxBuffer:32*1024*1024,...opts
});
const text = (cmd,...args) => read(cmd,args).trim();
const adb = (...args) => text(path.join(sdk,'platform-tools/adb'),...args);
const usage = 'node Check.cjs build | emulator [设备序列号] | device [设备序列号]';

function build() {
  const cached = path.join(process.env.GRADLE_USER_HOME || path.join(homedir(),'.gradle'),
    'wrapper/dists/gradle-9.9.4-bin');
  const runner = process.env.GRADLE_BIN || (fs.existsSync(cached) &&
    fs.readdirSync(cached).map(name=>path.join(cached,name,'gradle-9.9.4/bin/gradle')).find(fs.existsSync)) || 'gradle';
  const args = ['-p',project,'assembleDebug','--console=plain'];
  if (process.env.GRADLE_OFFLINE === '1') args.push('--offline');
  read(runner,args,{stdio:'inherit',timeout:600000,env:{...process.env,ANDROID_HOME:sdk}});
  const built = path.join(project,'build/outputs/apk/debug',path.basename(apk));
  const paths = fs.readdirSync(source,{recursive:true}).filter(name =>
    /^(index\.html|[^/]+\.(js|css)|Assets\/.+)$/.test(name) &&
    !name.split('/').some(part=>part.startsWith('.')) && fs.statSync(path.join(source,name)).isFile());
  const assets = text('unzip','-Z1',built).split('\n').filter(name=>name.startsWith('assets/'));
  assert.deepEqual(assets.sort(), paths.map(name=>'assets/'+name).sort(),'APK 内的资源范围与 Web 端不符');
  for (const name of paths) {
    const bytes = read('unzip',['-p',built,'assets/'+name],{encoding:null});
    assert(bytes.equals(fs.readFileSync(path.join(source,name))),name + ' 文件内容不符');
  }
  const tools = path.join(sdk,'build-tools');
  const version = fs.readdirSync(tools).filter(v=>/^\d+\.\d+\.\d+$/.test(v))
    .sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).pop();
  const info = text(path.join(tools,version,'aapt2'),'dump','permissions',built);
  assert(info.includes('package: '+pkg) && !info.includes('android.permission.INTERNET'),'签包或网络权限异常');
  text(path.join(tools,version,'apksigner'),'verify',built);
  fs.mkdirSync(path.dirname(apk),{recursive:true});
  fs.copyFileSync(built,apk);
  console.log('已核对调试签名、网络权限与 '+paths.length+' 个资源文件。\n'+apk);
}

async function target() {
  const online = adb('devices').split('\n').filter(line=>/\sdevice$/.test(line)).map(line=>line.split(/\s/)[0]);
  const choices = online.filter(id => {
    const virtual = adb('-s',id,'shell','getprop','ro.kernel.qemu') === '1' ||
      adb('-s',id,'shell','getprop','ro.boot.qemu') === '1' || id.startsWith('emulator-');
    return (mode === 'emulator') === virtual && (!serial || id === serial);
  });
  if (!choices.length) throw Error('未找到在线且已授权的目标，请用 adb devices -l 检查连接和模式。');
  if (choices.length === 1) return choices[0];
  choices.forEach((id,i)=>console.log(i+1,id,adb('-s',id,'shell','getprop','ro.product.model')));
  if (!process.stdin.isTTY) throw Error('有多个在线目标，请在模式后指定设备序列号。');
  const rl = createInterface({input:process.stdin,output:process.stdout});
  try {
    const id = choices[Number(await rl.question('请输入设备编号并回车，直接回车取消 '))-1];
    assert(id,'未选择设备');
    return id;
  } finally { rl.close(); }
}

async function waitFor(check,message,timeout = 10000) {
  const end = Date.now()+timeout;
  do {
    const value = await check();
    if (value) return value;
    await delay(120);
  } while (Date.now()<end);
  throw Error(message);
}

async function run(id) {
  const device = (...args) => adb('-s',id,...args);
  const shell = (...args) => device('shell',...args);
  const prop = name=>shell('getprop',name);
  const evidence = path.join(__dirname,'证据',mode);
  assert(Number(prop('ro.build.version.sdk'))>=26,'需要 Android 8.0 或更高版本');
  console.log(mode,id,prop('ro.product.model'),prop('ro.build.version.release'),prop('ro.product.cpu.abi'));
  assert.match(device('install','-r',apk),/Success/);
  assert(shell('pm','path',pkg).includes('base.apk'),'未安装指定调试包');
  shell('am','force-stop',pkg);
  fs.mkdirSync(evidence,{recursive:true});
  const snap = async name => {
    await delay(1800);
    fs.writeFileSync(path.join(evidence,name+'.png'),
      read(path.join(sdk,'platform-tools/adb'),['-s',id,'exec-out','screencap','-p'],{encoding:null}));
  };
  const launch = () => assert.match(shell('am','start','-W','-n',pkg+'/com.jobs.slots.GameActivity'),/Status: ok/);
  launch();
  const pid = shell('pidof',pkg);
  assert(/^\d+$/.test(pid),'进程未启动');
  const port = device('forward','tcp:0','localabstract:webview_devtools_remote_'+pid);
  let ws;
  try {
    const page = await waitFor(async()=>{
      try {
        const res = await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1200)});
        return (await res.json()).find(p=>p.url === entry);
      } catch { return null; }
    },'WebView 未打开本地大厅');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await once(ws,'open',{signal:AbortSignal.timeout(4000)});
    let seq = 0;
    const evaluate = async expression => {
      ws.send(JSON.stringify({id:++seq,method:'Runtime.evaluate',params:{
        expression,awaitPromise:true,returnByValue:true,userGesture:true
      }}));
      const signal = AbortSignal.timeout(7000);
      while (true) {
        const [reply] = await once(ws,'message',{signal});
        const r = JSON.parse(reply.data);
        if (r.id !== seq) continue;
        if (r.error || r.result.exceptionDetails) throw Error(JSON.stringify(r.error || r.result.exceptionDetails));
        return r.result.result.value;
      }
    };
    const ready = (expr,note) => waitFor(()=>evaluate(expr),note);
    const click = name => evaluate(`document.querySelector('[data-act="${name}"]').click()`);
    const back = () => shell('input','keyevent','BACK');
    const lobby = () => ready("document.querySelectorAll('.cabinet-card').length === 11 && !document.body.hasAttribute('data-game')",'未回到十一台大厅');
    await lobby();
    assert(await evaluate("isSecureContext && !!crypto.getRandomValues && !!window.SlotEngine"),'离线资源或安全上下文缺失');
    const lang = await evaluate('document.documentElement.lang');
    await click('language');
    assert.notEqual(await evaluate('document.documentElement.lang'),lang);
    await click('language');
    assert.equal(await evaluate('document.documentElement.lang'),lang);
    const audio = await evaluate(`new Promise(resolve=>{
      const a=new Audio('Assets/Laugh.mp3');
      a.onloadedmetadata=()=>resolve(a.duration>0);
      a.onerror=()=>resolve(false);
    })`);
    assert(audio,'离线音频解码失败');
    await snap('大厅');
    for (let index=0;index<11;index++) {
      await click('pick-'+index);
      await ready(`location.hash==="#game-${index}" && document.querySelectorAll('.frame .reel .cell').length===${index===8 ? 20 : 15}`,
        '无法进入机台 '+index);
      if (index >= 8) {
        await ready('Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)','图标加载失败');
        await snap('机台-'+(index+1));
      }
      if (index===10) {
        await click('rules');
        await ready("document.querySelector('#panel').open",'奖表未打开');
        back();
        await ready("!document.querySelector('#panel').open && location.hash==='#game-10'",'系统返回未优先关闭奖表');
        const saved = "JSON.parse(localStorage.getItem('goldrail.v2.play'))";
        const before = await evaluate(saved+'.seq');
        await click('spin');
        await ready(saved+'.seq > '+before,'旋转未入账');
        await ready("!document.querySelector('.spin').disabled",'旋转未结束');
        const balance = await evaluate(saved+'.balance');
        shell('input','keyevent','HOME');
        await ready('document.hidden','进入后台后未隐藏页面');
        launch();
        await ready('!document.hidden','前台未恢复');
        await evaluate('location.reload()');
        await delay(500);
        await ready("location.hash==='#game-10' && !!document.querySelector('.spin')",'刷新未恢复第十一台');
        assert.equal(await evaluate(saved+'.balance'),balance);
      }
      back();
      await lobby();
      console.log('已核对机台',index+1,'及系统返回');
    }
    console.log('当前模式通过，截图位于 '+evidence);
  } finally {
    ws?.close();
    device('forward','--remove','tcp:'+port);
  }
}

(async()=>{
  if (mode==='--help') return console.log(usage);
  assert(['build','emulator','device'].includes(mode),usage);
  const id = mode==='build' ? null : await target();
  build();
  if (id) await run(id);
})().catch(err=>{ console.error(err); process.exitCode=1; });
