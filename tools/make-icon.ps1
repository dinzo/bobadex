# Draws the Boba Diary app icon (kawaii boba cup) and exports PNGs.
Add-Type -AssemblyName System.Drawing

$S = 1024
$bmp = New-Object System.Drawing.Bitmap($S, $S)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

function C([int]$r, [int]$gr, [int]$b, [int]$a = 255) { [System.Drawing.Color]::FromArgb($a, $r, $gr, $b) }

function RoundedRectPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

# ---------- background: soft lavender -> cream gradient ----------
$bgRect = New-Object System.Drawing.Rectangle(0, 0, $S, $S)
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($bgRect, (C 236 219 252), (C 255 243 226), 115)
$g.FillRectangle($bg, $bgRect)

# faint floating pearls in the corners
$faint = New-Object System.Drawing.SolidBrush(C 255 255 255 90)
$g.FillEllipse($faint, 90, 120, 90, 90)
$g.FillEllipse($faint, 830, 220, 60, 60)
$g.FillEllipse($faint, 140, 800, 56, 56)
$g.FillEllipse($faint, 850, 780, 84, 84)

$outline = New-Object System.Drawing.Pen((C 74 53 38), 22)
$outline.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$outline.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$outline.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

# ---------- straw (behind the cup) ----------
$st = $g.Save()
$g.TranslateTransform(655, 240)
$g.RotateTransform(14)
$strawPath = RoundedRectPath -44 -160 88 300 40
$strawBrush = New-Object System.Drawing.SolidBrush(C 160 123 216)
$g.FillPath($strawBrush, $strawPath)
$g.DrawPath($outline, $strawPath)
$g.Restore($st)

# ---------- cup body (tapered, rounded bottom) ----------
$cup = New-Object System.Drawing.Drawing2D.GraphicsPath
$cup.AddLine(282, 300, 742, 300)
$cup.AddLine(742, 300, 706, 822)
$cup.AddBezier(706, 822, 703, 862, 672, 886, 632, 886)
$cup.AddLine(632, 886, 392, 886)
$cup.AddBezier(392, 886, 352, 886, 321, 862, 318, 822)
$cup.AddLine(318, 822, 282, 300)
$cup.CloseFigure()

# milk tea fill
$teaRect = New-Object System.Drawing.Rectangle(270, 290, 490, 610)
$tea = New-Object System.Drawing.Drawing2D.LinearGradientBrush($teaRect, (C 235 196 144), (C 209 156 96), 90)
$g.FillPath($tea, $cup)

# cream band up top
$clipState = $g.Save()
$g.SetClip($cup)
$cream = New-Object System.Drawing.SolidBrush(C 248 234 211)
$g.FillRectangle($cream, 260, 290, 520, 110)
# pearls at the bottom
$pearlBrush = New-Object System.Drawing.SolidBrush(C 58 36 25)
$glint = New-Object System.Drawing.SolidBrush(C 255 255 255 120)
$pearls = @(
  @(352, 776), @(436, 790), @(520, 776), @(604, 790), @(672, 772),
  @(394, 706), @(478, 716), @(562, 706), @(634, 712)
)
foreach ($p in $pearls) {
  $g.FillEllipse($pearlBrush, [single]($p[0] - 38), [single]($p[1] - 38), 76, 76)
  $g.FillEllipse($glint, [single]($p[0] - 22), [single]($p[1] - 26), 22, 22)
}
$g.Restore($clipState)

# ---------- face ----------
$ink = New-Object System.Drawing.SolidBrush(C 61 42 30)
$white = New-Object System.Drawing.SolidBrush(C 255 255 255)
# eyes
$g.FillEllipse($ink, 408, 480, 52, 74)
$g.FillEllipse($ink, 564, 480, 52, 74)
$g.FillEllipse($white, 418, 492, 20, 20)
$g.FillEllipse($white, 574, 492, 20, 20)
# smile
$mouth = New-Object System.Drawing.Pen((C 61 42 30), 20)
$mouth.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$mouth.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawArc($mouth, 462, 520, 100, 70, 25, 130)
# blush
$blushBrush = New-Object System.Drawing.SolidBrush(C 242 168 188 200)
$g.FillEllipse($blushBrush, 338, 560, 62, 38)
$g.FillEllipse($blushBrush, 624, 560, 62, 38)

# ---------- outline + lid ----------
$g.DrawPath($outline, $cup)
$lid = RoundedRectPath 252 264 520 58 29
$lidBrush = New-Object System.Drawing.SolidBrush(C 255 243 223)
$g.FillPath($lidBrush, $lid)
$g.DrawPath($outline, $lid)

# ---------- export ----------
$outDir = Join-Path $PSScriptRoot '..\icons'
New-Item -ItemType Directory -Force $outDir | Out-Null

function SaveScaled([int]$size, [string]$name) {
  $small = New-Object System.Drawing.Bitmap($size, $size)
  $sg = [System.Drawing.Graphics]::FromImage($small)
  $sg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $sg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $sg.DrawImage($bmp, 0, 0, $size, $size)
  $sg.Dispose()
  $small.Save((Join-Path $outDir $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $small.Dispose()
}

$bmp.Save((Join-Path $outDir 'icon-1024.png'), [System.Drawing.Imaging.ImageFormat]::Png)
SaveScaled 512 'icon-512.png'
SaveScaled 192 'icon-192.png'
SaveScaled 180 'apple-touch-icon.png'

$g.Dispose(); $bmp.Dispose()
Write-Output "icons written to $outDir"
