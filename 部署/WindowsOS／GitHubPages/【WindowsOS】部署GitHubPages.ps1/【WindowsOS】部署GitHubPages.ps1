#Requires -Version 5.1
# 【WindowsOS】部署GitHubPages.ps1
# 默认仅复制公开文件到独立预览。--publish 和 --withdraw 显式更新 gh-pages。
# 不检出远端文件，不碰产品工作树与暂存区。所有临时索引随本次操作清理。
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$product = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../..'))
$source = Join-Path $product '项目代码/前端/Web端/JavaScript'
$branch = 'refs/heads/gh-pages'
$marker = 'slots/.jobs-slots-v1'
$utf8 = [Text.UTF8Encoding]::new($false)
$interactive = -not ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected -or
    $env:CI -or $env:IS_SOURCETREE_RUNTIME -eq '1' -or [Environment]::GetCommandLineArgs() -contains '-NonInteractive')

# 内嵌 JobsCommand@Sh 的 Windows Git 体检，随本目录独立分发。
# 只在已选 Git 业务中体检，按官方稳定版补装或升级 Git for Windows。
function Invoke-JobsWindowsGitHealth {
    param([switch]$ProbeOnly)
    if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) { return }
    $ErrorActionPreference = 'Stop'
    $PSNativeCommandUseErrorActionPreference = $false
    $ProgressPreference = 'SilentlyContinue'
    # 版本号第四段为 Windows 打包修订号，不能只比较 Git 主版本。
    function Read-JobsGitVersion([string]$Exe) {
        try {
            $line = & $Exe --version 2>$null
            if ($LASTEXITCODE -eq 0 -and [string]$line -match '^git version (\d+\.\d+\.\d+)\.windows\.(\d+)\s*$') {
                return [version]($Matches[1] + '.' + $Matches[2])
            }
        } catch [Management.Automation.PipelineStoppedException] { throw }
        catch { return $null }
    }
    # 优先保留已有 PATH 和动态代理，另查安装器登记位置及未刷新到本进程的标准目录。
    function Find-JobsWindowsGit([version]$Minimum) {
        $paths = @(Get-Command git.exe -All -CommandType Application -ErrorAction SilentlyContinue |
            ForEach-Object { $_.Source })
        foreach ($key in 'HKCU:\Software\GitForWindows','HKLM:\Software\GitForWindows') {
            $root = Get-ItemPropertyValue -LiteralPath $key -Name InstallPath -ErrorAction SilentlyContinue
            if ($root) { $paths += [IO.Path]::Combine($root,'cmd','git.exe') }
        }
        foreach ($base in $env:ProgramW6432,$env:ProgramFiles,$env:LOCALAPPDATA) {
            if (-not $base) { continue }
            $sub = if ($base -eq $env:LOCALAPPDATA) { 'Programs\Git\cmd\git.exe' } else { 'Git\cmd\git.exe' }
            $paths += [IO.Path]::Combine($base,$sub)
        }
        $seen = @{}
        foreach ($exe in $paths) {
            if ($seen[$exe] -or -not [IO.Path]::IsPathRooted($exe) -or -not [IO.File]::Exists($exe)) { continue }
            $seen[$exe] = $true
            $version = Read-JobsGitVersion $exe
            if ($version -and $version -ge $Minimum) {
                return [pscustomobject]@{ Path = $exe; Version = $version }
            }
        }
    }
    # 同一发行页只允许对应架构的唯一正式安装器，校验后持有只读句柄直至安装结束。
    function Install-JobsWindowsGit($Release, [version]$Target) {
        $arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
        $suffix = switch ($arch) {
            'AMD64' { '64-bit' }
            'ARM64' { 'arm64' }
            default { throw "Git for Windows 未支持此架构 $arch。" }
        }
        $number = if ($Target.Revision -eq 1) { $Target.ToString(3) } else { $Target.ToString() }
        $name = "Git-$number-$suffix.exe"
        $url = 'https://github.com/git-for-windows/git/releases/download/' + $Release.tag_name + '/' + $name
        $assets = @($Release.assets | Where-Object { $_.name -ceq $name })
        if ($assets.Count -ne 1 -or $assets[0].browser_download_url -cne $url -or
            $assets[0].size -le 0 -or $assets[0].digest -cnotmatch '^sha256:[a-f0-9]{64}$') {
            throw "Git for Windows 官方安装包或 SHA-256 无法核实，已停止。$name"
        }
        $file = [IO.Path]::Combine([IO.Path]::GetTempPath(),('JobsGit-' + [guid]::NewGuid().ToString('N') + '.exe'))
        Write-Host "Git for Windows 安装或升级至 $Target，使用官方安装器默认位置及已有配置。$url"
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file -TimeoutSec 300
            $stream = [IO.File]::Open($file,'Open','Read','Read')
            try {
                if ($stream.Length -ne $assets[0].size -or
                    ('sha256:' + (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash) -ine $assets[0].digest) {
                    throw 'Git for Windows 安装包大小或 SHA-256 不符。'
                }
                $options = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/NOCLOSEAPPLICATIONS','/SP-')
                $setup = Start-Process -FilePath $file -ArgumentList $options -PassThru -Wait
                if ($setup.ExitCode -ne 0) { throw "Git for Windows 安装失败，退出码 $($setup.ExitCode)。" }
            } finally { $stream.Dispose() }
        } finally { [IO.File]::Delete($file) }
    }
    $mutex = [Threading.Mutex]::new($false, 'Local\Jobs.GitForWindows.Health')
    $locked = $false
    $tls = [Net.ServicePointManager]::SecurityProtocol
    try {
        try { $locked = $mutex.WaitOne(300000) }
        catch [Threading.AbandonedMutexException] { $locked = $true }
        if (-not $locked) { throw '等待另一项 Git 安装超时，请稍后重试。' }
        $git = Find-JobsWindowsGit ([version]'0.0')
        $release = $null
        $target = [AppDomain]::CurrentDomain.GetData('Jobs.GitForWindows.StableVersion')
        if (-not $target -or -not $git -or $git.Version -lt $target) {
            if ($PSVersionTable.PSVersion.Major -le 5) {
                [Net.ServicePointManager]::SecurityProtocol = $tls -bor [Net.SecurityProtocolType]::Tls12
            }
            try {
                $release = Invoke-RestMethod -UseBasicParsing -TimeoutSec 15 -Uri 'https://api.github.com/repos/git-for-windows/git/releases/latest'
            } catch [Management.Automation.PipelineStoppedException] { throw }
            catch {
                if (-not $git -or ($target -and $git.Version -lt $target)) {
                    throw ('无法获取 Git for Windows 官方稳定版，未继续。' + $_.Exception.Message)
                }
                Write-Warning "未能联网核实 Git 最新版，本次沿用可运行版本 $($git.Version)。"
            }
            if (-not $release -and -not $git) { throw '未取得 Git for Windows 正式版本信息。' }
            if ($release) {
                if ($release.draft -or $release.prerelease -or $release.tag_name -cnotmatch '^v(\d+\.\d+\.\d+)\.windows\.(\d+)$') {
                    throw '无法识别 Git for Windows 官方稳定版。'
                }
                $target = [version]($Matches[1] + '.' + $Matches[2])
                [AppDomain]::CurrentDomain.SetData('Jobs.GitForWindows.StableVersion', $target)
            }
        }
        if ($target -and (-not $git -or $git.Version -lt $target)) {
            $git = Find-JobsWindowsGit $target
            if (-not $git) {
                if ($ProbeOnly) {
                    $needed = [InvalidOperationException]::new("需要安装或升级 Git for Windows 至 $target。")
                    $needed.Data['JobsGitInstallRequired'] = $true
                    throw $needed
                }
                Install-JobsWindowsGit $release $target
                $git = Find-JobsWindowsGit $target
            }
        }
        if (-not $git) { throw "未找到可运行的 Git for Windows $target，请检查安装权限及 PATH。" }
        $current = Get-Command git -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $current -or $current.Source -ine $git.Path) {
            $env:Path = [IO.Path]::GetDirectoryName($git.Path) + ';' + $env:Path
        }
        $active = Get-Command git -CommandType Application | Select-Object -First 1
        if ($active.Source -ine $git.Path -or (Read-JobsGitVersion $active.Source) -ne $git.Version) {
            throw '当前进程的 git.exe 复检失败，已停止。'
        }
    } finally {
        if ($PSVersionTable.PSVersion.Major -le 5) { [Net.ServicePointManager]::SecurityProtocol = $tls }
        if ($locked) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}

