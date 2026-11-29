# Build the same allowlisted artifact as CI without staging or pushing files.
# Only the GitHub Actions release workflow publishes to Pages.
param([string]$OutputDirectory = 'dist')

$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js 22 or later is required.'
  }
  node scripts/check.cjs
  if ($LASTEXITCODE -ne 0) { throw 'Release checks failed.' }
  node scripts/release.cjs --build $OutputDirectory
  if ($LASTEXITCODE -ne 0) { throw 'Artifact build failed.' }
  Write-Host "Release artifact built in $OutputDirectory. Open a pull request to run browser verification and publish after merge."
} finally {
  Pop-Location
}
