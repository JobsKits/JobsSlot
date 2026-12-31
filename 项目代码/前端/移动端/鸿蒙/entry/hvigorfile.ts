import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import type { HvigorPlugin } from '@ohos/hvigor'
import { hapTasks, OhosPluginId, type OhosHapContext } from '@ohos/hvigor-ohos-plugin'

// 资源目录按内容分开，移除或更名素材后增量构建不会残留旧文件。
const offline: HvigorPlugin = {
  pluginId: 'jobs-slots-offline',
  apply(node) {
    const entry = node.getNodePath()
    const web = process.env.JOBS_SLOTS_WEB || resolve(entry, '../../../Web端/JavaScript')
    const files = new Map<string, Buffer>()
    function collect(dir = '') {
      for (const item of readdirSync(join(web, dir), { withFileTypes: true })) {
        if (item.name.startsWith('.') || ['build', 'node_modules', '构建'].includes(item.name)) continue
        const name = join(dir, item.name)
        if (item.isDirectory() && (dir || name === 'Assets')) collect(name)
        if (item.isFile() && (dir || name === 'index.html' || /\.(css|js)$/.test(name))) {
          files.set(name, readFileSync(join(web, name)))
        }
      }
    }
    collect()
    if (!files.get('index.html')?.length || !files.has('Game.js') || !files.has('Engine.js')) {
      throw new Error('缺少离线游戏入口或引擎，请检查 Web 端源码。')
    }
    const digest = createHash('sha256')
    for (const [name, data] of files) {
      digest.update(JSON.stringify([name, data.length])).update(data)
    }
    const resources = './.hvigor/game/' + digest.digest('hex') + '/resources'
    for (const [name, data] of files) {
      const target = join(entry, resources, 'rawfile/game', name)
      mkdirSync(join(target, '..'), { recursive: true })
      writeFileSync(target, data)
    }
    const context: OhosHapContext = node.getContext(OhosPluginId.OHOS_HAP_PLUGIN)
    const profile = context.getBuildProfileOpt()
    const target = profile.targets?.find(item => item.name === 'default')
    if (!target) throw new Error('缺少 default 目标。')
    target.resource = { directories: ['./src/main/resources', resources] }
    context.setBuildProfileOpt(profile)
  }
}

export default { system: hapTasks, plugins: [offline] }
