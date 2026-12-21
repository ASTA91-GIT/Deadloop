Add-Type -AssemblyName System.Drawing

$outDir = "d:\WORK & CODING\WORKSTATION\HACKATHON WORKSPACE\DEADLOOP\public\assets\characters"

function New-PartBitmap([System.Drawing.Bitmap]$src, [int]$x0, [int]$y0, [int]$x1, [int]$y1, [scriptblock]$mask) {
  $w = $x1 - $x0
  $h = $y1 - $y0
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  for ($y = 0; $y -lt $h; $y++) {
    for ($x = 0; $x -lt $w; $x++) {
      $sx = $x0 + $x
      $sy = $y0 + $y
      if ($sx -lt 0 -or $sx -ge $src.Width -or $sy -lt 0 -or $sy -ge $src.Height) { continue }
      if (& $mask $sx $sy) {
        $c = $src.GetPixel($sx, $sy)
        if ($c.A -gt 10) { $bmp.SetPixel($x, $y, $c) }
      }
    }
  }
  return $bmp
}

function Draw-Part(
  [System.Drawing.Graphics]$g,
  [System.Drawing.Bitmap]$part,
  [float]$srcPivotX,
  [float]$srcPivotY,
  [float]$dstX,
  [float]$dstY,
  [float]$angleDeg
) {
  $state = $g.Save()
  $g.TranslateTransform($dstX, $dstY)
  $g.RotateTransform($angleDeg)
  $g.DrawImage($part, -$srcPivotX, -$srcPivotY, $part.Width, $part.Height)
  $g.Restore($state)
}

function Draw-JointCap([System.Drawing.Graphics]$g, [float]$cx, [float]$cy, [float]$r) {
  $outline = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 8, 10, 14))
  $fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 36, 44, 52))
  $g.FillEllipse($outline, $cx - $r - 2.5, $cy - $r - 2.5, ($r + 2.5) * 2, ($r + 2.5) * 2)
  $g.FillEllipse($fill, $cx - $r, $cy - $r, $r * 2, $r * 2)
  $outline.Dispose()
  $fill.Dispose()
}

