Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class CleanRosterCutout {
    public static Bitmap Process(Bitmap srcInput, int targetH) {
        int w = srcInput.Width;
        int h = srcInput.Height;
        Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(bmp)) { g.DrawImage(srcInput, 0, 0, w, h); }

        Rectangle rect = new Rectangle(0, 0, w, h);
        BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = data.Stride;
        byte[] bytes = new byte[stride * h];
        Marshal.Copy(data.Scan0, bytes, 0, bytes.Length);

        // Step 1: Identify solid pure-black character outline pixels (barrier for flood-fill).
        bool[] dark = new bool[w * h];
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int p = y * stride + x * 4;
                int r = bytes[p+2], g = bytes[p+1], b = bytes[p];
                int mx = Math.Max(r, Math.Max(g, b));
                int mn = Math.Min(r, Math.Min(g, b));
                // Pure dark outline pixel (low brightness, nearly neutral).
                if (mx <= 14 && (mx - mn) <= 10) dark[y * w + x] = true;
            }
        }

        // Step 2: Seal 1-pixel anti-aliased hairline gaps inside outlines (barrier dilation for flood-fill only).
        bool[] barrier = new bool[w * h];
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int idx = y * w + x;
                if (dark[idx]) { barrier[idx] = true; continue; }
                // If sandwiched horizontally OR vertically between two outline pixels, seal the gap.
                bool hGap = (x > 0 && x < w - 1 && dark[idx - 1] && dark[idx + 1]);
                bool vGap = (y > 0 && y < h - 1 && dark[idx - w] && dark[idx + w]);
                if (hGap || vGap) barrier[idx] = true;
            }
        }

        // Step 3: Flood-fill ONLY smooth background from the top/left/right margins (never piercing barrier!).
        bool[] isBg = new bool[w * h];
        Queue<int> q = new Queue<int>();

        int[] dx = { -1, 1, 0, 0 };
        int[] dy = { 0, 0, -1, 1 };

        // Seed only outer edge pixels that aren't outline/bright-accent.
        for (int x = 0; x < w; x++) {
            foreach (int y in new[] { 0, 1, h - 1, h - 2 }) {
                int i = y * w + x;
                int p = y * stride + x * 4;
                int r = bytes[p+2], g = bytes[p+1], b = bytes[p];
                int mx = Math.Max(r, Math.Max(g, b));
                int mn = Math.Min(r, Math.Min(g, b));
                if (!isBg[i] && !barrier[i] && mx > 12 && mx < 110 && (mx - mn) < 44) {
                    isBg[i] = true; q.Enqueue(i);
                }
            }
        }
        // Left border (avoid touching very bottom shoe) and right border upper region.
        for (int y = 0; y < h; y++) {
            foreach (int x in new[] { 0, 1, w - 1 }) {
                int i = y * w + x;
                int p = y * stride + x * 4;
                int r = bytes[p+2], g = bytes[p+1], b = bytes[p];
                int mx = Math.Max(r, Math.Max(g, b));
                if (!isBg[i] && !barrier[i] && mx > 12 && mx < 80) {
                    // On right edge near bottom, only seed if color matches typical ambient dark bg (low saturation).
                    int mn = Math.Min(r, Math.Min(g, b));
                    if (x == w - 1 && (mx - mn) > 28) continue;
                    isBg[i] = true; q.Enqueue(i);
                }
            }
        }

        while (q.Count > 0) {
            int cur = q.Dequeue();
            int cx = cur % w, cy = cur / w;
            int cp = cy * stride + cx * 4;
            int cr = bytes[cp+2], cg = bytes[cp+1], cb = bytes[cp];

            for (int d = 0; d < 4; d++) {
                int nx = cx + dx[d], ny = cy + dy[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                int ni = ny * w + nx;
                if (isBg[ni] || barrier[ni]) continue;
                int np = ny * stride + nx * 4;
                int nr = bytes[np+2], ng = bytes[np+1], nb = bytes[np];
                int mx = Math.Max(nr, Math.Max(ng, nb));
                int mn = Math.Min(nr, Math.Min(ng, nb));
                if (mx >= 112 || (mx - mn) >= 44) continue;
                int diff = Math.Abs(nr - cr) + Math.Abs(ng - cg) + Math.Abs(nb - cb);
                if (diff <= 14) {
                    isBg[ni] = true;
                    q.Enqueue(ni);
                }
            }
        }

        // Apply transparency to background pixels.
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                if (isBg[y * w + x]) {
                    bytes[y * stride + x * 4 + 3] = 0;
                }
            }
        }

        // Keep ONLY the largest connected component (removes stray neighbor fragments on crop edge!).
        int[] comp = new int[w * h];
        List<int> sizes = new List<int> { 0 };
        int cid = 0;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int idx = y * w + x;
                if (bytes[y * stride + x * 4 + 3] == 0 || comp[idx] != 0) continue;
                cid++; int cnt = 0; q.Clear(); comp[idx] = cid; q.Enqueue(idx);
                while (q.Count > 0) {
                    int c = q.Dequeue(); cnt++;
                    int cx = c % w, cy = c / w;
                    for (int d = 0; d < 4; d++) {
                        int nx = cx + dx[d], ny = cy + dy[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int ni = ny * w + nx;
                        if (comp[ni] == 0 && bytes[ny * stride + nx * 4 + 3] > 0) {
                            comp[ni] = cid; q.Enqueue(ni);
                        }
                    }
                }
                sizes.Add(cnt);
            }
        }
        int best = 1;
        for (int k = 2; k < sizes.Count; k++) if (sizes[k] > sizes[best]) best = k;

        int minX = w, minY = h, maxX = 0, maxY = 0;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int c = comp[y * w + x];
                if (c == 0) continue;
                if (c != best) { bytes[y * stride + x * 4 + 3] = 0; continue; }
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
        }

        // Fill enclosed single-frame transparent holes? Wait: leave internal hair gaps natural!
        Marshal.Copy(bytes, 0, data.Scan0, bytes.Length);
        bmp.UnlockBits(data);

        int pad = 2;
        int x0 = Math.Max(0, minX - pad), y0 = Math.Max(0, minY - pad);
        int x1 = Math.Min(w - 1, maxX + pad), y1 = Math.Min(h - 1, maxY + pad);
        int cw = Math.Max(1, x1 - x0 + 1), ch = Math.Max(1, y1 - y0 + 1);

        int outW = Math.Max(1, (int)Math.Round(cw * ((double)targetH / ch)));
        Bitmap res = new Bitmap(outW, targetH, PixelFormat.Format32bppArgb);
        using (Graphics og = Graphics.FromImage(res)) {
            og.InterpolationMode = InterpolationMode.NearestNeighbor;
            og.PixelOffsetMode = PixelOffsetMode.Half;
            og.SmoothingMode = SmoothingMode.None;
            og.Clear(Color.Transparent);
            og.DrawImage(bmp, new Rectangle(0, 0, outW, targetH), new Rectangle(x0, y0, cw, ch), GraphicsUnit.Pixel);
        }
        bmp.Dispose();
        return res;
    }
}
"@

$srcDir = "C:\Users\RAM\.gemini\antigravity\brain\c3687f64-09f1-4bf1-b7b8-342bdcb933bc\scratch\skins20"
$outDir = "d:\WORK & CODING\WORKSTATION\HACKATHON WORKSPACE\DEADLOOP\public\assets\characters\roster"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
Get-ChildItem $outDir -Filter "*.png" | Remove-Item -Force

foreach ($f in (Get-ChildItem $srcDir -Filter "*.png" | Sort-Object Name)) {
  $src = [System.Drawing.Bitmap]::FromFile($f.FullName)
  $out = [CleanRosterCutout]::Process($src, 128)
  $name = $f.BaseName.ToLower() + ".png"
  $out.Save("$outDir\$name", [System.Drawing.Imaging.ImageFormat]::Png)
  $sz = (Get-Item "$outDir\$name").Length
  Write-Output "$name | $($out.Width)x$($out.Height) | $sz B"
  $out.Dispose(); $src.Dispose()
}
