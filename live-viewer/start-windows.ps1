# Starts JABAL LIVE for phones on the same Wi-Fi. Plain ASCII: Windows PowerShell 5 misreads UTF-8.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
foreach ($tool in 'py', 'ffmpeg') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is not installed. Do step 1 again." }
}
# The key is kept, so the link on the phone stays the same.
$file = Join-Path $HOME '.jabal-live-key'
if (-not (Test-Path $file)) { [guid]::NewGuid().ToString('N') | Set-Content -Encoding ascii $file }
$env:ACCESS_KEY = (Get-Content $file -TotalCount 1).Trim()
$env:HOST = '0.0.0.0'
$env:PORT = '18770'
py -m pip install --quiet --disable-pip-version-check -r requirements.txt
if ($LASTEXITCODE) { throw 'Could not install the requirements.' }
$net = Get-NetIPConfiguration | Where-Object IPv4DefaultGateway | Select-Object -First 1
$ip = @($net.IPv4Address)[0].IPAddress
Write-Host ''
Write-Host 'JABAL LIVE - open this on your phone (same Wi-Fi):' -ForegroundColor Green
Write-Host "http://${ip}:18770/live/#key=$env:ACCESS_KEY"
Write-Host 'Keep this window open. Do not share the link.'
Write-Host ''
py server.py
