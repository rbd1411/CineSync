$ErrorActionPreference = 'Stop'
$path = Join-Path $PSScriptRoot '.env'
if (Test-Path -LiteralPath $path) {
    Write-Host 'Using your existing .env file.'
    return
}
function New-DemoSecret {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-', '')
}
@("POSTGRES_PASSWORD=$(New-DemoSecret)", "APP_JWT_SECRET=$(New-DemoSecret)") | Set-Content -Path $path -Encoding ascii
Write-Host 'Generated local settings in .env. Keep the file private.'
