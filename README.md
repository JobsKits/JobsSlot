# 角子机（单机版）

![平台 Web](https://img.shields.io/badge/platform-Web-2563eb) ![平台 iOS](https://img.shields.io/badge/platform-iOS-166534) ![平台 Android](https://img.shields.io/badge/platform-Android-166534) ![平台 HarmonyOS](https://img.shields.io/badge/platform-HarmonyOS-166534)

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、离线运行](#start)
- [二、模块与核心流程](#flow)
- [三、依赖与运行条件](#dependencies)
- [四、厂商公开资料与实现差异](#sources)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：99（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

**[打开游戏大厅](https://jobskits.github.io/JobsSlot/slots/)** · [自动发布记录](https://github.com/JobsKits/JobsSlot/actions/workflows/SlotsPages.yml) · [部署与撤回](./部署/README.md#pages)

[逐端接入](./.接入示例/README.md) · [接入网页](./.接入示例/index.html) · [接口参考](./.接入示例/api.html)

玩家可以从[游戏大厅](<./项目代码/前端/Web端/JavaScript/游戏合集/00 游戏大厅.html>)管理十一款单机角子机，也能双击对应文件直达单台，在电脑或手机浏览器中离线练习。

- [游戏合集](./项目代码/前端/Web端/JavaScript/游戏合集/)的 00 是大厅，01 至 11 是独立入口。星标加入收藏，最近玩过的机台按打开顺序排列。同一存储区内共享虚拟余额，初始 10,000 分，默认押 20 分。无需账号，积分没有现金价值。
- [玩家指南](./.需求/交付与运维/玩家指南/README.md)和[图文版](./.需求/交付与运维/玩家指南/玩家指南.pdf)说明如何看中奖线、区分得分与净赢、复核前八台的统计。大厅右上角的书本键也能打开指南。
- [金矿快车](<./项目代码/前端/Web端/JavaScript/游戏合集/01 金矿快车.html>) · [都会大亨](<./项目代码/前端/Web端/JavaScript/游戏合集/02 都会大亨.html>) · [三彩聚宝](<./项目代码/前端/Web端/JavaScript/游戏合集/03 三彩聚宝.html>) · [秦皇秘藏](<./项目代码/前端/Web端/JavaScript/游戏合集/04 秦皇秘藏.html>) · [月下花灯](<./项目代码/前端/Web端/JavaScript/游戏合集/05 月下花灯.html>) · [竹林寻宝](<./项目代码/前端/Web端/JavaScript/游戏合集/06 竹林寻宝.html>) · [笑佛迎福](<./项目代码/前端/Web端/JavaScript/游戏合集/07 笑佛迎福.html>) · [霓虹闯关](<./项目代码/前端/Web端/JavaScript/游戏合集/08 霓虹闯关.html>) · [月影狼谷](<./项目代码/前端/Web端/JavaScript/游戏合集/09 月影狼谷.html>) · [雷鸣金锣](<./项目代码/前端/Web端/JavaScript/游戏合集/10 雷鸣金锣.html>) · [福寿玉盘](<./项目代码/前端/Web端/JavaScript/游戏合集/11 福寿玉盘.html>)。每台按各自规则计奖，详见[十一种玩法](./.测试/浏览器演练/README.md#games)。
- 默认英文。按大厅右上角的地球键或机台下方的 `LANG` 整台切到简体中文，再按「语言」切回。已锁的格子和奖励进度保留。
- 在大厅、机台的余额旁按加号，或在积分不足时选 1,000、5,000 或 10,000 分，余额立即更新，保留原有记录与奖励进度，不弹加分成功提示。
- 余额大于零但不够当前押分时，自动停止。可按「用剩余 … 分旋转一次」确认以全部余额开一局，也可关闭或补分。保留原档玩法，奖金及后续赠局按实押比例折算，入账时四舍五入至整分。余额为零仍能继续未结束的赠局。
- 底部六个档位键只显示数字，选中后亮起，旁边的蓝色倍数键从 ×1 开始，依次切到 ×2、×3、×5。上方押分栏显示实际扣分。01 至 10 号机的档位决定线数，倍数同比调整消耗与奖金，每台单独记忆倍数，奖励期间锁定。这十台点 10、20、50、100、200、500 分别启用 5、10、12、15、20、25 条线。点「玩法」可查线路，盘面两侧和底栏不显示常驻线数。同一转中奖多条时，逐条画线、闪两次并标明线号和金额。K 与矿灯帽的[逐线实例](./.需求/交付与运维/玩家指南/README.md)可对照奖表复算。
- 五列同时起转，普通局约在 1.12、1.52、1.92、2.32、2.72 秒依次停稳，停下前减速回弹。锁格末转用时缩至常规的 68%。
- 金矿快车普通局起转时先听到[一桶金币](./项目代码/前端/Web端/JavaScript/Assets/CoinBucket.mp3)落地的闷响，接着是零散的金币碰撞声。每列停稳时，金币再轻碰几下。免费旋转和锁格每转都响一组[火车双汽笛](./项目代码/前端/Web端/JavaScript/Assets/SteamWhistle.mp3)。
- 只有三彩聚宝、秦皇秘藏、月下花灯、竹林寻宝、笑佛迎福、雷鸣金锣和福寿玉盘使用[马蹄声](./.项目相关报告/机台实测/04-秦皇秘藏-马蹄与停轴.mp4)。轻蹄随过格速度变化，每列停稳时落一声重蹄。都会大亨、霓虹闯关和月影狼谷使用轻机械声。
- 「自动」默认关闭。普通局开启会在奖励结束后继续扣分，奖励中开启则在奖励结束时停止。按「停止」可结清当前一转后停下。切到后台、打开弹窗、离开或余额不足时也会停。
- 提灯矿工连成中奖线时，会提灯、张嘴[放声大笑](./项目代码/前端/Web端/JavaScript/Assets/Laugh.mp3)。金矿快车普通中奖时有汽笛和过轨声，进入奖励时另有两短一长的汽笛，锁格结算用原创配乐。02 至 08 号机结算有奖的普通局、锁格重转和整组免费旋转时，《婚礼进行曲》从高潮前一拍切入，保留原音高，节奏加快 14%，高潮只奏一遍，连同尾响约 16.36 秒。礼花随乐曲升空，盘上有中奖线时[循环报线](./.项目相关报告/机台实测/04-秦皇秘藏-中奖线轮播.mp4)，每条闪两次再换线，只有一条也反复闪。轮播期间赢分与余额保持不变。09 至 11 号机在中特奖或奖励局结算有赢分时使用同一段音乐，玉盘翻出三个同奖也会播放。自动旋转等庆祝结束再开下一局，手动可提前继续。中奖图案连续放大回落三次，金币从下方喷出。机台的「音效 / SOUND」键控制全部声音，浏览器会记住开关。手机上首次点按游戏按钮时，会同时准备转轮音效和稍后播放的配乐。支持媒体播放模式的浏览器会在游戏开声时使用该模式，切到后台或关闭音效时恢复原设置。如果浏览器中断播放，回到游戏再点一次按钮即可重试。
- 金矿快车普通局落下至少 4 捆炸药可触发 9 次免费旋转，02 至 08 号机采用本作的 20 次设定，后三台根据奖励类型给次数。可手动逐转或自动完成，沿用原押分档位，保留本轮剩余次数与累计赢分。逐列停转有独立火花和音效，配乐由音效键控制。
- 三彩聚宝上红、左下绿、右下紫。普通局和免费局每转一发烟花，命中后金币跳出再落回碗中。付费局再击中满碗时有机会敲落奖励。红碗全程线奖翻倍，绿碗后十转三倍，紫碗奇数转三倍。碗下不显示数字。
- 金矿快车的[黄金车头](./项目代码/前端/Web端/JavaScript/Assets/MineTiles.webp)下方显示金额。同一格可多次复加，每次显示增量和新的累计金额。普通盘采用蓝底金边，五列转轴向两边展开。奖励盘显示铆钉累计牌，初盘距中央最近的格子保留金车头，其余带值格显示车票币。还差一格时蓝色格线转红。
- 01 至 08 号机普通局出现至少 5 个带金额的图案，开启锁格重转。按 01 到 08 顺序，初始次数分别为 5、8、20、3、3、3、3、8。保留全部初始图案，五列在已锁图案后滚动，依次停下，每次最多落下一个带金额的图案。新占一格恢复次数，原格加分或空转消耗一次。末转加速，结束时合计格内金额，15 格占满另得特奖。秦皇常驻四档，金矿奖励盘改为上方显示累计值。三彩聚宝只在重转时切换到奖池。
- 主键保持「旋转」或 `SPIN`，滚动中变灰并禁用。结算时各格依次跳起，状态栏逐步显示锁格小计，赢分包含本局线奖和主题奖。音乐在计完后响起。按主键可跳过演出，保留全部积分并立即开始下一转，未用赠局优先。
- 秦皇秘藏在电脑、手机横竖屏都由上至下显示四档奖池、秦皇、五列转轴和按键。整盘免费局第四列在 2.44 秒停下，末列减速至 3.62 秒才停，最后一次赠局延至 4.12 秒。15 格各有一对金顶、带门钉的朱红宫门，伴随门闩声[从左到右逐列打开](./.项目相关报告/机台实测/04-秦皇秘藏-开门.mp4)。右下角最后一扇先开一条缝，稍微合拢，停一下再推开。常规揭图用时 2.53 秒，末次用时 2.96 秒。减少动态效果时直接揭图。锁格局在双龙之间显示火球收集数。月影狼谷宽屏左右分区，竖屏上下排列。秦皇与月下的免费局会将同一转的神秘格一起揭晓为同种图案，竹林与笑佛各去掉一种低分图案。
- [月影狼谷](<./项目代码/前端/Web端/JavaScript/游戏合集/09 月影狼谷.html>)有五列四行、四档次数、月轮转盘和整列百搭。雷鸣金锣和福寿玉盘与秦皇共用蓝底、Q、K、青花瓷、兵马俑、双姝和玉玺。锣和玉盘保留各自的颜色与金额。雷鸣金锣三绿先奖一次，之后每落一枚金锣再奖一次。
- 福寿玉盘从左向右按 243 路计奖。五档金饰独立切换，普通局百搭入罐，合盖后翻出三个同奖。集齐至少六红可选「福运」8 转、「金辉」6 转或「节节高」6 转。整盘赠局三黄加 3 转。节节高先算黄盘的初始红盘合计，再依次给绿盘加上当时合计。满 15 格另得特奖，触发时已满盘只选整盘赠局。详见[赠局示例](./.需求/交付与运维/玩家指南/README.md#new-games)。
- 浏览器后退或按 `GAMES` 回到之前的大厅列表。点 `HELP` 看图案概率、已启用线路、奖表和本机上局明细。重置积分位于玩法底部，需要二次确认。
- [交互样例](./.测试/浏览器演练/index.html)与游戏共用画面和规则，各自保存进度。[厂商公开资料与实现差异](#sources)区分场馆记录、公开玩法和本地参数。原始需求见[需求评审](./.需求/项目需求与开发评审/README.md#raw-input)。

## 一、<span id="start">离线运行</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

桌面和触控共用一个浏览器版本。保留工程的相对目录即可双击合集文件，也能从[项目代码](./项目代码/README.md)打开 [JavaScript/index.html](./项目代码/前端/Web端/JavaScript/index.html)。只携带一个文件时，用[打包工具](./项目代码/前端/Web端/JavaScript/构建/Build.cjs/README.md)生成大厅或指定机台的便携版。见[离线部署](./部署/README.md)。

[iOS](./项目代码/前端/移动端/iOS/JobsSlots.xcodeproj)、[Android](./项目代码/前端/移动端/Android/README.md) 和[鸿蒙](./项目代码/前端/移动端/鸿蒙/)在构建时嵌入同一套网页，不需要服务器，各自保留存档。iOS 使用 Xcode 的 Copy Files 阶段复制网页和素材，脚本沙盒保持开启。iPhone、iPad 及 Android 模拟器已验，鸿蒙未签名包已构建并核对资源。三端真机待验。

[JobsSlot](https://github.com/JobsKits/JobsSlot) 独立发布。向本仓 `main` 推送后，[工作流](./.github/workflows/SlotsPages.yml)调用[部署脚本](./部署/README.md#pages)，在 [GitHub Pages](https://jobskits.github.io/JobsSlot/) 发布大厅与 11 台游戏。双击 [MacOS](./部署/MacOS／GitHubPages/README.md) 或 [WindowsOS](./部署/WindowsOS／GitHubPages/README.md) 快捷入口只生成本地预览。两端使用相同的 60 个公开文件，可相互接续发布和撤回。

```mermaid
flowchart LR
    A["推送 JobsSlot main"] --> B{"发布源与网页资源检查"}
    B -->|通过| C["同步 gh-pages 并部署静态站点"]
    B -->|失败| D["保留上一版，修复后重跑"]
    C --> E["进入游戏大厅"]
```

[MacOS 手动操作](./部署/MacOS／GitHubPages/README.md)使用 zsh，在本机预览或选择发布、撤回。

```mermaid
flowchart LR
    A["MacOS 快捷入口"] --> B{"选择操作"}
    B -->|默认| C["校验 60 个文件并生成预览"]
    B -->|发布或撤回| D{"Git 目标与目录归属可核对"}
    D -->|否| E["保留分支并提示原因"]
    D -->|是| F["核对 gh-pages 后在 Actions 同步整站"]
```

[WindowsOS 手动操作](./部署/WindowsOS／GitHubPages/README.md)从 cmd.exe 转交 PowerShell。单独复制时保留对应系统的部署目录和同一份网页源码。

```mermaid
flowchart LR
    A["WindowsOS 快捷入口"] --> B{"PowerShell 和脚本可用"}
    B -->|否| C["检查系统策略和同名脚本目录"]
    B -->|默认预览| D["只校验和复制网页"]
    B -->|发布或撤回| E{"Git 与目录归属检查通过"}
    E -->|否| F["停止并保留现有内容"]
    E -->|是| G["核对 gh-pages 后在 Actions 同步整站"]
```

```mermaid
flowchart TD
    A[本地打开] --> B{文件形式}
    B -->|完整目录| C[00 大厅或 01 至 11 独立入口]
    B -->|单文件| D[角子机或独立机台的内嵌版]
    C --> E{脚本和图集可用}
    D --> E
    E -->|否| F[检查解压和脚本权限后重开]
    F --> A
    E -->|是| G{浏览器可存档}
    G -->|是| H[恢复本地进度或初始积分]
    G -->|否| I[提示临时模式]
    H --> J{入口类型}
    I --> J
    J -->|大厅| K[从全部或收藏选择]
    J -->|单台| L[进入对应机台]
    K --> L
```

## 二、<span id="flow">模块与核心流程</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

[大厅](./项目代码/前端/Web端/JavaScript/Lobby.js)显示收藏、最近玩过、指南与余额。[界面控制](./项目代码/前端/Web端/JavaScript/Game.js)给[积分引擎](./项目代码/前端/Web端/JavaScript/Engine.js)或[后三台规则](./项目代码/前端/Web端/JavaScript/Features.js)传入押分、倍数和上局状态。图案、烟花落点与神秘格揭晓由浏览器抽样，验证历史时按对应版本复算。全部运算和记录都在本机完成，无后端、账户或联网服务。

```mermaid
flowchart TD
    A[桌面或手机浏览器] --> N[大厅或独立文件]
    N --> B[机台与操作区]
    B --> C{局面来源}
    C -->|普通或免费| D[浏览器随机数]
    C -->|待结算| E[新占空位或原格继续加分]
    D --> G[计算线奖、主题奖与赠局]
    E --> H[新占空格恢复次数并判断是否结束]
    G --> J[保存积分和可复算的盘面]
    H --> J
    J --> K[(浏览器本地存储)]
    K -->|重开时复算| B
    J --> M[五列停转、逐线闪动、逐格累加]
    M -->|下一转或返回大厅| B
```

[五列共用的起停节奏](./项目代码/前端/Web端/JavaScript/Game.js)由 reelCycle 和 moveStrip 控制。[图集映射](./项目代码/前端/Web端/JavaScript/Artwork.js)负责图案、标题和读屏名称，[机台场景](./项目代码/前端/Web端/JavaScript/CabinetScenes.js)负责金矿和秦皇奖励盘，[双狼转盘](./项目代码/前端/Web端/JavaScript/Moon.js)和[锣盘](./项目代码/前端/Web端/JavaScript/Discs.js)由[逐转反馈](./项目代码/前端/Web端/JavaScript/ExtraView.js)按结算结果驱动，[样式](./项目代码/前端/Web端/JavaScript/Cabinet.css)适配横竖屏，[场景](./项目代码/前端/Web端/JavaScript/Stage.js)负责矿工提灯和转轴人物分层。[音效](./项目代码/前端/Web端/JavaScript/Effects.js)在首次交互后播放，矿工笑声响起时降低列车和配乐音量。[免费局和烟花动画](./项目代码/前端/Web端/JavaScript/Bonus.js)读取已结算的盘面，[配乐](./项目代码/前端/Web端/JavaScript/Assets/Fanfare.mp3)随免费模式开始、静音和停止。

## 三、<span id="dependencies">依赖与运行条件</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

| 组件 | 已验版本 | 用途与依据 |
| --- | --- | --- |
| [**Chrome**](https://www.google.com/chrome/) | 159.0.8154.113 | [离线页面](./项目代码/前端/Web端/JavaScript/index.html)使用脚本、本地图片、浏览器随机数及音频接口。运行时无第三方库 |
| [**Node.js**](https://nodejs.org/) | 26.15.1 | 仅用于[打包](./项目代码/前端/Web端/JavaScript/构建/Build.cjs/Build.cjs)、[规则测试与模拟](./.测试/README.md) |
| [**Playwright**](https://playwright.dev/) 的 playwright-core | 1.59.1 | 仅供[浏览器回归](./.测试/前端/Web端/JavaScript/浏览器/Browser.cjs/README.md)调用本机浏览器 |
| [**zsh**](https://zsh.sourceforge.io/) 与 [**Git**](https://git-scm.com/) | 5.9 与 2.54.0 | [MacOS 发布与隔离回归](./.测试/部署/【MacOS】验证GitHubPages.zsh/README.md) |
| [**PowerShell**](https://learn.microsoft.com/powershell/) | MacOS 上 7.7.1 | [Windows 入口隔离回归](./.测试/部署/【WindowsOS】验证GitHubPages.ps1/README.md)。目标为 Windows PowerShell 5.1 或 PowerShell 7。每次推送 main 由 [windows-check](./.github/workflows/SlotsPages.yml) 单独验证原生 5.1 与 cmd.exe |

表内列出实测版本。除脚本声明的版本外，其他工具未锁定最低版本。62 项规则测试、16 组浏览器入口回归和[三台赠局的逐转检查](./.测试/前端/Web端/JavaScript/浏览器/Browser.cjs/FeatureRounds.cjs)已通过。前八台共完成[800 万个完整扣分周期的模拟](./.测试/前端/Web端/JavaScript/规则/Return.cjs/README.md#sample)。手机真机及其他浏览器见[待验事项](./.TODO/TODO.md)。[返回产品总览](../README.md#offline-slots)。

## 四、<span id="sources">厂商公开资料与实现差异</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- [**Konami** 的 Dynamite Dash](https://www.konamigaming.com/games/all-games/details/all-aboard-dynamite-dash)公开列出 9 次免费游戏及更多百搭。金矿快车采用这一次数和方向。[开火车实拍](https://www.youtube.com/watch?v=sZyOIC7zHq0&t=13s)用于核对普通局停轴节奏及画面。普通局取常速片段，锁格末转沿用本作的加速设定。
- [索莱尔娱乐城的 Dragon Link 清单](https://sec.solaireresort.com/gaming/dragon-link)与 [**Aristocrat** 亚洲版](https://www.aristocratgaming.com/asia/games/asia-dragon-link)可交叉核对四款主题、宝珠与锁格机制。[三只聚宝盆的场馆记录](https://sec.solaireresort.com/gaming/coin-combo)列出两个主题，是辨认三碗机的线索。
- [狼群转盘说明](https://www.hardrockgames.com/wolf-run-eclipse-mobile-slot/)、[索莱尔金锣说明](https://sec.solaireresort.com/offers/gaming/lightning-gongs)和[大西洋彩票公司玉盘规则](https://www.alc.ca/content/dam/alc/images/casino/jin-ji-bao/Jin%20Ji%20Bao%20Xi%20Endless%20Treasure%20-%20English%20-%20How%20to%20Play.pdf#page=7)用于分辨玩法和奖级。后三台采用本地抽取参数，未把前八台的返还率套用给它们。
- [魁北克规则第 5 至 7 页](https://assets.lotoquebec.com/ressources/assets/v3/assets/blt8296e79a7001648c/blt9ed112cc13b3c8b2/67bc9ca1e01052db49f8a634/jin-ji-bao-xi-endless-treasure_rules_en.pdf#page=5)的整盘赠局为 6 转，[台湾说明第 2 页](https://gcis.nat.gov.tw/graphics/game_pic/361/game361a_114.pdf#page=2)为 8 转。本作把两者做成不同选项，沿用自己的主题、图案、概率和奖表。余分玩法可参考 [Aristocrat 的 Lucky Chance Spin](https://www.aristocratgaming.com/us/games/us-lightning-link)。余额提示、比例折算及跨机台适用范围由本作设定。
- 用户提供的截图用于改编金矿奖励盘、秦皇和双狼画面。用积分显示数值，保留本作名称、倍率、按键与本地计算。秦皇实拍有 50 线和 6 枚触发的版本，当前仍使用本作的 5 至 25 线、5 枚触发和 3 次锁格。机型、配置、拟音与原厂录音有差异。02 至 11 号机的[开奖配乐](./项目代码/前端/Web端/JavaScript/Assets/March.mp3)按门德尔松《婚礼进行曲》[约 1850 年的钢琴改编谱](https://s9.imslp.org/files/imglnks/usimg/5/51/IMSLP122270-PMLP18079-Mend_Wed_mch_piano.pdf#page=2)的本地演奏剪辑，保留一拍弱起、八小节高潮和收束和弦。各台赠局与重转次数、奖池增长、击落概率、颜色倍率、图案权重与[本地统计](./.测试/前端/Web端/JavaScript/规则/Return.cjs/README.md#sample)均只描述本作，未获逐台原厂配置。可在[需求评审](./.需求/项目需求与开发评审/README.md#raw-input)核对玩家描述和未决项。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
