@echo off
title Asistente de Picking Fruver - Gestión de Despacho
cd /d "%~dp0"
echo ===================================================
echo   Iniciando Asistente de Picking Fruver
echo ===================================================
echo Iniciando servidor local...
echo El navegador se abrira automaticamente cuando este listo.
echo.
set AUTO_OPEN_BROWSER=1
.\.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
