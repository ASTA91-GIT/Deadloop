Add-Type -AssemblyName System.Drawing

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class RosterAnimator {
    private static Bitmap MakeFrame(
        Bitmap src,
        int cellW,
        int cellH,
        float scaleX,
        float scaleY,
        float shearTopPx,
        float bobY,
        float legSplitPx,
        float legLiftA,
        float legLiftB,
        float leanDeg,
        string flash
    ) {
        Bitmap outBmp = new Bitmap(cellW, cellH, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(outBmp)) {
            g.InterpolationMode = InterpolationMode.NearestNeighbor;
            g.PixelOffsetMode = PixelOffsetMode.Half;
            g.SmoothingMode = SmoothingMode.None;
            g.Clear(Color.Transparent);

            float drawH = 56f * scaleY;
            float drawW = drawH * ((float)src.Width / src.Height) * (scaleX / Math.Max(0.1f, scaleY));
            // Keep width/height cleanly decoupled for dramatic pancake flat squash!
            float baseW = 56f * ((float)src.Width / src.Height);
            drawW = baseW * scaleX;
            drawH = 56f * scaleY;

            float footX = cellW * 0.5f;
            float footY = cellH - 4f + bobY;

            // Split torso/head (upper 64%) vs legs/boots (lower 36%) with overlap so boots never detach!
            int splitY = (int)Math.Round(src.Height * 0.62);
            int halfX = src.Width / 2;

            // Draw optional slight shear/lean around foot pivot.
            GraphicsState st = g.Save();
            g.TranslateTransform(footX, footY);
            g.RotateTransform(leanDeg);

            float legH = drawH * 0.40f;
            float halfDrawW = drawW * 0.5f;

            // Left leg slice (back leg)
            Rectangle srcL = new Rectangle(0, splitY, halfX, src.Height - splitY);
            RectangleF dstL = new RectangleF(-halfDrawW - legSplitPx, -legH - legLiftA, halfDrawW + 2f, legH);
            g.DrawImage(src, dstL, srcL, GraphicsUnit.Pixel);

            // Right leg slice (front leg)
            Rectangle srcR = new Rectangle(halfX, splitY, src.Width - halfX, src.Height - splitY);
            RectangleF dstR = new RectangleF(-2f + legSplitPx, -legH - legLiftB, halfDrawW + 2f, legH);
            g.DrawImage(src, dstR, srcR, GraphicsUnit.Pixel);

            // Upper body/head with subtle sprint shear.
            PointF[] upperQuad = new PointF[] {
                new PointF(-halfDrawW + shearTopPx, -drawH),
                new PointF( halfDrawW + shearTopPx, -drawH),
                new PointF(-halfDrawW, -legH + 5f),
            };
            Rectangle srcUpper = new Rectangle(0, 0, src.Width, splitY + 4);
            g.DrawImage(src, upperQuad, srcUpper, GraphicsUnit.Pixel);

            g.Restore(st);
        }

        if (flash != "none") {
            for (int y = 0; y < cellH; y++) {
                for (int x = 0; x < cellW; x++) {
                    Color c = outBmp.GetPixel(x, y);
                    if (c.A < 20) continue;
                    if (flash == "white") {
                        int r = Math.Min(255, (int)(c.R * 0.35 + 210));
                        int gr = Math.Min(255, (int)(c.G * 0.35 + 150));
                        int b = Math.Min(255, (int)(c.B * 0.35 + 150));
                        outBmp.SetPixel(x, y, Color.FromArgb(c.A, r, gr, b));
                    } else if (flash == "red") {
                        int r = Math.Min(255, (int)(c.R * 0.65 + 145));
                        int gr = (int)(c.G * 0.42);
                        int b = (int)(c.B * 0.42);
                        outBmp.SetPixel(x, y, Color.FromArgb(c.A, r, gr, b));
                    } else if (flash == "flat") {
                        // Subtle bright cream-impact edge tint on initial pancake splat.
                        int r = Math.Min(255, (int)(c.R * 0.72 + 70));
                        int gr = Math.Min(255, (int)(c.G * 0.72 + 60));
                        int b = Math.Min(255, (int)(c.B * 0.72 + 45));
                        outBmp.SetPixel(x, y, Color.FromArgb(c.A, r, gr, b));
                    }
                }
            }
        }

        return outBmp;
    }

    public static void BuildSheet(string srcPath, string dstPath) {
        const int cellW = 80;
        const int cellH = 74;
        const int cols = 6;
        const int rows = 4;

        using (Bitmap src = new Bitmap(srcPath))
        using (Bitmap sheet = new Bitmap(cellW * cols, cellH * rows, PixelFormat.Format32bppArgb))
        using (Graphics sg = Graphics.FromImage(sheet)) {
            sg.InterpolationMode = InterpolationMode.NearestNeighbor;
            sg.PixelOffsetMode = PixelOffsetMode.Half;
            sg.SmoothingMode = SmoothingMode.None;
            sg.Clear(Color.Transparent);

            Action<int, float, float, float, float, float, float, float, float, string> put =
                (idx, sx, sy, shear, bob, split, la, lb, lean, fl) => {
                    using (Bitmap f = MakeFrame(src, cellW, cellH, sx, sy, shear, bob, split, la, lb, lean, fl)) {
                        int cx = (idx % cols) * cellW;
                        int cy = (idx / cols) * cellH;
                        sg.DrawImage(f, cx, cy, cellW, cellH);
                    }
                };

            // 0..3: IDLE (4 frames — crisp breathing rhythm & subtle settle)
            put(0, 1.00f, 1.00f,  0.0f,  0.0f, 0.0f, 0.0f, 0.0f,  0.0f, "none");
            put(1, 1.03f, 0.97f,  0.6f,  0.5f, 0.0f, 0.0f, 0.0f,  0.5f, "none");
            put(2, 1.05f, 0.94f,  1.0f,  0.8f, 0.2f, 0.0f, 0.0f,  1.0f, "none");
            put(3, 1.02f, 0.98f,  0.4f,  0.3f, 0.0f, 0.0f, 0.0f,  0.5f, "none");

            // 4..7: WALK (4 frames — steady leg stride & subtle bob)
            put(4, 1.00f, 1.00f,  2.2f, -1.0f,  4.0f, 0.0f, 2.5f,  4.0f, "none");
            put(5, 0.98f, 1.03f,  1.6f, -3.0f,  0.5f, 3.0f, 0.0f,  3.0f, "none");
            put(6, 1.00f, 1.00f,  2.2f, -1.0f, -4.0f, 2.5f, 0.0f,  4.0f, "none");
            put(7, 0.98f, 1.03f,  1.6f, -3.0f, -0.5f, 0.0f, 3.0f,  3.0f, "none");

            // 8..11: RUN (4 frames — bold forward sprint lean, connected stride & big hop)
            put(8,  1.05f, 0.94f,  5.0f, -1.5f,  3.8f, 0.5f, 3.0f, 10.0f, "none");
            put(9,  0.94f, 1.07f,  6.0f, -6.0f,  1.6f, 4.0f, 0.5f, 12.0f, "none");
            put(10, 1.05f, 0.94f,  5.0f, -1.5f, -3.8f, 3.0f, 0.5f, 10.0f, "none");
            put(11, 0.94f, 1.07f,  6.0f, -6.0f, -1.6f, 0.5f, 4.0f, 12.0f, "none");

            // 12..13: JUMP (2 frames — explosive stretch & apex tuck)
            put(12, 0.85f, 1.16f,  2.0f, -5.0f,  2.4f, 0.5f, 3.5f,  6.0f, "none");
            put(13, 1.05f, 0.93f,  1.0f, -8.0f,  3.0f, 3.0f, 3.0f,  2.0f, "none");

            // 14..15: FALL (2 frames — stretched vertical drop & flared air brace)
            put(14, 0.86f, 1.15f, -2.5f, -4.0f,  2.8f, 2.0f, 0.5f, -5.0f, "none");
            put(15, 0.94f, 1.07f, -1.5f, -2.0f,  3.2f, 1.5f, 2.5f, -2.0f, "none");

            // 16: WALL-SLIDE (braced lean against wall)
            put(16, 0.95f, 1.02f, -4.0f, -1.0f,  3.0f, 4.5f, 0.0f, -12.0f, "none");

            // 17..19: HURT (3 frames — crisp white/red recoil stagger)
            put(17, 1.08f, 0.92f, -5.5f, -4.0f,  4.0f, 3.0f, 1.0f, -16.0f, "white");
            put(18, 1.04f, 0.95f, -4.0f, -1.0f,  3.0f, 2.0f, 1.0f, -11.0f, "red");
            put(19, 1.00f, 1.00f, -1.5f,  0.0f,  1.0f, 0.0f, 0.0f,  -5.0f, "none");

            // 20..23: FLAT (0.5s heavy landing pancake splat -> wobble -> hold flat -> elastic pop!)
            put(20, 1.92f, 0.21f,  0.0f,  0.0f,  2.0f, 0.0f, 0.0f,   0.0f, "flat");
            put(21, 1.66f, 0.29f,  1.5f,  0.0f,  1.0f, 0.0f, 0.0f,   0.0f, "none");
            put(22, 1.76f, 0.25f, -1.5f,  0.0f,  1.5f, 0.0f, 0.0f,   0.0f, "none");
            put(23, 0.88f, 1.14f,  0.0f, -2.0f,  0.0f, 0.0f, 0.0f,   0.0f, "none");

            sheet.Save(dstPath, ImageFormat.Png);
        }
    }
}
"@

