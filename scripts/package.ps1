$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$version=(Get-Content package.json -Raw | ConvertFrom-Json).version
$build='src-tauri/target/release'
$out="release/$version"
$portable="$out/OpenReception-portable-$version"
New-Item -ItemType Directory -Force $portable | Out-Null
Copy-Item "$build/openreception.exe" $out
Copy-Item "$build/bundle/msi/OpenReception_${version}_x64_en-US.msi" $out
Copy-Item "$build/bundle/nsis/OpenReception_${version}_x64-setup.exe" $out
Copy-Item "$build/openreception.exe",LICENSE,THIRD_PARTY.md,INSTALLATION.md,USER_GUIDE.md,SECURITY.md,PRIVACY.md,VERIFICATION.md $portable
Set-Content "$portable/portable.ini" "[Portable]"
# Explicit whitelist prevents accidentally packaging a test workspace.
$files='openreception.exe','LICENSE','THIRD_PARTY.md','INSTALLATION.md','USER_GUIDE.md','SECURITY.md','PRIVACY.md','VERIFICATION.md','portable.ini'
Compress-Archive -LiteralPath ($files | ForEach-Object {Join-Path $portable $_}) -DestinationPath "$portable.zip" -Force
$source="$out/OpenReception-source-$version.zip"
$items=Get-ChildItem -File -Force -Path '*.md','LICENSE','.gitignore','.gitattributes','package.json','package-lock.json','index.html','mark.png','tsconfig.json','src-tauri/Cargo.*','src-tauri/build.rs','src-tauri/tauri.conf.json'
$items+=Get-ChildItem -Recurse -Force -File -Path '.github','screenshots','scripts','src','src-tauri/src','src-tauri/icons'
$stream=[IO.File]::Create((Join-Path $pwd $source))
$zip=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
try {
 foreach($file in $items){
  $name=[IO.Path]::GetRelativePath($pwd.Path,$file.FullName).Replace('\','/')
  if($name -match '(^|/)(\.env|Workspace)|\.(db.*|key|pem|pfx|exe|msi|log)$' -or $file.LinkType){throw "Unexpected source item $name"}
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$name)|Out-Null
 }
}finally{$zip.Dispose();$stream.Dispose()}
Get-ChildItem -LiteralPath $out -File | Where-Object Extension -In '.zip','.exe','.msi' | Sort-Object Name | ForEach-Object { (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower()+'  '+$_.Name } | Set-Content "$out/SHA256SUMS.txt" -Encoding ascii




