$ErrorActionPreference = "SilentlyContinue"

$project = Split-Path -Parent $MyInvocation.MyCommand.Path
$url = "http://127.0.0.1:5173"
$statusUrl = "$url/api/status"

function Test-Workbench {
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $statusUrl -TimeoutSec 1
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

if (-not (Test-Workbench)) {
  $node = (Get-Command node.exe).Source
  Start-Process -FilePath $node `
    -ArgumentList "server.mjs" `
    -WorkingDirectory $project `
    -WindowStyle Hidden

  for ($attempt = 0; $attempt -lt 20; $attempt += 1) {
    Start-Sleep -Milliseconds 500
    if (Test-Workbench) { break }
  }
}

$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

if (Test-Path -LiteralPath $chrome) {
  Start-Process -FilePath $chrome -ArgumentList "--app=$url"
} elseif (Test-Path -LiteralPath $edge) {
  Start-Process -FilePath $edge -ArgumentList "--app=$url"
} else {
  Start-Process $url
}
