$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assets = Join-Path (Resolve-Path '.').Path 'apps/client/assets'
$bitmap = [System.Drawing.Bitmap]::new(1024,1024)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#102d31'))
$heart = [System.Drawing.Drawing2D.GraphicsPath]::new()
$heart.StartFigure()
$heart.AddBezier(512,760,420,680,230,546,230,390)
$heart.AddBezier(230,390,230,235,415,203,512,355)
$heart.AddBezier(512,355,609,203,794,235,794,390)
$heart.AddBezier(794,390,794,546,604,680,512,760)
$heart.CloseFigure()
$brush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#e6b85f'))
$graphics.FillPath($brush,$heart)
$bitmap.Save((Join-Path $assets 'icon.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$brush.Dispose()
$heart.Dispose()
$graphics.Dispose()
$bitmap.Dispose()
