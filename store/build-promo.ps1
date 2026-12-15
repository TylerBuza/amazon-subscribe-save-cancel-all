# Render the search tile at 3x, then downsample the type and illustration together.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$width = 440
$height = 280
$art = [Drawing.Bitmap]::new($width * 3, $height * 3)
$g = [Drawing.Graphics]::FromImage($art)

function Color([string]$hex) { [Drawing.ColorTranslator]::FromHtml($hex) }

function Face([string]$color, [float[]]$corners) {
  $points = for ($i = 0; $i -lt $corners.Length; $i += 2) {
    [Drawing.PointF]::new($corners[$i], $corners[$i+1])
  }
  $brush = [Drawing.SolidBrush]::new((Color $color))
  try { $g.FillPolygon($brush, [Drawing.PointF[]]$points) } finally { $brush.Dispose() }
}

function Oval([string]$color, [float]$x, [float]$y, [float]$w, [float]$h) {
  $brush = [Drawing.SolidBrush]::new((Color $color))
  try { $g.FillEllipse($brush, $x, $y, $w, $h) } finally { $brush.Dispose() }
}

function Type-Line([string]$text, [float]$x, [float]$y, [string]$family, [float]$size, [string]$color) {
  $font = [Drawing.Font]::new($family, $size, [Drawing.FontStyle]::Regular, [Drawing.GraphicsUnit]::Pixel)
  $brush = [Drawing.SolidBrush]::new((Color $color))
  try {
    $g.DrawString($text, $font, $brush, [Drawing.PointF]::new($x,$y), [Drawing.StringFormat]::GenericTypographic)
  } finally { $font.Dispose(); $brush.Dispose() }
}

try {
  $g.ScaleTransform(3, 3)
  $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear((Color '#FFFCF7'))

  # An offset pool of warm light grounds the parcel without a dark icon frame.
  Oval '#FFF1D6' 246 34 233 211
  Oval '#FDE8BC' 263 53 198 178
  Oval '#ECD5A6' 285 201 129 12

  # Folded carton, its sealing tape and a paper shipping label. The repeating
  # diagonal on each plane keeps the tape, label and barcode in perspective.
  Face '#D9781D' @(267,96, 342,119, 342,210, 267,183)
  Face '#ECA443' @(342,119, 417,84, 417,174, 342,210)
  Face '#FFC469' @(267,96, 340,62, 417,84, 342,119)
  Face '#FFE0A0' @(293,84, 313,75, 390,97, 370,106)
  Face '#F8C676' @(370,106, 390,97, 390,123, 385,123, 381,128, 377,127, 370,132)
  Face '#FFEDC5' @(267,96, 342,118, 417,84, 342,121)
  Face '#FFF6DD' @(275,129, 306,139, 306,162, 275,152)
  foreach ($bar in @(0,3,6,10,12,16,20)) {
    $x = 280 + $bar
    $y = 135 + $bar * .32
    Face '#78502B' @($x,$y, ($x+1.4),($y+.45), ($x+1.4),($y+10.45), $x,($y+10))
  }

  # The minus is the cancel mark from the extension icon, redrawn large
  # enough to read even in the compact search-results layout.
  Oval '#FFF1D6' 369 152 56 56
  Oval '#B93C26' 373 156 48 48
  Face '#FFFFFF' @(384,177, 410,177, 410,183, 384,183)

  Type-Line 'SUBSCRIBE & SAVE' 22 31 'Segoe UI Semibold' 14 '#845020'
  Type-Line 'Keep some.' 20 78 'Segoe UI Black' 35 '#24231E'
  Type-Line 'Cancel the rest.' 20 122 'Segoe UI Black' 30 '#24231E'

  $rule = [Drawing.Pen]::new((Color '#E3D9C9'), 1)
  try { $g.DrawLine($rule, 22, 218, 226, 218) } finally { $rule.Dispose() }

  # Bell and clapper, drawn as shapes so the image doesn't depend on emoji fonts.
  $bell = [Drawing.Drawing2D.GraphicsPath]::new()
  $stroke = [Drawing.Pen]::new((Color '#875323'), 1.8)
  try {
    $stroke.LineJoin = [Drawing.Drawing2D.LineJoin]::Round
    $bell.AddBezier(24,248, 29,245, 24,236, 31,236)
    $bell.AddBezier(31,236, 38,236, 33,245, 38,248)
    $bell.CloseFigure()
    $g.DrawPath($stroke,$bell)
    $g.DrawArc($stroke,29,248,4,4,0,180)
  } finally { $bell.Dispose(); $stroke.Dispose() }
  Type-Line 'Delivery reminders' 46 231 'Segoe UI Semibold' 17 '#544A3F'

  $tile = [Drawing.Bitmap]::new($width, $height, [Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $output = [Drawing.Graphics]::FromImage($tile)
  try {
    $output.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $output.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
    $output.DrawImage($art, 0, 0, $width, $height)
    $tile.Save((Join-Path $PSScriptRoot 'promo-small.png'), [Drawing.Imaging.ImageFormat]::Png)
  } finally { $output.Dispose(); $tile.Dispose() }
} finally { $g.Dispose(); $art.Dispose() }
