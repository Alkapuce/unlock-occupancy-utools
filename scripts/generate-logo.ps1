param(
    [string]$OutputPath = "C:\Users\qpj\project\Workspaces\UnlockOccupancyUtools\package\logo.png",
    [int]$Size = 256
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$bitmap = [System.Drawing.Bitmap]::new($Size, $Size)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)

try {
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.Clear([System.Drawing.Color]::Transparent)

    $rect = [System.Drawing.RectangleF]::new(0, 0, $Size, $Size)
    $backgroundPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $corner = [float]($Size * 0.23)
    $diameter = $corner * 2

    $backgroundPath.AddArc(0, 0, $diameter, $diameter, 180, 90)
    $backgroundPath.AddArc($Size - $diameter, 0, $diameter, $diameter, 270, 90)
    $backgroundPath.AddArc($Size - $diameter, $Size - $diameter, $diameter, $diameter, 0, 90)
    $backgroundPath.AddArc(0, $Size - $diameter, $diameter, $diameter, 90, 90)
    $backgroundPath.CloseFigure()

    $gradient = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
        $rect,
        [System.Drawing.Color]::FromArgb(255, 11, 71, 54),
        [System.Drawing.Color]::FromArgb(255, 16, 135, 118),
        45.0
    )
    $graphics.FillPath($gradient, $backgroundPath)

    $glowBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(60, 202, 255, 219))
    $graphics.FillEllipse(
        $glowBrush,
        [float]($Size * 0.52),
        [float]($Size * 0.08),
        [float]($Size * 0.34),
        [float]($Size * 0.34)
    )

    $shadowBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(40, 0, 0, 0))
    $graphics.FillEllipse(
        $shadowBrush,
        [float]($Size * 0.28),
        [float]($Size * 0.70),
        [float]($Size * 0.44),
        [float]($Size * 0.12)
    )

    $lockPen = [System.Drawing.Pen]::new([System.Drawing.Color]::White, [float]($Size * 0.06))
    $lockPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $lockPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $lockPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    $bodyX = [float]($Size * 0.27)
    $bodyY = [float]($Size * 0.44)
    $bodyW = [float]($Size * 0.46)
    $bodyH = [float]($Size * 0.30)
    $bodyCorner = [float]($Size * 0.07)
    $bodyPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $bodyD = $bodyCorner * 2
    $bodyPath.AddArc($bodyX, $bodyY, $bodyD, $bodyD, 180, 90)
    $bodyPath.AddArc($bodyX + $bodyW - $bodyD, $bodyY, $bodyD, $bodyD, 270, 90)
    $bodyPath.AddArc($bodyX + $bodyW - $bodyD, $bodyY + $bodyH - $bodyD, $bodyD, $bodyD, 0, 90)
    $bodyPath.AddArc($bodyX, $bodyY + $bodyH - $bodyD, $bodyD, $bodyD, 90, 90)
    $bodyPath.CloseFigure()

    $bodyFill = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(235, 255, 255, 255))
    $graphics.FillPath($bodyFill, $bodyPath)

    $innerBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 15, 96, 74))
    $graphics.FillRectangle(
        $innerBrush,
        [float]($Size * 0.34),
        [float]($Size * 0.51),
        [float]($Size * 0.32),
        [float]($Size * 0.16)
    )

    $shacklePath = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $shackleRect = [System.Drawing.RectangleF]::new(
        [float]($Size * 0.31),
        [float]($Size * 0.18),
        [float]($Size * 0.30),
        [float]($Size * 0.34)
    )
    $shacklePath.AddArc($shackleRect, 205, 240)
    $graphics.DrawPath($lockPen, $shacklePath)

    $openPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 190, 255, 223), [float]($Size * 0.055))
    $openPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $openPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $graphics.DrawLine(
        $openPen,
        [float]($Size * 0.57),
        [float]($Size * 0.24),
        [float]($Size * 0.72),
        [float]($Size * 0.15)
    )

    $boltBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 212, 255, 84))
    $bolt = @(
        [System.Drawing.PointF]::new([float]($Size * 0.54), [float]($Size * 0.49)),
        [System.Drawing.PointF]::new([float]($Size * 0.48), [float]($Size * 0.61)),
        [System.Drawing.PointF]::new([float]($Size * 0.55), [float]($Size * 0.61)),
        [System.Drawing.PointF]::new([float]($Size * 0.49), [float]($Size * 0.73)),
        [System.Drawing.PointF]::new([float]($Size * 0.61), [float]($Size * 0.58)),
        [System.Drawing.PointF]::new([float]($Size * 0.54), [float]($Size * 0.58))
    )
    $graphics.FillPolygon($boltBrush, $bolt)

    $sparkPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(235, 255, 240, 186), [float]($Size * 0.03))
    $sparkPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $sparkPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $graphics.DrawLine(
        $sparkPen,
        [float]($Size * 0.73),
        [float]($Size * 0.28),
        [float]($Size * 0.83),
        [float]($Size * 0.22)
    )
    $graphics.DrawLine(
        $sparkPen,
        [float]($Size * 0.76),
        [float]($Size * 0.34),
        [float]($Size * 0.85),
        [float]($Size * 0.36)
    )
    $graphics.DrawLine(
        $sparkPen,
        [float]($Size * 0.70),
        [float]($Size * 0.20),
        [float]($Size * 0.71),
        [float]($Size * 0.09)
    )

    $directory = Split-Path -Parent $OutputPath
    if (-not (Test-Path -LiteralPath $directory)) {
        New-Item -ItemType Directory -Path $directory -Force | Out-Null
    }

    $tempOutputPath = Join-Path $directory ("logo-" + [guid]::NewGuid().ToString() + ".png")
    $bitmap.Save($tempOutputPath, [System.Drawing.Imaging.ImageFormat]::Png)

    if (Test-Path -LiteralPath $OutputPath) {
        Remove-Item -LiteralPath $OutputPath -Force
    }

    Move-Item -LiteralPath $tempOutputPath -Destination $OutputPath -Force
}
finally {
    $graphics.Dispose()
    $bitmap.Dispose()
}
