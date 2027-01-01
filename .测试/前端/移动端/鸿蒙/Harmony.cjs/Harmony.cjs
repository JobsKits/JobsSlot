#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '../../../../..');
const app = path.join(root, '项目代码/前端/移动端/鸿蒙');
const web = path.join(root, '项目代码/前端/Web端/JavaScript');
const output = path.join(root, '.发布包/鸿蒙');
const bundle = 'com.jobskits.slots';
const studio = process.env.DEVECO_HOME || '/Applications/DevEco-Studio.app/Contents';
const hdc = path.join(studio, 'sdk/default/openharmony/toolchains/hdc');
const mode = process.argv[2] || '--build';
const prefix = 'resources/rawfile/game/';

function run(program, args, options = {}) {
  return execFileSync(program, args, {
    timeout: 30000, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8', ...options
  });
}

function verify(hap) {
  const archive = (...args) => run('unzip', args, { encoding: 'buffer' });
  const metadata = JSON.parse(archive('-p', hap, 'module.json'));
  assert.equal(metadata.app.bundleName, bundle);
  assert.equal(metadata.module.mainElement, 'EntryAbility');
  assert.equal(metadata.module.abilities[0].orientation, 'auto_rotation');
  assert.equal(metadata.module.requestPermissions?.length || 0, 0);
  const files = archive('-Z1', hap).toString().trim().split('\n');
  assert(files.includes('ets/modules.abc'));
  const contents = files.filter(file => file.startsWith('resources/rawfile/')).sort();
  const expected = [];
  function walk(dir) {
    for (const item of fs.readdirSync(path.join(web, dir), {withFileTypes:true})) {
      if (/^(\.|build$|node_modules$|构建$)/.test(item.name)) continue;
      const name = path.join(dir, item.name);
      if (item.isDirectory() && (dir || name === 'Assets')) walk(name);
      if (item.isFile() && (dir || /^(index\.html|.+\.(css|js))$/.test(name))) expected.push(prefix + name);
    }
  }
  walk('');
  assert.deepEqual(contents, expected.sort());
  for (const name of contents) {
    const source = fs.readFileSync(path.join(web, name.slice(prefix.length)));
    assert(archive('-p', hap, name).equals(source), name + ' 与源码内容不符');
  }
  const index = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
  for (const [, name] of index.matchAll(/(?:href|src)="([^"]+)"/g)) {
    assert(contents.includes(prefix + name), '入口缺少 ' + name);
  }
  console.log('已核对 ' + contents.length + ' 个离线资源、包名、旋转设置和零权限声明');
}

function build() {
  // 原仓含中文。将源码快照和 DevEco 自带的插件放在本次专用 ASCII 路径。
  const work = fs.mkdtempSync('/tmp/jobs-slots-');
  try {
    const cwd = path.join(work, 'app');
    fs.cpSync(app, cwd, {
      recursive: true,
      filter: file => !fs.lstatSync(file).isSymbolicLink() &&
        !/^([.]|build$|oh_modules$|node_modules$|local\.properties$)/.test(path.basename(file))
    });
    const node = path.join(studio, 'tools/node');
    const jbr = path.join(studio, 'jbr/Contents/Home');
    const modules = path.join(work, 'node_modules/@ohos');
    fs.mkdirSync(modules, {recursive:true});
    for (const name of ['hvigor', 'hvigor-ohos-plugin']) {
      fs.symlinkSync(path.join(studio, 'tools/hvigor', name), path.join(modules, name));
    }
    run(path.join(node, 'bin/node'), [
      path.join(modules, 'hvigor/bin/hvigor.js'), '--mode', 'module', '-p', 'product=default',
      '-p', 'module=entry@default', '-p', 'buildMode=release', 'assembleHap',
      '--no-daemon', '--no-parallel', '--offline', '--optimization-strategy', 'memory'
    ], {
      cwd, timeout:180000, stdio:'inherit',
      env:{ ...process.env, JAVA_HOME:jbr, DEVECO_NODE_HOME:node,
        PATH:[path.join(node, 'bin'), path.join(jbr, 'bin'), process.env.PATH].join(':'),
        JOBS_SLOTS_WEB:web, NODE_PATH:path.dirname(modules),
        DEVECO_SDK_HOME:path.join(studio, 'sdk'), npm_config_offline:'true' }
    });
    const folder = path.join(cwd, 'entry/build/default/outputs/default');
    const name = fs.existsSync(path.join(folder, 'entry-default-signed.hap')) ?
      'entry-default-signed.hap' : 'entry-default-unsigned.hap';
    const source = path.join(folder, name);
    verify(source);
    fs.mkdirSync(output, {recursive:true});
    const result = path.join(output, name);
    fs.copyFileSync(source, result);
    console.log('构建完成', result);
    return result;
  } finally {
    fs.rmSync(work, {recursive:true, force:true});
  }
}

