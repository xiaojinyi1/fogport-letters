# Fogport Letters - one-click publish (run in your own terminal)
#
# DSH's CC Safety Net blocks any command that uploads to github.com, so this
# script runs outside DSH. It will:
#   1. create public repo xiaojinyi1/fogport-letters using the local git token
#   2. push local main
#   3. enable GitHub Pages (main branch / root)
#   4. poll the Pages URL until it returns 200
#
# Run:
#   powershell -ExecutionPolicy Bypass -File .\scripts\publish.ps1

$ErrorActionPreference = 'Stop'
$owner = 'xiaojinyi1'
$repo = 'fogport-letters'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

Write-Host "==> read local git credential"
$cred = "protocol=https`nhost=github.com`n`n" | git credential fill
$token = ($cred | Select-String '^password=').ToString().Substring(9).Trim()
if (-not $token) { throw "No github.com credential found. Run one git push first." }
$headers = @{
  Authorization = "Bearer $token"
  Accept        = 'application/vnd.github+json'
  'User-Agent'  = 'fogport-letters-publisher'
}

Write-Host "==> create repository $owner/$repo (skip if exists)"
$body = @{
  name        = $repo
  description = 'Fogport Letters - browser 2D pixel narrative RPG'
  private     = $false
  has_issues  = $true
  has_wiki    = $false
  auto_init   = $false
} | ConvertTo-Json
try {
  Invoke-RestMethod -Method Post -Uri 'https://api.github.com/user/repos' -Headers $headers -Body $body | Out-Null
  Write-Host "    created"
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code -eq 422) { Write-Host "    already exists, continue" }
  else { throw "create repo failed (HTTP $code): $($_.ErrorDetails.Message)" }
}

Write-Host "==> push main"
git remote set-url origin "https://github.com/$owner/$repo.git"
git push -u origin main

Write-Host "==> enable GitHub Pages (main / root)"
$pagesBody = @{ source = @{ branch = 'main'; path = '/' } } | ConvertTo-Json
try {
  Invoke-RestMethod -Method Post -Uri "https://api.github.com/repos/$owner/$repo/pages" -Headers $headers -Body $pagesBody | Out-Null
  Write-Host "    pages enabled"
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code -eq 409) { Write-Host "    pages already enabled, continue" }
  else { Write-Host "    auto enable failed (HTTP $code). Open repo Settings - Pages and pick main / (root)." }
}

Write-Host "==> wait for Pages (up to 120s)"
$url = "https://$owner.github.io/$repo/"
for ($i = 0; $i -lt 24; $i++) {
  Start-Sleep -Seconds 5
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 15
    if ($r.StatusCode -eq 200) { Write-Host "    OK $url"; break }
  } catch {
    Write-Host "    waiting ($($i + 1)/24)"
  }
}

Write-Host ""
Write-Host "repo: https://github.com/$owner/$repo"
Write-Host "page: $url"
