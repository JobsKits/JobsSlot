# 角子机（单机版） · 本地运行与 GitHub Pages

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、运行入口](#open)
- [二、检查与退出](#verify)
- [三、发布到 GitHub Pages](#pages)
  - [3.1、推送后自动发布](#automatic)
  - [3.2、手动预览、发布与撤回](#manual)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：45（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[产品说明](../README.md)中的合集入口、便携单文件与原生移动端共用一套浏览器代码，运行时无需安装开发工具。

## 一、<span id="open">运行入口</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

| 形式 | 打开方式 | 搬运范围 |
| --- | --- | --- |
| [**GitHub Pages**](https://docs.github.com/zh/pages) | [在线试玩](https://jobskits.github.io/JobsSlot/slots/)。直接推送 `JobsSlot/main` 自动发布。手动预览可用 [MacOS](./MacOS／GitHubPages/README.md) 或 [WindowsOS](./WindowsOS／GitHubPages/README.md) 快捷入口 | [发布与撤回](#pages) |
| iPhone 与 iPad | 打开 [JobsSlots 工程](../项目代码/前端/移动端/iOS/JobsSlots.xcodeproj) | [运行和验证](../.测试/前端/移动端/iOS/README.md) |
| Android | 使用 [**Android Studio**](https://developer.android.com/studio) 打开[安卓工程](../项目代码/前端/移动端/Android/README.md) | [打包和资源检查](../.测试/前端/移动端/Android/Check.cjs/README.md) |
| 鸿蒙 | 使用 [**DevEco Studio**](https://developer.huawei.com/consumer/cn/deveco-studio/) 打开[鸿蒙工程](../项目代码/前端/移动端/鸿蒙/) | [离线构建和资源检查](../.测试/前端/移动端/鸿蒙/Harmony.cjs/README.md) |
| 大厅与直达 | 打开 [00 游戏大厅.html](<../项目代码/前端/Web端/JavaScript/游戏合集/00 游戏大厅.html>) 或 [01 至 11](../.需求/交付与运维/玩家指南/README.md#machines) | 复制整个 `项目代码/前端/Web端/JavaScript/`，含其下的 `游戏合集/` |
| 便携大厅 | 打开 `.发布包/角子机.html` | 只复制该文件。图集、样式、规则和声音均已内嵌 |
| 便携单台 | 在 `.发布包/独立机台/` 里选择任一命名文件 | 每个文件可单独带走，直接打开指定机台，点「换机」仍可进入大厅 |
| 完整目录 | 在本地打开 [JavaScript/index.html](../项目代码/前端/Web端/JavaScript/index.html) | 复制整个 [Web 目录](../项目代码/前端/Web端/JavaScript/)，压缩包要先完整解压 |

合集压缩包解压后保留「角子机」目录结构。从 `项目代码/前端/Web端/JavaScript/游戏合集/` 打开大厅或某一台。上一级目录提供共享资源。中文指南位于 `.需求/交付与运维/玩家指南/`。[上屏角色](../项目代码/前端/Web端/JavaScript/Stage.js)、[场景动效](../项目代码/前端/Web端/JavaScript/Stage.css)、[矿工场景](../项目代码/前端/Web端/JavaScript/Assets/Prospector.webp)、[金矿图集](../项目代码/前端/Web端/JavaScript/Assets/MineTiles.webp)、[备用银白火车头](../项目代码/前端/Web端/JavaScript/Assets/Silver.webp)、免费旋转与打碗用到的 [Bonus.js](../项目代码/前端/Web端/JavaScript/Bonus.js)、[Bonus.css](../项目代码/前端/Web端/JavaScript/Bonus.css) 随整套资源复制。保留[金币桶](../项目代码/前端/Web端/JavaScript/Assets/CoinBucket.mp3)、[双声汽笛](../项目代码/前端/Web端/JavaScript/Assets/SteamWhistle.mp3)、[免费局配乐](../项目代码/前端/Web端/JavaScript/Assets/Fanfare.mp3)、[矿工笑声](../项目代码/前端/Web端/JavaScript/Assets/Laugh.mp3)和[开奖进行曲](../项目代码/前端/Web端/JavaScript/Assets/March.mp3)。中文图文指南可单独带走。

矿工场景由内置图像工具补绘，矿工笑声、金币桶和双声汽笛由 Sound 生成。02 至 11 号机台的开奖音乐按[门德尔松《婚礼进行曲》公版钢琴谱](https://s9.imslp.org/files/imglnks/usimg/5/51/IMSLP122270-PMLP18079-Mend_Wed_mch_piano.pdf#page=2)重新演奏，采用 Lenschow 编曲、Willig 约 1850 年出版的版本，版号 2286。游戏所需音频已随包分发，可断网播放。

需要重新分发时，按[打包说明](../项目代码/前端/Web端/JavaScript/构建/Build.cjs/README.md)生成单文件。电脑和手机共用相同文件，手机的文件预览器可能不运行脚本，需用允许本地页面的浏览器。此方式无需安装包、服务进程或端口。

## 二、<span id="verify">检查与退出</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

1. 首次打开 00 为全英文大厅，01 至 11 为各自机台。点击地球键后，标题、图案、按钮、奖表与上局明细一起切换。刷新确认能保留语言。直接打开 [05 月下花灯](<../项目代码/前端/Web端/JavaScript/游戏合集/05 月下花灯.html>)，检查转轴和按键出现，05 至 07 上屏显示特奖、大奖和次奖金额，计分说明在「玩法」。
2. 在大厅收藏一台，从「我的收藏」进入，分别用浏览器后退和「换机」返回，核对分类与滚动位置。直接打开机台文件时，按「换机」进入大厅。若有未结算的锁格，先完成重转再切换。
3. 分别点大厅和机台「余额」旁的加号。选择 1,000、5,000 或 10,000 分，确认余额增加对应分数，记录和奖励进度保留。若积分不足，从提示窗加分即可继续。
4. 金矿快车上屏的矿工放下再提起矿灯时，检查手臂、肩膀和灯火是否同步。转轴中提灯矿工连成中奖线时听笑声。在三彩聚宝确认红碗居上、绿碗在左下、紫碗在右下。按「旋转」，核对一发烟花、命中声、金币飞散和碗内变化。刷新后点「玩法」核对烟花目标、押分和余额。浏览器拒绝存储时，仅当前页面保有进度。
5. 点「自动」开始连续旋转，再点停止，核对已经开始的这一局只结算一次，停止后不再扣分。普通局启动会连续使用当前押分，期间先玩完重转和免费局再继续扣分。检查打开弹窗、切到后台、离开机台和积分不足时会停止，返回、加分和刷新后不自行启动。
6. 确认中英文机台两侧和底栏都没有常驻线数。加分成功后只更新余额。在「玩法」内按六个押分档分别检查 5、10、12、15、20、25 条可用线。多条线中奖时，线号和金额随图案依次出现，每条线闪两次，线上图案放大回落三次。自动旋转要等这组动作结束后才开下一局。中奖时检查金币从屏幕下方向上喷出，金矿快车的普通局、重转、赠局均不播放进行曲。在 02 至 08 号机台核对普通局中奖、重转结算和整组免费旋转有赢分并结束时的进行曲与分批礼花，从主旋律前一拍切入，高潮提速 14%，演奏一遍至尾音结束，约 16.36 秒。音乐期间单线持续闪烁，多线每条闪两次后换线，余额和赢分保持不变。自动等庆祝结束，手动可提前继续。
7. 在 01 至 08 号机台，普通局出现至少 5 个带分图案时，核对初盘金额和[各台重转次数](../.需求/交付与运维/玩家指南/README.md#settle)。保留所有初始图案。检查五列同时起转，约 1.12 秒停首列、2.72 秒停末列。主键保留「旋转」文字，转动时灰显禁用。手动和自动分别检查每次重转最多一个图案落下，只能新占一个空格、给一个原格加分或落空。刷新后核对金额与剩余次数。空格中无虚线圆或闪动。金矿快车普通盘在黄金车头下方标金额，奖励盘改用金车头和车票币，剩一格时格线变红。02 至 08 号机台落下金币。占新格后倒计时恢复，原格加分显示增量，倒计时不恢复。核对最后一转的节奏和新增后的次数。倒计时用完，逐格跳起并累加数字，最后播放音乐。途中按「旋转」跳过演出，积分只结算一次。满 15 格则立即结算并追加特奖。刷新后查「玩法」的上局明细，检查各档奖只入账一次，击中后对应累积额清零。
8. 触发免费旋转时，检查金矿快车的 9 转与 02 至 08 号机台的 20 转。分别试用手动和自动。在奖励局内开启自动，奖励结束后应停下。核对开场、配乐循环、每转光带与主题音效、分列停轴的火星与音效、累计赢分和结束画面。若无声，查看音效键及浏览器的媒体播放权限。若只有省略号，检查脚本是否允许运行及文件是否完整。使用固定盘面验证各台免费局的方法见[测试说明](../.测试/README.md)。
9. 关闭页面即可停止。不同浏览器、配置文件或本地文件路径可能有不同存档，移动文件不会复制进度。若浏览器按文件隔离存储，建议用便携大厅在一个文件内换机。旧版未结重转可回原机台继续。
10. 如需清空当前存档，在「玩法」底部点「重置积分」并再次确认。余额恢复为 10,000 分，全部机台的对局记录、免费次数、锁格和三碗进度都会清除，保留语言、音效偏好、收藏与最近打开顺序。
11. 同一档位分别选择 ×1、×2、×3 和 ×5，核对启用线数不变、扣分按倍率变化。04 号横竖屏均为秦皇在上、转轴在下。逐列检查停稳时的一声重蹄，末列滑行时轻蹄随之放慢。整盘免费局检查金顶朱红双扇宫门逐列揭图，右下角先开缝再推开，最后一次赠局的尾轴与末扇都更慢，锁格检查火球数。09 号横屏检查左右分区，竖屏检查上下排列。10、11 号机台与 04 共用普通图案。09 至 11 号机台分别检查百搭列、红绿锣的先后顺序和黄绿盘的叠加，详见[玩家指南](../.需求/交付与运维/玩家指南/README.md#new-games)。

## 三、<span id="pages">发布到 GitHub Pages</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

### 3.1、<span id="automatic">推送后自动发布</span>

1. 确认仓库的 [Pages 设置](https://github.com/JobsKits/JobsSlot/settings/pages)允许公开游戏。若同站还有其他项目，先确认它们已完整保存在 `gh-pages` 的静态文件中，根目录包含 `.nojekyll`。如果现网由其他工作流、分支、目录或 Jekyll 构建，请先整合发布来源，避免覆盖现有站点。
2. 在 Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**。允许仓库运行工作流，允许构建任务写入 `gh-pages`，在 `github-pages` 环境允许 `main` 部署。保留现有的审批及分支保护。无需个人访问令牌。
3. 将[工作流](../.github/workflows/SlotsPages.yml)、[MacOS 发布目录](./MacOS／GitHubPages/)、[WindowsOS 发布目录](./WindowsOS／GitHubPages/)、[Windows 隔离测试](../.测试/部署/【WindowsOS】验证GitHubPages.ps1/)和[完整网页](../项目代码/前端/Web端/JavaScript/)随代码提交到 `main`。每次推送 `main` 都触发 [角子机 Pages](https://github.com/JobsKits/JobsSlot/actions/workflows/SlotsPages.yml)。其他分支、标签和拉取请求不发布。若首次推送先于设置完成，完成设置后在 Actions → 角子机 Pages → Run workflow 选择 `main` 分支和 `main` 内容重跑。
4. 核对 `build`、`deploy` 的结果和部署地址。推送还会并行运行只读的 `windows-check`，使用 Windows PowerShell 5.1 和 cmd.exe 在临时仓库验证手动入口，独立显示结果。[JobsSlot 根页](https://jobskits.github.io/JobsSlot/)自动跳转至[游戏大厅](https://jobskits.github.io/JobsSlot/slots/)。检查大厅、11 个独立入口、浏览器后退与声音。具体测试见[本地隔离验证](../.测试/部署/【MacOS】验证GitHubPages.zsh/README.md)。

构建任务复用 [MacOS 发布脚本](./MacOS／GitHubPages/【MacOS】部署GitHubPages.command/README.md)，把本次提交中的 48 个运行文件、合集大厅和 11 个机台入口合入临时站点的 `slots/`。保留同站根首页、`CNAME` 和其他项目。站点为空时另建根跳转页和 `.nojekyll`。发现未归属或人工改动的游戏目录、软链接、子模块、未纳入支持范围的隐藏内容或旧站构建配置时停止。新增机台、脚本或资源须同步两端脚本中的公开文件清单。

通过检查后，工作流上传整站静态制品，再快进同步 `gh-pages` 分支。内置令牌推送分支[不会自动触发 Pages 构建](https://docs.github.com/zh/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)，因此单独使用[官方 Pages 部署动作](https://docs.github.com/zh/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。如果已有最新分支提交但部署失败，核对权限和环境审批后，手动选择 `gh-pages` 内容重新发布整站。

### 3.2、<span id="manual">手动预览、发布与撤回</span>

在本目录选择对应系统的命令。`MacOS／GitHubPages` 和 `WindowsOS／GitHubPages` 各是一个完整的目录名，中间的 `／` 是全角斜杠（U+FF0F）。两端均默认预览。显式发布时会提交和推送当前磁盘上的公开文件，包含尚未提交到主分支的改动。

| 操作 | [MacOS 终端](./MacOS／GitHubPages/README.md) | [Windows PowerShell](./WindowsOS／GitHubPages/README.md) |
| --- | --- | --- |
| 本地预演 | `./MacOS／GitHubPages/【MacOS】快捷入口.command` | `.\WindowsOS／GitHubPages\【WindowsOS】快捷入口.cmd` |
| 手动发布 | `./MacOS／GitHubPages/【MacOS】快捷入口.command --publish` | `.\WindowsOS／GitHubPages\【WindowsOS】快捷入口.cmd --publish` |
| 手动撤回 | `./MacOS／GitHubPages/【MacOS】快捷入口.command --withdraw` | `.\WindowsOS／GitHubPages\【WindowsOS】快捷入口.cmd --withdraw` |

默认使用名为 `origin` 的远端，目标是 `gh-pages` 分支的 `slots/`。空站首次发布还会创建根入口和 `.nojekyll`。已有站点保留原根目录。两端共享归属标记，公开文件相同则不新增提交，有手工改动则停止。详见 [MacOS 隔离测试](../.测试/部署/【MacOS】验证GitHubPages.zsh/README.md)和 [WindowsOS 隔离测试](../.测试/部署/【WindowsOS】验证GitHubPages.ps1/README.md)。

**自动模式下手动发布或撤回后**，在 Actions → 角子机 Pages → Run workflow 选择 `main` 分支，将 `source` 选为 **`gh-pages`**。此模式直接发布分支现状，不会重新添加已撤回的机台。仅有本产品的站点撤回后发布空站错误页，其他项目仍保留。下次推送 `main` 将再次发布游戏。若需持续下线，先暂停该工作流的后续自动运行，或在下一次推送前移除相应自动发布配置。

只沿用原有分支发布方式的站点可保留 Deploy from a branch → `gh-pages` → `/(root)`，手动发布及撤回继续由分支变更触发。此方式不使用上面的自动流程，请禁用「角子机 Pages」工作流，避免发布源检查报错。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
