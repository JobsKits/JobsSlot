# 【WindowsOS】撤回GitHubPages.ps1

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、手动撤回](#withdraw)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：10（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[撤回脚本](./【WindowsOS】撤回GitHubPages.ps1)默认只提示用法。需要下线时才在本目录运行以下命令。使用同系统的[部署脚本](../【WindowsOS】部署GitHubPages.ps1/README.md#publish)完成 Git 体检、远端验证和归属检查。保留两个同级目录。

## 一、<span id="withdraw">手动撤回</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

```powershell
.\【WindowsOS】撤回GitHubPages.ps1 --withdraw
```

1. 使用 Windows PowerShell 5.1 或 PowerShell 7，需配置 Git 作者和远端写权限。默认 `origin`，可追加 `--remote GitHub` 选择其他已配置的远端。隔离测试可指定本地裸仓绝对路径。交互时按空回车确认，Ctrl+C 取消，终端显示结果。
2. 没有游戏则不操作。标记缺失或内容树改变时停止并返回非零状态。撤回只追加一次提交，移除本工具管理的 `slots/`。空站首次创建且未改动的根入口随之撤回，仍有其他文件时保留 `.nojekyll`。不删除分支、历史、浏览器存档或 Pages 设置。
3. 在[角子机 Pages](https://github.com/JobsKits/JobsSlot/actions/workflows/SlotsPages.yml)选择 `main` 分支和 `gh-pages` 内容[同步撤回](../../README.md#manual)。确认游戏地址已下线且同站其他项目正常。下一次推送 `main` 会重新上线，持续下线时需暂停自动发布。恢复可重新发布。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
