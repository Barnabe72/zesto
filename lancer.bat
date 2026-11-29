@echo off
rem Lance ZESTO sur cet ordinateur (double-clic).
rem Demande le jeton Airtable pour les vraies donnees (en LECTURE SEULE) ; Entree sans jeton = donnees fictives.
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

set "MODE_REEL="
set "JETON="
if exist .env findstr /b /c:"DATA_PROVIDER=airtable" .env >nul 2>nul && set "MODE_REEL=1"

if not defined MODE_REEL (
  echo.
  echo ============================================================
  echo  VRAIES DONNEES : colle ton jeton Airtable ^(il commence par pat^)
  echo  puis Entree. Clic droit dans cette fenetre = coller.
  echo  DONNEES FICTIVES : appuie seulement sur Entree.
  echo ============================================================
  set /p "JETON=Jeton : "
)
if not defined MODE_REEL if defined JETON (
  > .env echo DATA_PROVIDER=airtable
  >> .env echo AIRTABLE_TOKEN=%JETON%
  >> .env echo LECTURE_SEULE=1
  echo Jeton enregistre sur ce PC : vraies donnees en lecture seule.
)
if not defined MODE_REEL if not defined JETON (
  > .env echo DATA_PROVIDER=mock
  >> .env echo LECTURE_SEULE=1
)

echo.
echo ZESTO demarre : la page va s'ouvrir sur http://localhost:5173
echo Pour arreter : fermez cette fenetre.
echo Pour revenir aux donnees fictives ou changer de jeton : supprimez le fichier .env
echo.
start "" cmd /c "timeout /t 6 >nul & start http://localhost:5173"
call npm run dev
pause
