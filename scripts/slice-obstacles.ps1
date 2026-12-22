Add-Type -AssemblyName System.Drawing

$artifactDir = "C:\Users\RAM\.gemini\antigravity\brain\c3687f64-09f1-4bf1-b7b8-342bdcb933bc"
$outBase = "public\assets\obstacles"

$sheets = @(
  @{
    world = "world-01"
    file = "$artifactDir\world1_ashfall_spritesheet_1797967274390.jpg"
    rows = @(
      @("spike-grate","lava-fissure","lava-pipe","lava-drip","ember-grate","furnace-vent","slag-spikes"),
      @("saw-raw","piston","chain-saw","mace","geyser","boulder"),
      @("door","lever","crumble-plank","hover-plat","thin-beam","cage-lift")
    )
  },
  @{
    world = "world-02"
    file = "$artifactDir\world2_ironwomb_spritesheet_1797967276508.jpg"
    rows = @(
      @("icicle-top","frost-spikes","ice-blades","valve-pipe","frost-grate","cryo-geyser"),
      @("saw-raw","hang-icicle","piston","drill","anchor","ice-barrier"),
      @("switch","door","ice-ledge","snow-ledge","steam-lift","cage-lift")
    )
  },
  @{
    world = "world-03"
    file = "$artifactDir\world3_glitchbone_sprite_sheet_1797967280346.jpg"
    rows = @(
      @("thorns","snap-trap","spore-bulbs","vines","acid-pool","crystal-spike"),
      @("mace","chomper","saw","toxic-plume","spore-pod","dart-blade"),
      @("switch","moss-island","cage-lift","moss-ledge","vine-wall","phase-barrier")
    )
  },
  @{
    world = "world-04"
    file = "$artifactDir\world4_zero_pulse_spritesheet_1797967278169.jpg"
    rows = @(
      @("crystal-spikes","prism","flare","rift","void-pool","energy-grate"),
      @("plasma-ring-raw","laser-beam","shuriken","energy-col","asteroid","orbital-ring"),
      @("switch","obsidian-deck","solar-plat","thin-rail","portal","gravity-pillar")
    )
  }
)

