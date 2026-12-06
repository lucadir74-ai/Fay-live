# Logo "Fay Live assistenza": otturatore come faylive.ico + bollino fucsia con chiave inglese bianca
param([string]$Out = "$PSScriptRoot\logo")
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force $Out | Out-Null
$N = 512; $C = 256.0; $RE = 232.0; $RI = 60.0
$grigio = [System.Drawing.Color]::FromArgb(0x81,0x82,0x86)
$fucsia = [System.Drawing.Color]::FromArgb(0xEB,0x00,0x89)
$nero   = [System.Drawing.Color]::Black
$bianco = [System.Drawing.Color]::White

$bm = New-Object System.Drawing.Bitmap $N, $N
$g = [System.Drawing.Graphics]::FromImage($bm)
$g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'
$g.Clear([System.Drawing.Color]::Transparent)

function Get-Punto($ang, $rad) { [System.Drawing.PointF]::new($C + $rad * [Math]::Cos($ang), $C + $rad * [Math]::Sin($ang)) }
$t = [Math]::Sqrt($RE * $RE - $RI * $RI)
$colori = @($nero, $fucsia, $grigio, $grigio, $grigio, $grigio)
$base = -210 * [Math]::PI / 180          # prima lamella (nera) in alto a sinistra, poi la fucsia in alto a destra
$P = New-Object 'System.Collections.Generic.List[System.Drawing.PointF]'
$Q = New-Object 'System.Collections.Generic.List[System.Drawing.PointF]'
for ($i = 0; $i -lt 6; $i++) {
  $a = $base + $i * [Math]::PI / 3
  $pt = Get-Punto $a $RI
  $Q.Add([System.Drawing.PointF]::new($pt.X - $t * [Math]::Sin($a), $pt.Y + $t * [Math]::Cos($a)))
  $P.Add($pt)
}
# bordo curvo di una lamella: due punti di controllo spostati di lato (come le lamelle vere)
$CURVA = 0.12
function Get-Controlli($da, $a) {
  $dx = $a.X - $da.X; $dy = $a.Y - $da.Y; $L = [Math]::Sqrt($dx * $dx + $dy * $dy)
  $nx = $dy / $L * $CURVA * $L; $ny = -$dx / $L * $CURVA * $L
  @([System.Drawing.PointF]::new($da.X + $dx * 0.33 + $nx, $da.Y + $dy * 0.33 + $ny),
    [System.Drawing.PointF]::new($da.X + $dx * 0.66 + $nx, $da.Y + $dy * 0.66 + $ny))
}
# sfondo grigio (il centro chiuso) e le lamelle
$g.FillEllipse((New-Object System.Drawing.SolidBrush $grigio), $C - $RE, $C - $RE, 2 * $RE, 2 * $RE)
for ($i = 0; $i -lt 6; $i++) {
  $j = ($i + 1) % 6
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $k = Get-Controlli $P[$i] $Q[$i]; $gp.AddBezier($P[$i], $k[0], $k[1], $Q[$i])
  $a1 = [Math]::Atan2($Q[$i].Y - $C, $Q[$i].X - $C) * 180 / [Math]::PI
  $a2 = [Math]::Atan2($Q[$j].Y - $C, $Q[$j].X - $C) * 180 / [Math]::PI
  $sweep = ($a2 - $a1 + 360) % 360
  $gp.AddArc($C - $RE, $C - $RE, 2 * $RE, 2 * $RE, [single]$a1, [single]$sweep)
  $k = Get-Controlli $P[$j] $Q[$j]; $gp.AddBezier($Q[$j], $k[1], $k[0], $P[$j])
  $gp.CloseFigure()
  $g.FillPath((New-Object System.Drawing.SolidBrush $colori[$i]), $gp)
}
# le fessure bianche fra le lamelle
$penna = New-Object System.Drawing.Pen $bianco, 13
for ($i = 0; $i -lt 6; $i++) {
  $j = ($i + 5) % 6       # la fessura parte dall'interno della lamella precedente
  $a = $base + $i * [Math]::PI / 3
  $dentro = [System.Drawing.PointF]::new($P[$i].X + 0.58 * $RI * [Math]::Sin($a), $P[$i].Y - 0.58 * $RI * [Math]::Cos($a))
  $g.DrawLine($penna, $dentro, $P[$i]); $k = Get-Controlli $P[$i] $Q[$i]; $g.DrawBezier($penna, $P[$i], $k[0], $k[1], $Q[$i])
}
# bollino con la chiave inglese (al posto del pallino verde)
$B = 372.0; $rb = 118.0
$g.FillEllipse((New-Object System.Drawing.SolidBrush $bianco), $B - $rb - 14, $B - $rb - 14, 2 * ($rb + 14), 2 * ($rb + 14))
$g.FillEllipse((New-Object System.Drawing.SolidBrush $fucsia), $B - $rb, $B - $rb, 2 * $rb, 2 * $rb)
$st = $g.Save()
$g.TranslateTransform($B, $B); $g.RotateTransform(-45)
$pb = New-Object System.Drawing.SolidBrush $bianco
$manico = New-Object System.Drawing.Pen $bianco, 34
$manico.StartCap = 'Round'; $manico.EndCap = 'Round'
$g.DrawLine($manico, -78, 0, 30, 0)                # manico
$g.FillEllipse($pb, 6, -44, 88, 88)                # testa (centro a x=50)
$pf = New-Object System.Drawing.SolidBrush $fucsia
$g.FillRectangle($pf, 50, -15, 60, 30)             # apertura della chiave
$g.FillEllipse($pf, 35, -15, 30, 30)               # fondo arrotondato dell'apertura
$g.FillEllipse($pf, -73, -7, 14, 14)               # foro in fondo al manico
$g.Restore($st)
$bm.Save("$Out\assistenza-512.png", [System.Drawing.Imaging.ImageFormat]::Png)

function Save-Misura($n) {
  $b2 = New-Object System.Drawing.Bitmap $n, $n
  $g2 = [System.Drawing.Graphics]::FromImage($b2)
  $g2.InterpolationMode = 'HighQualityBicubic'; $g2.SmoothingMode = 'AntiAlias'; $g2.PixelOffsetMode = 'HighQuality'
  $g2.DrawImage($bm, 0, 0, $n, $n)
  $f = "$Out\assistenza-$n.png"; $b2.Save($f, [System.Drawing.Imaging.ImageFormat]::Png); $f
}
$misure = 16, 32, 48, 64, 180, 192, 256
$file = @{}; foreach ($n in $misure) { $file[$n] = Save-Misura $n }

# .ico con dentro le immagini PNG (16, 32, 48, 256)
$voci = 16, 32, 48, 256
$ms = New-Object IO.MemoryStream; $w = New-Object IO.BinaryWriter $ms
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$voci.Count)
$dati = $voci | ForEach-Object { , [IO.File]::ReadAllBytes($file[$_]) }
$off = 6 + 16 * $voci.Count
for ($k = 0; $k -lt $voci.Count; $k++) {
  $n = $voci[$k]; $d = $dati[$k]
  $w.Write([byte]($(if ($n -ge 256) { 0 } else { $n }))); $w.Write([byte]($(if ($n -ge 256) { 0 } else { $n })))
  $w.Write([byte]0); $w.Write([byte]0); $w.Write([UInt16]1); $w.Write([UInt16]32)
  $w.Write([UInt32]$d.Length); $w.Write([UInt32]$off); $off += $d.Length
}
foreach ($d in $dati) { $w.Write($d) }
[IO.File]::WriteAllBytes("$Out\assistenza.ico", $ms.ToArray())
"fatto: $Out"
