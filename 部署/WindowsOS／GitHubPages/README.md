# 角子机（单机版） · WindowsOS 网页发布

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、选择操作](#run)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：15（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

双击[快捷入口](./【WindowsOS】快捷入口.cmd)，按空回车生成离线预览。发布和撤回需在本目录的终端显式指定操作。正常推送 `JobsSlot/main` 由[工作流自动发布](../README.md#automatic)，无需额外执行本地发布。

## 一、<span id="run">选择操作</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

| 操作 | PowerShell 命令 | 结果 |
| --- | --- | --- |
| [预览](./【WindowsOS】部署GitHubPages.ps1/README.md) | `.\【WindowsOS】快捷入口.cmd` | 新建本地预览，不访问 Git 或网络 |
| [手动发布](./【WindowsOS】部署GitHubPages.ps1/README.md#publish) | `.\【WindowsOS】快捷入口.cmd --publish` | 将磁盘上的 60 个公开文件同步到 `gh-pages` |
| [撤回](./【WindowsOS】撤回GitHubPages.ps1/README.md) | `.\【WindowsOS】快捷入口.cmd --withdraw` | 只移除能证明归属的站点文件，保留提交历史 |

- `WindowsOS／GitHubPages` 是一个文件夹，名称中的 `／` 为全角字符。复制时保留整个文件夹和相对位置相同的 `项目代码/前端/Web端/JavaScript/`。发布需要本仓 Git 配置。无需 MacOS 目录、zsh、Node.js 或部署根说明。
- 入口按 `deployment.entry` 找到唯一的同名部署脚本。请保留标记。使用系统 [**Windows PowerShell 5.1**](https://learn.microsoft.com/powershell/scripting/windows-powershell/overview)，`RemoteSigned` 只作用于子进程。若管理员策略拦截，请使用获准的签名版本。
- 交互终端按空回车继续，Ctrl+C 取消，日志只在终端。自动化以退出码为准，`0` 表示成功或无需改动。默认远端为 `origin`，可在发布或撤回后追加 `--remote GitHub` 指定已有远端名。
- 分支更新完成后按[手动同步步骤](../README.md#manual)发布整站。可先运行[离线隔离回归](../../.测试/部署/【WindowsOS】验证GitHubPages.ps1/README.md)。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
