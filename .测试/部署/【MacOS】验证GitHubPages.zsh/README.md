# 【MacOS】验证GitHubPages.zsh

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、隔离验证](#run)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：12（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[回归脚本](./【MacOS】验证GitHubPages.zsh) 用 MacOS 自带的 zsh 和 Git 在独立临时目录验证[部署与撤回](../../../部署/README.md#pages)，无需真实仓库的凭据。

## 一、<span id="run">隔离验证</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

```zsh
./【MacOS】验证GitHubPages.zsh
./【MacOS】验证GitHubPages.zsh --actions
```

脚本复制 Web 与 MacOS 发布目录，切换到工程外，限制 Git 仅使用本地文件协议。验证默认不发布、首次发布、重复发布不产生新提交、更新、撤回和共享站点保留。首页、独立入口、脚本、样式和音画文件均与预览及本地分支逐一比对。另设人工改动、未知归属和软链接三组拒绝用例。首个断言失败即以非零状态退出，日志在终端。Ctrl+C 可取消，退出清理本轮临时副本。

默认同时检查快捷入口、未登记文件排除、必需配乐缺失和媒体指针拦截。`--actions` 另需系统 Ruby 与仓库根的 [SlotsPages.yml](../../../.github/workflows/SlotsPages.yml)。它核对触发分支及任务依赖，取出工作流实际使用的 zsh 和 Bash 命令，在新的本地仓库验证首次发布、重复发布、拒绝并发改动、保留共站首页和域名、同步手工撤回、旧站构建配置及软链接保护。

`--actions` 还会检查 Windows PowerShell 5.1 的内联脚本只含 ASCII，中文入口由环境变量传递，脚本所在目录列在稀疏检出清单中。[Windows 原生测试](../【WindowsOS】验证GitHubPages.ps1/README.md)由工作流单独执行。

本测试不启动公网服务，不检查 Pages 设置、线上构建或域名生效。工作流语义可在仓库根用 [**actionlint**](https://github.com/rhysd/actionlint) 运行 `actionlint .github/workflows/SlotsPages.yml`。线上结果需核对相同提交的构建、部署和实际页面。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
