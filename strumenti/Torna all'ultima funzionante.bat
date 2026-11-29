@echo off
cd /d "%~dp0.."
echo Rimetto le pagine di Fay Live com'erano nell'ultima versione segnata come funzionante.
echo Non si cancella niente: si crea una versione nuova, e poi serve il Push in GitHub Desktop.
echo.
choice /c SN /m "Procedo"
if errorlevel 2 goto fine
powershell -NoProfile -ExecutionPolicy Bypass -File "strumenti\versioni.ps1" -Torna
:fine
echo.
pause
