<#
Builds an installable Android APK on this computer (no Expo account needed).

  npm run apk              live app, talks to https://restaurant.starpay.dk
  npm run apk:test         test app "Restaurant DK Test", talks to the backend on this computer
  npm run apk -- -ApiUrl https://staging.example.dk

Needs Android Studio (SDK, NDK, CMake, bundled Java) and about 20 GB of free disk space. The first
build, and a switch between live and test, takes 15-20 minutes; after code changes a few minutes.
The native project is generated in a copy of the app (-WorkDir), never in this folder: android/ and
ios/ do not belong here.

The APK is signed with Expo's public debug key. That is fine for trying the app on your own phones,
not for Google Play or for customers: use EAS for those (see APK-GUIDE.md).
#>
param(
  [string]$ApiUrl = 'https://restaurant.starpay.dk',
  [switch]$Test,
  [string]$Abi = 'arm64-v8a,armeabi-v7a',
  [string]$OutDir,
  # C++ compilers at the same time. Each takes up to 0.5 GB, and one per processor core uses up the memory of
  # a computer with 16 GB. Raise it on a bigger one.
  [ValidateRange(1, 64)][int]$Jobs = 3,
  # Short on purpose: native builds break on long Windows paths.
  [string]$WorkDir
)
$ErrorActionPreference = 'Stop'
$app = Split-Path $PSScriptRoot -Parent
if (-not $WorkDir) { $WorkDir = Join-Path (Split-Path $app -Qualifier) '\rdk-apk' }
if (-not $OutDir) { $OutDir = Join-Path (Split-Path $app -Parent) 'apk' }
if ($Test) {
  if (-not $PSBoundParameters.ContainsKey('ApiUrl')) { $ApiUrl = 'http://localhost:4000' }
  if (-not $PSBoundParameters.ContainsKey('Abi')) { $Abi = 'arm64-v8a,armeabi-v7a,x86_64' }
}
if ($ApiUrl -notmatch '^https?://[^/]+$') { throw "-ApiUrl must be an address without a path, such as https://restaurant.starpay.dk (got '$ApiUrl')" }
if ($ApiUrl -like 'http://*' -and -not $Test) { throw 'Plain http is only for test builds: add -Test' }

function Invoke-Step([string]$Name, [scriptblock]$Run) {
  Write-Host "== $Name"
  & $Run
  if ($LASTEXITCODE -ne 0) { throw "$Name failed (exit code $LASTEXITCODE)" }
}

# Tools
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path $env:ANDROID_HOME)) { throw 'The Android SDK was not found. Install Android Studio and open it once.' }
if (-not $env:JAVA_HOME -or -not (Test-Path $env:JAVA_HOME)) {
  $env:JAVA_HOME = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr'
  if (-not (Test-Path $env:JAVA_HOME)) { throw 'Java was not found. Install Android Studio, or set JAVA_HOME.' }
}
if (-not (Test-Path (Join-Path $app 'node_modules'))) { throw 'Run npm ci first.' }

# A copy to build in. The marker keeps a wrong -WorkDir from being overwritten.
$marker = Join-Path $WorkDir '.rdk-apk'
if ((Test-Path $WorkDir) -and -not (Test-Path $marker)) { throw "$WorkDir exists and was not made by this script. Choose another -WorkDir." }
New-Item -ItemType Directory -Force $WorkDir | Out-Null
Set-Content $marker 'Made by mobile-app/scripts/build-apk.ps1; safe to delete.'
Write-Host "== Copying the app to $WorkDir"
foreach ($dir in 'src', 'assets') {
  robocopy (Join-Path $app $dir) (Join-Path $WorkDir $dir) /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "Copying $dir failed ($LASTEXITCODE)" }
}
# Not /MIR: compiled native code is kept inside node_modules and makes the next build fast.
robocopy (Join-Path $app 'node_modules') (Join-Path $WorkDir 'node_modules') /E /MT:16 /XD .cache /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying node_modules failed ($LASTEXITCODE)" }
Copy-Item (Join-Path $app '*.json') $WorkDir -Force

# UTF-8 without a byte order mark, which JSON readers refuse.
$utf8 = New-Object System.Text.UTF8Encoding $false
$name = 'restaurant-dk'
if ($Test) {
  # Its own name and id, so it can be installed next to the live app.
  $name = 'restaurant-dk-test'
  $file = Join-Path $WorkDir 'app.json'
  $json = [IO.File]::ReadAllText($file)
  $json = $json.Replace('"name": "Restaurant DK"', '"name": "Restaurant DK Test"').Replace('"package": "dk.starpay.restaurant"', '"package": "dk.starpay.restaurant.test"')
  if ($json -notmatch 'dk\.starpay\.restaurant\.test') { throw 'app.json has another package name; update this script.' }
  [IO.File]::WriteAllText($file, $json, $utf8)
}

