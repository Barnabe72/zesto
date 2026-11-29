@echo off
rem Lance ZESTO sur cet ordinateur (double-clic).
rem 1re fois : installe les dependances et cree un .env avec les donnees fictives.
chcp 65001 >nul
cd /d "%~dp0"
title ZESTO

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe. Telechargez la version LTS sur https://nodejs.org puis relancez.
  start https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installation des dependances, une minute...
  call npm install
  if errorlevel 1 ( pause & exit /b 1 )
)

if not exist .env (
  echo Creation du fichier .env avec les donnees fictives.
  > .env echo DATA_PROVIDER=mock
  >> .env echo LECTURE_SEULE=1
)

echo.
echo ZESTO demarre : la page va s'ouvrir sur http://localhost:5173
echo Pour arreter : fermez cette fenetre.
echo.
start "" cmd /c "timeout /t 6 >nul & start http://localhost:5173"
call npm run dev
pause
