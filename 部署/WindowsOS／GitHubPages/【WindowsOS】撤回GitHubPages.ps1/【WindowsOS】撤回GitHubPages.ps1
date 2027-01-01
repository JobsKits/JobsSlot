#Requires -Version 5.1
# 【WindowsOS】撤回GitHubPages.ps1 只接受明确的撤回请求，不删除分支或历史。
$ErrorActionPreference = 'Stop'
if (!$args.Count -or $args[0] -cne '--withdraw') {
    Write-Host '默认不操作。使用 --withdraw [--remote origin] 只撤回本工具管理的网页，保留其他项目。'
    exit 0
}
$entry = Join-Path $PSScriptRoot '../【WindowsOS】部署GitHubPages.ps1/【WindowsOS】部署GitHubPages.ps1'
if (![IO.File]::Exists($entry)) {
    $priorEncoding = [Console]::OutputEncoding
    try {
        [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
        [Console]::Error.WriteLine('同系统部署入口缺失，请恢复完整的 WindowsOS／GitHubPages 目录。')
    } finally {
        [Console]::OutputEncoding = $priorEncoding
    }
    exit 1
}
& $entry @args
exit $LASTEXITCODE
