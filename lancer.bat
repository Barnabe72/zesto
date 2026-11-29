@echo off
rem ZESTO avec les vraies donnees Airtable, en LECTURE SEULE (rien n'est ecrit dans Airtable).
rem Le jeton Airtable est demande une seule fois, puis garde sur ce PC (fichier .env).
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
  echo Installation, une minute...
  call npm install
  if errorlevel 1 ( pause & exit /b 1 )
)

set "PRET="
if exist .env findstr /b /r /c:"AIRTABLE_TOKEN=pat" .env >nul 2>nul && set "PRET=1"

:jeton
if not defined PRET (
  echo.
  echo  Premiere fois : colle ton jeton Airtable ^(clic droit = coller^) puis Entree.
  set "JETON="
  set /p "JETON=Jeton : "
)
if not defined PRET if not defined JETON goto jeton
if not defined PRET (
  > .env echo DATA_PROVIDER=airtable
  >> .env echo AIRTABLE_TOKEN=%JETON%
  >> .env echo LECTURE_SEULE=1
)

rem Ferme une ancienne ZESTO restee ouverte (ports 5173 et 3000)
for %%P in (5173 3000) do (
  for /f "tokens=5" %%I in ('netstat -ano ^| findstr /r /c:":%%P .*LISTENING"') do taskkill /PID %%I /F >nul 2>nul
)

echo.
echo ZESTO demarre sur http://localhost:5173 - pour arreter : fermez cette fenetre.
echo.
rem La page s'ouvre toute seule des que ZESTO est pret
set "ZESTO_OUVRIR=1"
call npm run dev
pause
