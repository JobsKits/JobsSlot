#!/bin/zsh
# 脚本自述：
# 【MacOS】验证GitHubPages.zsh 仅在隔离副本与本地裸仓库中验证发布及撤回。
# 可选 --actions 读取工作流的实际组装与更新步骤，在本地模拟发布分支。
# 不使用远端凭据、不访问 GitHub，退出时只删除本轮创建的临时测试目录。
# shell: zsh
set -euo pipefail
setopt NO_NOMATCH
readonly product="${0:A:h:h:h:h}"
readonly runtime=项目代码/前端/Web端/JavaScript
typeset workspace=''

function check_actions() {
    local fixture="$workspace/独立仓库 (Pages)" origin="$workspace/actions.git"
    local workflow="${product}/.github/workflows/SlotsPages.yml"
    local sample="$fixture" base
    print '在隔离候选仓库验证 Actions 的实际脚本。'
    ruby -ryaml -e '
      flow = YAML.load_file(ARGV[0])
      events = flow[true] || flow["on"]
      abort "触发条件错误" unless events.keys.sort == %w[push workflow_dispatch] &&
        events["push"] == {"branches" => ["main"]} &&
        events.dig("workflow_dispatch", "inputs", "source", "options") == %w[main gh-pages]
      jobs = flow.fetch("jobs")
      abort "部署缺少构建依赖" unless jobs.dig("deploy", "needs") == "build"
      # Actions 会把 run 写成独立的临时脚本，不能仅检查仓库里的 ps1 文件。
      windows = jobs.fetch("windows-check").fetch("steps")
      desktop = windows.select { |step| step["shell"] == "powershell" }
      abort "缺少 Windows PowerShell 5.1 验证" if desktop.empty?
      abort "Windows PowerShell 内联脚本必须保持 ASCII" unless desktop.all? { |step| step.fetch("run").ascii_only? }
      check = desktop.find { |step| step.dig("env", "PAGES_CHECK_SCRIPT") }
      abort "Windows 验证路径未从环境变量读取" unless check && check["run"].include?("$env:PAGES_CHECK_SCRIPT")
      entry = check["env"]["PAGES_CHECK_SCRIPT"]
      checkout = windows.find { |step| step["uses"].to_s.start_with?("actions/checkout@") }
      directories = checkout.fetch("with").fetch("sparse-checkout").lines.map(&:strip)
      abort "Windows 验证入口不在检出范围" unless directories.include?(File.dirname(entry)) && entry.end_with?(".ps1")
      steps = jobs.fetch("build").fetch("steps")
      File.write("site.zsh", steps.find { |it| it["id"] == "site" }.fetch("run"))
      File.write("advance.sh", steps.last.fetch("run"))
    ' "$workflow"
    /bin/zsh -n "$workspace/site.zsh"
    /bin/bash -n "$workspace/advance.sh"
    mkdir -p "$sample/部署" "$sample/$runtime"
    cp -R "$product/部署/MacOS／GitHubPages" "$sample/部署/"
    cp -R "$product/$runtime/." "$sample/$runtime/"
    git init -q --bare "$origin"
    cd "$fixture"
    git init -q -b main
    git config user.name 'Local test'
    git config user.email 'local@example.invalid'
    git remote add origin "$origin"
    git add -- 部署 "$runtime"
    git commit -qm 'Current site'
    git push -q origin main
    export GITHUB_SHA=$(git rev-parse HEAD)
    print "隔离候选树 $(git rev-parse 'HEAD^{tree}')"
    expect_rejection '没有可同步的 gh-pages' stage_actions gh-pages
    stage_actions main
    cmp "$sample/$runtime/index.html" "$RUNNER_TEMP/pages/slots/index.html"
    [[ ! -e "$RUNNER_TEMP/pages/角子机（单机版）" && ! -e "$RUNNER_TEMP/pages/slots/构建" ]]
    advance_actions
    base=$(git -C "$origin" rev-parse gh-pages)
    stage_actions main
    advance_actions
    [[ "$(git -C "$origin" rev-parse gh-pages)" == "$base" ]]
    local rollback="$sample/部署/MacOS／GitHubPages/【MacOS】撤回GitHubPages.command/【MacOS】撤回GitHubPages.command"
    /bin/zsh "$rollback" --withdraw --remote "$origin"
    stage_actions gh-pages
    advance_actions
    [[ -f "$RUNNER_TEMP/pages/404.html" && ! -e "$RUNNER_TEMP/pages/slots" ]]
    stage_actions main
    advance_actions
    [[ -s "$RUNNER_TEMP/pages/slots/index.html" ]]

    local writer="$workspace/外部发布"
    git clone -q --branch gh-pages "$origin" "$writer"
    git -C "$writer" config user.name 'Other'
    git -C "$writer" config user.email 'other@example.invalid'
    print 'another project' > "$writer/index.html"
    print 'example.invalid' > "$writer/CNAME"
    git -C "$writer" add .
    git -C "$writer" commit -qm 'Add existing site'
    git -C "$writer" push -q origin gh-pages
    expect_rejection '已变化' advance_actions
    stage_actions main
    advance_actions
    cmp "$writer/index.html" "$RUNNER_TEMP/pages/index.html"
    cmp "$writer/CNAME" "$RUNNER_TEMP/pages/CNAME"

    /bin/zsh "$rollback" --withdraw --remote "$origin"
    stage_actions gh-pages
    advance_actions
    [[ ! -e "$RUNNER_TEMP/pages/slots" ]]
    cmp "$writer/index.html" "$RUNNER_TEMP/pages/index.html"
    git -C "$writer" pull -q --ff-only
    ln -s index.html "$writer/link"
    git -C "$writer" add link
    git -C "$writer" commit -qm 'Unexpected symbolic link'
    git -C "$writer" push -q origin gh-pages
    expect_rejection '软链接或子模块' stage_actions main
    git -C "$writer" rm -q link .nojekyll
    git -C "$writer" commit -qm 'Site requires Jekyll'
    git -C "$writer" push -q origin gh-pages
    base=$(git -C "$origin" rev-parse gh-pages)
    expect_rejection '没有根 .nojekyll' stage_actions main
    [[ "$(git -C "$origin" rev-parse gh-pages)" == "$base" ]]
    cd "$workspace"
    print '✅ 工作流事件、隔离组装、幂等发布、共站保留、分支竞态、手动撤回同步、软链接及旧站保护通过。'
}

