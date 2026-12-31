#!/bin/zsh
# shell: zsh
# 仅转交发布脚本。双击只生成本地预览，参数与退出码原样传递。
set -euo pipefail
setopt NO_NOMATCH
exec /bin/zsh "${0:A:h}/【MacOS】部署GitHubPages.command/【MacOS】部署GitHubPages.command" "$@"
