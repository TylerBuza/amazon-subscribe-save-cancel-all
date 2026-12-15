$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot

node (Join-Path $PSScriptRoot 'build-gallery.cjs')
if ($LASTEXITCODE -ne 0) { throw 'Store gallery render failed' }
& (Join-Path $PSScriptRoot 'build-promo.ps1')

$icon = [Drawing.Image]::FromFile((Join-Path $root 'icons\icon128.png'))
$storeIcon = New-Object Drawing.Bitmap(128, 128)
$g = [Drawing.Graphics]::FromImage($storeIcon)
try {
  $g.Clear([Drawing.Color]::Transparent)
  $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($icon, 16, 16, 96, 96)
  $storeIcon.Save((Join-Path $PSScriptRoot 'icon128.png'), [Drawing.Imaging.ImageFormat]::Png)
} finally {
  $g.Dispose()
  $storeIcon.Dispose()
  $icon.Dispose()
}
Write-Output 'Created five 1280x800 screenshots, a 440x280 promo image, and a 128x128 store icon.'
