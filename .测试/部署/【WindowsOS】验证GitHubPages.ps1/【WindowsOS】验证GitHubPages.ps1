#requires -Version 5.1
<#
【WindowsOS】验证GitHubPages.ps1 · 角子机发布与撤回的离线回归。
只操作本次创建的临时副本和裸仓库，不需要远端名或凭据。
用 powershell.exe 或 pwsh 加 -NoProfile -NonInteractive -File 启动。
#>
[CmdletBinding()]
param()

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$windowsHost = [Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT
$utf8 = [Text.UTF8Encoding]::new($false)

# 只给本次子进程设置测试配置。关闭输入，使部署入口按非交互方式运行。
function Invoke-FixtureProcess([string]$Program, [string[]]$Arguments, [string]$Reject) {
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = $Program
    $start.WorkingDirectory = $work
    $start.UseShellExecute = $false
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $start.StandardOutputEncoding = $utf8
    $start.StandardErrorEncoding = $utf8
    $vars = $start.EnvironmentVariables
    foreach ($key in @($vars.Keys)) {
        if ($key -like 'GIT_*') { $vars.Remove($key) }
    }
    $vars['GIT_CONFIG_NOSYSTEM'] = '1'
    $vars['GIT_CONFIG_GLOBAL'] = Join-Path $work 'test.gitconfig'
    $vars['GIT_ALLOW_PROTOCOL'] = 'file'
    $vars['GIT_TERMINAL_PROMPT'] = '0'
    $vars['GIT_TEMPLATE_DIR'] = Join-Path $work 'empty'
    $vars['GIT_ATTR_NOSYSTEM'] = '1'
    $vars['HOME'] = $work
    $vars['XDG_CONFIG_HOME'] = $work
    foreach ($key in 'TEMP', 'TMP', 'TMPDIR') { $vars[$key] = $work }
    # 参数只来自本脚本。cmd 使用一次环境变量展开，保留路径中的空格、括号和 !。
    if ($Program -eq $shortcut) {
        $start.FileName = Join-Path ([Environment]::SystemDirectory) 'cmd.exe'
        $vars['SLOTS_CHECK_ENTRY'] = $shortcut
        $vars['SLOTS_CHECK_REMOTE'] = $remote
        $command = '"%SLOTS_CHECK_ENTRY%"'
        if ($Arguments.Count) { $command += ' ' + $Arguments[0] + ' --remote "%SLOTS_CHECK_REMOTE%"' }
        $start.Arguments = '/d /v:off /s /c "' + $command + '"'
    } else {
        $start.Arguments = ($Arguments | ForEach-Object {
            if ($_ -match '["\r\n]') { throw '子进程参数含非法字符' }
            '"' + $_ + '"'
        }) -join ' '
    }
    $process = [Diagnostics.Process]::new()
    $process.StartInfo = $start
    try {
        [void]$process.Start()
        $process.StandardInput.Close()
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        if (-not $process.WaitForExit(90000)) {
            $process.Kill()
            throw "子进程 90 秒未结束 $Program"
        }
        $message = $stdout.Result + $stderr.Result
        if ($Reject) {
            if ($process.ExitCode -eq 0 -or $message -notmatch $Reject) {
                throw "未按预期拒绝「$Reject」$message"
            }
        } elseif ($process.ExitCode -ne 0) {
            throw "$Program 退出码 $($process.ExitCode) $message"
        }
        if ($stdout.Result.Length) { return $stdout.Result.Trim() }
    } finally {
        $process.Dispose()
    }
}

function Invoke-TestGit([string]$Repo, [string[]]$Command) {
    Invoke-FixtureProcess $git (@('-C', $Repo) + $Command)
}

function Invoke-PagesCheck([string]$Mode = '', [string]$Reject = '', [switch]$DirectWithdrawal) {
    $options = @()
    if ($Mode) { $options = @($Mode, '--remote', $remote) }
    if ($windowsHost -and -not $DirectWithdrawal) {
        $null = Invoke-FixtureProcess $shortcut $options $Reject
    } else {
        $entry = if ($DirectWithdrawal -or $Mode -eq '--withdraw') { $withdraw } else { $deploy }
        $flags = @('-NoProfile', '-NonInteractive')
        if ($windowsHost) { $flags += @('-ExecutionPolicy', 'RemoteSigned') }
        $flags += @('-File', $entry)
        $null = Invoke-FixtureProcess $powershellPath ($flags + $options) $Reject
    }
}

# 不跟随源目录中的链接，避免通过副本把测试写入带回工程。
function Copy-FixtureTree([string]$Source, [string]$Destination) {
    if ([IO.File]::GetAttributes($Source) -band [IO.FileAttributes]::ReparsePoint) {
        throw "副本来源含链接 $Source"
    }
    [void][IO.Directory]::CreateDirectory($Destination)
    foreach ($entry in Get-ChildItem -LiteralPath $Source -Force) {
        if ($entry.Name -in '.git', '.DS_Store', 'node_modules', 'Pods', '.dart_tool', 'build', 'DerivedData') { continue }
        if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "不复制链接 $entry" }
        $target = Join-Path $Destination $entry.Name
        if ($entry.PSIsContainer) {
            Copy-FixtureTree $entry.FullName $target
        } else {
            [IO.File]::Copy($entry.FullName, $target)
        }
    }
}

