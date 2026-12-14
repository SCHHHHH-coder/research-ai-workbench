$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

Write-Host "Building workbench..."
& npm.cmd run build

$changes = git status --porcelain
if ($changes) {
  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm"
  git add -A
  git commit -m "Auto sync $timestamp"
} else {
  Write-Host "No local changes to commit."
}

Write-Host "Pushing main to GitHub..."
git push origin main

Write-Host "Sync complete. Netlify will deploy from the latest GitHub commit."
