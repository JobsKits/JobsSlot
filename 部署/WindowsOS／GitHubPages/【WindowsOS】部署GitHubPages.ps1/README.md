# 【WindowsOS】部署GitHubPages.ps1

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、本地预览](#preview)
- [二、手动发布](#publish)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：17（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[部署脚本](./【WindowsOS】部署GitHubPages.ps1)使用系统 Windows PowerShell 5.1 或 PowerShell 7。无参数和 `--preview` 只生成预览，`--help` 查看参数。交互时按空回车确认，Ctrl+C 取消。输出与错误只写终端。

## 一、<span id="preview">本地预览</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在脚本目录运行以下命令。每次在 `.发布包/GitHubPages/Preview.随机值/slots/` 新建独立目录，打开输出的 `index.html` 进入大厅。旧预览可单独删除。

```powershell
.\【WindowsOS】部署GitHubPages.ps1 --preview
```

- `Get-PublicFiles` 从[网页源码](../../../项目代码/前端/Web端/JavaScript/)选取首页、12 个脚本、8 个样式、22 张图片、5 个音频与 12 个合集入口。新增游戏或资源时同步两端清单和测试。未登记文件不发布。
- 缺失或空文件、软链接、目录联接、媒体为 Git LFS 指针、入口缺少脚本或样式时停止。补齐真实资源再预览。预览不需要 Git。

## 二、<span id="publish">手动发布</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

确认预览和本机未提交的改动都可公开后，从下列命令中选一条。要求配置 Git 作者、远端认证与 `gh-pages` 写权限。默认使用 `origin`，其他名称必须对应本仓已配置的标准 GitHub HTTPS 或 SSH 地址，禁止内嵌凭据。

```powershell
.\【WindowsOS】部署GitHubPages.ps1 --publish
.\【WindowsOS】部署GitHubPages.ps1 --publish --remote GitHub
```

1. 联网操作会检查 [**Git for Windows**](https://github.com/git-for-windows/git/releases/latest)，按官方稳定版、系统架构和 SHA-256 校验结果补装或升级。保留系统权限提示。查版失败时仅在现有 Git 可用且未发现过旧时带警告继续。仅供测试的 `--remote` 本地裸仓绝对路径使用已安装 Git，无需联网。
2. 在临时索引中合并 `slots/`，空站首次创建根跳转页及 `.nojekyll`。已有同站内容保留。先核对 `slots/.jobs-slots-v1` 和内容树。来源不明或有人手工改动时停止。两端可互相接管同一份有效标记。
3. 版本相同不提交。有改动时只推送快进提交并核对分支，遇并发变化先核对再重试。临时仓库退出即清理。使用 Actions 发布源时，分支更新后还需[手动同步整站](../../README.md#manual)并打开[大厅](https://jobskits.github.io/JobsSlot/slots/)验收，分支通过不能证明公网已生效。
4. `--withdraw` 与[撤回入口](../【WindowsOS】撤回GitHubPages.ps1/README.md)使用相同的归属检查。可用[快捷入口](../README.md#run)执行全部操作。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
