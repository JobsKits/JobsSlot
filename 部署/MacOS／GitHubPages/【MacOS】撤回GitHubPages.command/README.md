# 【MacOS】撤回GitHubPages.command

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、下线与恢复](#run)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：11（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[撤回入口](./【MacOS】撤回GitHubPages.command) 与[部署入口](../【MacOS】部署GitHubPages.command/README.md)共用 `部署/MacOS／GitHubPages/` 内的归属检查。请一起保留这两个同级目录。运行需要 MacOS 自带的 zsh 和 Git、Git 作者配置及发布分支写权限。

## 一、<span id="run">下线与恢复</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

默认只显示用法。在本目录运行下列命令，核对远端后按回车。Ctrl+C 可取消。日志仅在终端。

```zsh
./【MacOS】撤回GitHubPages.command --withdraw
```

- 默认远端名为 `origin`，可追加 `--remote GitHub` 或本地测试裸仓库绝对路径。无终端模式只在显式传入 `--withdraw` 时执行。
- 校验 `gh-pages` 的 `slots/` 归属和文件内容，确认没有手动改动后，用新提交移除该目录。只移除首次为空站创建且内容未改的根入口。有共享内容时保留 `.nojekyll`。
- 不删除分支、历史、浏览器存档或 Pages 设置。使用 [GitHub Actions 发布源](../../README.md#manual)时，撤回后在「角子机 Pages」选择 `main` 分支和 `gh-pages` 内容同步下线，再确认 `slots/` 不可达和同站其他页面正常。下次推送 `main` 会再次部署，需持续下线时暂停自动工作流。仅沿用分支发布时等待 Pages 构建后检查网址。需要恢复时可重新运行发布入口。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
