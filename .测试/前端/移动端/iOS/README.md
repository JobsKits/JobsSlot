# 角子机（单机版） · iOS 工程与验收

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、离线运行](#mobile)
- [二、构建与测试](#checks)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：16（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

用 [**Xcode**](https://developer.apple.com/xcode/) 打开 [JobsSlots.xcodeproj](../../../../项目代码/前端/移动端/iOS/JobsSlots.xcodeproj)，选 `JobsSlots` 和 iPhone 或 iPad 模拟器，按 ⌘R 即可运行。应用支持 iOS 16 及以上，界面测试使用 iOS 17 及以上模拟器。无需安装第三方库或启动服务器。

## 一、<span id="mobile">离线运行</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- [原生控制器](../../../../项目代码/前端/移动端/iOS/JobsSlots/CabinetVC.swift) 通过 [**WKWebView**](https://developer.apple.com/documentation/webkit/wkwebview) 加载应用内的 `Game/index.html`。横竖屏与 iPad 窗口缩放时重新计算安全区。左缘向右滑动优先关闭弹窗，机台可切换时返回大厅。
- [工程](../../../../项目代码/前端/移动端/iOS/JobsSlots.xcodeproj/project.pbxproj)使用 Xcode 原生「复制离线游戏」阶段，把 [Web 入口](../../../../项目代码/前端/Web端/JavaScript/index.html)、顶层脚本和样式、`Assets/` 复制到应用的 `Game/`。Debug 和 Release 都开启用户脚本沙盒。无需执行同步脚本或清理已有构建目录。
- `Assets/` 是文件夹引用，素材增删随构建同步。新增顶层脚本或样式时，在「离线游戏」组引用原文件，并将其添加到 `JobsSlots → Build Phases → 复制离线游戏`。移除文件时同步移除引用。不要将相同文件再加入 `Copy Bundle Resources`。工程迁移时保留 `前端/Web端/JavaScript/` 与 `前端/移动端/iOS/` 的相对位置。
- 应用拦截外部导航、网络请求与新窗口。临时失焦停止自动并暂停媒体，回前台后自动保持关闭。存档在应用自己的持久化网页存储中，独立于 Safari 和其它平台。删除应用会清除本地数据。
- [原生辅助文件](../../../../项目代码/前端/移动端/iOS/JobsSlots/JobsModules/) 取自 JobsSwiftBaseConfigDemo 的 Jobs 模块设计，保留 NSObject 工厂及精简的 UIKit 与 WebKit 创建方法。工程不依赖本机基线目录。

## 二、<span id="checks">构建与测试</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- [验证脚本](./【MacOS】验证iOS.zsh/README.md) 可从任意目录调用。[界面用例](./JobsSlotsUITests.swift) 验证语言切换、重开保留、金矿快车换机、福寿玉盘的四档倍率循环和左缘返回，以及月影狼谷横竖屏切换后的按键可用性。构建后的游戏文件与源码逐个比对。
- 本地生成的 `.发布包/iOS/JobsSlots.app` 仅供模拟器使用。若模拟器已经启动，可从产品根目录运行 `xcrun simctl install booted ./.发布包/iOS/JobsSlots.app`，再运行 `xcrun simctl launch booted com.jobskits.slots`。安装会更新模拟器中的同名应用。
- 另在隔离模拟器抽测秦皇。iPhone 17 Pro 第 16、21 线各 240 分，循环中静音后恢复总览，余额 9,980、赢分 480 不变。iPad Pro 11 的第 1、16 线各 120 分，单遍乐曲自然结束后恢复总览，按旋转可继续。
- 分主题音效改版前，iPhone 17 Pro 模拟器检查普通、宫门、末次宫门和锁格末转共 20 个停点，重蹄全部保留，音频时钟与停轴目标最大相差 8 毫秒。iPad Pro 11 模拟器注入 180 毫秒的输出延迟，实测补偿 172 毫秒。冷启动时另测输出时间戳为零、过期和持续无效。等待期间关闭音效，后续不会再响。两端均验证转动中静音及下一转静音。
- 用 [**Xcode**](https://developer.apple.com/xcode/) 选择自己的开发团队后可运行在测试设备。按[主题音效用例](../../../README.md#checks)试听各机台，另核对静音开关、来电打断、蓝牙音频、断网启动和后台恢复。未签名构建不能安装到真机。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
