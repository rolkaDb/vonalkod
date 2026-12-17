<#
.SYNOPSIS
  Play-re feltölthető, a feltöltési kulccsal aláírt AAB helyi buildje.

.DESCRIPTION
  1. bekéri a keystore jelszavát (nem kerül fájlba, csak erre a futásra él),
  2. újragenerálja az android/ mappát (expo prebuild; a plugins/withUploadSigning.js
     illeszti be az aláírást),
  3. lefuttatja a Gradle bundleRelease-t,
  4. ellenőrzi az aláírást, és kiírja az ujjlenyomatot, amit az EAS-ben
     (npx eas-cli credentials) látott SHA-1-gyel össze kell vetni,
  5. az AAB-t a D:\Android\letoltes mappába másolja.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\play-aab.ps1 -Keystore D:\kulcsok\mentes.jks -Alias abc123

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\play-aab.ps1 -Keystore D:\kulcsok\koltsegveto.jks -Alias abc123 -VersionCode 4
#>
param(
  [Parameter(Mandatory = $true)][string]$Keystore,
  [Parameter(Mandatory = $true)][string]$Alias,
  [int]$VersionCode = 0,
  [string]$Kimenet = 'D:\Android\letoltes'
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

function Get-PlainText([Security.SecureString]$s) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

if (-not (Test-Path $Keystore)) { throw "Nincs ilyen keystore: $Keystore" }
$Keystore = (Resolve-Path $Keystore).Path

# --- Alkalmazás adatai -------------------------------------------------------
$app = (Get-Content app.json -Raw -Encoding UTF8 | ConvertFrom-Json).expo
$eas = Get-Content eas.json -Raw -Encoding UTF8 | ConvertFrom-Json
$csomag = $app.android.package
$nev = $csomag.Split('.')[-1]

if ($VersionCode -le 0) {
  if ($eas.cli.appVersionSource -eq 'remote') {
    throw "Ennél az appnál a verziószámot az EAS tartja nyilván: add meg a -VersionCode értéket (nagyobbat, mint amit a Play Console-ba eddig feltöltöttél)."
  }
  $VersionCode = [int]$app.android.versionCode
  if ($VersionCode -le 0) { throw 'Az app.json-ban nincs android.versionCode.' }
}

# --- Környezet ----------------------------------------------------------------
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = 'D:\Android\jdk-17' }
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = 'D:\Android\Sdk' }
if (-not $env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME = 'D:\Android\gradle-home' }
$env:NODE_ENV = 'production'

# Az EAS production profil env-változói (pl. a fordítószolgáltatás címe) itt is kellenek.
foreach ($profil in @($eas.build.base, $eas.build.production)) {
  if ($profil -and $profil.env) {
    foreach ($p in $profil.env.PSObject.Properties) { Set-Item -Path "env:$($p.Name)" -Value $p.Value }
  }
}

$env:UPLOAD_STORE_FILE = $Keystore
$env:UPLOAD_KEY_ALIAS = $Alias
$env:ANDROID_VERSION_CODE = "$VersionCode"
if (-not $env:UPLOAD_STORE_PASSWORD) {
  $env:UPLOAD_STORE_PASSWORD = Get-PlainText (Read-Host 'Keystore jelszó' -AsSecureString)
}
if (-not $env:UPLOAD_KEY_PASSWORD) {
  $kulcsJelszo = Get-PlainText (Read-Host 'Kulcs jelszó (Enter = ugyanaz)' -AsSecureString)
  if ($kulcsJelszo) { $env:UPLOAD_KEY_PASSWORD = $kulcsJelszo } else { $env:UPLOAD_KEY_PASSWORD = $env:UPLOAD_STORE_PASSWORD }
}

$packageBackup = Get-Content package.json -Raw -Encoding UTF8
try {
  Write-Host "`n== $csomag, versionCode $VersionCode" -ForegroundColor Cyan

  # --- 1. android/ újragenerálása --------------------------------------------
  & npx expo prebuild --platform android --no-install
  if ($LASTEXITCODE -ne 0) { throw 'Az expo prebuild nem sikerült.' }

  # A prebuild átírja a package.json scriptjeit -- visszaállítjuk.
  [IO.File]::WriteAllText((Join-Path $repo 'package.json'), $packageBackup, (New-Object Text.UTF8Encoding($false)))

  if (-not (Select-String -Path android\app\build.gradle -Pattern 'UPLOAD_STORE_FILE' -Quiet)) {
    throw 'A build.gradle-ben nincs benne az aláírás (plugins/withUploadSigning.js nem futott?).'
  }

  # --- 2. Build -----------------------------------------------------------------
  Push-Location android
  try {
    & .\gradlew.bat bundleRelease --no-daemon '-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1g'
    if ($LASTEXITCODE -ne 0) { throw 'A Gradle build nem sikerült.' }
  } finally { Pop-Location }

  $aab = Join-Path $repo 'android\app\build\outputs\bundle\release\app-release.aab'
  if (-not (Test-Path $aab)) { throw "Nem készült AAB: $aab" }

  # --- 3. Aláírás ellenőrzése -------------------------------------------------
  $cert = & "$env:JAVA_HOME\bin\keytool.exe" -printcert -jarfile $aab 2>&1 | Out-String
  if ($cert -match 'Android Debug') { throw 'Az AAB a debug kulccsal van aláírva -- így a Play elutasítaná.' }
  $sha1 = ([regex]::Match($cert, 'SHA1:\s*([0-9A-F:]+)')).Groups[1].Value
  $sha256 = ([regex]::Match($cert, 'SHA256:\s*([0-9A-F:]+)')).Groups[1].Value
  if (-not $sha1) { throw "Nem sikerült kiolvasni az aláírást:`n$cert" }

  # --- 4. Másolás ---------------------------------------------------------------
  New-Item -ItemType Directory -Force $Kimenet | Out-Null
  $cel = Join-Path $Kimenet "$nev-$VersionCode.aab"
  Copy-Item $aab $cel -Force

  Write-Host "`nKész: $cel ($([math]::Round((Get-Item $cel).Length / 1MB, 1)) MB)" -ForegroundColor Green
  Write-Host "Aláírás SHA-1:   $sha1"
  Write-Host "Aláírás SHA-256: $sha256"
  Write-Host 'Vesd össze az SHA-1-et azzal, amit az "npx eas-cli credentials -p android" mutat.'
}
finally {
  # A jelszavak csak erre a futásra éltek.
  Remove-Item env:UPLOAD_STORE_PASSWORD, env:UPLOAD_KEY_PASSWORD -ErrorAction SilentlyContinue
  if ((Get-Content package.json -Raw -Encoding UTF8) -ne $packageBackup) {
    [IO.File]::WriteAllText((Join-Path $repo 'package.json'), $packageBackup, (New-Object Text.UTF8Encoding($false)))
  }
}
