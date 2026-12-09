$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content (Join-Path $root "manifest.json") | ConvertFrom-Json
$version = $manifest.version

$distDir = Join-Path $root "dist"
New-Item -ItemType Directory -Force -Path $distDir | Out-Null

$zipPath = Join-Path $distDir "jarvis-for-udemy-v$version.zip"
if (Test-Path $zipPath) {
  Remove-Item $zipPath -Force
}

$staging = Join-Path $distDir "staging"
if (Test-Path $staging) {
  Remove-Item $staging -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $staging | Out-Null

$runtimeFiles = @(
  "manifest.json",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js"
)

foreach ($file in $runtimeFiles) {
  Copy-Item (Join-Path $root $file) (Join-Path $staging $file)
}

New-Item -ItemType Directory -Force -Path (Join-Path $staging "src") | Out-Null
Copy-Item (Join-Path $root "src\*.js") (Join-Path $staging "src")

New-Item -ItemType Directory -Force -Path (Join-Path $staging "icons") | Out-Null
Copy-Item (Join-Path $root "icons\icon16.png") (Join-Path $staging "icons")
Copy-Item (Join-Path $root "icons\icon48.png") (Join-Path $staging "icons")
Copy-Item (Join-Path $root "icons\icon128.png") (Join-Path $staging "icons")

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($staging, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $false)
Remove-Item $staging -Recurse -Force

Write-Output "Created release package: $zipPath"
Get-Item $zipPath | Select-Object Name, Length
