# 角子机（单机版） · 项目代码

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、网页工程](#web)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

项目代码包含网页机台、图集、计分、便携版构建和三套原生移动端工程。[游戏大厅](<./前端/Web端/JavaScript/游戏合集/00 游戏大厅.html>)和[十一台独立入口](./前端/Web端/JavaScript/游戏合集/)共用一套资源。

[iOS](./前端/移动端/iOS/)、[Android](./前端/移动端/Android/) 和[鸿蒙](./前端/移动端/鸿蒙/)在构建时复用同一套网页与资源。浏览器与各端存档互相独立。[浏览器接入示例](../.测试/浏览器演练/README.md)也单独保存进度。按[测试说明](../.测试/README.md)核对入口与计分，再选择[本地运行或 GitHub Pages](../部署/README.md)。

> 当前总行数：16（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

十一款机台共用一套前端。桌面和触屏浏览器可以双击[游戏大厅](<./前端/Web端/JavaScript/游戏合集/00 游戏大厅.html>)或任一[独立机台](./前端/Web端/JavaScript/游戏合集/)。[单页入口](./前端/Web端/JavaScript/index.html)在页内切换机台。单页使用 `#game-0` 至 `#game-10`，第 11 台福寿玉盘对应最后一个编号。本地文件均可断网运行。

## 一、<span id="web">网页工程</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

| 内容 | 维护入口 |
| --- | --- |
| 大厅和机台 | [大厅与指南](./前端/Web端/JavaScript/Lobby.js)管理机台入口。[机台](./前端/Web端/JavaScript/Game.js)负责六档押分、每台独立的 ×1、×2、×3、×5 倍率、旋转、逐线显示、逐格派奖和存档。切换机台时共用余额 |
| 规则与计分 | [计分引擎](./前端/Web端/JavaScript/Engine.js)处理 01 至 08 号机台的线路、主题奖、锁格和整盘赠局。[新增玩法](./前端/Web端/JavaScript/Features.js)处理月影狼谷、雷鸣金锣和福寿玉盘的 243 路、合盖翻牌与奖励选择。余额不足由 [Game.js](./前端/Web端/JavaScript/Game.js) 在确认后按实押折算，[画面反馈](./前端/Web端/JavaScript/ExtraView.js)按同一结果播放。先保存本局结果，再播放演出。旧存档按对应版本复算 |
| 素材和动效 | [秦皇图集](./前端/Web端/JavaScript/Assets/ImperialTiles.webp)、[素材映射](./前端/Web端/JavaScript/Artwork.js)、[角色与场景](./前端/Web端/JavaScript/Stage.js)、[奖励动效](./前端/Web端/JavaScript/Bonus.js)、[拟音和配乐](./前端/Web端/JavaScript/Effects.js)共用[离线资源](./前端/Web端/JavaScript/Assets/) |
| 原生移动端 | [iOS](./前端/移动端/iOS/JobsSlots.xcodeproj)、[Android](./前端/移动端/Android/) 和[鸿蒙](./前端/移动端/鸿蒙/)随应用打包大厅与本地音画资源。每个应用独立存档 |
| 验证与交付 | [测试](../.测试/README.md)按前端技术分组。[构建](./前端/Web端/JavaScript/构建/Build.cjs/README.md)生成便携版，运行条件见[部署说明](../部署/README.md) |

改动 [index.html](./前端/Web端/JavaScript/index.html) 的加载顺序时，同步 00 大厅和 01 至 11 共十二个合集页面。保留相对路径、合集标记和从 0 开始的机台编号。构建会核对合集与主入口，页面资源只维护一份。更新后需分别重建便携文件、移动端和 [Pages 静态站点](../部署/README.md#pages)。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
