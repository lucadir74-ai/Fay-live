@echo off
rem Motore interno: avvia solo il server. Non aprirlo a mano, usa "Fay Live.bat".
title Fay Live - PC centrale
cd /d "%~dp0"
rem un clic dentro questa finestra non deve mettere in pausa il programma (vedi rete.ps1)
start "" /b powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0rete.ps1" -Azione finestra
node\node.exe --disable-warning=ExperimentalWarning server.mjs
rem 77 = Fay Live e' stato chiuso con la sua X: si chiude anche questa finestra
if "%errorlevel%"=="77" exit 0
echo.
echo Il PC centrale si e' fermato.
if exist "%~dp0riserva\versione.json" echo Se si e' fermato da solo dopo un aggiornamento: doppio clic su "Torna alla versione di prima.bat".
echo Premi un tasto per chiudere.
pause >nul