function stage_actions() {
    export RUNNER_TEMP=$(mktemp -d "$workspace/run.XXXXXXXX")
    export GITHUB_OUTPUT="$RUNNER_TEMP/result"
    SOURCE="$1" /bin/zsh -f "$workspace/site.zsh"
}

function advance_actions() {
    BEFORE=$(sed -n 's/^before=//p' "$GITHUB_OUTPUT") \
        REVISION=$(sed -n 's/^revision=//p' "$GITHUB_OUTPUT") \
        /bin/bash --noprofile --norc -eo pipefail "$workspace/advance.sh"
}

function expect_rejection() {
    local message="$1"
    shift
    if "$@" >"$workspace/reject.log" 2>&1; then
        print -u2 "❌ 未能阻止异常操作 $message"
        exit 1
    fi
    grep -Fq "$message" "$workspace/reject.log" || {
        cat "$workspace/reject.log"
        exit 1
    }
}

function main() {
    print '【MacOS】验证GitHubPages.zsh · 本地临时裸仓库回归，无需联网及真实凭据。'
    print 'Ctrl+C 可取消，退出清理本轮副本。日志仅在终端。'
    [[ $# == 0 || ( $# == 1 && "$1" == --actions ) ]] || { print -u2 '仅支持 --actions 参数'; exit 1; }
    workspace=$(mktemp -d "${TMPDIR:-/tmp}/JobsSlotsCheck.XXXXXXXX")
    trap '[[ -d "$workspace" && "${workspace:t}" == JobsSlotsCheck.???????? ]] && /usr/bin/find "$workspace" -depth -delete' EXIT
    local copy="$workspace/.测试 产品" remote="$workspace/site.git" other="$workspace/other" before item
    local -a previews
    local deploy="$copy/部署/MacOS／GitHubPages/【MacOS】部署GitHubPages.command/【MacOS】部署GitHubPages.command"
    local quick="$copy/部署/MacOS／GitHubPages/【MacOS】快捷入口.command"
    local withdraw="$copy/部署/MacOS／GitHubPages/【MacOS】撤回GitHubPages.command/【MacOS】撤回GitHubPages.command"
    unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR
    export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_ALLOW_PROTOCOL=file
    mkdir -p "$copy/部署" "$copy/$runtime"
    cp -R "$product/部署/MacOS／GitHubPages" "$copy/部署/"
    cp -R "$product/$runtime/." "$copy/$runtime/"
    cd "$workspace"
    git init -q "$copy"
    git -C "$copy" config user.name 'Local test'
    git -C "$copy" config user.email 'local@example.invalid'
    git init -q --bare "$remote"
    local -a publish_cmd withdraw_cmd
    publish_cmd=("$deploy" --publish --remote "$remote")
    withdraw_cmd=("$withdraw" --withdraw --remote "$remote")
    exec </dev/null
    "$quick"
    "$withdraw"
    [[ -z "$(git -C "$remote" branch --list)" ]]
    previews=("$copy"/.发布包/GitHubPages/Preview.*/slots(N/))
    (( ${#previews} == 1 ))
    local preview="$previews[1]"
    [[ ! -e "$preview/构建" && ! -e "$preview/.git" ]]
    [[ -s "$preview/Assets/CoinBucket.mp3" && -s "$preview/Assets/SteamWhistle.mp3" ]]
    [[ $(find "$preview" -type f | wc -l) -eq 60 ]]
    "${publish_cmd[@]}"
    before=$(git -C "$remote" rev-parse gh-pages)
    git -C "$remote" show gh-pages:slots/index.html | cmp - "$copy/$runtime/index.html"
    git -C "$remote" cat-file -e 'gh-pages:slots/游戏合集/00 游戏大厅.html'
    git -C "$remote" cat-file -e gh-pages:index.html
    git -C "$remote" cat-file -e gh-pages:.nojekyll
    for item in "$copy/$runtime/index.html" "$copy/$runtime"/*.(js|css)(N.) \
                "$copy/$runtime/Assets"/**/*(N.) "$copy/$runtime/游戏合集"/*.html(N.); do
        local relative="${item#"$copy/$runtime"/}"
        cmp "$item" "$preview/$relative"
        git -C "$remote" show "gh-pages:slots/$relative" | cmp - "$item"
    done
    "${publish_cmd[@]}"
    [[ "$before" == "$(git -C "$remote" rev-parse gh-pages)" ]]
    print '/* local test */' >> "$copy/$runtime/Game.js"
    "${publish_cmd[@]}"
    git -C "$remote" show gh-pages:slots/Game.js | cmp - "$copy/$runtime/Game.js"
    "${withdraw_cmd[@]}"
    [[ -z "$(git -C "$remote" ls-tree gh-pages)" ]]
    git clone -q --branch gh-pages "$remote" "$other"
    git -C "$other" config user.name 'Another site'
    git -C "$other" config user.email 'another@example.invalid'
    print 'other site' > "$other/index.html"
    print 'site.example.invalid' > "$other/CNAME"
    git -C "$other" add .
    git -C "$other" commit -qm 'Other site'
    git -C "$other" push -q origin gh-pages
    before=$(git -C "$remote" rev-parse 'gh-pages^{tree}')
    "${publish_cmd[@]}"
    "${withdraw_cmd[@]}"
    [[ "$before" == "$(git -C "$remote" rev-parse 'gh-pages^{tree}')" ]]
    "${publish_cmd[@]}"
    git -C "$other" pull -q --ff-only
    print 'manual' >> "$other/slots/Game.js"
    git -C "$other" commit -qam 'Manual edit'
    git -C "$other" push -q origin gh-pages
    before=$(git -C "$remote" rev-parse gh-pages)
    expect_rejection '手动修改' "${publish_cmd[@]}"
    expect_rejection '手动修改' "${withdraw_cmd[@]}"
    [[ "$before" == "$(git -C "$remote" rev-parse gh-pages)" ]]
    git -C "$other" rm -q slots/.jobs-slots-v1
    git -C "$other" commit -qm 'Not owned'
    git -C "$other" push -q origin gh-pages
    expect_rejection '未归本脚本管理' "${publish_cmd[@]}"
    print 'ignored' > "$copy/$runtime/private.js"
    print 'ignored' > "$copy/$runtime/Assets/private.png"
    "$deploy"
    previews=("$copy"/.发布包/GitHubPages/Preview.*/slots(N/))
    (( ${#previews} == 2 ))
    for item in "${previews[@]}"; do
        [[ ! -e "$item/private.js" && ! -e "$item/Assets/private.png" ]]
    done
    mv "$copy/$runtime/Assets/March.mp3" "$workspace/original.mp3"
    expect_rejection '缺少发布文件' "$quick"
    print 'version https://git-lfs.github.com/spec/v1' > "$copy/$runtime/Assets/March.mp3"
    expect_rejection 'Git LFS 指针' "$quick"
    mv "$workspace/original.mp3" "$copy/$runtime/Assets/March.mp3"
    ln -s "$copy/$runtime/index.html" "$copy/$runtime/not-allowed.js"
    expect_rejection '软链接' "$deploy"
    mv "$deploy" "$workspace/offline.command"
    if "$quick" >"$workspace/missing.log" 2>&1; then
        print -ru2 -- '快捷入口未正确报告缺失的部署目标'
        exit 1
    fi
    [[ -z "$(git -C "$copy" ls-files)" ]]
    print '✅ 本地预演、首次发布、无变化、更新、撤回、共站保留、手动改动、未知归属和软链接测试通过。'
    if [[ "${1:-}" == --actions ]]; then check_actions; fi
}

main "$@"