function Assert-SiteFiles([string]$Folder, [switch]$Published) {
    $files = @(Get-ChildItem -LiteralPath $Folder -Recurse -Force -File)
    if ($files.Count -ne (60 + [int]$Published.IsPresent)) { throw "发布文件数量不符 $Folder" }
    foreach ($file in $expected) {
        $relative = $file.FullName.Substring($web.Length + 1)
        $actual = Get-FileHash -LiteralPath (Join-Path $Folder $relative) -Algorithm SHA256
        if ($actual.Hash -ne (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash) {
            throw "文件内容不符 $relative"
        }
    }
}

function Assert-Unchanged([string]$Revision) {
    if ((Invoke-TestGit $remote @('rev-parse', 'gh-pages')) -ne $Revision) {
        throw 'gh-pages 出现了意外提交'
    }
}

function Test-PublishCycle {
    Invoke-PagesCheck
    Invoke-PagesCheck -DirectWithdrawal
    if (Invoke-TestGit $remote @('branch', '--list')) { throw '默认操作不应发布' }
    $previews = @(Get-ChildItem -LiteralPath $packages -Directory -Filter 'Preview.*')
    if ($previews.Count -ne 1) { throw '默认只应生成一份预览' }
    $preview = Join-Path $previews[0].FullName 'slots'
    Assert-SiteFiles $preview
    Invoke-PagesCheck '--publish'
    $before = Invoke-TestGit $remote @('rev-parse', 'gh-pages')
    Invoke-TestGit $work @('clone', '-q', '--branch', 'gh-pages', $remote, $writer)
    Assert-SiteFiles (Join-Path $writer 'slots') -Published
    if (-not [IO.File]::Exists((Join-Path $writer '.nojekyll')) -or
        -not [IO.File]::ReadAllText((Join-Path $writer 'index.html')).Contains('./slots/')) {
        throw '空站缺少根跳转或 .nojekyll'
    }
    Invoke-TestGit $writer @('update-index', '--force-remove', '--', 'slots/.jobs-slots-v1')
    $payload = Invoke-TestGit $writer @('write-tree', '--prefix=slots/')
    Invoke-TestGit $writer @('read-tree', 'HEAD')
    if ((Invoke-TestGit $writer @('show', 'HEAD:slots/.jobs-slots-v1')) -cne "JobsSlots/v1 $payload created") {
        throw '首次发布的归属或内容树标记不符'
    }
    Invoke-PagesCheck '--publish'
    Assert-Unchanged $before
    [IO.File]::AppendAllText((Join-Path $web 'Game.js'), "`n/* local update */`n", $utf8)
    Invoke-PagesCheck '--publish'
    Invoke-TestGit $writer @('pull', '-q', '--ff-only')
    Assert-SiteFiles (Join-Path $writer 'slots') -Published
    Invoke-PagesCheck '--withdraw'
    if (Invoke-TestGit $remote @('ls-tree', 'gh-pages')) { throw '撤回空站后仍有残留' }
    $before = Invoke-TestGit $remote @('rev-parse', 'gh-pages')
    Invoke-PagesCheck '--withdraw' -DirectWithdrawal
    Assert-Unchanged $before
    Write-Host '通过  60 个文件、根入口、归属标记、重复发布、更新与重复撤回'
}

function Test-SharedSite {
    Invoke-TestGit $writer @('pull', '-q', '--ff-only')
    [IO.File]::WriteAllText((Join-Path $writer 'index.html'), 'other site', $utf8)
    [IO.File]::WriteAllText((Join-Path $writer 'CNAME'), 'site.example.invalid', $utf8)
    Invoke-TestGit $writer @('add', '--', 'index.html', 'CNAME')
    Invoke-TestGit $writer @('commit', '-qm', 'Existing site')
    Invoke-TestGit $writer @('push', '-q', 'origin', 'gh-pages')
    $shared = Invoke-TestGit $remote @('rev-parse', 'gh-pages^{tree}')
    Invoke-PagesCheck '--publish'
    foreach ($file in 'index.html', 'CNAME') {
        if ((Invoke-TestGit $remote @('rev-parse', "gh-pages:$file")) -ne
            (Invoke-TestGit $writer @('rev-parse', "HEAD:$file"))) { throw "覆盖了共享站点 $file" }
    }
    if ((Invoke-TestGit $remote @('show', 'gh-pages:slots/.jobs-slots-v1')) -cnotmatch '^JobsSlots/v1 [0-9a-f]+ shared$') {
        throw '共享归属标记无效'
    }
    Invoke-PagesCheck '--withdraw' -DirectWithdrawal
    if ((Invoke-TestGit $remote @('rev-parse', 'gh-pages^{tree}')) -ne $shared) { throw '共站撤回未还原原有文件树' }
    Invoke-PagesCheck '--publish'
    Invoke-TestGit $writer @('pull', '-q', '--ff-only')
    [IO.File]::AppendAllText((Join-Path $writer 'slots/Game.js'), 'manual', $utf8)
    Invoke-TestGit $writer @('commit', '-qam', 'Manual edit')
    Invoke-TestGit $writer @('push', '-q', 'origin', 'gh-pages')
    $before = Invoke-TestGit $remote @('rev-parse', 'gh-pages')
    Invoke-PagesCheck '--publish' '手动修改'
    Assert-Unchanged $before
    Invoke-PagesCheck '--withdraw' '手动修改'
    Assert-Unchanged $before
    Invoke-TestGit $writer @('rm', '-q', 'slots/.jobs-slots-v1')
    Invoke-TestGit $writer @('commit', '-qm', 'No owner')
    Invoke-TestGit $writer @('push', '-q', 'origin', 'gh-pages')
    $before = Invoke-TestGit $remote @('rev-parse', 'gh-pages')
    Invoke-PagesCheck '--publish' '未归本脚本管理'
    Assert-Unchanged $before
    Invoke-PagesCheck '--withdraw' '未归本脚本管理' -DirectWithdrawal
    Assert-Unchanged $before
    Write-Host '通过  共站首页与域名保留、人工修改保护、未知归属拒绝'
}

function Test-InvalidAssets {
    $before = Invoke-TestGit $remote @('rev-parse', 'gh-pages')
    [IO.File]::WriteAllText((Join-Path $web 'private.js'), 'excluded', $utf8)
    [IO.File]::WriteAllText((Join-Path $web 'Assets/private.png'), 'excluded', $utf8)
    Invoke-PagesCheck
    $previews = @(Get-ChildItem -LiteralPath $packages -Directory -Filter 'Preview.*')
    if ($previews.Count -ne 2) { throw '再次预览未生成独立副本' }
    foreach ($preview in $previews) {
        foreach ($name in 'private.js', 'Assets/private.png', '构建', '.git') {
            if (Test-Path -LiteralPath (Join-Path $preview.FullName "slots/$name")) { throw "预览包含额外文件 $name" }
        }
    }
    $asset = Join-Path $web 'Assets/March.mp3'
    [IO.File]::Move($asset, (Join-Path $work 'original.mp3'))
    Invoke-PagesCheck -Reject '缺少发布文件'
    [IO.File]::WriteAllText($asset, "version https://git-lfs.github.com/spec/v1`n", $utf8)
    Invoke-PagesCheck -Reject 'Git LFS 指针'
    [IO.File]::Copy((Join-Path $work 'original.mp3'), $asset, $true)
    # Windows 上用普通用户就能创建的目录联接，目标同样限定在临时目录。
    $link = Join-Path $web 'linked'
    $linkType = if ($windowsHost) { 'Junction' } else { 'SymbolicLink' }
    $null = New-Item -ItemType $linkType -Path $link -Target (Join-Path $work 'empty')
    try {
        Invoke-PagesCheck -Reject '软链接|目录联接'
    } finally {
        [IO.Directory]::Delete($link)
    }
    [IO.File]::Move($deploy, (Join-Path $work 'offline.ps1'))
    if ($windowsHost) { Invoke-PagesCheck -Reject 'Expected one Windows Pages deployment package' }
    Invoke-PagesCheck '--withdraw' '同系统部署入口缺失' -DirectWithdrawal
    Assert-Unchanged $before
    if (Invoke-TestGit $product @('ls-files')) { throw '测试副本索引被写入' }
    Write-Host '通过  非公开文件排除、缺失资源、Git LFS 指针、链接及缺失部署入口拒绝'
}

function Main {
    Write-Host '【WindowsOS】角子机 · GitHub Pages 离线验证'
    Write-Host '只写临时副本与本地裸仓，退出后清理。日志仅在终端，Ctrl+C 取消。'
    $root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../..'))
    $webPath = '项目代码/前端/Web端/JavaScript'
    $platform = '部署/WindowsOS／GitHubPages'
    $git = (Get-Command git -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
    $powershellPath = if ($windowsHost) {
        Join-Path ([Environment]::SystemDirectory) 'WindowsPowerShell/v1.0/powershell.exe'
    } else {
        Join-Path $PSHOME 'pwsh'
    }
    $work = Join-Path ([IO.Path]::GetTempPath()) ('JobsSlotsCheck.' + [Guid]::NewGuid().ToString('N'))
    $product = Join-Path $work '独立 (测试)!'
    $web = Join-Path $product $webPath
    $package = Join-Path $product $platform
    $packages = Join-Path $product '.发布包/GitHubPages'
    $remote = Join-Path $work '本站 (离线)!.git'
    $writer = Join-Path $work 'other'
    $shortcut = Join-Path $package '【WindowsOS】快捷入口.cmd'
    $deploy = Join-Path $package '【WindowsOS】部署GitHubPages.ps1/【WindowsOS】部署GitHubPages.ps1'
    $withdraw = Join-Path $package '【WindowsOS】撤回GitHubPages.ps1/【WindowsOS】撤回GitHubPages.ps1'
    $null = New-Item -Path $work -ItemType Directory
    try {
        Copy-FixtureTree (Join-Path $root $webPath) $web
        Copy-FixtureTree (Join-Path $root $platform) $package
        foreach ($entry in $shortcut, $deploy, $withdraw) {
            if (-not [IO.File]::Exists($entry)) { throw "缺少 Windows 入口 $entry" }
        }
        $expected = @(
            Get-ChildItem -LiteralPath $web -File | Where-Object { $_.Name -eq 'index.html' -or $_.Extension -in '.js', '.css' }
            Get-ChildItem -LiteralPath (Join-Path $web 'Assets') -File | Where-Object { $_.Extension -in '.mp3', '.webp' }
            Get-ChildItem -LiteralPath (Join-Path $web '游戏合集') -File -Filter '*.html'
        )
        if ($expected.Count -ne 60) { throw "预期 60 个 Web 运行文件，实际 $($expected.Count)" }
        [void][IO.Directory]::CreateDirectory((Join-Path $work 'empty'))
        $config = "[user]`nname = Local Test`nemail = local@example.invalid`n[core]`nautocrlf = false`n"
        [IO.File]::WriteAllText((Join-Path $work 'test.gitconfig'), $config, $utf8)
        Invoke-TestGit $work @('--version')
        Invoke-TestGit $work @('init', '-q', $product)
        Invoke-TestGit $work @('init', '-q', '--bare', $remote)
        Test-PublishCycle
        Test-SharedSite
        Test-InvalidAssets
    } finally {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
}

try {
    Main
} catch {
    [Console]::Error.WriteLine("验证失败  $($_.Exception.Message)")
    exit 1
}
