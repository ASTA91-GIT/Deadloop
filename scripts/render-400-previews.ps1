Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"

$artifactDir = "C:\Users\RAM\.gemini\antigravity\brain\c3687f64-09f1-4bf1-b7b8-342bdcb933bc"
$jsonPath = "$artifactDir\scratch\levels_400.json"
$outIndiv = "$artifactDir\levels_400"
$outSheets = "$artifactDir\sheets_400"

New-Item -ItemType Directory -Force -Path $outIndiv | Out-Null
New-Item -ItemType Directory -Force -Path $outSheets | Out-Null

$worlds = Get-Content -Raw -Encoding UTF8 $jsonPath | ConvertFrom-Json

# JPEG encoder @ quality 80
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 80L)

# Cache all 4 backgrounds + 73 obstacle PNGs in memory for blazing-fast rendering!
$bgCache = @{}
$spriteCache = @{}
foreach ($wid in @('world-01','world-02','world-03','world-04')) {
  $bgPath = (Resolve-Path "public\assets\worlds\$wid.jpg").Path
  $bgCache[$wid] = [System.Drawing.Bitmap]::FromFile($bgPath)
  $dir = (Resolve-Path "public\assets\obstacles\$wid").Path
  Get-ChildItem -Path $dir -Filter "*.png" | ForEach-Object {
    $key = "obs-$wid-$($_.BaseName)"
    $spriteCache[$key] = [System.Drawing.Bitmap]::FromFile($_.FullName)
  }
}

$palettes = @{
  'world-01' = @{ wall='#2a1e1d'; trim='#6e473b'; accent='#f58835'; beam='#3b2d2b'; nozzle='#453532'; floorSpike=@('obs-world-01-slag-spikes','obs-world-01-spike-grate','obs-world-01-lava-fissure'); ceilSpike='obs-world-01-lava-drip'; rot=@('obs-world-01-ashfall-saw','obs-world-01-mace'); movHaz=@('obs-world-01-piston','obs-world-01-chain-saw','obs-world-01-mace'); fall='obs-world-01-boulder'; erupt='obs-world-01-geyser'; beamSpr='obs-world-01-furnace-vent'; movPlat=@('obs-world-01-hover-plat','obs-world-01-cage-lift'); statePlat='obs-world-01-crumble-plank'; laser=@('obs-world-01-chain-saw','obs-world-01-lava-pipe'); sw='obs-world-01-lever'; door=@('obs-world-01-door','obs-world-01-cage-lift'); pb='obs-world-01-spike-grate'; thin='obs-world-01-thin-beam'; grate='obs-world-01-ember-grate' }
  'world-02' = @{ wall='#17242c'; trim='#5c8091'; accent='#6fb3b8'; beam='#263844'; nozzle='#223642'; floorSpike=@('obs-world-02-frost-spikes','obs-world-02-ice-blades','obs-world-02-frost-grate'); ceilSpike='obs-world-02-icicle-top'; rot=@('obs-world-02-saw','obs-world-02-anchor'); movHaz=@('obs-world-02-piston','obs-world-02-drill','obs-world-02-anchor'); fall='obs-world-02-hang-icicle'; erupt='obs-world-02-cryo-geyser'; beamSpr='obs-world-02-valve-pipe'; movPlat=@('obs-world-02-steam-lift','obs-world-02-cage-lift'); statePlat='obs-world-02-ice-ledge'; laser=@('obs-world-02-drill','obs-world-02-valve-pipe'); sw='obs-world-02-switch'; door=@('obs-world-02-door','obs-world-02-ice-barrier'); pb='obs-world-02-ice-barrier'; thin='obs-world-02-snow-ledge'; grate='obs-world-02-frost-grate' }
  'world-03' = @{ wall='#1e1726'; trim='#4e6e58'; accent='#00ff99'; beam='#2b2436'; nozzle='#34243e'; floorSpike=@('obs-world-03-thorns','obs-world-03-crystal-spike','obs-world-03-acid-pool'); ceilSpike='obs-world-03-vines'; rot=@('obs-world-03-saw','obs-world-03-dart-blade'); movHaz=@('obs-world-03-chomper','obs-world-03-mace','obs-world-03-snap-trap'); fall='obs-world-03-spore-pod'; erupt='obs-world-03-toxic-plume'; beamSpr='obs-world-03-spore-bulbs'; movPlat=@('obs-world-03-moss-island','obs-world-03-cage-lift'); statePlat='obs-world-03-moss-ledge'; laser=@('obs-world-03-snap-trap','obs-world-03-dart-blade'); sw='obs-world-03-switch'; door=@('obs-world-03-cage-lift','obs-world-03-vine-wall'); pb='obs-world-03-phase-barrier'; thin='obs-world-03-moss-ledge'; grate='obs-world-03-acid-pool' }
  'world-04' = @{ wall='#14111f'; trim='#6b5638'; accent='#ffe377'; beam='#1f1c2e'; nozzle='#242038'; floorSpike=@('obs-world-04-crystal-spikes','obs-world-04-void-pool','obs-world-04-energy-grate'); ceilSpike='obs-world-04-rift'; rot=@('obs-world-04-plasma-ring','obs-world-04-shuriken','obs-world-04-orbital-ring'); movHaz=@('obs-world-04-energy-col','obs-world-04-gravity-pillar','obs-world-04-prism'); fall='obs-world-04-asteroid'; erupt='obs-world-04-flare'; beamSpr='obs-world-04-energy-col'; movPlat=@('obs-world-04-solar-plat','obs-world-04-obsidian-deck'); statePlat='obs-world-04-obsidian-deck'; laser=@('obs-world-04-laser-beam','obs-world-04-prism'); sw='obs-world-04-switch'; door=@('obs-world-04-portal','obs-world-04-gravity-pillar'); pb='obs-world-04-portal'; thin='obs-world-04-thin-rail'; grate='obs-world-04-energy-grate' }
}

