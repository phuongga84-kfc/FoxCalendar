$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/../.."
$mysqlBin=(Get-Item C:/laragon/bin/mysql/*/bin/mysqld.exe | Select-Object -First 1).DirectoryName
$php=(Get-Item C:/laragon/bin/php/*/php.exe | Select-Object -First 1).FullName
$dir=New-Item -ItemType Directory -Path ".data/mysql-$([guid]::NewGuid())"
$arg="--datadir=$($dir.FullName)"
& "$mysqlBin/mysqld.exe" --no-defaults --initialize-insecure $arg
if($LASTEXITCODE){throw 'init'}
try {
$mysql=Start-Process "$mysqlBin/mysqld.exe" -ArgumentList "--no-defaults `"$arg`" --port=33978 --bind-address=127.0.0.1 --mysqlx=OFF" -PassThru -WindowStyle Hidden

if($mysql.HasExited){throw 'mysql'}
$argsDb='--no-defaults','-h127.0.0.1','-P33978','-uroot'
for($i=0;$i -lt 60;$i++){
  if($mysql.HasExited){throw 'mysql'}
  $dbDir=& "$mysqlBin/mysql.exe" @argsDb -Ns -e "SELECT @@datadir" 2>$null
  if($LASTEXITCODE -eq 0){
    if((Resolve-Path $dbDir).Path.TrimEnd('\') -ne $dir.FullName){throw 'Wrong instance'}
    $ready=$true
    break
  }
  Start-Sleep -Seconds 1
}
if(!$ready){throw 'mysql timeout'}
& "$mysqlBin/mysql.exe" @argsDb -e "CREATE DATABASE fox_test"
if($LASTEXITCODE){throw 'create'}
Get-Content backend-php/schema.sql | & "$mysqlBin/mysql.exe" @argsDb fox_test
if($LASTEXITCODE){throw 'schema'}
$env:FOX_DSN='mysql:host=127.0.0.1;port=33978;dbname=fox_test;charset=utf8mb4'
$env:FOX_USER='root'
$env:FOX_PASSWORD=''
$env:FOX_ORIGIN='http://localhost:5186'
$env:PHP_EXE=$php
$env:OPENSSL_CONF=Join-Path (Split-Path $php) 'extras/ssl/openssl.cnf'
& $php backend-php/init-push.php
if($LASTEXITCODE){throw 'VAPID'}
& $php backend-php/tests/push.php
if($LASTEXITCODE){throw 'Web Push'}
if(!$env:MONGOMS_SYSTEM_BINARY -and (Test-Path "$HOME/.cache/mongodb-binaries/mongod-x64-win32-7.0.14.exe")) {
  $env:MONGOMS_SYSTEM_BINARY="$HOME/.cache/mongodb-binaries/mongod-x64-win32-7.0.14.exe"
}
$api=Start-Process $php -ArgumentList '-S 127.0.0.1:4324 -t backend-php/public backend-php/public/index.php' -WindowStyle Hidden -PassThru
Start-Sleep -Seconds 1
if($api.HasExited){throw 'php'}
node backend-php/tests/api.mjs
if($LASTEXITCODE){throw 'API'}
if($env:FOX_BROWSER -eq '1'){
$env:NODE_ENV='production'
$env:VITE_API_URL=''
$env:VITE_SYNC_MODE='sse'
npm.cmd exec -- vite build --outDir ../.data/php-dist
if($LASTEXITCODE){throw 'vite'}
npm.cmd exec -- playwright test --config backend-php/playwright.config.ts @args
if($LASTEXITCODE){throw 'browser'}
}
} finally {
if($api -and !$api.HasExited){Stop-Process -Id $api.Id}
if($ready -and !$mysql.HasExited){
& "$mysqlBin/mysqladmin.exe" @argsDb shutdown
$mysql.WaitForExit(15000) | Out-Null
}
if($mysql.HasExited -and $dir.FullName.StartsWith((Resolve-Path .data).Path+'\mysql-')){Remove-Item -LiteralPath $dir.FullName -Recurse -Force}
}

