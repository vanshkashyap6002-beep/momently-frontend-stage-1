param([switch]$Razorpay,[switch]$Live,[switch]$PrivateTrial)
if ($PrivateTrial -and !$Live) { throw 'Private checkout requires -Live.' }
if ($Live -and $Razorpay) { throw 'Choose one checkout mode.' }
$env:CHERMO_V2_LIVE = 'disabled'
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$settings = Join-Path $env:LOCALAPPDATA 'ChermoV2\supabase.xml'
$env:CHERMO_V2_MODE = 'supabase'
$env:V2_PORT = '3013'
if (Test-Path -LiteralPath $settings) {
    $config = Import-Clixml -LiteralPath $settings
    Write-Host "Saved V2 project $($config.Url)"
    if ((Read-Host 'Use saved keys? [Y/n]') -eq 'n') { $config = $null }
} else { $config = $null }
if (!$config) {
    $url = 'https://kmluxpbipptchcegzidn.supabase.co'
    Write-Host "Using approved existing project $url"
    if ($url -cnotmatch '^https://[a-z0-9]{20}\.supabase\.co$') { throw 'Check your Supabase project URL.' }
    $publicKey = $null
    if (Test-Path -LiteralPath '.env.local') {
        foreach ($line in Get-Content -LiteralPath '.env.local') {
            if ($line -cmatch '^V2_SUPABASE_PUBLISHABLE_KEY=(sb_publishable_[a-zA-Z0-9_-]+)$') { $publicKey = $Matches[1] }
        }
    }
    if (!$publicKey) { $publicKey = (Read-Host 'Publishable key (sb_publishable_...)').Trim() }
    $config = [PSCustomObject]@{
        Url = $url
        Public = $publicKey
        Secret = (Read-Host 'Server key (sb_secret_..., hidden)' -AsSecureString)
    }
}
if ($config.Url -cne 'https://kmluxpbipptchcegzidn.supabase.co') { throw 'Saved project mismatch. Run again and decline saved keys.' }
$env:V2_SUPABASE_URL = $config.Url
$env:V2_SUPABASE_PUBLISHABLE_KEY = $config.Public
Write-Host "Check Auth and set up private bucket chermo-v2 at $($config.Url)."
Write-Host 'V2 shares Auth with this project. Use test data. No changes to existing buckets or Auth settings.'
if ((Read-Host 'Continue? [y/N]') -ne 'y') { return }
try {
    if ($Live) {
        if ($PrivateTrial) {
            $env:V2_LOCKER_TRIAL = (Get-Content -Raw -LiteralPath '.local/locker-trial.txt').Trim()
            if ($env:V2_LOCKER_TRIAL -cnotmatch '^[a-f0-9]{64}$') { throw 'Invalid private test configuration.' }
            Write-Host 'Private INR 1 test for the selected Locker draft. New orders allowed for one hour from startup.'
        }
        Write-Host 'LIVE checkout: real charges, localhost-only gift links. No payment is made during startup.'
        $env:V2_RAZORPAY_LIVE_ID = (Read-Host 'Razorpay LIVE Key ID (rzp_live_...)').Trim()
        if ($env:V2_RAZORPAY_LIVE_ID -cnotmatch '^rzp_live_[a-zA-Z0-9]+$') { throw 'Use the matching live ID.' }
        $liveSecret = Read-Host 'Razorpay LIVE Key Secret (hidden, session only)' -AsSecureString
        $env:V2_RAZORPAY_LIVE_SECRET = [System.Net.NetworkCredential]::new('', $liveSecret).Password.Trim()
        if (!$env:V2_RAZORPAY_LIVE_SECRET) { throw 'Missing live secret.' }
        $env:CHERMO_V2_LIVE = 'enabled'
    }
    if ($Razorpay) {
        $env:V2_REQUIRE_RAZORPAY = '1'
        $env:RAZORPAY_TEST_ID = (Read-Host 'Razorpay TEST Key ID (rzp_test_...)').Trim()
        if ($env:RAZORPAY_TEST_ID -cnotmatch '^rzp_test_[a-zA-Z0-9]+$') { throw 'Use a Razorpay test ID only.' }
        $testSecret = Read-Host 'Razorpay TEST Key Secret (hidden, session only)' -AsSecureString
        $env:RAZORPAY_TEST_SECRET = [System.Net.NetworkCredential]::new('', $testSecret).Password.Trim()
        if (!$env:RAZORPAY_TEST_SECRET) { throw 'Missing Razorpay test secret.' }
    }
    $env:V2_SUPABASE_SECRET_KEY = [System.Net.NetworkCredential]::new('', $config.Secret).Password
    node check-cloud.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Cloud checks failed. V2 local mode is unchanged.' }
    if ((Read-Host 'Save Supabase keys for this Windows user outside the repo? [y/N]') -eq 'y') {
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $settings) | Out-Null
        $config | Export-Clixml -LiteralPath $settings
    }
    node --env-file-if-exists=.env.local server.mjs
} finally {
    Remove-Item Env:V2_LOCKER_TRIAL -ErrorAction SilentlyContinue
    Remove-Item Env:CHERMO_V2_LIVE,Env:V2_RAZORPAY_LIVE_ID,Env:V2_RAZORPAY_LIVE_SECRET -ErrorAction SilentlyContinue
    if ($Razorpay) {
        Remove-Item Env:RAZORPAY_TEST_ID,Env:RAZORPAY_TEST_SECRET,Env:V2_REQUIRE_RAZORPAY -ErrorAction SilentlyContinue
    }
    Remove-Item Env:V2_SUPABASE_SECRET_KEY -ErrorAction SilentlyContinue
}
