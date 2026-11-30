$ErrorActionPreference = 'Stop'
$workspace = Split-Path -Parent $PSScriptRoot
$mongoExecutable = Get-ChildItem -Path 'C:\Program Files\MongoDB\Server\*\bin\mongod.exe' | Sort-Object FullName -Descending | Select-Object -First 1
if (-not $mongoExecutable) { throw 'No se encontró MongoDB Community Server en C:\Program Files\MongoDB\Server.' }
$dataDirectory = Join-Path $workspace '.local\mongodb'
$logFile = Join-Path $workspace '.local\mongodb.log'
New-Item -ItemType Directory -Force -Path $dataDirectory | Out-Null
Write-Host 'MongoDB usará exclusivamente .local\mongodb. Detener con Ctrl+C.'
& $mongoExecutable.FullName --dbpath $dataDirectory --bind_ip 127.0.0.1 --port 27017 --logpath $logFile --logappend