function PickVar($arr, [int]$seed) {
  $n = $arr.Count
  return $arr[(($seed % $n) + $n) % $n]
}

function FindSupportY([double]$cx, [double]$fromY, $solids) {
  [double]$best = 612
  foreach ($s in $solids) {
    if ($s.id -eq 'ceiling-main' -or $s.id -eq 'wall-left' -or $s.id -eq 'wall-right') { continue }
    if ($s.y -lt ($fromY - 2)) { continue }
    if ($cx -ge $s.x -and $cx -le ($s.x + $s.width) -and $s.y -lt $best) { $best = $s.y }
  }
  return $best
}

function DrawSpr($g, [string]$key, [double]$cx, [double]$cy, [double]$w, [double]$h, [double]$scale) {
  $bmp = $spriteCache[$key]
  if (-not $bmp) { return }
  $dw = [float]([Math]::Max(4, $w) * $scale)
  $dh = [float]([Math]::Max(4, $h) * $scale)
  $dx = [float]($cx * $scale - $dw * 0.5)
  $dy = [float]($cy * $scale - $dh * 0.5)
  $g.DrawImage($bmp, $dx, $dy, $dw, $dh)
}

function DrawSprBottom($g, [string]$key, [double]$cx, [double]$yBottom, [double]$w, [double]$h, [double]$scale) {
  $bmp = $spriteCache[$key]
  if (-not $bmp) { return }
  $dw = [float]([Math]::Max(4, $w) * $scale)
  $dh = [float]([Math]::Max(4, $h) * $scale)
  $dx = [float]($cx * $scale - $dw * 0.5)
  $dy = [float]($yBottom * $scale - $dh)
  $g.DrawImage($bmp, $dx, $dy, $dw, $dh)
}

# Render constants
$IW = 640
$IH = 360
$SC = 0.5
$labelFont = New-Object System.Drawing.Font("Consolas", 11, [System.Drawing.FontStyle]::Bold)
$smallFont = New-Object System.Drawing.Font("Consolas", 9, [System.Drawing.FontStyle]::Bold)
$sheetTitleFont = New-Object System.Drawing.Font("Consolas", 16, [System.Drawing.FontStyle]::Bold)
$blackBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(190, 8, 8, 14))
$whiteBrush = [System.Drawing.Brushes]::White
$cyanBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 217, 255))
$emeraldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 56, 217, 169))

$totalRendered = 0