# Use fast LockBits + strict tolerance (13) so dark steel outlines & shadows stay 100% SOLID opaque!
$cs = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class FastSlicer {
    public static void RemoveBg(Bitmap bmp, int bgR, int bgG, int bgB, int tol) {
        int w = bmp.Width, h = bmp.Height;
        Rectangle rect = new Rectangle(0, 0, w, h);
        BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int bytes = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[bytes];
        Marshal.Copy(data.Scan0, buf, 0, bytes);
        int stride = data.Stride;
        bool[] vis = new bool[w * h];
        Queue<int> q = new Queue<int>(w * 4);

        Func<int, int, bool> isBg = (x, y) => {
            int i = y * stride + x * 4;
            int b = buf[i], g = buf[i + 1], r = buf[i + 2];
            return Math.Abs(r - bgR) <= tol && Math.Abs(g - bgG) <= tol && Math.Abs(b - bgB) <= tol;
        };

        for (int x = 0; x < w; x++) {
            if (isBg(x, 0)) { vis[x] = true; q.Enqueue(x); }
            int bi = (h - 1) * w + x;
            if (isBg(x, h - 1)) { vis[bi] = true; q.Enqueue(bi); }
        }
        for (int y = 0; y < h; y++) {
            int li = y * w;
            if (!vis[li] && isBg(0, y)) { vis[li] = true; q.Enqueue(li); }
            int ri = y * w + (w - 1);
            if (!vis[ri] && isBg(w - 1, y)) { vis[ri] = true; q.Enqueue(ri); }
        }
        while (q.Count > 0) {
            int idx = q.Dequeue();
            int x = idx % w, y = idx / w;
            int bi = y * stride + x * 4;
            buf[bi] = 0; buf[bi + 1] = 0; buf[bi + 2] = 0; buf[bi + 3] = 0;
            if (x > 0) { int ni = idx - 1; if (!vis[ni] && isBg(x - 1, y)) { vis[ni] = true; q.Enqueue(ni); } }
            if (x < w - 1) { int ni = idx + 1; if (!vis[ni] && isBg(x + 1, y)) { vis[ni] = true; q.Enqueue(ni); } }
            if (y > 0) { int ni = idx - w; if (!vis[ni] && isBg(x, y - 1)) { vis[ni] = true; q.Enqueue(ni); } }
            if (y < h - 1) { int ni = idx + w; if (!vis[ni] && isBg(x, y + 1)) { vis[ni] = true; q.Enqueue(ni); } }
        }
        Marshal.Copy(buf, 0, data.Scan0, bytes);
        bmp.UnlockBits(data);
    }

    public static void FillInteriorDarkHoles(Bitmap bmp, int fillR, int fillG, int fillB) {
        // Any transparent pixel strictly surrounded horizontally AND vertically by opaque pixels
        // inside a solid mechanical sprite (door/piston/chain-saw) is a dark outline that got eaten — restore it solid!
        int w = bmp.Width, h = bmp.Height;
        Rectangle rect = new Rectangle(0, 0, w, h);
        BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int bytes = Math.Abs(data.Stride) * h;
        byte[] buf = new byte[bytes];
        Marshal.Copy(data.Scan0, buf, 0, bytes);
        int stride = data.Stride;
        // Flood fill true exterior transparency from border using alpha == 0.
        bool[] ext = new bool[w * h];
        Queue<int> q = new Queue<int>();
        Action<int, int> push = (x, y) => {
            int idx = y * w + x;
            if (!ext[idx] && buf[y * stride + x * 4 + 3] == 0) { ext[idx] = true; q.Enqueue(idx); }
        };
        for (int x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
        for (int y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
        while (q.Count > 0) {
            int idx = q.Dequeue();
            int x = idx % w, y = idx / w;
            if (x > 0) push(x - 1, y);
            if (x < w - 1) push(x + 1, y);
            if (y > 0) push(x, y - 1);
            if (y < h - 1) push(x, y + 1);
        }
        // Any alpha==0 pixel NOT reachable from outside becomes solid dark outline!
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int bi = y * stride + x * 4;
                if (buf[bi + 3] == 0 && !ext[y * w + x]) {
                    buf[bi] = (byte)fillB; buf[bi + 1] = (byte)fillG; buf[bi + 2] = (byte)fillR; buf[bi + 3] = 255;
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, bytes);
        bmp.UnlockBits(data);
    }
}
'@
Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing

function Find-Segments([int[]]$counts, [int]$minGap, [int]$minWidth) {
  $segs = New-Object System.Collections.Generic.List[object]
  $inSeg = $false; $start = 0; $gap = 0
  for ($i = 0; $i -lt $counts.Length; $i++) {
    if ($counts[$i] -gt 0) {
      if (-not $inSeg) { $inSeg = $true; $start = $i }
      $gap = 0
    } elseif ($inSeg) {
      $gap++
      if ($gap -ge $minGap) {
        $end = $i - $gap
        if (($end - $start + 1) -ge $minWidth) { $segs.Add(@{ s = $start; e = $end }) }
        $inSeg = $false; $gap = 0
      }
    }
  }
  if ($inSeg) {
    $end = $counts.Length - 1
    while ($end -gt $start -and $counts[$end] -eq 0) { $end-- }
    if (($end - $start + 1) -ge $minWidth) { $segs.Add(@{ s = $start; e = $end }) }
  }
  return $segs
}

foreach ($entry in $sheets) {
  $world = $entry.world
  $outDir = Join-Path $outBase $world
  New-Item -ItemType Directory -Force -Path $outDir | Out-Null

  $src = New-Object System.Drawing.Bitmap($entry.file)
  $w = $src.Width; $h = $src.Height
  $bg = $src.GetPixel(6, 6)

  $work = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($work)
  $g.DrawImage($src, 0, 0, $w, $h)
  $g.Dispose(); $src.Dispose()

  # Strict tolerance 13 preserves dark steel outlines, stripes & inner shadows!
  [FastSlicer]::RemoveBg($work, $bg.R, $bg.G, $bg.B, 13)

  $rowCounts = New-Object 'int[]' $h
  for ($y = 0; $y -lt $h; $y++) {
    $cnt = 0
    for ($x = 0; $x -lt $w; $x++) { if ($work.GetPixel($x, $y).A -gt 40) { $cnt++ } }
    $rowCounts[$y] = $cnt
  }
  $rowBands = Find-Segments $rowCounts 12 40
  Write-Output "=== $world : $($rowBands.Count) rows ==="

  for ($r = 0; $r -lt $rowBands.Count -and $r -lt $entry.rows.Count; $r++) {
    $rb = $rowBands[$r]
    $names = $entry.rows[$r]
    $colCounts = New-Object 'int[]' $w
    for ($x = 0; $x -lt $w; $x++) {
      $cnt = 0
      for ($y = $rb.s; $y -le $rb.e; $y++) { if ($work.GetPixel($x, $y).A -gt 40) { $cnt++ } }
      $colCounts[$x] = $cnt
    }
    $colSegs = Find-Segments $colCounts 12 24
    Write-Output "  Row $($r+1): $($colSegs.Count) / $($names.Count)"

    for ($c = 0; $c -lt $colSegs.Count -and $c -lt $names.Count; $c++) {
      $name = $names[$c]
      if ($name -like "*-raw") { continue } # Keep already-cleaned rotating saws/plasma-ring!
      $cs2 = $colSegs[$c]
      $minY = $rb.e; $maxY = $rb.s
      for ($y = $rb.s; $y -le $rb.e; $y++) {
        for ($x = $cs2.s; $x -le $cs2.e; $x++) {
          if ($work.GetPixel($x, $y).A -gt 40) {
            if ($y -lt $minY) { $minY = $y }
            if ($y -gt $maxY) { $maxY = $y }
          }
        }
      }
      $sw = $cs2.e - $cs2.s + 1
      $sh = $maxY - $minY + 1
      if ($sw -le 0 -or $sh -le 0) { continue }

      $tile = New-Object System.Drawing.Bitmap($sw, $sh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $tg = [System.Drawing.Graphics]::FromImage($tile)
      $tg.Clear([System.Drawing.Color]::Transparent)
      $tg.DrawImage($work, (New-Object System.Drawing.Rectangle(0, 0, $sw, $sh)), (New-Object System.Drawing.Rectangle($cs2.s, $minY, $sw, $sh)), [System.Drawing.GraphicsUnit]::Pixel)
      $tg.Dispose()

      # Restore solid dark outlines on enclosed doors/pistons/switches (skip open grates/cages/rings!).
      if ($name -match "door|piston|switch|lever|boulder|chomper|asteroid") {
        [FastSlicer]::FillInteriorDarkHoles($tile, 26, 22, 30)
      }

      $maxDim = [Math]::Max($sw, $sh)
      $scale = if ($maxDim -gt 128) { 128.0 / $maxDim } else { 1.0 }
      $dw = [Math]::Max(1, [int][Math]::Round($sw * $scale))
      $dh = [Math]::Max(1, [int][Math]::Round($sh * $scale))

      $out = New-Object System.Drawing.Bitmap($dw, $dh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $og = [System.Drawing.Graphics]::FromImage($out)
      $og.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
      $og.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
      $og.Clear([System.Drawing.Color]::Transparent)
      $og.DrawImage($tile, 0, 0, $dw, $dh)
      $og.Dispose(); $tile.Dispose()

      $out.Save((Join-Path $outDir "$name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
      $out.Dispose()
    }
  }
  $work.Dispose()
}
Write-Output "Re-slice complete!"