function chooseTarget(emulator) {
  const list = run(hdc, ['list', 'targets']).trim().split(/\s+/).filter(x => x && x !== '[Empty]');
  const targets = list.filter(target => {
    const type = run(hdc, ['-t', target, 'shell', 'param', 'get', 'const.product.devicetype']).trim();
    const virtual = /^127\.0\.0\.1:\d+$/.test(target) || /emulator/i.test(type);
    return virtual === emulator && type && !/error|failed/i.test(type);
  });
  if (process.env.HDC_TARGET) {
    assert(targets.includes(process.env.HDC_TARGET), 'HDC_TARGET 未连接或与目标类型不符');
    return process.env.HDC_TARGET;
  }
  assert(targets.length, emulator ? '请先在 DevEco Studio 启动模拟器' : '请连接手机或平板并授权 USB 调试');
  if (targets.length === 1) return targets[0];
  assert(process.stdin.isTTY, '多台设备请用终端运行，或设置 HDC_TARGET');
  const response = spawnSync('fzf', ['--no-multi', '--prompt=选择鸿蒙设备 > '],
    {input:targets.join('\n'), encoding:'utf8', stdio:['pipe','pipe','inherit'],
      env:{...process.env, FZF_DEFAULT_OPTS:'', FZF_DEFAULT_OPTS_FILE:''}});
  if (response.error) throw new Error('多台设备请选择 HDC_TARGET，或安装 fzf');
  if (response.status !== 0) process.exit(130);
  const selected = response.stdout.trim();
  assert(targets.includes(selected));
  return selected;
}

function smoke(emulator) {
  const target = chooseTarget(emulator);
  const device = (...args) => run(hdc, ['-t', target, ...args]).trim();
  const installed = path.join(app, 'entry/build/default/outputs/default/entry-default-signed.hap');
  let hap = process.env.JOBS_SLOTS_HAP ? path.resolve(process.env.JOBS_SLOTS_HAP) : installed;
  if (!process.env.JOBS_SLOTS_HAP && !fs.existsSync(hap)) {
    assert(emulator, '请先在 DevEco Studio 为本目标签名构建，或设置 JOBS_SLOTS_HAP');
    hap = build();
  } else {
    assert(emulator || !hap.endsWith('-unsigned.hap'), '真机需要已签名 HAP');
    verify(hap);
  }
  console.log(mode, target, device('shell', 'param', 'get', 'const.ohos.fullname'),
    device('shell', 'uname', '-m'), hap);
  const install = device('install', '-r', hap);
  assert.match(install, /success/i, install);
  const start = device('shell', 'aa', 'start', '-a', 'EntryAbility', '-b', bundle);
  assert.match(start, /success/i, start);
  for (let retry = 0; retry < 10; retry++) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    if (/^\d+(?:\s+\d+)*$/.test(device('shell', 'pidof', bundle)) &&
        device('shell', 'aa', 'dump', '-a').includes(bundle)) {
      console.log('已核对应用安装、启动及进程。请按说明手动验收机台、声音和返回。');
      return;
    }
  }
  throw new Error('10 秒内未检测到应用活动，请检查设备应用和日志。');
}

try {
  if (mode === '--build') build();
  else if (mode === '--emulator' || mode === '--device') smoke(mode === '--emulator');
  else throw new Error('请选择 --build、--emulator 或 --device');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