$env:EXPO_PUBLIC_API_URL = $ApiUrl
$env:EXPO_PUBLIC_DESIGN_PREVIEW = ''
$env:NODE_ENV = 'production'
$env:CI = '1'
Push-Location $WorkDir
try {
  $android = Join-Path $WorkDir 'android'
  # Same app settings, packages, images and server as last time: keep the native project, only the code is built again.
  $inputs = @('app.json', 'package-lock.json' | ForEach-Object { Join-Path $WorkDir $_ }) + @(Get-ChildItem (Join-Path $WorkDir 'assets') -Recurse -File | ForEach-Object FullName)
  $key = (@($ApiUrl, "jobs $Jobs") + @($inputs | ForEach-Object { (Get-FileHash $_).Hash })) -join ' '
  $keyFile = Join-Path $android '.rdk-key'
  $fresh = -not ((Test-Path $keyFile) -and ([IO.File]::ReadAllText($keyFile) -eq $key))
  if ($fresh) {
    Invoke-Step 'Generating the Android project' { cmd /c 'npx expo prebuild --platform android --clean --no-install 2>&1' }

    $manifest = Join-Path $android 'app\src\main\AndroidManifest.xml'
    if ($ApiUrl -like 'http://*') {
      [IO.File]::WriteAllText($manifest, ([IO.File]::ReadAllText($manifest) -replace '<application ', '<application android:usesCleartextTraffic="true" '), $utf8)
    }
    # CMake 3.31's Ninja accepts long Windows paths; the default 3.22 stops with "Filename longer than 260 characters".
    if (Test-Path (Join-Path $env:ANDROID_HOME 'cmake\3.31.6')) {
      $gradle = Join-Path $android 'build.gradle'
      $cmake = @'

subprojects { p ->
  ['com.android.library', 'com.android.application'].each { id ->
    p.plugins.withId(id) {
      p.android.externalNativeBuild.cmake.version = '3.31.6'
      p.android.defaultConfig.externalNativeBuild.cmake.arguments '-DCMAKE_JOB_POOLS=native=JOBS', '-DCMAKE_JOB_POOL_COMPILE=native', '-DCMAKE_JOB_POOL_LINK=native'
    }
  }
}

apply plugin: "expo-root-project"
'@
      $cmake = $cmake.Replace('JOBS', "$Jobs")
      $text = [IO.File]::ReadAllText($gradle)
      if (-not $text.Contains('apply plugin: "expo-root-project"')) { throw 'android/build.gradle changed; update this script.' }
      [IO.File]::WriteAllText($gradle, $text.Replace('apply plugin: "expo-root-project"', $cmake), $utf8)
    } else {
      Write-Warning 'CMake 3.31.6 is not installed (Android Studio > SDK Manager > SDK Tools > CMake). Without it the build may stop on long paths.'
    }
    [IO.File]::WriteAllText($keyFile, $key, $utf8)
  }

  Set-Location $android
  Invoke-Step "Building the APK ($Abi)" {
    cmd /c ".\gradlew.bat assembleRelease --no-daemon --max-workers=1 -PreactNativeArchitectures=$Abi -x lintVitalRelease -x lintVitalAnalyzeRelease 2>&1"
  }
} finally { Pop-Location }

New-Item -ItemType Directory -Force $OutDir | Out-Null
$version = ([IO.File]::ReadAllText((Join-Path $app 'app.json')) | ConvertFrom-Json).expo.version
$built = Join-Path $WorkDir 'android\app\build\outputs\apk\release\app-release.apk'

# The server address is fixed inside the app: make sure an old bundle was not reused.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($built)
try {
  $memory = New-Object IO.MemoryStream
  $stream = $zip.GetEntry('assets/index.android.bundle').Open()
  $stream.CopyTo($memory)
  $stream.Dispose()
} finally { $zip.Dispose() }
if (-not [Text.Encoding]::GetEncoding(28591).GetString($memory.ToArray()).Contains($ApiUrl)) { throw "The built app does not contain $ApiUrl" }

$apk = Join-Path $OutDir "$name-$version.apk"
Copy-Item $built $apk -Force
Write-Host ("`nDone: {0} ({1:n0} MB), server: {2}" -f $apk, ((Get-Item $apk).Length / 1MB), $ApiUrl)