function Show-Operation([string]$Mode) {
    $color = $interactive -and $env:TERM -ne 'dumb' -and $env:PLAIN_OUTPUT -ne '1' -and !(Test-Path Env:NO_COLOR)
    $style = @{}
    if ($color) { $style.ForegroundColor = 'Green' }
    Write-Host @style '【WindowsOS】角子机 · GitHub Pages'
    Write-Host @style '默认 --preview 只生成本地网页。--publish 发布磁盘文件，--withdraw 撤回本工具管理的文件。'
    Write-Host @style '目标为 gh-pages 的 slots/，空站另建根入口。联网操作前检查 Git，按需安装或更新。日志只在终端。'
    if (!$interactive -or $Mode -eq '--help') { return }
    if ($color) { $style.ForegroundColor = 'Red' }
    do {
        Write-Host @style -NoNewline "执行 $Mode，按回车继续，Ctrl+C 取消。"
        $reply = [Console]::ReadLine()
        if ($null -eq $reply) { throw '输入结束，已取消。' }
    } while ($reply.Length -ne 0)
}

function Get-PublicFiles {
    'index.html'
    foreach ($name in 'Cabinet','Lobby','Bonus','Stage','CabinetScenes','Moon','Discs','Features') {
        "$name.css"
    }
    foreach ($name in 'Engine','Features','Moon','Discs','ExtraView','CabinetScenes','Effects','Artwork','Lobby','Bonus','Stage','Game') {
        "$name.js"
    }
    foreach ($name in 'CoinBucket','Fanfare','Laugh','March','SteamWhistle') {
        "Assets/$name.mp3"
    }
    foreach ($name in 'Bowls','City','EastA','EastB','EmperorStage','Icons','Icons0','ImperialTiles','MineTiles',
        'MoonDuo','More','Prospector','Qin','Rail','Ranks','Signs','Signs2','Silver','Titles','Titles2','Train','West') {
        "Assets/$name.webp"
    }
    $games = '游戏大厅','金矿快车','都会大亨','三彩聚宝','秦皇秘藏','月下花灯','竹林寻宝','笑佛迎福','霓虹闯关','月影狼谷','雷鸣金锣','福寿玉盘'
    for ($i = 0; $i -lt $games.Count; $i++) {
        '游戏合集/{0:D2} {1}.html' -f $i,$games[$i]
    }
}

