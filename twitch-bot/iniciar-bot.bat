@echo off
chcp 65001 >nul
title BOT GUTACREW — VALORANT COLLECTION (!pack / !album / !top)
cd /d "%~dp0"

echo ====================================================================
echo   VALORANT COLLECTION ^| GUTACREW — Bot Oficial de Chat de Twitch
echo   Canal: #gutaardo16_  ^|  Web: https://valorantcards.com
echo ====================================================================
echo.

if not exist ".env" (
  echo [ERROR] No se encontro el archivo .env en:
  echo         %~dp0.env
  echo         Copia .env.example a .env y rellena tus credenciales.
  echo.
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado o no esta en el PATH.
  echo         Instala Node.js 22 LTS desde https://nodejs.org/
  echo.
  pause
  exit /b 1
)

:loop
echo [%TIME%] Iniciando bot_gutacrew...
echo (Deja esta ventana abierta durante tu directo. Pulsa Ctrl+C para cerrarlo.)
echo.
node --env-file=.env src/bot.ts
set EXIT_CODE=%ERRORLEVEL%

if "%EXIT_CODE%"=="0" (
  echo.
  echo Bot cerrado correctamente.
  pause
  exit /b 0
)

echo.
echo [AVISO] El bot se detuvo (codigo %EXIT_CODE%). Reiniciando en 5 segundos...
echo         Pulsa Ctrl+C si quieres cancelar el reinicio.
timeout /t 5 /nobreak >nul
goto loop
