# ОТКРЫТЬ АРХИВ одним щелчком (для автора): если локальный сервер не запущен — запускает его
# в свёрнутом окне на постоянном адресе http://localhost:5173/, ждёт и открывает браузер.
# Если уже запущен — просто открывает страницу. Ярлык на рабочем столе ведёт сюда через «Открыть архив.cmd».
$root = Split-Path $PSScriptRoot
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
$url = 'http://localhost:5173/'
function Test-Up { [bool](Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue) }

# Устаревшие «замки» Vite (node_modules/.vite/lock): после аварийного выхода в них остаётся PID,
# который Windows уже отдала другому процессу, и Vite отказывается стартовать. Сервер молчит —
# значит, замок чужой: удаляем те, чей процесс не является живым vite этого проекта.
function Clear-StaleLocks {
	$dir = Join-Path $root 'node_modules\.vite\lock'
	if (-not (Test-Path $dir)) { return }
	foreach ($f in Get-ChildItem $dir -Filter *.json) {
		$lockPid = $null
		try { $lockPid = (Get-Content $f.FullName -Raw | ConvertFrom-Json).pid } catch {}
		$p = $null
		if ($lockPid) { $p = Get-CimInstance Win32_Process -Filter "ProcessId=$lockPid" -ErrorAction SilentlyContinue }
		$alive = $p -and $p.CommandLine -like '*archive*vite*'
		if (-not $alive) { Remove-Item $f.FullName -Force -ErrorAction SilentlyContinue }
	}
}
if (-not (Test-Up)) {
	Clear-StaleLocks
	Write-Host 'Запускаю архив... (первый раз — до минуты)'
	# отдельное свёрнутое окно = сервер; закрыть его = выключить архив
	Start-Process cmd.exe -WorkingDirectory $root -WindowStyle Minimized -ArgumentList '/k', 'title AN ARCHIVE OF US - server (keep open) && npm.cmd run dev -- --port 5173 --strictPort'
	$t = 0
	while (-not (Test-Up) -and $t -lt 120) { Start-Sleep -Milliseconds 500; $t++ }
	if (-not (Test-Up)) { Write-Host 'Не получилось запустить. Открой свёрнутое окно «server» и покажи его Claude.'; Read-Host 'Enter — закрыть'; exit 1 }
}
Start-Process $url