$rosterDir = "d:\WORK & CODING\WORKSTATION\HACKATHON WORKSPACE\DEADLOOP\public\assets\characters\roster"
$outDir = "d:\WORK & CODING\WORKSTATION\HACKATHON WORKSPACE\DEADLOOP\public\assets\characters\sheets"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
Get-ChildItem $outDir -Filter "*.png" | Remove-Item -Force

# Generate 24-frame sheets for ALL 20 roster characters!
foreach ($f in (Get-ChildItem $rosterDir -Filter "*.png" | Sort-Object Name)) {
  $dst = "$outDir\$($f.BaseName)-sheet.png"
  [RosterAnimator]::BuildSheet($f.FullName, $dst)
  Write-Output "$($f.BaseName)-sheet.png | $((Get-Item $dst).Length) B"
}

# Also generate matching unified 24-frame sheets (including FLAT!) for both cyber armor suits!
$baseDir = "d:\WORK & CODING\WORKSTATION\HACKATHON WORKSPACE\DEADLOOP\public\assets\characters"
[RosterAnimator]::BuildSheet("$baseDir\hero-cyber.png", "$outDir\builtin-kai-sheet.png")
[RosterAnimator]::BuildSheet("$baseDir\hero-cyber-nova.png", "$outDir\builtin-nova-sheet.png")
Write-Output "builtin-kai-sheet.png | $((Get-Item "$outDir\builtin-kai-sheet.png").Length) B"
Write-Output "builtin-nova-sheet.png | $((Get-Item "$outDir\builtin-nova-sheet.png").Length) B"
