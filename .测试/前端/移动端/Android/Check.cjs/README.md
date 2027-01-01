# 角子机 · Android 离线回归

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、准备与运行](#start)
- [二、核对范围与结论](#scope)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：18（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[测试脚本](./Check.cjs)先检查[原生工程](../../../../../项目代码/前端/移动端/Android/README.md)的调试包和离线资源。选设备后，还会安装调试包、切换语言、逐台进入和返回，并在福寿玉盘旋转一局。使用独立测试设备，脚本会改变调试包的最近玩过、积分和奖励进度。

## 一、<span id="start">准备与运行</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

本机使用 [**Node.js**](https://nodejs.org/) 26.15.1、JDK 21、Gradle 9.9.4、Android SDK 37、Build Tools 37.0.0 和 `unzip`。设置 `ANDROID_HOME`，脚本依次尝试 `GRADLE_BIN`、本机 Gradle 9.9.4 缓存与 PATH 中的 `gradle`。依赖下载完成后可设 `GRADLE_OFFLINE=1`。以下命令在本目录执行。

```sh
node Check.cjs build
node Check.cjs emulator
node Check.cjs device
```

- `build` 仅构建，核对 Debug 签名、网络权限和每个资源的字节内容。安装包复制到产品根目录的 `.发布包/Android/JobsSlots-debug.apk`。
- `emulator` 先在 Android Studio 的 Device Manager 打开模拟器。可关闭模拟器网络，优先选择硬件图形加速。若软件渲染导致残帧，切换到宿主显卡并冷启动。
- `device` 需先解锁专用测试机，在开发者选项开启 USB 调试，连接并确认电脑授权。仅此模式会在真机上安装。使用 `adb devices -l` 核对连接，包签名不一致时改用原调试签名。
- 目标唯一时自动选择，多个目标输入编号并回车，直接回车取消。非交互运行可在模式后追加设备序列号。没有匹配的授权设备会退出。

## 二、<span id="scope">核对范围与结论</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

设备模式通过 [**ADB**](https://developer.android.com/tools/adb) 转发本应用调试包的 WebView，完成后移除转发。构建限时 10 分钟，单项页面等待 10 秒，可按 `Ctrl+C` 中止。终端输出执行结果，失败时返回非零退出码。若连接超时请先检查设备、系统 WebView 版本和屏幕解锁状态。

大厅和末三台的完整屏幕截图写入 `证据/emulator/` 或 `证据/device/`，同一模式复跑时覆盖。应用异常可用 `adb logcat -b crash` 查看设备崩溃线索。

已在 Android 16、API 36、ARM64 模拟器关闭无线网络和移动数据后运行。十一台页面、系统返回、切换语言、音频元数据读取通过。福寿玉盘另验证返回优先关闭奖表、旋转入账、前后台可见性和刷新后的余额。另在断网模拟器固定抽取，秦皇第 11、12 线各 300 分，音乐播放一次，赢分保持 600，按旋转可中断。连续 20 次赠局均未扣分，末蹄对齐普通、末次赠局的最后停点，右下角最后一扇分别用 1.10、1.53 秒推开。

分主题音效改版前，断网复测了普通、宫门、末次宫门和锁格末转。蹄声音轨的五个重音与各自目标点相差不超过 1 毫秒。用 WebView 报告的输出时间戳估算，进入机台约 850 毫秒后开始的 5 次普通旋转共 25 个停点，最大偏差 2.4 毫秒。冷启动时若模拟器严重掉帧或时钟漂移，仍可能偏离数百毫秒。各台新音效的真机外放及蓝牙耳机听感待按[主题音效用例](../../../../README.md#checks)复核。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
