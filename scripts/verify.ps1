$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$version=(Get-Content package.json -Raw | ConvertFrom-Json).version
$out="release/$version"
$expected=@("OpenReception-portable-$version.zip","OpenReception-source-$version.zip","openreception.exe","OpenReception_${version}_x64-setup.exe","OpenReception_${version}_x64_en-US.msi")
foreach($line in Get-Content "$out/SHA256SUMS.txt"){
 $hash,$name=$line -split '  ',2
 if($name -notin $expected){throw "Unexpected or duplicate entry $name"}
 if((Get-FileHash -LiteralPath "$out/$name").Hash -ne $hash){throw "Digest mismatch for $name"}
 $expected=@($expected|Where-Object {$_ -ne $name})
}
if($expected.Count){throw "Missing from manifest $expected"}
$dir=Join-Path $pwd ("qa/portable-"+[Guid]::NewGuid())
Expand-Archive "$out/OpenReception-portable-$version.zip" $dir
if((Get-FileHash "$dir/openreception.exe").Hash -ne (Get-FileHash "$out/openreception.exe").Hash){throw 'Portable executable differs'}
$previous=$env:DESK_TEST_DIR
try{
 $env:DESK_TEST_DIR=$dir
 node scripts/smoke.mjs
 if($LASTEXITCODE){throw 'Portable test failed'}
}finally{$env:DESK_TEST_DIR=$previous}
