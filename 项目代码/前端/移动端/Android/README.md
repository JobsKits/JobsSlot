# 角子机（单机版） · Android

![平台 Android](https://img.shields.io/badge/platform-Android-3DDC84) ![Kotlin](https://img.shields.io/badge/language-Kotlin-795BD6)

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、构建与运行](#run)
- [二、离线资源与存档](#runtime)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：15（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

打开本目录的工程，即可构建独立安装的十一台合集。程序默认英文，可用大厅地球键或机台的语言键整页切换。系统返回键依次关闭奖表、回到大厅、退出应用。

## 一、<span id="run">构建与运行</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

使用 [**Android Studio**](https://developer.android.com/studio) 打开本目录，选择本机已安装的 [**Gradle**](https://gradle.org/) 9.9.4 和 [**JDK**](https://openjdk.org/) 21，准备 Android SDK 37、Build Tools 与 Platform Tools。Android Gradle Plugin 9.3.1 使用内置 [**Kotlin**](https://kotlinlang.org/)。首次获取缺失依赖需要网络。

在本目录运行以下命令可生成 Debug 安装包并核对离线资源。脚本可通过 `GRADLE_BIN` 指定本机可执行文件，依赖齐全后可设 `GRADLE_OFFLINE=1`。

```sh
node ../../../../.测试/前端/移动端/Android/Check.cjs/Check.cjs build
```

输出到产品根目录的 `.发布包/Android/JobsSlots-debug.apk`。调试包名为 `com.jobs.slots.debug`，仅供本机调试和测试，未配置正式渠道签名。可从 [Android 回归入口](../../../../.测试/前端/移动端/Android/Check.cjs/README.md) 选择模拟器或测试真机。

## 二、<span id="runtime">离线资源与存档</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- [构建配置](./build.gradle.kts)按构建类型同步[共享前端](../../Web端/JavaScript/index.html)、根层脚本、样式和 `Assets/`，过滤隐藏文件，不带构建脚本、独立网页和测试。新增素材或修改机台后重新构建即可。
- [原生入口](./src/main/kotlin/com/jobs/slots/GameActivity.kt)用 [**WebViewAssetLoader**](https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader) 读取安装包，固定本地来源，不接受外部跳转和文件访问。[应用清单](./src/main/AndroidManifest.xml)不申请网络权限。
- 积分、倍数、免费旋转和锁格使用游戏的本地存档，独立于手机浏览器、其他设备和正式包。系统切到后台时隐藏页面并暂停视图，旋转屏幕时调整安全区。卸载或清除应用数据会丢失进度。
- 最低安装版本为 Android 8.0，需支持现代脚本和容器查询的系统 WebView。已验证 Android 16 ARM64 模拟器，未真机验收。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
