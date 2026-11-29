@echo off
cd /d "%~dp0.."
echo Segna la versione di Fay Live di adesso come FUNZIONANTE (provata sul PC vero).
echo Poi, se qualcosa si rompe, "Torna all'ultima funzionante.bat" riporta qui.
powershell -NoProfile -ExecutionPolicy Bypass -File "strumenti\versioni.ps1" -Segna -Chiedi
echo.
pause
