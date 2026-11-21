# 熱血排球 一鍵安裝＋部署（Windows）
# 用法（通常直接雙擊 deploy\部署伺服器.bat）：
#   powershell -ExecutionPolicy Bypass -File deploy\setup.ps1 [-Port 8787] [-AutoStart] [-Tunnel] [-NoPull] [-NoFirewall]
#     -Port        伺服器用哪個 port（預設 8787）
#     -AutoStart   登入 Windows 時自動開伺服器（工作排程器）
#     -Tunnel      另外開 Cloudflare 臨時網址（https://xxxx.trycloudflare.com，給外面的朋友）
#     -NoPull      不要先 git pull 抓最新版
#     -NoFirewall  不要新增 Windows 防火牆規則
# 做的事：抓最新版 → 檢查／安裝 Node.js → npm install → 建置 → 組 out/play → 開防火牆 port → 關掉舊的伺服器 → 啟動 → 顯示網址
param([int]$Port = 8787, [switch]$AutoStart, [switch]$Tunnel, [switch]$NoPull, [switch]$NoFirewall)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
function Step($s) { Write-Host "`n== $s" -ForegroundColor Cyan }
function Fail($s) { Write-Host "`n失敗：$s" -ForegroundColor Red; exit 1 }

# 1) 抓最新版
if (-not $NoPull -and (Test-Path (Join-Path $Root '.git')) -and (Get-Command git -ErrorAction SilentlyContinue)) {
  Step '抓最新版（git pull）'
  git pull --ff-only
  if ($LASTEXITCODE -ne 0) { Write-Host '沒辦法自動更新（可能這台有改過檔案），先用目前的版本繼續' -ForegroundColor Yellow }
}

# 2) Node.js 18 以上
Step '檢查 Node.js'
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    Write-Host '沒有 Node.js，用 winget 安裝 LTS 版…'
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
    $node = Get-Command node -ErrorAction SilentlyContinue
  }
  if (-not $node) { Fail '需要 Node.js 18 以上：到 https://nodejs.org/ 安裝後再執行一次' }
}
# 帳號和存檔資料庫用 Node 內建的 SQLite（22.13 以上）；舊版遊戲照樣能玩，只是沒有帳號和伺服器存檔
$nv = [version]((& $node.Source --version) -replace '^v', '')
if ($nv -lt [version]'22.13.0') { Write-Host "Node.js $nv 太舊，沒有帳號和伺服器存檔功能（要 22.13 以上：winget upgrade OpenJS.NodeJS.LTS）" -ForegroundColor Yellow }
$ver = (node -v).TrimStart('v'); if ([int]($ver.Split('.')[0]) -lt 18) { Fail "Node.js 版本太舊（$ver），需要 18 以上" }
Write-Host "Node.js $ver"

# 3) 安裝套件、建置、組 out/play
Step '安裝套件（npm install）'
$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1'   # 測試用的瀏覽器不用下載
if (Test-Path 'package-lock.json') { npm ci --no-audit --no-fund } else { npm install --no-audit --no-fund }
if ($LASTEXITCODE -ne 0) { Fail 'npm install 失敗（公司網路擋 npm 的話要請 IT 開 registry.npmjs.org）' }
Step '建置遊戲（npm run build）'
npm run build
if ($LASTEXITCODE -ne 0) { Fail '建置失敗' }
Step '組伺服器資料夾 out\play'
node tools/stage-server.mjs
if ($LASTEXITCODE -ne 0) { Fail '組 out\play 失敗' }
$Play = Join-Path $Root 'out\play'

# 4) 防火牆（需要系統管理員；不是的話會跳出一次 UAC 確認）
if (-not $NoFirewall) {
  Step "開防火牆 TCP $Port（讓同網路的電腦連得到）"
  $rule = "Volleyball3D-$Port"
  $cmd = "netsh advfirewall firewall delete rule name=`"$rule`" >nul 2>&1 & netsh advfirewall firewall add rule name=`"$rule`" dir=in action=allow protocol=TCP localport=$Port"
  $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  try {
    if ($admin) { cmd /c $cmd | Out-Null } else { Start-Process cmd -ArgumentList "/c $cmd" -Verb RunAs -Wait -WindowStyle Hidden }
    Write-Host "已允許 TCP $Port"
  } catch { Write-Host '沒有開到防火牆（取消了系統管理員確認）。只用本機或 Cloudflare 通道的話沒關係' -ForegroundColor Yellow }
}

# 5) 關掉同一個 port 上舊的伺服器，再啟動新的
Step "啟動伺服器（port $Port）"
$old = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
foreach ($c in $old) {
  $p = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
  if ($p -and $p.ProcessName -eq 'node') { Stop-Process -Id $p.Id -Force; Write-Host "關掉舊的伺服器（PID $($p.Id)）" }
  elseif ($p) { Fail "port $Port 被別的程式（$($p.ProcessName)）佔用了，換一個 port：-Port 8788" }
}
Start-Sleep -Milliseconds 500
$nodeExe = (Get-Command node).Source
Start-Process $nodeExe -ArgumentList "server.js $Port" -WorkingDirectory $Play -WindowStyle Minimized
Start-Sleep -Seconds 2
if (-not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) { Fail '伺服器沒有起來（可以到 out\play 手動執行 node server.js 看錯誤訊息）' }

# 6) 開機（登入）自動啟動
if ($AutoStart) {
  Step '設定登入時自動啟動'
  $act = New-ScheduledTaskAction -Execute $nodeExe -Argument "server.js $Port" -WorkingDirectory $Play
  $trg = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
  Register-ScheduledTask -TaskName "Volleyball3D-$Port" -Action $act -Trigger $trg -Settings $set -Force | Out-Null
  Write-Host "已加入工作排程器：Volleyball3D-$Port（要取消：Unregister-ScheduledTask Volleyball3D-$Port）"
}

# 7) 網址
Step '完成'
Write-Host "本機：      http://localhost:$Port/" -ForegroundColor Green
$ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -ExpandProperty IPAddress
foreach ($ip in $ips) { Write-Host "同網路的人：http://${ip}:$Port/" -ForegroundColor Green }
Write-Host "角色工作室：http://localhost:$Port/studio"

if ($Tunnel) {
  if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    if (Get-Command winget -ErrorAction SilentlyContinue) { winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements; $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
  }
  if (Get-Command cloudflared -ErrorAction SilentlyContinue) {
    Step 'Cloudflare 臨時網址（下面出現的 https://xxxx.trycloudflare.com 傳給朋友；關掉這個視窗通道就斷）'
    cloudflared tunnel --url "http://localhost:$Port"
  } else { Write-Host '沒有 cloudflared：winget install --id Cloudflare.cloudflared' -ForegroundColor Yellow }
}