function Build-Sheet([string]$srcName, [string]$dstName) {
  $src = [System.Drawing.Bitmap]::FromFile("$outDir\$srcName")

  $head = New-PartBitmap $src 28 0 76 42 { param($x,$y) $true }
  $torso = New-PartBitmap $src 25 38 72 138 {
    param($x,$y)
    if ($y -lt 82) { return ($x -ge 28 -and $x -le 69) }
    return ($x -ge 30 -and $x -le 70)
  }
  $backArm = New-PartBitmap $src 0 40 31 140 {
    param($x,$y)
    if ($y -lt 80) { return ($x -le 29) }
    return ($x -le 26)
  }
  $frontArm = New-PartBitmap $src 64 44 93 136 {
    param($x,$y)
    return ($x -ge 66)
  }

  # Clean single-piece thighs & shins with minimal stray spurs.
  $backThigh = New-PartBitmap $src 24 128 52 184 { param($x,$y) $x -ge 24 -and $x -le 50 }
  $backShin  = New-PartBitmap $src 4 176 42 234 { param($x,$y) $x -le 40 }
  $frontThigh = New-PartBitmap $src 49 128 80 184 { param($x,$y) $x -ge 51 -and $x -le 79 }
  $frontShin  = New-PartBitmap $src 50 176 93 234 { param($x,$y) $x -ge 52 }

  # Generous working canvas so wide run/jump limbs never clip!
  $workW = 240; $workH = 276
  $cellW = 80;  $cellH = 92
  $cols = 6;    $rows = 4
  $sheet = New-Object System.Drawing.Bitmap(($cellW * $cols), ($cellH * $rows), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $sg = [System.Drawing.Graphics]::FromImage($sheet)
  $sg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $sg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
  $sg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  $sg.Clear([System.Drawing.Color]::Transparent)

  function Render-Pose(
    [int]$idx,
    [float]$bodyOffX,
    [float]$bodyOffY,
    [float]$torsoTilt,
    [float]$headTilt,
    [float]$bArm,
    [float]$fArm,
    [float]$bHip,
    [float]$bKnee,
    [float]$fHip,
    [float]$fKnee,
    [string]$flash = "none"
  ) {
    $frame = New-Object System.Drawing.Bitmap($workW, $workH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($frame)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
    $g.Clear([System.Drawing.Color]::Transparent)

    $pelvisX = 120 + $bodyOffX
    $pelvisY = 160 + $bodyOffY
    $radT = $torsoTilt * [Math]::PI / 180.0
    $cosT = [Math]::Cos($radT); $sinT = [Math]::Sin($radT)

    function RotPt([float]$lx, [float]$ly) {
      return @(
        ($pelvisX + $lx * $cosT - $ly * $sinT),
        ($pelvisY + $lx * $sinT + $ly * $cosT)
      )
    }

    $bShoulder = RotPt -18 -79
    $fShoulder = RotPt 18 -76
    $neck = RotPt 2 -90
    $bHipPt = RotPt -9 2
    $fHipPt = RotPt 9 2

    function Draw-Leg([bool]$isFront, [float[]]$hipPt, [float]$hipAng, [float]$kneeAng) {
      $thigh = if ($isFront) { $frontThigh } else { $backThigh }
      $shin  = if ($isFront) { $frontShin }  else { $backShin }
      $hipPx = if ($isFront) { 12 } else { 18 }
      $hipPy = 9
      $thighLen = 45.0
      $dx = if ($isFront) { 6.0 } else { -7.0 }
      $rH = $hipAng * [Math]::PI / 180.0
      $kneeX = $hipPt[0] + ($dx * [Math]::Cos($rH) - $thighLen * [Math]::Sin($rH))
      $kneeY = $hipPt[1] + ($dx * [Math]::Sin($rH) + $thighLen * [Math]::Cos($rH))

      $shinPx = if ($isFront) { 15 } else { 21 }
      $shinPy = 6

      Draw-JointCap $g $hipPt[0] $hipPt[1] 9
      Draw-Part $g $thigh $hipPx $hipPy $hipPt[0] $hipPt[1] $hipAng
      Draw-JointCap $g $kneeX $kneeY 7.5
      Draw-Part $g $shin $shinPx $shinPy $kneeX $kneeY ($hipAng + $kneeAng)
    }

    # Note: In System.Drawing, +angle = clockwise = swing downward limb BACKWARD (left).
    # -angle = counter-clockwise = swing downward limb FORWARD (right).
    # Therefore knees ALWAYS bend with +angle (lower leg trails backward behind knee)!

    # 1. Back arm
    Draw-JointCap $g $bShoulder[0] $bShoulder[1] 9
    Draw-Part $g $backArm 22 12 $bShoulder[0] $bShoulder[1] $bArm

    # 2. Back leg
    Draw-Leg $false $bHipPt $bHip $bKnee

    # 3. Torso
    Draw-Part $g $torso 24 94 $pelvisX $pelvisY $torsoTilt

    # 4. Head
    Draw-Part $g $head 21 38 $neck[0] $neck[1] ($torsoTilt + $headTilt)

    # 5. Front leg
    Draw-Leg $true $fHipPt $fHip $fKnee

    # 6. Front arm (rounded cyber shoulder cap fills joint smoothly!)
    Draw-JointCap $g $fShoulder[0] $fShoulder[1] 10
    Draw-Part $g $frontArm 10 12 $fShoulder[0] $fShoulder[1] $fArm

    $g.Dispose()

    if ($flash -ne "none") {
      for ($yy = 0; $yy -lt $workH; $yy++) {
        for ($xx = 0; $xx -lt $workW; $xx++) {
          $c = $frame.GetPixel($xx, $yy)
          if ($c.A -lt 20) { continue }
          if ($flash -eq "white") {
            $r = [Math]::Min(255, [int]($c.R * 0.35 + 215))
            $gr = [Math]::Min(255, [int]($c.G * 0.35 + 150))
            $b = [Math]::Min(255, [int]($c.B * 0.35 + 150))
            $frame.SetPixel($xx, $yy, [System.Drawing.Color]::FromArgb($c.A, $r, $gr, $b))
          } elseif ($flash -eq "red") {
            $r = [Math]::Min(255, [int]($c.R * 0.65 + 145))
            $gr = [int]($c.G * 0.42)
            $b = [int]($c.B * 0.42)
            $frame.SetPixel($xx, $yy, [System.Drawing.Color]::FromArgb($c.A, $r, $gr, $b))
          }
        }
      }
    }

    $col = $idx % $cols
    $row = [Math]::Floor($idx / $cols)
    $dstRect = New-Object System.Drawing.Rectangle(($col * $cellW), ($row * $cellH), $cellW, $cellH)
    $sg.DrawImage($frame, $dstRect, 0, 0, $workW, $workH, [System.Drawing.GraphicsUnit]::Pixel)
    $frame.Dispose()
  }

  # 0..3: IDLE (breathing settle)
  Render-Pose 0  0  0    0   0   2  -2   0   0   0   0
  Render-Pose 1  0  2    1   1   5  -5   1   0  -1   0
  Render-Pose 2  0  4    2   1   7  -7   2   2  -2   2
  Render-Pose 3  0  2    1   0   4  -4   1   0  -1   0

  # 4..9: WALK (steady stride — opposite arm/leg, knee bends + backward!)
  Render-Pose 4  0  1    4  -2  20 -20 -22  14  22  18
  Render-Pose 5  0 -2    5  -3   8  -8  -6   4   8  28
  Render-Pose 6  0  1    4  -2 -20  20  22  18 -22  14
  Render-Pose 7  0  1    4  -2 -22  22  24  20 -24  12
  Render-Pose 8  0 -2    5  -3  -8   8   8  28  -6   4
  Render-Pose 9  0  1    4  -2  18 -18 -20  14  20  20

  # 10..15: RUN (heroic forward sprint lean, strong knee drive, trailing calves!)
  Render-Pose 10 2  -2  14  -8  44 -42 -42  36  38  46
  Render-Pose 11 2  -6  16 -10  18 -16 -14   8  22  62
  Render-Pose 12 2  -2  15  -9 -42  44  38  46 -42  36
  Render-Pose 13 2  -2  14  -8 -44  46  40  48 -44  34
  Render-Pose 14 2  -6  16 -10 -16  18  22  62 -14   8
  Render-Pose 15 2  -2  15  -9  40 -40 -38  38  36  46

  # 16..17: JUMP (explosive upward drive & apex tuck!)
  Render-Pose 16 0  -8   8  -4 -50 -36 -34  56  22  32
  Render-Pose 17 0 -10   4  -2 -34 -26 -24  60  14  52

  # 18..19: FALL (arms braced up, legs trailing slightly)
  Render-Pose 18 0  -5  -6   6 -56  42 -16  24  24  32
  Render-Pose 19 0  -2   4   4 -42  30  -8  20  18  36

  # 20: WALL-SLIDE (braced back against wall to the right)
  Render-Pose 20 2   0 -12   8 -68  24  18  44 -20  52

  # 21..23: HURT (recoil hit-flash -> red stagger -> recover)
  Render-Pose 21 -4 -6 -22  16 -58 -42  22  26 -16  24 "white"
  Render-Pose 22 -3  0 -14  10 -40 -30  16  30 -12  18 "red"
  Render-Pose 23 -1  2  -6   4 -18 -12   8  16  -6  10 "none"

  $sg.Dispose()
  $sheet.Save("$outDir\$dstName", [System.Drawing.Imaging.ImageFormat]::Png)

  foreach ($b in @($head,$torso,$backArm,$frontArm,$backThigh,$backShin,$frontThigh,$frontShin,$sheet,$src)) {
    $b.Dispose()
  }
  Write-Output "Built $dstName ($($cols*$cellW)x$($rows*$cellH), 24 frames)"
}

Build-Sheet "hero-cyber.png" "hero-cyber-sheet.png"
Build-Sheet "hero-cyber-nova.png" "hero-cyber-nova-sheet.png"
