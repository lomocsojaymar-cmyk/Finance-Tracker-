$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Invoke-Checked($exe) { & $exe @args
 if($LASTEXITCODE -ne 0){throw "Failed $exe"} }
$bt=(Get-ChildItem sdk -Recurse -Filter aapt2.exe | Select-Object -First 1).DirectoryName
$jar=(Get-ChildItem sdk -Recurse -Filter android.jar | Select-Object -First 1).FullName
if(!$jar -or !$bt){throw 'Extract API 35 and Windows build tools 35 into sdk first'}
$env:JAVA_HOME=Split-Path (Split-Path (Get-Command javac.exe).Source)
New-Item -ItemType Directory -Force out,out/classes,private | Out-Null
Invoke-Checked "$bt\aapt2.exe" compile --dir res -o out/res.zip
Invoke-Checked "$bt\aapt2.exe" link -I $jar --manifest AndroidManifest.xml -A assets -o out/app.zip out/res.zip
Invoke-Checked javac.exe -encoding UTF-8 --release 8 -classpath $jar -d out/classes src/Main.java src/Reminder.java src/Backup.java
Invoke-Checked jar.exe cf out/classes.jar -C out/classes ph
Invoke-Checked java.exe -cp "$bt\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 28 --lib $jar --output out out/classes.jar
Invoke-Checked jar.exe uf out/app.zip -C out classes.dex
Invoke-Checked "$bt\zipalign.exe" -f 4 out/app.zip out/aligned.apk
if(!(Test-Path private/release.p12)){
 $bytes=New-Object byte[] 32
 [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
 [IO.File]::WriteAllText("$PSScriptRoot\private\password.txt",[Convert]::ToBase64String($bytes))
 Invoke-Checked keytool.exe -genkeypair -alias moneytrack -keystore private/release.p12 -storetype PKCS12 "-storepass:file" private/password.txt -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=MoneyTrack"
}
Invoke-Checked java.exe -jar "$bt\lib\apksigner.jar" sign --ks private/release.p12 --ks-pass file:private/password.txt --out MoneyTrack.apk out/aligned.apk
Invoke-Checked java.exe -jar "$bt\lib\apksigner.jar" verify --verbose --print-certs MoneyTrack.apk
Get-FileHash MoneyTrack.apk


