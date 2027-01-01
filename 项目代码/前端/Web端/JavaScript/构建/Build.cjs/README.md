# 角子机（单机版） · 单文件打包

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、生成与复验](#build)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：11（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[Build.cjs](./Build.cjs) 从自身位置定位[源页面](../../index.html)，只使用 Node.js 内置模块。

## 一、<span id="build">生成与复验</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在产品根目录运行下列命令。第一行重新生成 `.发布包/角子机.html` 和 `.发布包/独立机台/` 下十一个命名文件。第二行使用已安装的浏览器测试依赖，详见[测试说明](../../../../../../.测试/前端/Web端/JavaScript/浏览器/Browser.cjs/README.md)。

```sh
node 项目代码/前端/Web端/JavaScript/构建/Build.cjs/Build.cjs
node .测试/前端/Web端/JavaScript/浏览器/Browser.cjs/Browser.cjs .发布包/角子机.html
```

工具先核对[游戏合集](../../游戏合集/)里的十二个入口与源页面，再按加载顺序将样式和脚本内嵌，包括上屏矿工与环境动画的 [Stage.js](../../Stage.js) 和 [Stage.css](../../Stage.css)，新增机台的[计分](../../Features.js)与[画面](../../ExtraView.js)，以及打碗和免费旋转的 [Bonus.js](../../Bonus.js) 与 [Bonus.css](../../Bonus.css)。包含[秦皇图集](../../Assets/ImperialTiles.webp)、[金矿图集](../../Assets/MineTiles.webp)、[备用银白火车头](../../Assets/Silver.webp)和[矿工场景](../../Assets/Prospector.webp)在内的图集按文件名各编码一次，浏览器在页面内创建对象地址。内嵌音频包含[免费局配乐](../../Assets/Fanfare.mp3)、[矿工笑声](../../Assets/Laugh.mp3)、[金币桶](../../Assets/CoinBucket.mp3)、[火车汽笛](../../Assets/SteamWhistle.mp3)和[开奖进行曲](../../Assets/March.mp3)。矿工场景由内置图像工具补绘，笑声由 Sound 生成，约 16.36 秒的进行曲采用本地公版乐谱演奏，高潮提速 14% 并只播放一遍，金矿快车不使用该曲目，详见[部署说明](../../../../../../部署/README.md)。此脚本只生成便携文件，不读取游玩存档。网页发布使用[专用脚本](../../../../../../部署/README.md#pages)，原生移动端从 Web 源码构建。独立文件从对应机台开始，包含返回大厅所需的全部资源。

分发前将单文件移到独立目录断网打开。按[部署检查](../../../../../../部署/README.md#verify)核对大厅、换机和浏览器后退，单独打开 05 月下花灯，确认能正常转动。再检查图集、上屏矿灯的升降、矿工连线与笑声、金币向上喷出、三碗的品字形布局与打碗落点、各机台的免费次数及玩法中的上局明细。测试加分后刷新是否保留余额和奖励进度。分别从普通局和奖励局开启自动，检查多线逐条闪两次、五列滚动、格内金额依次跳出并累加，最后播放音乐。手动按旋转可以跳过派奖。确认自动可停止，重开文件后保持手动。按相同数字档位切换四档倍率，检查线数不变。对照[新增机台](../../../../../../.需求/交付与运维/玩家指南/README.md#new-games)验证四行狼谷、叠金和玉盘。01 至 08 号核对金额锁格、各机重转倒计时、新增后恢复次数、格内奖、满盘奖和旧档续转。免费局需分别测试每转的[开转和停轴音效](../../Effects.js)、画面反馈与循环配乐。脚本名、标签结构或资源命名改变时，复查打包完整性提示和浏览器回归结果。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