function Assert-RegularDirectory([string]$Path) {
    if ([IO.File]::GetAttributes($Path) -band [IO.FileAttributes]::ReparsePoint) {
        throw "不接受软链接或目录联接 $Path"
    }
}

function Assert-NoLinks([string]$Path) {
    foreach ($entry in [IO.DirectoryInfo]::new($Path).EnumerateFileSystemInfos()) {
        if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "不接受软链接或目录联接 $entry" }
        if ($entry.Attributes -band [IO.FileAttributes]::Directory) { Assert-NoLinks $entry.FullName }
    }
}

function Copy-PublicSite([string]$Destination) {
    $dir = $product
    foreach ($part in '项目代码','前端','Web端','JavaScript') {
        $dir = Join-Path $dir $part
        Assert-RegularDirectory $dir
    }
    Assert-NoLinks $source
    $files = @(Get-PublicFiles)
    foreach ($relative in $files) {
        $file = Join-Path $source $relative
        if (![IO.File]::Exists($file) -or [IO.FileInfo]::new($file).Length -eq 0) {
            throw "缺少发布文件或内容为空 $relative"
        }
        if ($relative -match '\.(mp3|webp)$') {
            $header = [byte[]]::new(64)
            $stream = [IO.File]::OpenRead($file)
            try { $size = $stream.Read($header,0,$header.Length) } finally { $stream.Dispose() }
            if ([Text.Encoding]::ASCII.GetString($header,0,$size).Contains('version https://git-lfs.github.com/spec/v1')) {
                throw "不能发布 Git LFS 指针 $relative"
            }
        }
        $out = Join-Path $Destination $relative
        [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($out))
        [IO.File]::Copy($file,$out)
    }
    foreach ($page in $files -like '*.html') {
        $html = [IO.File]::ReadAllText((Join-Path $Destination $page))
        foreach ($match in [regex]::Matches($html,'(?:src|href)="([^"]+\.(?:js|css))"')) {
            $ref = $match.Groups[1].Value
            if ($files -cnotcontains $ref) { throw "入口缺少依赖 $ref" }
        }
    }
    Write-Host "已打包 $($files.Count) 个文件，含 11 个独立机台入口。"
}

function Invoke-PageGit {
    $output = & $gitExe -C $scratch -c core.autocrlf=false -c core.ignorecase=false -c core.safecrlf=false -c "core.hooksPath=$scratch/no-hooks" -c "core.attributesFile=$scratch/no-attrs" @args
    if ($LASTEXITCODE -ne 0) { throw "Git 操作失败（退出码 $LASTEXITCODE），请核对目标、权限和分支状态。" }
    return $output
}

