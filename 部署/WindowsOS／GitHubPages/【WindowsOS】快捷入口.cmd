@echo off
setlocal DisableDelayedExpansion
rem Forward to the one marked deployment package, without re-parsing arguments.
set "jobs_count=0"
for /d %%D in ("%~dp0*.ps1") do (
    if exist "%%~fD\deployment.entry" if exist "%%~fD\%%~nxD" (
        set /a jobs_count+=1 >nul
        set "jobs_script=%%~fD\%%~nxD"
    )
)
if not "%jobs_count%"=="1" (
    >&2 echo Expected one Windows Pages deployment package.
    exit /b 1
)
set "jobs_engine=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if exist "%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe" set "jobs_engine=%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%jobs_engine%" (
    >&2 echo Windows PowerShell is missing.
    exit /b 1
)
"%jobs_engine%" -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%jobs_script%" %*
set "jobs_result=%errorlevel%"
endlocal & exit /b %jobs_result%
