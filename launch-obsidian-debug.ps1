# Simple version
Get-Process -Name "Obsidian" -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
Start-Process "C:\Users\patri\AppData\Local\Programs\Obsidian\Obsidian.exe" -ArgumentList "obsidian://open?vault=ObsidianDev","--remote-debugging-port=8315"
Write-Host "Obsidian launched with debug port 8315" -ForegroundColor Green
