# 角子机（单机版） · MacOS 网页发布

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、入口与使用](#manual)
- [二、发布与恢复](#flow)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：27（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[**GitHub Pages**](https://docs.github.com/zh/pages) 的[自动工作流](../README.md#automatic)和本地操作共用一份发布脚本。MacOS 需要系统自带的 zsh 和 Git。预览无需联网，远端操作仅在明确指定发布或撤回参数时执行。

## 一、<span id="manual">入口与使用</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

| 操作 | 入口 | 结果 |
| --- | --- | --- |
| 预览 | 双击[快捷入口](./【MacOS】快捷入口.command) | 仅转交给[发布脚本](./【MacOS】部署GitHubPages.command/README.md)，在发布包创建独立预览 |
| 手动发布 | `./【MacOS】快捷入口.command --publish` | 读取本机网页清单，更新发布分支 |
| 手动撤回 | [撤回脚本](./【MacOS】撤回GitHubPages.command/README.md)附加 `--withdraw` | 移除归属可核对的游戏文件，保留共站项目和历史 |

在当前目录的终端执行命令，回车确认，Ctrl+C 取消，日志只在终端。默认远端名为 `origin`，可用 `--remote GitHub` 指定已有远端。运行[隔离测试](../../.测试/部署/【MacOS】验证GitHubPages.zsh/README.md)时，Git 只连接临时裸仓库。

## 二、<span id="flow">发布与恢复</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

```mermaid
flowchart TD
    A[快捷入口] --> B[发布脚本]
    B -->|默认预览| C[只写新预览]
    B -->|手动发布| D[核对游戏目录归属]
    E[手动撤回] --> D
    D -->|冲突| F[停止并保留现状]
    D -->|通过| G[更新 gh-pages]
    G -->|分支发布| H[等待分支构建]
    G -->|Actions 发布| I[手动选择 gh-pages 内容]
    J[推送 main] --> K[工作流调用发布脚本]
    K --> L[检查整站及分支版本]
    I --> L
    L -->|不安全| F
    L -->|通过| M[同步分支并部署整站]
```

手动发布或撤回后按[发布源](../README.md#manual)完成同步。使用 `gh-pages` 内容同步已撤回的站点时，不会将源码中的游戏重新加入。再次从 `main` 发布可恢复游戏。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