function Get-Target([string]$Name) {
    if ([IO.Path]::IsPathRooted($Name)) {
        if (![IO.Directory]::Exists($Name) -or (Invoke-PageGit -C $Name rev-parse --is-bare-repository) -ne 'true') {
            throw '本地目标必须是裸 Git 仓库'
        }
        Write-Host '目标为本地裸仓库，仅用于隔离测试。'
        return [IO.Path]::GetFullPath($Name)
    }
    $url = Invoke-PageGit -C $product remote get-url --push $Name
    if ($url -cnotmatch '^(?:https://github\.com/|ssh://git@github\.com/|git@github\.com:)([A-Za-z0-9-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?$') {
        throw '只接受标准 github.com HTTPS 或 SSH 远端，地址不能包含凭据'
    }
    $owner = $Matches[1].ToLowerInvariant()
    $repo = $Matches[2]
    if ($repo -in '.','..') { throw '仓库名无效' }
    $script:pagesUrl = "https://$owner.github.io/"
    if ($repo -ine "$owner.github.io") { $script:pagesUrl += "$repo/" }
    $script:pagesUrl += 'slots/'
    Write-Host "目标 $owner/$repo · gh-pages/slots/"
    return $url
}

function Get-BranchTip {
    $ref = Invoke-PageGit ls-remote --refs --heads $remote $branch
    if ($ref) { return ($ref -split '\s+')[0] }
}

# 根入口和标记使用无 BOM UTF-8、LF，便于两个系统相互校验。远端始终只读到临时索引。
function Set-IndexFile([string]$Path, [string]$Content) {
    $localFile = Join-Path $scratch $Path
    [IO.File]::WriteAllText($localFile,$Content,$utf8)
    $hash = Invoke-PageGit hash-object -w --no-filters $localFile
    Invoke-PageGit update-index --add --cacheinfo "100644,$hash,$Path"
}

function Sync-Pages([string]$Mode, [string]$Name) {
    $remote = Get-Target $Name
    Invoke-PageGit init -q
    $before = Get-BranchTip
    $owned = 'shared'
    $previous = $null
    $parents = @()
    if ($Mode -eq '--publish') {
        Invoke-PageGit add -f '--' slots
        $payload = Invoke-PageGit write-tree --prefix=slots/
    }
    Invoke-PageGit read-tree --empty
    if ($before) {
        Invoke-PageGit fetch -q --no-tags --depth=1 $remote $branch
        if ((Invoke-PageGit rev-parse FETCH_HEAD) -cne $before) { throw '远端已有新提交，请重新检查后重试' }
        Invoke-PageGit read-tree $before
        $parents = @('-p',$before)
    }
    if ($before -and (Invoke-PageGit ls-tree $before '--' slots)) {
        if (!(Invoke-PageGit ls-tree $before '--' $marker)) { throw '远端 slots/ 未归本脚本管理，已保留' }
        $body = Invoke-PageGit cat-file blob "$($before):$marker"
        Invoke-PageGit update-index --force-remove '--' $marker
        $previous = Invoke-PageGit write-tree --prefix=slots/
        if ($body -isnot [string] -or $body -cnotmatch "^JobsSlots/v1 $previous (shared|created)$") {
            throw '远端 slots/ 内容已被手动修改，已保留'
        }
        $owned = $Matches[1]
        Invoke-PageGit rm -q -r -f --cached '--' slots
    } elseif ($Mode -eq '--withdraw') {
        Write-Host '远端没有本产品，无需撤回。'
        return
    } elseif (!$before -or !(Invoke-PageGit ls-tree $before)) {
        $owned = 'created'
    }

    $rootFiles = [ordered]@{
        'index.html' = '<!doctype html><meta charset="utf-8"><title>Jobs Slots</title><meta http-equiv="refresh" content="0;url=./slots/"><a href="./slots/">Jobs Slots</a>' + [char]10
        '.nojekyll' = ''
    }
    if ($Mode -eq '--publish') {
        if ($owned -eq 'created' -and !$previous) {
            foreach ($file in $rootFiles.Keys) { Set-IndexFile $file $rootFiles[$file] }
        }
        Invoke-PageGit read-tree --prefix=slots/ $payload
        Set-IndexFile $marker ("JobsSlots/v1 $payload $owned" + [char]10)
    } elseif ($owned -eq 'created') {
        foreach ($file in $rootFiles.Keys) {
            $path = Join-Path $scratch $file
            [IO.File]::WriteAllText($path,$rootFiles[$file],$utf8)
            $hash = Invoke-PageGit hash-object --no-filters $path
            if ((Invoke-PageGit ls-tree $before '--' $file) -cne ("100644 blob $hash" + [char]9 + $file)) {
                Write-Host "根目录文件已变更，保留当前状态 $file"
            } elseif ($file -eq '.nojekyll' -and (Invoke-PageGit ls-files '--' '.' ':(exclude).nojekyll')) {
                Write-Host '站点另有文件，保留共享的 .nojekyll。'
            } else {
                Invoke-PageGit update-index --force-remove '--' $file
            }
        }
    }
    $tree = Invoke-PageGit write-tree
    if ($before -and $tree -ceq (Invoke-PageGit rev-parse "$before^{tree}")) {
        Write-Host '远端内容相同，无需提交。'
        return
    }
    $author = Invoke-PageGit -C $product config user.name
    $email = Invoke-PageGit -C $product config user.email
    if (!$author -or !$email) { throw '请先配置 Git user.name 和 user.email' }
    $after = Invoke-PageGit -c "user.name=$author" -c "user.email=$email" commit-tree $tree @parents -m "JobsSlots $($Mode.Substring(2)) · GitHub Pages"
    if ((Get-BranchTip) -cne $before) { throw '发布分支已变化，请重新检查后重试' }
    Invoke-PageGit push -q $remote "$($after):$branch"
    if ((Get-BranchTip) -cne $after) { throw '推送后无法确认分支状态，请核查远端' }
    Write-Host "分支已核对 $after"
}

