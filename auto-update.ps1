$ErrorActionPreference = 'Stop'

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

    $pkgPath = Join-Path $PSScriptRoot 'package.json'
    if (-not (Test-Path $pkgPath)) {
        Write-Host '[!] package.json ne naiden, propusk proverki obnovlenii.'
        exit 0
    }

    $localVer = (Get-Content -LiteralPath $pkgPath -Raw | ConvertFrom-Json).version
    $rel = Invoke-RestMethod -Uri 'https://api.github.com/repos/Iniretur/VideoTurtle/releases/latest' -TimeoutSec 6 -Headers @{ 'User-Agent' = 'VideoTurtle-Updater' }

    if (-not $rel -or -not $rel.tag_name) {
        Write-Host ('[OK] Versiya v' + $localVer + ' (relizy ne naideny).')
        exit 0
    }

    $remoteVer = $rel.tag_name.TrimStart('v')
    if ([version]$remoteVer -gt [version]$localVer) {
        $asset = $rel.assets | Where-Object { $_.name -like 'VideoTurtle-*.zip' } | Select-Object -First 1
        if ($asset) {
            Write-Host ('[!] Naidena novaya versiya v' + $remoteVer + ' (tekushchaya v' + $localVer + '). Skachivaem...')
            $tmpZip = Join-Path $env:TEMP ('videoturtle-' + $remoteVer + '.zip')
            Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $tmpZip -UseBasicParsing
            Expand-Archive -LiteralPath $tmpZip -DestinationPath $PSScriptRoot -Force
            Remove-Item -LiteralPath $tmpZip -Force -ErrorAction SilentlyContinue
            Write-Host ('[OK] Obnovleno do v' + $remoteVer + '! Vashi nastroiki v %USERPROFILE%\.videoturtle sohraneny.')
        }
    } else {
        Write-Host ('[OK] Ustanovlena poslednyaya versiya v' + $localVer)
    }
} catch {
    Write-Host ('[!] Ne udalos proverit obnovleniya (' + $_.Exception.Message + '). Prodolzhaem zapusk...')
}

exit 0
