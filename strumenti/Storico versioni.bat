@echo off
cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "strumenti\versioni.ps1"
echo.
pause