foreach ($world in $worlds) {
  $wid = $world.id
  $pal = $palettes[$wid]
  $bg = $bgCache[$wid]
  $wDir = "$outIndiv\$wid"
  New-Item -ItemType Directory -Force -Path $wDir | Out-Null

  $wallBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($pal.wall))
  $trimBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($pal.trim))
  $accentBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($pal.accent))
  $beamBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($pal.beam))
  $nozzleBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($pal.nozzle))
  $beamPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($pal.beam), 2.5)
  $trimPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($pal.trim), 1.2)
  $accentPen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($pal.accent), 1.5)
  $darkPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 12, 12, 18), 1.2)
  $gzLowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(30, 80, 220, 255))
  $gzHeavyBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(32, 255, 90, 140))

  $levelFiles = @()

  foreach ($lvl in $world.levels) {
    $bmp = New-Object System.Drawing.Bitmap($IW, $IH)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

    # 1. New biome full-bleed background with subtle readability wash.
    $g.DrawImage($bg, 0, 0, $IW, $IH)
    $wash = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(52, 8, 8, 14))
    $g.FillRectangle($wash, 0, 0, $IW, $IH)
    $wash.Dispose()

    # 2. Gravity zones.
    if ($lvl.gravityZones) {
      foreach ($gz in $lvl.gravityZones) {
        $br = if ($gz.gravityScale -lt 1) { $gzLowBrush } else { $gzHeavyBrush }
        $g.FillRectangle($br, [float]($gz.x * $SC), [float]($gz.y * $SC), [float]($gz.width * $SC), [float]($gz.height * $SC))
      }
    }

    # 3. Solid walls / floor / ceiling / platforms.
    foreach ($s in $lvl.solids) {
      if ($s.height -le 8) {
        DrawSpr $g $pal.thin ($s.x + $s.width * 0.5) ($s.y + $s.height * 0.5 + 3) ($s.width + 6) ([Math]::Max(16, $s.height + 10)) $SC
      } elseif ($s.id -eq 'high-goal-deck') {
        DrawSpr $g $pal.movPlat[0] ($s.x + $s.width * 0.5) ($s.y + $s.height * 0.5 + 2) ($s.width + 10) ([Math]::Max(24, $s.height + 12)) $SC
      } else {
        $rx = [float]($s.x * $SC); $ry = [float]($s.y * $SC); $rw = [float]($s.width * $SC); $rh = [float]($s.height * $SC)
        $g.FillRectangle($wallBrush, $rx, $ry, $rw, $rh)
        $g.FillRectangle($trimBrush, $rx, $ry, $rw, [float][Math]::Min(3, $rh))
        $g.DrawRectangle($darkPen, $rx, $ry, $rw, $rh)
      }
    }

    # 4. Dynamic physical mounts: moving platform tracks, state platform struts, chains, shafts, stanchions, nozzles.
    if ($lvl.movingPlatforms) {
      for ($i = 0; $i -lt $lvl.movingPlatforms.Count; $i++) {
        $mp = $lvl.movingPlatforms[$i]
        $x1 = [float](($mp.x + $mp.width * 0.5) * $SC); $y1 = [float](($mp.y + $mp.height * 0.5) * $SC)
        $x2 = [float](($mp.endX + $mp.width * 0.5) * $SC); $y2 = [float](($mp.endY + $mp.height * 0.5) * $SC)
        $g.DrawLine($beamPen, $x1, $y1, $x2, $y2)
        $g.DrawLine($trimPen, $x1, $y1, $x2, $y2)
        $key = PickVar $pal.movPlat ($lvl.index + $i)
        DrawSpr $g $key ($mp.x + $mp.width * 0.5) ($mp.y + $mp.height * 0.5 + 2) ($mp.width + 8) ([Math]::Max(22, $mp.height + 12)) $SC
      }
    }

    if ($lvl.statePlatforms) {
      foreach ($sp in $lvl.statePlatforms) {
        $supY = FindSupportY ($sp.x + $sp.width * 0.5) ($sp.y + $sp.height) $lvl.solids
        $g.DrawLine($trimPen, [float](($sp.x + 8) * $SC), [float](($sp.y + $sp.height) * $SC), [float](($sp.x + 8) * $SC), [float]($supY * $SC))
        $g.DrawLine($trimPen, [float](($sp.x + $sp.width - 8) * $SC), [float](($sp.y + $sp.height) * $SC), [float](($sp.x + $sp.width - 8) * $SC), [float]($supY * $SC))
        DrawSpr $g $pal.statePlat ($sp.x + $sp.width * 0.5) ($sp.y + $sp.height * 0.5 + 2) ($sp.width + 6) ([Math]::Max(20, $sp.height + 10)) $SC
      }
    }

    if ($lvl.conveyors) {
      foreach ($cb in $lvl.conveyors) {
        $cnt = [Math]::Max(1, [Math]::Ceiling($cb.width / 48.0))
        $aw = $cb.width / $cnt
        for ($k = 0; $k -lt $cnt; $k++) {
          DrawSpr $g $pal.grate ($cb.x + $k * $aw + $aw * 0.5) ($cb.y + $cb.height * 0.5) ($aw + 2) ([Math]::Max(18, $cb.height + 6)) $SC
        }
      }
    }

    # 5. Floor/ceiling spikes.
    for ($si = 0; $si -lt $lvl.spikes.Count; $si++) {
      $sp = $lvl.spikes[$si]
      $isCeil = $sp.orientation -eq 'down'
      $tk = if ($isCeil) { $pal.ceilSpike } else { PickVar $pal.floorSpike ($lvl.index + $si) }
      $tw = [Math]::Max(26, [Math]::Min(50, $sp.height * 2.1))
      $cnt = [Math]::Max(1, [Math]::Ceiling($sp.width / $tw))
      $aw = $sp.width / $cnt
      $dh = [Math]::Max(24, $sp.height + 12)
      for ($k = 0; $k -lt $cnt; $k++) {
        $cx = $sp.x + $k * $aw + $aw * 0.5
        $cy = if ($isCeil) { $sp.y + $dh * 0.5 - 2 } else { $sp.y + $sp.height - $dh * 0.5 + 3 }
        DrawSpr $g $tk $cx $cy ($aw + 2) $dh $SC
      }
    }

    # 6. Lasers & phase barriers with emitter caps.
    for ($i = 0; $i -lt $lvl.lasers.Count; $i++) {
      $l = $lvl.lasers[$i]
      $cx = ($l.x + $l.width * 0.5) * $SC
      $g.FillRectangle($nozzleBrush, [float]($cx - 6), [float](($l.y - 2) * $SC), 12, 5)
      $g.FillRectangle($nozzleBrush, [float]($cx - 6), [float](($l.y + $l.height - 7) * $SC), 12, 5)
      $lk = PickVar $pal.laser ($lvl.index + $i)
      DrawSpr $g $lk ($l.x + $l.width * 0.5) ($l.y + $l.height * 0.5) ([Math]::Max(22, $l.width + 14)) ([Math]::Max(24, $l.height)) $SC
    }

    foreach ($pb in $lvl.phaseBarriers) {
      $cx = ($pb.x + $pb.width * 0.5) * $SC
      $g.FillRectangle($nozzleBrush, [float]($cx - 7), [float](($pb.y - 2) * $SC), 14, 5)
      $g.FillRectangle($nozzleBrush, [float]($cx - 7), [float](($pb.y + $pb.height - 7) * $SC), 14, 5)
      DrawSpr $g $pal.pb ($pb.x + $pb.width * 0.5) ($pb.y + $pb.height * 0.5) ([Math]::Max(34, $pb.width + 18)) ([Math]::Max(44, $pb.height)) $SC
    }

    # 7. Rotating hazards with ceiling struts/chains OR grounded floor pylons!
    if ($lvl.rotatingHazards) {
      for ($i = 0; $i -lt $lvl.rotatingHazards.Count; $i++) {
        $hz = $lvl.rotatingHazards[$i]
        $mountTop = $hz.cy -le 395
        $rk = PickVar $pal.rot ($lvl.index + $i)
        if (-not $mountTop -and ($rk.EndsWith('mace') -or $rk.EndsWith('anchor'))) {
          $rk = $pal.rot[0]
        }
        $isPend = $mountTop -and ($rk.EndsWith('mace') -or $rk.EndsWith('anchor'))
        $rw = if ($isPend) { $hz.radius * 1.44 } else { $hz.radius * 2 }
        $rh = if ($isPend) { $hz.radius * 2.36 } else { $hz.radius * 2 }
        $anchorY = if ($isPend) { $hz.cy - [Math]::Round($rh * 0.42) } else { $hz.cy }
        if ($mountTop) {
          if ($wid -eq 'world-04') { $g.DrawLine($accentPen, [float]($hz.cx * $SC), [float](48 * $SC), [float]($hz.cx * $SC), [float]($anchorY * $SC)) }
          $g.DrawLine($beamPen, [float]($hz.cx * $SC), [float](48 * $SC), [float]($hz.cx * $SC), [float]($anchorY * $SC))
          $g.DrawLine($trimPen, [float]($hz.cx * $SC), [float](48 * $SC), [float]($hz.cx * $SC), [float]($anchorY * $SC))
          $g.FillRectangle($trimBrush, [float](($hz.cx - 12) * $SC), [float](46 * $SC), 12, 5)
        } else {
          $supY = FindSupportY $hz.cx $hz.cy $lvl.solids
          $g.FillRectangle($beamBrush, [float](($hz.cx - 7) * $SC), [float]($hz.cy * $SC), 7, [float](($supY - $hz.cy) * $SC))
          $g.FillRectangle($trimBrush, [float](($hz.cx - 14) * $SC), [float](($supY - 7) * $SC), 14, 4)
        }
        DrawSpr $g $rk $hz.cx $hz.cy $rw $rh $SC
      }
    }

    # 8. Moving hazards with telescoping hydraulic shafts/chains to CEIL_BOTTOM.
    if ($lvl.movingHazards) {
      for ($i = 0; $i -lt $lvl.movingHazards.Count; $i++) {
        $mh = $lvl.movingHazards[$i]
        $cx = ($mh.x + $mh.width * 0.5) * $SC
        $g.FillRectangle($beamBrush, [float]($cx - 3.5), [float](48 * $SC), 7, [float][Math]::Max(3, ($mh.y + 4 - 48) * $SC))
        $g.FillRectangle($nozzleBrush, [float]($cx - 8), [float](46 * $SC), 16, 5)
        $mk = if ($mh.kind -eq 'piston') { PickVar $pal.movHaz ($lvl.index + $i) } elseif ($wid -eq 'world-01') { 'obs-world-01-thin-beam' } else { $pal.rot[0] }
        $isPend = $mk.EndsWith('mace') -or $mk.EndsWith('anchor')
        $mw = if ($isPend) { [Math]::Max(36, $mh.width * 0.72) } else { [Math]::Max(30, $mh.width + 10) }
        $mhDraw = if ($isPend) { [Math]::Max(58, $mw * 1.45) } else { [Math]::Max(38, $mh.height + 10) }
        DrawSpr $g $mk ($mh.x + $mh.width * 0.5) ($mh.y + $mh.height * 0.5) $mw $mhDraw $SC
      }
    }

    # 9. Falling hazards anchored at ceiling with bracket.
    if ($lvl.fallingHazards) {
      foreach ($fh in $lvl.fallingHazards) {
        $cx = ($fh.x + $fh.width * 0.5) * $SC
        $g.FillRectangle($nozzleBrush, [float]($cx - 8), [float](46 * $SC), 16, 5)
        DrawSpr $g $pal.fall ($fh.x + $fh.width * 0.5) ($fh.y + $fh.height * 0.5) ([Math]::Max(30, $fh.width + 8)) ([Math]::Max(30, $fh.height + 8)) $SC
      }
    }

    # 10. Timed hazards: erupting geysers with floor nozzles OR full-span beams with top/bottom emitter caps!
    if ($lvl.timedHazards) {
      foreach ($th in $lvl.timedHazards) {
        $cx = $th.x + $th.width * 0.5
        if ($th.kind -eq 'steam-vent') {
          $baseY = $th.y + $th.height
          $g.FillRectangle($nozzleBrush, [float](($cx - $th.width * 0.72) * $SC), [float](($baseY - 14) * $SC), [float]($th.width * 1.44 * $SC), 8)
          $g.FillRectangle($accentBrush, [float](($cx - $th.width * 0.38) * $SC), [float](($baseY - 9) * $SC), [float]($th.width * 0.76 * $SC), 2)
          DrawSprBottom $g $pal.erupt $cx $baseY ([Math]::Max(30, $th.width + 12)) ([Math]::Max(40, $th.height + 6)) $SC
        } else {
          $g.FillRectangle($nozzleBrush, [float](($cx - 14) * $SC), [float](($th.y - 2) * $SC), 14, 5)
          $g.FillRectangle($nozzleBrush, [float](($cx - 14) * $SC), [float](($th.y + $th.height - 8) * $SC), 14, 5)
          DrawSprBottom $g $pal.beamSpr $cx ($th.y + $th.height) ([Math]::Max(30, $th.width + 12)) ([Math]::Max(40, $th.height + 6)) $SC
        }
      }
    }

    # 11. Switches, doors, checkpoints, spawn & goal markers.
    foreach ($sw in $lvl.switches) {
      DrawSpr $g $pal.sw ($sw.x + $sw.width * 0.5) ($sw.y + $sw.height * 0.5 - 6) ([Math]::Max(30, $sw.width + 8)) ([Math]::Max(30, $sw.height + 16)) $SC
    }
    for ($i = 0; $i -lt $lvl.doors.Count; $i++) {
      $d = $lvl.doors[$i]
      $dk = PickVar $pal.door ($lvl.index + $i)
      DrawSpr $g $dk ($d.x + $d.width * 0.5) ($d.y + $d.height * 0.5) ([Math]::Max(34, $d.width + 16)) ([Math]::Max(44, $d.height)) $SC
    }
    foreach ($cp in $lvl.checkpoints) {
      $g.FillRectangle($emeraldBrush, [float](($cp.x + $cp.width * 0.5 - 2) * $SC), [float]($cp.y * $SC), 2, [float]($cp.height * $SC))
      $g.FillRectangle($emeraldBrush, [float](($cp.x + $cp.width * 0.5) * $SC), [float]($cp.y * $SC), 7, 5)
    }
    # Spawn marker (cyan dot) + Goal beacon (gold flag).
    $g.FillEllipse($cyanBrush, [float](($lvl.spawnX - 6) * $SC), [float](($lvl.spawnY - 22) * $SC), 9, 9)
    $g.FillRectangle($accentBrush, [float](($lvl.goalX - 2) * $SC), [float](($lvl.goalY - 46) * $SC), 3, [float](46 * $SC))
    $g.FillRectangle($accentBrush, [float]($lvl.goalX * $SC), [float](($lvl.goalY - 46) * $SC), 12, 8)

    # Top label pill.
    $g.FillRectangle($blackBrush, 0, 0, $IW, 22)
    $lbl = "$($wid.ToUpper())  L$([string]::Format('{0:D3}', $lvl.index))  -  $($lvl.name)"
    $g.DrawString($lbl, $labelFont, $whiteBrush, 8, 3)

    $g.Dispose()
    $outFile = "$wDir\l$([string]::Format('{0:D3}', $lvl.index)).jpg"
    $bmp.Save($outFile, $jpegCodec, $encParams)
    $bmp.Dispose()
    $levelFiles += $outFile
    $totalRendered++
  }

  # Build 4 HD contact sheets (5x5 = 25 levels per sheet, 1920x1080)
  for ($sIdx = 0; $sIdx -lt 4; $sIdx++) {
    $start = $sIdx * 25
    $sheet = New-Object System.Drawing.Bitmap(1920, 1080)
    $sg = [System.Drawing.Graphics]::FromImage($sheet)
    $sg.Clear([System.Drawing.Color]::FromArgb(255, 10, 10, 16))
    $sg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

    $title = "DEADLOOP  |  $($wid.ToUpper()) - $($world.name) ($($world.difficulty))  |  LEVELS $($start + 1)-$($start + 25)"
    $sg.DrawString($title, $sheetTitleFont, $accentBrush, 18, 10)

    $tw = 374; $th = 204; $gx = 8; $gy = 4; $ox = 10; $oy = 42
    for ($k = 0; $k -lt 25; $k++) {
      $li = $start + $k
      $col = $k % 5
      $row = [Math]::Floor($k / 5)
      $dx = $ox + $col * ($tw + $gx)
      $dy = $oy + $row * ($th + $gy)
      $thumb = [System.Drawing.Bitmap]::FromFile($levelFiles[$li])
      $sg.DrawImage($thumb, $dx, $dy, $tw, $th)
      $thumb.Dispose()
      $sg.DrawRectangle($trimPen, $dx, $dy, $tw, $th)
    }

    $sg.Dispose()
    $sName = "${wid}_$([string]::Format('{0:D3}', $start + 1))-$([string]::Format('{0:D3}', $start + 25)).jpg"
    $sheet.Save("$outSheets\$sName", $jpegCodec, $encParams)
    $sheet.Dispose()
  }

  $wallBrush.Dispose(); $trimBrush.Dispose(); $accentBrush.Dispose(); $beamBrush.Dispose(); $nozzleBrush.Dispose()
  $beamPen.Dispose(); $trimPen.Dispose(); $accentPen.Dispose(); $darkPen.Dispose(); $gzLowBrush.Dispose(); $gzHeavyBrush.Dispose()
  Write-Output "Rendered $wid : 100 levels + 4 HD contact sheets"
}

foreach ($v in $bgCache.Values) { $v.Dispose() }
foreach ($v in $spriteCache.Values) { $v.Dispose() }
$labelFont.Dispose(); $smallFont.Dispose(); $sheetTitleFont.Dispose(); $blackBrush.Dispose(); $cyanBrush.Dispose(); $emeraldBrush.Dispose()
Write-Output "TOTAL INDIVIDUAL LEVEL IMAGES RENDERED: $totalRendered"
