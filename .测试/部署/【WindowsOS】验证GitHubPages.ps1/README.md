# 【WindowsOS】验证GitHubPages.ps1

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、运行验证](#run)
- [二、验证范围](#checks)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：15（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[回归脚本](./【WindowsOS】验证GitHubPages.ps1) 用本地裸仓库验证[角子机网页的发布与撤回](../../../部署/README.md#pages)。只复制 Web 源码和 `部署/WindowsOS／GitHubPages`，从工程外启动副本。子进程使用临时作者和独立配置，只允许 [**Git**](https://git-scm.com/) 文件协议，无需账号或远端凭据。

## 一、<span id="run">运行验证</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在本目录任选一条命令。需已安装可用的 Git，脚本不接受参数，不联网安装或升级工具。

在 [**Windows PowerShell 5.1**](https://learn.microsoft.com/powershell/scripting/windows-powershell/overview) 下运行会经过[快捷入口](../../../部署/WindowsOS／GitHubPages/【WindowsOS】快捷入口.cmd)，并单独验证[撤回入口](../../../部署/WindowsOS／GitHubPages/【WindowsOS】撤回GitHubPages.ps1/【WindowsOS】撤回GitHubPages.ps1)。`RemoteSigned` 只对本次进程生效。若管理员策略阻止启动，请使用获批的签名版本。

```powershell
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File ".\【WindowsOS】验证GitHubPages.ps1"
```

在 [**MacOS**](https://www.apple.com/macos/) 或 Linux 上用 [**PowerShell 7**](https://learn.microsoft.com/powershell/scripting/overview) 直接调用[部署入口](../../../部署/WindowsOS／GitHubPages/【WindowsOS】部署GitHubPages.ps1/【WindowsOS】部署GitHubPages.ps1)和撤回入口。跨平台结果不覆盖 `cmd.exe`、Windows 目录联接和 5.1 宿主。

```powershell
pwsh -NoProfile -NonInteractive -File "./【WindowsOS】验证GitHubPages.ps1"
```

## 二、<span id="checks">验证范围</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

1、默认只在副本生成 `.发布包/GitHubPages/Preview.*/slots/`，撤回入口不带参数时不操作。逐个比对 60 个文件的源文件、预览和 `gh-pages` 内容，检查根跳转、`.nojekyll` 和 `slots/.jobs-slots-v1` 归属标记。

2、重复发布和重复撤回均不新增提交。修改副本中的 `Game.js` 后再次发布应更新内容。共站发布保留首页和 `CNAME`，撤回后原文件树完整恢复。

3、人工改动游戏文件或移除标记后，发布和撤回都应拒绝，分支保持不变。未登记文件不进入预览，缺少配乐、媒体为 Git LFS 指针、存在链接或部署入口丢失时必须报错。

日志只写终端。成功返回 `0`，首次断言失败或单次子进程超过 90 秒即报错并返回 `1`。可按 `Ctrl+C` 取消，退出时清理本轮临时目录。线上构建、站点权限和域名生效须另行验证。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
