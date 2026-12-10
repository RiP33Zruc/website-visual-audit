param([string]$Destination = (Join-Path $env:USERPROFILE '.agents/skills/website-visual-audit'), [switch]$Update)
$ErrorActionPreference = 'Stop'
$toolRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sourceSkill = Join-Path $toolRoot 'skills/website-visual-audit'
if (-not (Test-Path -LiteralPath (Join-Path $sourceSkill 'SKILL.md'))) { throw 'Skill source missing' }
if ((Test-Path -LiteralPath $Destination) -and -not $Update) { throw 'Skill already exists. Review local changes, then use -Update.' }
$resolvedDestination = [IO.Path]::GetFullPath($Destination)
$expectedParent = [IO.Path]::GetFullPath((Join-Path $env:USERPROFILE '.agents/skills'))
if (-not $resolvedDestination.StartsWith($expectedParent + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Install only within the user .agents/skills directory' }
New-Item -ItemType Directory -Force -Path $resolvedDestination | Out-Null
Get-ChildItem -LiteralPath $sourceSkill -Force | Copy-Item -Destination $resolvedDestination -Recurse -Force
$commit = (& git -C $toolRoot rev-parse HEAD).Trim()
@{ toolRoot=$toolRoot; commit=$commit; installedAt=[DateTime]::UtcNow.ToString('o'); source='RiP33Zruc/website-visual-audit'; version=(Get-Content -LiteralPath (Join-Path $toolRoot 'package.json') -Raw | ConvertFrom-Json).version } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $resolvedDestination 'installation.json') -Encoding utf8
Write-Output "Installed $resolvedDestination from $toolRoot"
