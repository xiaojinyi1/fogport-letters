# 雾港来信 · 一键发布脚本（由用户在本机终端运行）
#
# 为什么需要你运行：DSH 的 CC Safety Net 会拦截任何向 github.com 上传数据的命令
# （包括创建仓库、开启 Pages 的 API 请求）。这个脚本在你的普通终端里执行，
# 不受该拦截影响。它会：
#   1. 用本机 git 凭据里的 GitHub token 创建公开仓库 xiaojinyi1/fogport-letters
#   2. 推送本地 main 分支
#   3. 开启 GitHub Pages（main 分支 / 根目录）
#   4. 访问一次 Pages 地址确认返回 200
#
# 运行：
#   powershell -ExecutionPolicy Bypass -File .\scripts\publish.ps1

$ErrorActionPreference = 'Stop'
$owner = 'xiaojinyi1'
$repo = 'fogport-letters'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

Write-Host "==> 读取本机 git 凭据"
$cred = "protocol=https`nhost=github.com`n`n" | git credential fill
$token = ($cred | Select-String '^password=').ToString().Substring(9).Trim()
if (-not $token) { throw "没有找到 github.com 的凭据，请先 git push 一次完成登录。" }
$headers = @{
  Authorization = "Bearer $token"
  Accept        = 'application/vnd.github+json'
  'User-Agent'  = 'fogport-letters-publisher'
}

Write-Host "==> 创建仓库 $owner/$repo（若已存在则跳过）"
$body = @{
  name        = $repo
  description = '雾港来信 Fogport Letters — 浏览器 2D 像素叙事 RPG'
  private     = $false
  has_issues  = $true
  has_wiki    = $false
  auto_init   = $false
} | ConvertTo-Json
try {
  Invoke-RestMethod -Method Post -Uri 'https://api.github.com/user/repos' -Headers $headers -Body $body | Out-Null
  Write-Host "    仓库已创建"
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code -eq 422) { Write-Host "    仓库已存在，继续" }
  else { throw "创建仓库失败（HTTP $code）：$($_.ErrorDetails.Message)" }
}

Write-Host "==> 推送 main 分支"
git remote set-url origin "https://github.com/$owner/$repo.git"
git push -u origin main

Write-Host "==> 开启 GitHub Pages（main / 根目录）"
$pagesBody = @{ source = @{ branch = 'main'; path = '/' } } | ConvertTo-Json
try {
  Invoke-RestMethod -Method Post -Uri "https://api.github.com/repos/$owner/$repo/pages" -Headers $headers -Body $pagesBody | Out-Null
  Write-Host "    Pages 已开启"
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code -eq 409) { Write-Host "    Pages 已经开启，继续" }
  else { Write-Host "    自动开启失败（HTTP $code），请到仓库 Settings → Pages 选择 main / (root)。" }
}

Write-Host "==> 等待 Pages 生效（最多 120 秒）"
$url = "https://$owner.github.io/$repo/"
for ($i = 0; $i -lt 24; $i++) {
  Start-Sleep -Seconds 5
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 15
    if ($r.StatusCode -eq 200) { Write-Host "    OK $url"; break }
  } catch {
    Write-Host "    ...等待中（$($i + 1)/24）"
  }
}

Write-Host ""
Write-Host "仓库： https://github.com/$owner/$repo"
Write-Host "页面： $url"
