@echo off
rem Lance ZESTO avec les VRAIES donnees Airtable, en LECTURE SEULE (rien n'est ecrit dans Airtable).
rem Au premier lancement, demande le jeton Airtable et l'enregistre dans .env (sur ce PC uniquement).
chcp 65001 >nul
cd /d "%~dp0"
title ZESTO - vraies donnees (lecture seule)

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

set "AVEC_JETON="
if exist .env findstr /b /c:"DATA_PROVIDER=airtable" .env >nul 2>nul && findstr /b /r /c:"AIRTABLE_TOKEN=pat" .env >nul 2>nul && set "AVEC_JETON=1"

if not defined AVEC_JETON (
  echo.
  echo ============================================================
  echo  Colle ton jeton Airtable ^(il commence par pat^) puis Entree.
  echo  Clic droit dans cette fenetre = coller.
  echo  Il reste uniquement sur ce PC, dans le fichier .env
  echo ============================================================
  set /p "JETON=Jeton : "
)
if not defined AVEC_JETON (
  > .env echo DATA_PROVIDER=airtable
  >> .env echo AIRTABLE_TOKEN=%JETON%
  >> .env echo LECTURE_SEULE=1
  echo Jeton enregistre.
)

echo.
echo Verification de la connexion Airtable ^(lecture seule^)...
call npm run check:airtable
if errorlevel 1 (
  echo.
  echo Attention : la verification Airtable signale un probleme ^(voir ci-dessus^).
  echo Si le jeton est faux : fermez, supprimez le fichier .env puis relancez ce fichier.
  choice /m "Lancer ZESTO quand meme"
  if errorlevel 2 exit /b 1
)

echo.
echo ZESTO demarre avec les vraies donnees, en lecture seule.
echo La page va s'ouvrir sur http://localhost:5173 - pour arreter : fermez cette fenetre.
echo.
start "" cmd /c "timeout /t 6 >nul & start http://localhost:5173"
call npm run dev
pause
