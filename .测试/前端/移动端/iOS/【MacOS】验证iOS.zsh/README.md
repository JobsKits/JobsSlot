# 【MacOS】验证iOS.zsh

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、调用方式](#run)
- [二、构建回归](#sandbox)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：15（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[验证脚本](./【MacOS】验证iOS.zsh) 依赖 MacOS 自带的 zsh 和已安装模拟器运行时的完整 [**Xcode**](https://developer.apple.com/xcode/)。脚本按自身位置查找[工程与测试用例](../README.md)。

## 一、<span id="run">调用方式</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在本目录运行下列命令之一。默认新建临时 iPhone 17 Pro 模拟器，测试后删除本轮模拟器。第二行示例需有对应 iPad 设备类型，可先用 `xcrun simctl list devicetypes` 核对。

```zsh
./【MacOS】验证iOS.zsh
./【MacOS】验证iOS.zsh simulator com.apple.CoreSimulator.SimDeviceType.iPad-Pro-11-inch-M5-12GB
```

真机模式需连接已配对的开发设备、启用开发者模式并准备签名。仅在确定要安装时替换下面的两个标识。脚本将在指定设备上安装并启动应用，可能更新同包名应用，不执行模拟器测试。

```zsh
./【MacOS】验证iOS.zsh device 设备标识 团队标识
```

## 二、<span id="sandbox">构建回归</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

1. 脚本在 `~/Library/Caches/JobsSlotsTests.随机值` 建立独立构建目录。系统临时区允许额外写入，可能掩盖 Xcode 直接运行时的沙盒错误。原工程的 DerivedData 保持原样。
2. 脚本读取 Debug 生效的构建设置，确认 `ENABLE_USER_SCRIPT_SANDBOXING = YES`。模拟器先全新构建，再复用已有产物增量构建，最后运行界面测试、安装并启动应用。
3. 每次构建后逐文件比对 `Game/` 和网页源码。缺文件时核对 Xcode 的「复制离线游戏」阶段。若其他工作同时修改了网页内容，等改动结束后重新运行。

构建目录在终端首屏输出，应用在其中的 `Build/Products/`，测试结果在 `Logs/Test/`。如需长期保留，请另行归档。Ctrl+C 可中止。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
