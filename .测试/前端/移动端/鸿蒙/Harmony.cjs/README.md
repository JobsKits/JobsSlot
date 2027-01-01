# 角子机 · 鸿蒙离线包与启动检查

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、离线构建](#build)
- [二、模拟器与真机](#device)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：16（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[检查脚本](./Harmony.cjs)从自身位置定位[原生工程](../../../../../项目代码/前端/移动端/鸿蒙/)和[游戏入口](../../../../../项目代码/前端/Web端/JavaScript/index.html)。适用于安装 [**DevEco Studio**](https://developer.huawei.com/consumer/cn/deveco-studio/) 的 Mac，需 [**Node.js**](https://nodejs.org/) 和系统自带的 `unzip`。本机采用 API 26、Hvigor 6.26.8，最低 API 23。非默认安装位置请设置 `DEVECO_HOME` 指向应用内的 `Contents`。

## 一、<span id="build">离线构建</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

从本目录执行。默认只构建，不联网或安装。为兼容中文路径，脚本在系统临时目录生成独立副本并于结束后清理。构建限时 180 秒，实测约 10 秒。

```sh
node Harmony.cjs --build
```

脚本检查包名、启动页、方向和权限，按当前源码逐字节核验入口、根层脚本与样式、素材和音频。结果写入产品的 `.发布包/鸿蒙/`，未配置签名时输出 `entry-default-unsigned.hap`，不能直接用于真机。控制台保留检查结果，请按需重定向保存。

## 二、<span id="device">模拟器与真机</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- 模拟器请在设备管理器中阅读启动协议，自行决定是否接受并启动手机。若镜像拒绝未签名包，使用下述已签名包。
- 真机请开启开发者模式和 USB 调试，解锁并授权本机。通过项目的签名配置为 `com.jobskits.slots` 选定本机证书和授权设备，构建签名包。脚本优先读 `JOBS_SLOTS_HAP`，其次读取工程的 `entry/build/default/outputs/default/entry-default-signed.hap`。未找到时仅模拟器可自动构建未签名包。
- 选择对应命令。自动识别同类唯一设备，多台时用 [**fzf**](https://github.com/junegunn/fzf) 上下选、回车确认、Esc 取消。可用 `HDC_TARGET` 指定已连接设备。Ctrl+C 中止。会覆盖安装同包名应用并打开，不卸载或清除进度，手动游戏会更新本机存档。

```sh
node Harmony.cjs --emulator
node Harmony.cjs --device
```

脚本打印模式、设备标识、系统、架构及安装包。每条工具命令限时 30 秒，启动后最多检查 10 次进程与活动。非零退出时请核对设备列表、签名和 DevEco Studio 的运行日志。不会自动截屏或保存个人数据。本机已完成离线构建和资源验收。模拟器首次启动等待用户确认华为协议，未运行。未真机验收。

手动断网打开大厅，进入机台并打开玩法，连续两次系统返回应先关弹窗，再回大厅。横竖屏转动检查控件避让。启用自动后切到后台，核对静音和停止自动。重新打开核对语言、积分与奖励进度。通过系统明暗切换检查启动背景和加载失败重试键。安装和启动检查不覆盖这些手动步骤。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
