<#
.SYNOPSIS
  Automated post-deploy commercial production smoke test for https://game.salinna001.top/
#>
param(
  [string]$Domain = "game.salinna001.top"
)

$ErrorActionPreference = "Stop"
$base = "https://$Domain"

$checks = @(
  @{ Path = "/"; Expect = 200; CheckHeaders = $true },
  @{ Path = "/admin"; Expect = 200; CheckHeaders = $true },
  @{ Path = "/manifest.webmanifest"; Expect = 200; CheckHeaders = $false },
  @{ Path = "/sw.js"; Expect = 200; CheckHeaders = $false },
  @{ Path = "/apple-touch-icon.svg"; Expect = 200; CheckHeaders = $false },
  @{ Path = "/api/health"; Expect = 200; CheckHeaders = $true },
  @{ Path = "/api/health/metrics"; Expect = 200; CheckHeaders = $true },
  @{ Path = "/api/liveops/config"; Expect = 200; CheckHeaders = $true },
  @{ Path = "/api/leaderboard"; Expect = 200; CheckHeaders = $true },
  @{ Path = "/api/chat/messages?channel=lobby"; Expect = 200; CheckHeaders = $true }
)

$passed = 0
foreach ($c in $checks) {
  $url = "$base$($c.Path)"
  $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 15
  if ($r.StatusCode -ne $c.Expect) {
    throw "FAILED $url -> expected $($c.Expect), got $($r.StatusCode)"
  }
  $hsts = $r.Headers["Strict-Transport-Security"]
  $xcto = $r.Headers["X-Content-Type-Options"]
  $xfo = $r.Headers["X-Frame-Options"]
  if ($c.CheckHeaders -and (-not $hsts -or -not $xcto -or -not $xfo)) {
    Write-Host "[WARN] Missing security header on $url (HSTS=$hsts XCTO=$xcto XFO=$xfo)" -ForegroundColor Yellow
  }
  Write-Host "[PASS] $($r.StatusCode) $url (len=$($r.RawContentLength))" -ForegroundColor Green
  $passed++
}

$metrics = Invoke-RestMethod -Uri "$base/api/health/metrics" -TimeoutSec 15
Write-Host ""
Write-Host "ALL $passed/$($checks.Count) SMOKE CHECKS PASSED!" -ForegroundColor Cyan
Write-Host "Server Metrics: uptime=$($metrics.uptimeSec)s RSS=$($metrics.memoryRssMb)MB Heap=$($metrics.heapUsedMb)MB Errors=$($metrics.recentClientErrors) Patch=$($metrics.patchVersion)" -ForegroundColor Yellow
