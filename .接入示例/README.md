# 角子机（单机版） · 接入指南

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、Web 浏览器](#platform-1)
- [二、iOS 宿主](#platform-2)
- [三、Android 宿主](#platform-3)
- [四、鸿蒙宿主](#platform-4)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：25（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[网页版](./index.html) · [接口参考](./api.html) · [项目首页](../README.md) · [测试说明](../.测试/README.md)

游戏使用本地资源，没有独立后端。各宿主共享同一套网页和素材，存档由各自的浏览环境管理。测试入口与正式入口隔离，离线运行不要求注册。

## 一、<span id="platform-1">Web 浏览器</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

从[游戏大厅](../项目代码/前端/Web端/JavaScript/index.html)或[浏览器演练](../.测试/浏览器演练/index.html)打开。嵌入已有页面时保留目录和相对资源，以下路径相对本说明。首次进入可选机，返回大厅后检查最近列表。

<details><summary>查看Web 浏览器示例</summary>

```html
<iframe title="游戏大厅" src="../项目代码/前端/Web端/JavaScript/index.html" width="960" height="640"></iframe>
```

</details>

## 二、<span id="platform-2">iOS 宿主</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在 MacOS 打开 [JobsSlots 工程](../项目代码/前端/移动端/iOS/JobsSlots.xcodeproj/)，选择目标设备并运行。核对大厅加载、机台内返回和重新打开后的本地进度。白屏时检查 Web 资源复制阶段。

<details><summary>查看iOS 宿主示例</summary>

```sh
open 项目代码/前端/移动端/iOS/JobsSlots.xcodeproj
```

</details>

## 三、<span id="platform-3">Android 宿主</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

用 Android Studio 打开 [Android 工程](../项目代码/前端/移动端/Android/README.md)，按构建版本准备 JDK 与 Gradle。stageDebugWeb 将公共网页放入应用资源；运行后核对图片、音效和返回键。

<details><summary>查看Android 宿主示例</summary>

```sh
cd 项目代码/前端/移动端/Android
gradle assembleDebug
```

</details>

## 四、<span id="platform-4">鸿蒙宿主</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在 DevEco Studio 打开[鸿蒙工程](../项目代码/前端/移动端/鸿蒙/)，确认 entry 模块的资源打包步骤后运行。进入同一机台并返回大厅，若资源缺失先核对工程根位置和公共 Web 入口。

<details><summary>查看鸿蒙宿主示例</summary>

```sh
test -f 项目代码/前端/移动端/鸿蒙/entry/src/main/module.json5
test -f 项目代码/前端/Web端/JavaScript/index.html
```

</details>

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