function Start-Pages([string[]]$Options) {
    $mode = if ($Options.Count) { $Options[0] } else { '--preview' }
    if ($Options.Count -gt 1 -and ($Options.Count -ne 3 -or $Options[1] -cne '--remote' -or !$Options[2])) {
        throw '参数无效，请用 --help 查看用法'
    }
    $name = if ($Options.Count -eq 3) { $Options[2] } else { 'origin' }
    if ($mode -cnotin '--help','--preview','--publish','--withdraw') { throw '未知操作，请使用 --help' }
    Show-Operation $mode
    if ($mode -eq '--help') {
        Write-Host '用法  --preview | --publish [--remote origin] | --withdraw [--remote origin]'
        return
    }

    $scratch = Join-Path ([IO.Path]::GetTempPath()) ('JobsSlotsPages.' + [guid]::NewGuid().ToString('N'))
    [void](New-Item -Type Directory -Path $scratch)
    try {
        $slots = Join-Path $scratch 'slots'
        if ($mode -ne '--withdraw') { Copy-PublicSite $slots }
        if ($mode -eq '--preview') {
            $previews = $product
            foreach ($part in '.发布包','GitHubPages',('Preview.' + [guid]::NewGuid().ToString('N'))) {
                $previews = Join-Path $previews $part
                [void][IO.Directory]::CreateDirectory($previews)
                Assert-RegularDirectory $previews
            }
            # 临时目录与产品可能位于不同的卷。
            Copy-Item -LiteralPath $slots -Destination $previews -Recurse -Force
            Write-Host ('本地预览 ' + (Join-Path $previews 'slots/index.html'))
            return
        }
        if ([IO.Path]::IsPathRooted($name)) {
            if ([Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT -and $name -notmatch '^[A-Za-z]:[\\/]') {
                throw '隔离测试仅接受本地盘符绝对路径'
            }
        } elseif ($name -cmatch '^[A-Za-z0-9][A-Za-z0-9._-]*$') {
            Invoke-JobsWindowsGitHealth
        } else { throw '远端名称无效' }
        $gitExe = (Get-Command git -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
        $null = Invoke-PageGit --version
        $null = Invoke-PageGit hash-object --no-filters $PSCommandPath
        Sync-Pages $mode $name
        if ($script:pagesUrl) {
            Write-Host '若来源为 GitHub Actions，请在角子机 Pages 工作流选择 main 分支和 gh-pages 内容，同步刚才的发布或撤回。'
            Write-Host "仅沿用分支发布时，来源为 gh-pages 的 /(root)。站点游戏路径 $script:pagesUrl"
            Write-Host '仅核验了远端提交，未修改 Pages 设置或验证公网可达性。'
        }
    } finally {
        Remove-Item -LiteralPath $scratch -Recurse -Force
    }
}

$script:pagesUrl = ''
$priorEncoding = [Console]::OutputEncoding
$priorPath = $env:Path
$restore = @{}
$result = 0
try {
    [Console]::OutputEncoding = $utf8
    foreach ($key in 'GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES') {
        if (Test-Path "Env:$key") {
            $restore[$key] = [Environment]::GetEnvironmentVariable($key)
            Remove-Item -LiteralPath "Env:$key"
        }
    }
    Start-Pages -Options $args
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    $result = 1
} finally {
    foreach ($key in $restore.Keys) { [Environment]::SetEnvironmentVariable($key,$restore[$key]) }
    $env:Path = $priorPath
    [Console]::OutputEncoding = $priorEncoding
}
exit $result
