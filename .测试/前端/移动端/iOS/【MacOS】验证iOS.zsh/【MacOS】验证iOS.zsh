#!/bin/zsh
# 脚本自述：
# 【MacOS】验证iOS.zsh 从本机源码构建并比对离线内容，默认创建和删除本轮模拟器。
# device 模式要求明确给出设备及签名团队，将安装测试应用并启动，不重置存档。
# shell: zsh
set -euo pipefail
setopt NO_NOMATCH

readonly product="${0:A:h:h:h:h:h:h}"
readonly frontend="$product/项目代码/前端"
readonly project="$frontend/移动端/iOS/JobsSlots.xcodeproj"
readonly source_dir="$frontend/Web端/JavaScript"
typeset session_id=''

function finish_verification() {
    if [[ -n "$session_id" ]]; then
        xcrun simctl shutdown "$session_id" >/dev/null 2>&1 || true
        xcrun simctl delete "$session_id" || print -u2 "警告：请检查临时模拟器 $session_id"
        session_id=''
    fi
}

function verify_sandbox() {
    local setting
    setting=$(xcodebuild "$@" -showBuildSettings | awk '$1 == "ENABLE_USER_SCRIPT_SANDBOXING" { print $3 }')
    [[ "$setting" == YES ]] || {
        print -u2 "错误：JobsSlots 的脚本沙盒配置应为 YES，实际为 ${setting:-未读到}"
        return 1
    }
    print '✅ 已确认 ENABLE_USER_SCRIPT_SANDBOXING = YES'
}

function verify_resources() {
    local game="$1/Game" item target
    local -a sources
    sources=("$source_dir/index.html" "$source_dir"/*.js(N.) "$source_dir"/*.css(N.) "$source_dir"/Assets/**/*(N.))
    for item in "$sources[@]"; do
        target="$game/${item#"$source_dir"/}"
        [[ -f "$target" ]] || {
            print -u2 "错误：缺少 $target，请核对 Xcode 的「复制离线游戏」阶段。"
            return 1
        }
        cmp "$item" "$target"
    done
    [[ ${#sources} == ${#${(f)"$(find "$game" -type f)"}} ]] || {
        print -u2 "错误：应用内存在多余文件 $game"
        return 1
    }
    print "✅ 已按字节核对 ${#sources} 个离线文件"
}

function main() {
    print '【MacOS】验证iOS.zsh · 默认只操作新建的模拟器，device 模式会安装到指定测试机。'
    print 'Ctrl+C 可取消，日志保留在终端及本轮独立的 Xcode 构建目录。'
    local mode="${1:-simulator}" derived app device_type pass
    local -a build_args
    case "$mode" in
        simulator) (( $# <= 2 )) || return 2 ;;
        device) (( $# == 3 )) && [[ -n "$2" && -n "$3" ]] || return 2 ;;
        *) print '用法：simulator [设备类型标识] 或 device 设备标识 开发团队标识'; return 2 ;;
    esac
    [[ -s "$project/project.pbxproj" && -s "$source_dir/index.html" ]] || {
        print -u2 "错误：缺少原生工程或 Web 源码 $frontend"
        return 1
    }
    xcodebuild -version
    # 系统临时区允许额外写入，可能掩盖 Xcode Run 的沙盒错误。
    derived=$(mktemp -d "$HOME/Library/Caches/JobsSlotsTests.XXXXXXXX")
    print "构建目录 $derived"
    build_args=(-project "$project" -scheme JobsSlots -configuration Debug -derivedDataPath "$derived" -quiet)
    if [[ "$mode" == simulator ]]; then
        device_type="${2:-com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro}"
        session_id=$(xcrun simctl create "JobsSlots-${derived:t}" "$device_type")
        xcrun simctl bootstatus "$session_id" -b
        build_args+=(-destination "platform=iOS Simulator,id=$session_id")
        verify_sandbox "${build_args[@]}"
        app="$derived/Build/Products/Debug-iphonesimulator/JobsSlots.app"
        for pass in 全新构建 增量构建; do
            print "Debug · $pass"
            xcodebuild "${build_args[@]}" build
            verify_resources "$app"
        done
        xcodebuild "${build_args[@]}" -parallel-testing-enabled NO test
        verify_resources "$app"
        xcrun simctl install "$session_id" "$app"
        xcrun simctl launch "$session_id" com.jobskits.slots
    else
        build_args+=(-destination "platform=iOS,id=$2" "DEVELOPMENT_TEAM=$3")
        verify_sandbox "${build_args[@]}"
        xcodebuild "${build_args[@]}" build
        app="$derived/Build/Products/Debug-iphoneos/JobsSlots.app"
        verify_resources "$app"
        xcrun devicectl device install app --device "$2" "$app"
        xcrun devicectl device process launch --device "$2" com.jobskits.slots
    fi
    print "✅ 启动成功 $app"
}

# zsh 在嵌套函数因错误退出时可能跳过 EXIT。
trap finish_verification ZERR EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
main "$@"
