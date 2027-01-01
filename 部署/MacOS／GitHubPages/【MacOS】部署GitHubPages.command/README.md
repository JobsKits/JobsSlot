# 【MacOS】部署GitHubPages.command

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、入口与参数](#run)
- [二、发布范围与恢复](#scope)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：15（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[发布脚本](./【MacOS】部署GitHubPages.command) 用 MacOS 的 zsh 和 Git 将磁盘上的[游戏网页](../../../项目代码/前端/Web端/JavaScript/index.html)发布到 [**GitHub Pages**](https://docs.github.com/zh/pages/getting-started-with-github-pages/creating-a-github-pages-site)。先在脚本所在目录预演，确认预览中的版本和文件范围后再发布。

## 一、<span id="run">入口与参数</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

```zsh
./【MacOS】部署GitHubPages.command
./【MacOS】部署GitHubPages.command --publish
```

- 双击[快捷入口](../【MacOS】快捷入口.command)、无参数或 `--preview` 只在 `.发布包/GitHubPages/Preview.随机值/slots/` 新建预览。打开 `index.html` 看大厅。旧预览保留，可单独删除。预演无需联网，不读取 Git 认证。
- `--publish` 读取本地 Git 配置中的作者和 `origin` 远端推送地址。远端名为 `GitHub` 时加 `--remote GitHub`。支持标准 GitHub HTTPS 或 SSH 地址，不要在地址中写凭据。测试可传本地裸仓库的绝对路径。
- 交互终端按回车继续，Ctrl+C 可取消。无终端时仅显式给出发布参数才写远端。日志显示在终端。脚本不会改动开发分支、暂存区或仓库设置。

## 二、<span id="scope">发布范围与恢复</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

1. 按脚本位置读取 `项目代码/前端/Web端/JavaScript/`，仅收集 `stage_site` 的 60 项公开文件。包括首页、12 个脚本、8 个样式、22 张图片、5 个音频和 12 个合集入口。新增资源时同步清单。缺件、空文件、软链接或未取回的 LFS 媒体指针均会阻止发布。手工运行会读取当前磁盘上未提交的改动，请先确认可公开。开发工具、指南、测试和手机安装包不上传。
2. 在临时仓库只取 `gh-pages` 分支，比较 `slots/.jobs-slots-v1` 及其余文件的内容树。遇到无标识的同名目录、手工改动或远端并发更新会停止。内容相同跳过提交，更新使用普通快进推送。新空站另建根 `index.html` 跳转大厅，并用空 `.nojekyll` 关闭站点生成器。非空站保留站点自己的根页面和构建方式。
3. 按[自动发布配置](../../README.md#automatic)将来源设为 GitHub Actions 时，手工推送分支后还要在「角子机 Pages」选择 `main` 分支和 `gh-pages` 内容同步整站。若只沿用旧的分支发布方式，仍选 Deploy from a branch → `gh-pages` → `/(root)`。详见[官方发布源说明](https://docs.github.com/zh/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
4. 脚本核对远端提交，显示默认域名下的预计入口。实际网址以 Pages 设置及自定义域名为准。打开 `/slots/` 和独立机台验证加载、返回与声音。需要下线时用[撤回脚本](../【MacOS】撤回GitHubPages.command/README.md)，修复后可重新发布。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
