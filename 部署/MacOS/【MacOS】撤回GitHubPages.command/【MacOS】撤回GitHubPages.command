#!/bin/zsh
# 脚本自述：
# 【MacOS】撤回GitHubPages.command 调用本系统发布入口内的归属校验，只撤回本产品。
# 默认只显示用法，显式 --withdraw 才会追加可追溯的撤回提交，不删除分支。
# shell: zsh
set -euo pipefail
setopt NO_NOMATCH
readonly target="${0:A:h:h}/【MacOS】部署GitHubPages.command/【MacOS】部署GitHubPages.command"

function main() {
    if [[ "${1:-}" != --withdraw ]]; then
        print '【MacOS】撤回GitHubPages.command · 默认不操作。使用 --withdraw [--remote GitHub]。'
        print '此操作为 gh-pages 追加撤回提交，保留其它目录和历史版本。日志仅在终端，Ctrl+C 取消。'
        return 0
    fi
    exec /bin/zsh "$target" "$@"
}
main "$@"
