param(
    [string]$Path,
    [string[]]$Paths,
    [string]$PathListFile,
    [string]$JsonOutputFile,
    [switch]$NoPrompt,
    [switch]$SkipElevation,
    [switch]$IncludeExplorer,
    [switch]$Json
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$script:LocalizedText = @{
    en = @{
        Title = 'Unlock Occupancy'
        NoTarget = 'No target path was provided.'
        PathListFileMissing = 'Path list file not found: {0}'
        PathNotFound = 'Path not found: {0}'
        NoLockFound = "No locking process was found for the {0}:`r`n`r`n{1}`r`n`r`nIf the target is still blocked, the remaining lock is likely a directory-only handle or a system-level lock."
        OnlyProtected = "Only protected or skipped processes were found.`r`n`r`nSelected items:`r`n{0}`r`n`r`n{1}`r`n`r`nExplorer is skipped by default. Re-run with -IncludeExplorer if you want to allow closing Explorer too."
        Prompt = "Selected items:`r`n{0}`r`n`r`nThe following processes/services are holding the selection:`r`n{1}`r`n`r`nSelect Yes to terminate them so the selection is no longer locked."
        Finished = "Finished.`r`n`r`nSelected items: {0}`r`nSuccess: {1}`r`nFailed: {2}`r`nSkipped: {3}`r`n`r`n{4}`r`n`r`nYou can try the operation again now."
        TargetSingle = 'target'
        TargetMultiple = 'selected items'
        NoActionable = '- No actionable process remained.'
        TryOperateNow = 'You can try the operation again now.'
        FinishedTitle = 'Finished.'
        SelectedItems = 'Selected items'
        Success = 'Success'
        Failed = 'Failed'
        Skipped = 'Skipped'
        SafetySkip = 'Safety rule'
        StoppedService = 'Stopped service {0}.'
        PidReused = 'PID was reused by a newer process.'
        ClosedMainWindow = 'Closed main window gracefully.'
        ProcessTerminated = 'Process terminated.'
        SkipBySafety = 'Skipped by safety rule.'
    }
    zh = @{
        Title = '解除占用'
        NoTarget = '未提供目标路径。'
        PathListFileMissing = '路径列表文件不存在：{0}'
        PathNotFound = '路径不存在：{0}'
        NoLockFound = "未发现占用{0}的进程：`r`n`r`n{1}`r`n`r`n如果目标仍然无法操作，剩余占用很可能是目录句柄本身，或更底层的系统锁。"
        OnlyProtected = "检测到的占用者都属于受保护或已跳过的进程。`r`n`r`n所选项目：`r`n{0}`r`n`r`n{1}`r`n`r`n默认不会结束 Explorer。若你确实要把 Explorer 也纳入处理，请重新运行并加上 -IncludeExplorer。"
        Prompt = "所选项目：`r`n{0}`r`n`r`n以下进程或服务正在占用这些项目：`r`n{1}`r`n`r`n点击 Yes 后将结束它们，使这些项目恢复到未被占用状态。"
        Finished = "处理完成。`r`n`r`n所选项目：{0}`r`n成功：{1}`r`n失败：{2}`r`n跳过：{3}`r`n`r`n{4}`r`n`r`n现在可以再次尝试重命名、移动或删除这些项目。"
        TargetSingle = '目标'
        TargetMultiple = '所选项目'
        NoActionable = '- 没有可继续处理的进程。'
        TryOperateNow = '现在可以再次尝试重命名、移动或删除这些项目。'
        FinishedTitle = '处理完成。'
        SelectedItems = '所选项目'
        Success = '成功'
        Failed = '失败'
        Skipped = '跳过'
        SafetySkip = '安全规则'
        StoppedService = '已停止服务 {0}。'
        PidReused = 'PID 已被新进程复用，已跳过。'
        ClosedMainWindow = '已优雅关闭主窗口。'
        ProcessTerminated = '已结束进程。'
        SkipBySafety = '命中安全规则，已跳过。'
    }
}

function Get-LanguageCode {
    $uiCultureName = (Get-UICulture).Name
    if ($uiCultureName -like 'zh*') {
        return 'zh'
    }

    return 'en'
}

function Get-Text {
    param(
        [Parameter(Mandatory)]
        [string]$Key,

        [object[]]$Args
    )

    $lang = Get-LanguageCode
    $text = $script:LocalizedText[$lang][$Key]
    if (-not $text) {
        $text = $script:LocalizedText.en[$Key]
    }

    if ($Args) {
        return [string]::Format($text, $Args)
    }

    return $text
}

function Write-JsonResult {
    param(
        [Parameter(Mandatory)]
        [int]$ExitCode,

        [Parameter(Mandatory)]
        [string]$Status,

        [Parameter(Mandatory)]
        [string[]]$ResolvedPaths,

        [object[]]$Lockers = @(),
        [object[]]$Results = @(),
        [object[]]$Skipped = @(),
        [string]$Message = ''
    )

    if (-not $Json) {
        return
    }

    $payload = [pscustomobject]@{
        exitCode = $ExitCode
        status = $Status
        message = $Message
        targets = @($ResolvedPaths)
        summary = [pscustomobject]@{
            selectedItems = @($ResolvedPaths).Count
            lockers = @($Lockers).Count
            results = @($Results).Count
            skipped = @($Skipped).Count
        }
        lockers = @($Lockers | ForEach-Object {
            [pscustomobject]@{
                processId = $_.ProcessId
                processName = $_.ProcessName
                displayName = $_.DisplayName
                serviceShortName = $_.ServiceShortName
                applicationType = $_.ApplicationType
                restartable = $_.Restartable
                sessionId = $_.SessionId
                hasExited = $_.HasExited
            }
        })
        results = @($Results | ForEach-Object {
            [pscustomobject]@{
                processId = $_.Entry.ProcessId
                displayName = $_.Entry.DisplayName
                action = $_.Action
                success = $_.Success
                message = $_.Message
            }
        })
        skippedEntries = @($Skipped | ForEach-Object {
            [pscustomobject]@{
                processId = $_.ProcessId
                displayName = $_.DisplayName
                processName = $_.ProcessName
                applicationType = $_.ApplicationType
            }
        })
    }

        $jsonText = $payload | ConvertTo-Json -Depth 6 -Compress
        if (-not [string]::IsNullOrWhiteSpace($JsonOutputFile)) {
            Set-Content -LiteralPath $JsonOutputFile -Value $jsonText -Encoding UTF8
        }
        else {
            $jsonText
        }
}

function Test-IsAdministrator {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = [Security.Principal.WindowsPrincipal]::new($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Ensure-WindowsForms {
    if (-not ('System.Windows.Forms.MessageBox' -as [type])) {
        Add-Type -AssemblyName System.Windows.Forms
    }
}

function Show-Dialog {
    param(
        [Parameter(Mandatory)]
        [string]$Title,

        [Parameter(Mandatory)]
        [string]$Message,

        [ValidateSet('OK', 'OKCancel', 'YesNo')]
        [string]$Buttons = 'OK',

        [ValidateSet('Information', 'Warning', 'Error', 'Question')]
        [string]$Icon = 'Information'
    )

    if ($Json) {
        if ($Buttons -eq 'YesNo') {
            return 'Yes'
        }

        return 'OK'
    }

    if ($NoPrompt) {
        Write-Host "[$Title] $Message"
        if ($Buttons -eq 'YesNo') {
            return 'Yes'
        }

        return 'OK'
    }

    Ensure-WindowsForms
    return [System.Windows.Forms.MessageBox]::Show(
        $Message,
        $Title,
        [System.Windows.Forms.MessageBoxButtons]::$Buttons,
        [System.Windows.Forms.MessageBoxIcon]::$Icon
    )
}

function Get-InputPaths {
    $inputPaths = [System.Collections.Generic.List[string]]::new()

    if (-not [string]::IsNullOrWhiteSpace($Path)) {
        $inputPaths.Add($Path)
    }

    if ($Paths) {
        foreach ($item in $Paths) {
            if (-not [string]::IsNullOrWhiteSpace($item)) {
                $inputPaths.Add($item)
            }
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($PathListFile)) {
        if (-not (Test-Path -LiteralPath $PathListFile)) {
            throw (Get-Text -Key 'PathListFileMissing' -Args $PathListFile)
        }

        $raw = Get-Content -LiteralPath $PathListFile -Raw -Encoding UTF8
        if (-not [string]::IsNullOrWhiteSpace($raw)) {
            $parsed = ConvertFrom-Json -InputObject $raw
            if ($parsed -is [System.Collections.IEnumerable] -and $parsed -isnot [string]) {
                foreach ($item in $parsed) {
                    if (-not [string]::IsNullOrWhiteSpace([string]$item)) {
                        $inputPaths.Add([string]$item)
                    }
                }
            }
            elseif (-not [string]::IsNullOrWhiteSpace([string]$parsed)) {
                $inputPaths.Add([string]$parsed)
            }
        }
    }

    $unique = $inputPaths |
        Where-Object { -not [string]::IsNullOrWhiteSpace($_) } |
        Select-Object -Unique

    if (-not $unique) {
        throw (Get-Text -Key 'NoTarget')
    }

    return @($unique)
}

function Resolve-TargetPath {
    param(
        [Parameter(Mandatory)]
        [string]$InputPath
    )

    if (-not (Test-Path -LiteralPath $InputPath)) {
        throw (Get-Text -Key 'PathNotFound' -Args $InputPath)
    }

    return (Resolve-Path -LiteralPath $InputPath).Path
}

function Resolve-TargetPaths {
    param(
        [Parameter(Mandatory)]
        [string[]]$InputPaths
    )

    $resolved = foreach ($item in $InputPaths) {
        Resolve-TargetPath -InputPath $item
    }

    return @($resolved | Select-Object -Unique)
}

function Ensure-Elevation {
    param(
        [Parameter(Mandatory)]
        [string[]]$ResolvedPaths
    )

    if ($SkipElevation -or (Test-IsAdministrator)) {
        return
    }

    $tempListFile = if (-not [string]::IsNullOrWhiteSpace($PathListFile) -and (Test-Path -LiteralPath $PathListFile)) {
        $PathListFile
    }
    else {
        $jsonPath = Join-Path $env:TEMP ("unlock-occupancy-paths-" + [guid]::NewGuid().ToString() + '.json')
        $ResolvedPaths | ConvertTo-Json -Depth 2 | Set-Content -LiteralPath $jsonPath -Encoding UTF8
        $jsonPath
    }

    $pwshPath = (Get-Command pwsh -CommandType Application).Source
    $arguments = @(
        '-NoProfile'
        '-Sta'
        '-WindowStyle'
        'Hidden'
        '-ExecutionPolicy'
        'Bypass'
        '-File'
        $PSCommandPath
        '-PathListFile'
        $tempListFile
        '-SkipElevation'
    )

    if ($NoPrompt) {
        $arguments += '-NoPrompt'
    }

    if ($IncludeExplorer) {
        $arguments += '-IncludeExplorer'
    }

    if ($Json) {
        $arguments += '-Json'
    }

    $tempJsonOutputFile = $null
    if ($Json) {
        $tempJsonOutputFile = if (-not [string]::IsNullOrWhiteSpace($JsonOutputFile)) {
            $JsonOutputFile
        }
        else {
            Join-Path $env:TEMP ("unlock-occupancy-result-" + [guid]::NewGuid().ToString() + '.json')
        }

        $arguments += @('-JsonOutputFile', $tempJsonOutputFile)
    }

    $child = Start-Process -FilePath $pwshPath -Verb RunAs -ArgumentList $arguments -Wait -PassThru
    if ($Json -and $tempJsonOutputFile -and (Test-Path -LiteralPath $tempJsonOutputFile)) {
        Get-Content -LiteralPath $tempJsonOutputFile -Raw -Encoding UTF8
    }
    exit $child.ExitCode
}

function Ensure-RestartManagerTypes {
    if ('RestartManager.NativeMethods' -as [type]) {
        return
    }

    Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

namespace RestartManager
{
    public enum RmAppType
    {
        RmUnknownApp = 0,
        RmMainWindow = 1,
        RmOtherWindow = 2,
        RmService = 3,
        RmExplorer = 4,
        RmConsole = 5,
        RmCritical = 1000
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct RmUniqueProcess
    {
        public int dwProcessId;
        public FILETIME ProcessStartTime;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct RmProcessInfo
    {
        public RmUniqueProcess Process;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
        public string strAppName;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)]
        public string strServiceShortName;

        public RmAppType ApplicationType;
        public uint AppStatus;
        public uint TSSessionId;

        [MarshalAs(UnmanagedType.Bool)]
        public bool bRestartable;
    }

    public sealed class LockingProcessInfo
    {
        public int ProcessId { get; set; }
        public long ProcessStartTimeTicks { get; set; }
        public string ApplicationName { get; set; } = string.Empty;
        public string ServiceShortName { get; set; } = string.Empty;
        public string ApplicationType { get; set; } = string.Empty;
        public bool Restartable { get; set; }
        public uint SessionId { get; set; }
    }

    public static class NativeMethods
    {
        private const int CchRmSessionKey = 32;
        private const int ErrorMoreData = 234;

        [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)]
        private static extern int RmStartSession(out uint pSessionHandle, int dwSessionFlags, StringBuilder strSessionKey);

        [DllImport("rstrtmgr.dll")]
        private static extern int RmEndSession(uint pSessionHandle);

        [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)]
        private static extern int RmRegisterResources(
            uint pSessionHandle,
            uint nFiles,
            string[] rgsFilenames,
            uint nApplications,
            RmUniqueProcess[] rgApplications,
            uint nServices,
            string[] rgsServiceNames);

        [DllImport("rstrtmgr.dll")]
        private static extern int RmGetList(
            uint dwSessionHandle,
            out uint pnProcInfoNeeded,
            ref uint pnProcInfo,
            [In, Out] RmProcessInfo[] rgAffectedApps,
            out uint lpdwRebootReasons);

        public static LockingProcessInfo[] GetLockingProcesses(string[] resources)
        {
            if (resources == null || resources.Length == 0)
            {
                return Array.Empty<LockingProcessInfo>();
            }

            uint sessionHandle;
            var sessionKey = new StringBuilder(CchRmSessionKey + 1);
            var result = RmStartSession(out sessionHandle, 0, sessionKey);
            if (result != 0)
            {
                throw new InvalidOperationException("RmStartSession failed with code " + result + ".");
            }

            try
            {
                result = RmRegisterResources(sessionHandle, (uint)resources.Length, resources, 0, null, 0, null);
                if (result != 0)
                {
                    throw new InvalidOperationException("RmRegisterResources failed with code " + result + ".");
                }

                uint needed;
                uint count = 0;
                uint rebootReasons;
                result = RmGetList(sessionHandle, out needed, ref count, null, out rebootReasons);
                if (result == ErrorMoreData)
                {
                    var processes = new RmProcessInfo[needed];
                    count = needed;
                    result = RmGetList(sessionHandle, out needed, ref count, processes, out rebootReasons);
                    if (result != 0)
                    {
                        throw new InvalidOperationException("RmGetList failed with code " + result + ".");
                    }

                    var items = new List<LockingProcessInfo>((int)count);
                    for (var i = 0; i < count; i++)
                    {
                        var process = processes[i];
                        var fileTime = (((long)process.Process.ProcessStartTime.dwHighDateTime) << 32)
                            | (uint)process.Process.ProcessStartTime.dwLowDateTime;

                        items.Add(new LockingProcessInfo
                        {
                            ProcessId = process.Process.dwProcessId,
                            ProcessStartTimeTicks = fileTime,
                            ApplicationName = process.strAppName ?? string.Empty,
                            ServiceShortName = process.strServiceShortName ?? string.Empty,
                            ApplicationType = process.ApplicationType.ToString(),
                            Restartable = process.bRestartable,
                            SessionId = process.TSSessionId
                        });
                    }

                    return items.ToArray();
                }

                if (result != 0)
                {
                    throw new InvalidOperationException("RmGetList failed with code " + result + ".");
                }

                return Array.Empty<LockingProcessInfo>();
            }
            finally
            {
                RmEndSession(sessionHandle);
            }
        }
    }
}
"@
}

function Get-RmCandidatePaths {
    param(
        [Parameter(Mandatory)]
        [string]$ResolvedPath
    )

    $target = Get-Item -LiteralPath $ResolvedPath -Force
    if (-not $target.PSIsContainer) {
        return @($ResolvedPath)
    }

    $paths = [System.Collections.Generic.List[string]]::new()
    $limit = 2048
    $count = 0

    foreach ($entry in Get-ChildItem -LiteralPath $ResolvedPath -Recurse -File -Force -ErrorAction SilentlyContinue) {
        $paths.Add($entry.FullName)
        $count++
        if ($count -ge $limit) {
            break
        }
    }

    return @($paths)
}

function ConvertTo-LockingEntry {
    param(
        [Parameter(Mandatory)]
        [object]$Item
    )

    $processName = $null
    $startFileTime = $null
    $hasExited = $false

    try {
        $process = Get-Process -Id $Item.ProcessId -ErrorAction Stop
        $processName = $process.ProcessName
        $startFileTime = $process.StartTime.ToUniversalTime().ToFileTimeUtc()
    }
    catch {
        $hasExited = $true
    }

    $displayName = if ([string]::IsNullOrWhiteSpace($Item.ApplicationName)) {
        if ($processName) { $processName } else { 'Unknown' }
    }
    else {
        $Item.ApplicationName
    }

    [pscustomobject]@{
        ProcessId             = [int]$Item.ProcessId
        ProcessName           = $processName
        DisplayName           = $displayName
        ProcessStartTimeTicks = [int64]$Item.ProcessStartTimeTicks
        LiveStartTimeTicks    = $startFileTime
        ServiceShortName      = $Item.ServiceShortName
        ApplicationType       = $Item.ApplicationType
        Restartable           = [bool]$Item.Restartable
        SessionId             = [uint32]$Item.SessionId
        HasExited             = $hasExited
    }
}

function Get-LockingEntries {
    param(
        [Parameter(Mandatory)]
        [string[]]$CandidatePaths
    )

    Ensure-RestartManagerTypes
    $rawItems = [RestartManager.NativeMethods]::GetLockingProcesses($CandidatePaths)
    $entries = foreach ($item in $rawItems) {
        ConvertTo-LockingEntry -Item $item
    }

    return @(
        $entries |
            Group-Object ProcessId, ProcessStartTimeTicks |
            ForEach-Object { $_.Group[0] }
    )
}

function Should-SkipEntry {
    param(
        [Parameter(Mandatory)]
        [pscustomobject]$Entry
    )

    if ($Entry.ProcessId -eq $PID) {
        return $true
    }

    if ($Entry.HasExited) {
        return $true
    }

    $protectedNames = @(
        'System'
        'Registry'
        'csrss'
        'wininit'
        'smss'
        'lsass'
        'services'
    )

    if ($Entry.ProcessName -and $protectedNames -contains $Entry.ProcessName) {
        return $true
    }

    if (-not $IncludeExplorer -and $Entry.ProcessName -eq 'explorer') {
        return $true
    }

    return $false
}

function Format-EntryLine {
    param(
        [Parameter(Mandatory)]
        [pscustomobject]$Entry
    )

    $segments = @(
        "$($Entry.DisplayName)"
        "PID=$($Entry.ProcessId)"
    )

    if ($Entry.ProcessName -and $Entry.ProcessName -ne $Entry.DisplayName) {
        $segments += "Image=$($Entry.ProcessName)"
    }

    if (-not [string]::IsNullOrWhiteSpace($Entry.ServiceShortName)) {
        $segments += "Service=$($Entry.ServiceShortName)"
    }

    if ($Entry.ApplicationType) {
        $segments += "Type=$($Entry.ApplicationType)"
    }

    return ('- ' + ($segments -join ' | '))
}

function Stop-LockingEntry {
    param(
        [Parameter(Mandatory)]
        [pscustomobject]$Entry
    )

    if (Should-SkipEntry -Entry $Entry) {
        return [pscustomobject]@{
            Entry    = $Entry
            Success  = $false
            Action   = 'Skip'
            Message  = Get-Text -Key 'SkipBySafety'
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($Entry.ServiceShortName)) {
        try {
            $service = Get-Service -Name $Entry.ServiceShortName -ErrorAction Stop
            if ($service.Status -ne 'Stopped') {
                Stop-Service -Name $Entry.ServiceShortName -Force -ErrorAction Stop
            }

            Start-Sleep -Milliseconds 300
            return [pscustomobject]@{
                Entry    = $Entry
                Success  = $true
                Action   = 'Stop-Service'
                Message  = Get-Text -Key 'StoppedService' -Args $Entry.ServiceShortName
            }
        }
        catch {
            # Fall through and try to stop the backing process directly.
        }
    }

    try {
        $process = Get-Process -Id $Entry.ProcessId -ErrorAction Stop

        if ($Entry.LiveStartTimeTicks -and $Entry.ProcessStartTimeTicks -and $Entry.LiveStartTimeTicks -ne $Entry.ProcessStartTimeTicks) {
            return [pscustomobject]@{
                Entry    = $Entry
                Success  = $false
                Action   = 'Skip'
                Message  = Get-Text -Key 'PidReused'
            }
        }

        if ($process.MainWindowHandle -ne 0) {
            $null = $process.CloseMainWindow()
            if ($process.WaitForExit(1500)) {
                return [pscustomobject]@{
                    Entry    = $Entry
                    Success  = $true
                    Action   = 'CloseMainWindow'
                    Message  = Get-Text -Key 'ClosedMainWindow'
                }
            }
        }

        Stop-Process -Id $Entry.ProcessId -Force -ErrorAction Stop
        return [pscustomobject]@{
            Entry    = $Entry
            Success  = $true
            Action   = 'Stop-Process'
            Message  = Get-Text -Key 'ProcessTerminated'
        }
    }
    catch {
        return [pscustomobject]@{
            Entry    = $Entry
            Success  = $false
            Action   = 'Error'
            Message  = $_.Exception.Message
        }
    }
}

try {
    $inputPaths = @(Get-InputPaths)
    $resolvedPaths = @(Resolve-TargetPaths -InputPaths $inputPaths)
    Ensure-Elevation -ResolvedPaths $resolvedPaths

    $targetReports = foreach ($resolvedPath in $resolvedPaths) {
        $candidatePaths = @(Get-RmCandidatePaths -ResolvedPath $resolvedPath)
        $entries = if ($candidatePaths.Count -gt 0) {
            Get-LockingEntries -CandidatePaths $candidatePaths
        }
        else {
            @()
        }

        [pscustomobject]@{
            Path    = $resolvedPath
            Entries = @($entries)
        }
    }

    $entries = @(
        $targetReports.Entries |
            Group-Object ProcessId, ProcessStartTimeTicks |
            ForEach-Object { $_.Group[0] }
    )

    $targetSummary = ($resolvedPaths | ForEach-Object { '- ' + $_ }) -join "`r`n"
    $targetLabel = if ($resolvedPaths.Count -eq 1) { Get-Text -Key 'TargetSingle' } else { Get-Text -Key 'TargetMultiple' }

    if (-not $entries) {
        $message = Get-Text -Key 'NoLockFound' -Args $targetLabel, $targetSummary
        Write-JsonResult -ExitCode 0 -Status 'no_lock' -ResolvedPaths $resolvedPaths -Message $message
        $null = Show-Dialog -Title (Get-Text -Key 'Title') -Message $message -Icon Information
        exit 0
    }

    $actionable = @()
    $skipped = @()

    foreach ($entry in $entries) {
        if (Should-SkipEntry -Entry $entry) {
            $skipped += $entry
        }
        else {
            $actionable += $entry
        }
    }

    if (-not $actionable) {
        $details = ($skipped | ForEach-Object { Format-EntryLine -Entry $_ }) -join "`r`n"
        if (-not $details) {
            $details = Get-Text -Key 'NoActionable'
        }

        $message = Get-Text -Key 'OnlyProtected' -Args $targetSummary, $details
        Write-JsonResult -ExitCode 2 -Status 'skipped_only' -ResolvedPaths $resolvedPaths -Lockers $entries -Skipped $skipped -Message $message
        $null = Show-Dialog -Title (Get-Text -Key 'Title') -Message $message.Trim() -Icon Warning
        exit 2
    }

    $lockerSummary = ($actionable | ForEach-Object { Format-EntryLine -Entry $_ }) -join "`r`n"
    $promptMessage = Get-Text -Key 'Prompt' -Args $targetSummary, $lockerSummary

    $decision = Show-Dialog -Title (Get-Text -Key 'Title') -Message $promptMessage.Trim() -Buttons YesNo -Icon Question
    if ($decision -ne 'Yes') {
        Write-JsonResult -ExitCode 3 -Status 'cancelled' -ResolvedPaths $resolvedPaths -Lockers $entries -Skipped $skipped -Message 'Cancelled by user.'
        exit 3
    }

    $results = foreach ($entry in $actionable) {
        Stop-LockingEntry -Entry $entry
    }

    $succeeded = @($results | Where-Object Success)
    $failed = @($results | Where-Object { -not $_.Success })

    $resultLines = @()
    foreach ($item in $results) {
        $status = if ($item.Success) { 'OK' } else { 'FAILED' }
        $resultLines += "$status | $($item.Entry.DisplayName) | PID=$($item.Entry.ProcessId) | $($item.Action) | $($item.Message)"
    }

    if ($skipped) {
        foreach ($entry in $skipped) {
            $resultLines += "SKIPPED | $($entry.DisplayName) | PID=$($entry.ProcessId) | $(Get-Text -Key 'SafetySkip')"
        }
    }

    $resultMessage = Get-Text -Key 'Finished' -Args $resolvedPaths.Count, $succeeded.Count, $failed.Count, $skipped.Count, ($resultLines -join "`r`n")
    $status = if ($failed.Count -gt 0) { 'partial_failure' } else { 'ok' }
    $exitCode = if ($failed.Count -gt 0) { 4 } else { 0 }
    Write-JsonResult -ExitCode $exitCode -Status $status -ResolvedPaths $resolvedPaths -Lockers $entries -Results $results -Skipped $skipped -Message $resultMessage

    $icon = if ($failed.Count -gt 0) { 'Warning' } else { 'Information' }
    $null = Show-Dialog -Title (Get-Text -Key 'Title') -Message $resultMessage.Trim() -Icon $icon
    if ($failed.Count -gt 0) {
        exit 4
    }
}
catch {
    $message = $_.Exception.Message
    Write-JsonResult -ExitCode 1 -Status 'error' -ResolvedPaths @() -Message $message
    $null = Show-Dialog -Title (Get-Text -Key 'Title') -Message $message -Icon Error
    exit 1
}
