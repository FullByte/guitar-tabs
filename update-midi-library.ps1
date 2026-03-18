param(
    [string]$MidiDirectory = "midi",
    [string]$LibraryFile = "library.json",
    [string]$UnsupportedDirectory = "midi/unsupported"
)

$supportedExtensions = @(".gp", ".gp3", ".gp4", ".gp5", ".gpx", ".xml", ".cap")

function ConvertTo-TitleCase {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Value
    )

    $parts = ($Value -replace "\.[^.]+$", "" -replace "[_-]+", " " -replace "\s+", " ").Trim().Split(" ")
    $normalized = foreach ($part in $parts) {
        if ([string]::IsNullOrWhiteSpace($part)) {
            continue
        }

        if ($part.Length -eq 1) {
            $part.ToUpperInvariant()
            continue
        }

        $part.Substring(0, 1).ToUpperInvariant() + $part.Substring(1).ToLowerInvariant()
    }

    return ($normalized -join " ").Trim()
}

if (-not (Test-Path -LiteralPath $MidiDirectory)) {
    throw "Midi directory '$MidiDirectory' was not found."
}

if (-not (Test-Path -LiteralPath $UnsupportedDirectory)) {
    throw "Unsupported directory '$UnsupportedDirectory' was not found."
}

$existingEntriesByPath = @{}
if (Test-Path -LiteralPath $LibraryFile) {
    try {
        $existingJson = Get-Content -LiteralPath $LibraryFile -Raw | ConvertFrom-Json
        foreach ($entry in @($existingJson)) {
            if ($null -ne $entry.path -and -not [string]::IsNullOrWhiteSpace([string]$entry.path)) {
                $existingEntriesByPath[[string]$entry.path] = $entry
            }
        }
    }
    catch {
        Write-Warning "Could not parse existing library JSON. Rebuilding it from disk."
    }
}

$movedFiles = [System.Collections.Generic.List[string]]::new()
$allFiles = Get-ChildItem -LiteralPath $MidiDirectory -File

$unsupportedFiles = $allFiles |
    Where-Object {
        $_.Name -ne [System.IO.Path]::GetFileName($LibraryFile) -and
        $supportedExtensions -notcontains $_.Extension.ToLowerInvariant()
    } |
    Sort-Object Name

foreach ($file in $unsupportedFiles) {
    $destination = Join-Path $UnsupportedDirectory $file.Name
    if (Test-Path -LiteralPath $destination) {
        Write-Warning "Skipping move for '$($file.Name)' because '$destination' already exists."
        continue
    }

    Move-Item -LiteralPath $file.FullName -Destination $destination
    $movedFiles.Add($file.Name) | Out-Null
}

$allFiles = Get-ChildItem -LiteralPath $MidiDirectory -File

$files = $allFiles |
    Where-Object { $supportedExtensions -contains $_.Extension.ToLowerInvariant() } |
    Sort-Object Name

$libraryEntries = foreach ($file in $files) {
    $relativePath = "$MidiDirectory/$($file.Name)" -replace "\\", "/"
    $existingEntry = $existingEntriesByPath[$relativePath]

    [PSCustomObject]@{
        path = $relativePath
        label = if ($null -ne $existingEntry -and -not [string]::IsNullOrWhiteSpace([string]$existingEntry.label)) {
            [string]$existingEntry.label
        }
        else {
            ConvertTo-TitleCase -Value $file.BaseName
        }
        type = $file.Extension.TrimStart(".").ToLowerInvariant()
    }
}

$libraryEntries | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $LibraryFile -Encoding utf8

Write-Host "Updated $LibraryFile with $($libraryEntries.Count) file(s)."
if ($movedFiles.Count -gt 0) {
    Write-Host "Moved unsupported file(s) to $UnsupportedDirectory : $($movedFiles -join ', ')"
}
