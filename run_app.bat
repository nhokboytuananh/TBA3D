@echo off
chcp 65001 >nul
echo ============================================================
echo   SubstationCAD 3D - Phan mem Thiet ke Tram Bien Ap 3D EVN
echo ============================================================
cd /d "%~dp0"
set TEMP=%~dp0.tmp
set TMP=%~dp0.tmp
if not exist "%TEMP%" mkdir "%TEMP%"
start "" http://127.0.0.1:8765
python server.py
pause
