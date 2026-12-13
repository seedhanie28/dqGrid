$ErrorActionPreference = 'Stop'
$jsDir = Split-Path $PSScriptRoot -Parent
$pyDir = Join-Path $jsDir 'python'
$pyDist = Join-Path $jsDir '.tmp-python-dist'
$pyVersion = '2026.12.12.2'
$composerTag = '2026.12.12'

function Run($command, [string[]]$arguments) {
  & $command @arguments
  if ($LASTEXITCODE -ne 0) { throw "$command gagal." }
}

Set-Location $jsDir
Run npm @('run', 'build')
Run npm @('test')
Run npm @('publish', '--access', 'public', '--tag', 'latest')

Set-Location $pyDir
Run python @('-m', 'build', '--no-isolation', '--outdir', $pyDist, '.')
$artifacts = @(Get-ChildItem $pyDist -File | Where-Object { $_.Name -match [regex]::Escape($pyVersion) })
if ($artifacts.Count -eq 0) { throw "Artefak Python $pyVersion tidak ditemukan." }
Run python (@('-m', 'twine', 'check') + $artifacts.FullName)
Run python (@('-m', 'twine', 'upload') + $artifacts.FullName)

Set-Location $jsDir
if (git tag --list $composerTag) { throw "Tag Composer $composerTag sudah ada; hentikan untuk mencegah overwrite." }
Run git @('push', 'origin', 'main')
Run git @('tag', '-a', $composerTag, '-m', "Release $composerTag")
Run git @('push', 'origin', $composerTag)

Write-Host "Publish selesai: npm beta.2, PyPI $pyVersion, Composer $composerTag"
