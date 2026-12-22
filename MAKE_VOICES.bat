@echo off
title MAHANAGAR voice pack
echo Making the MAHANAGAR voice pack (about 800 lines, 5-10 minutes, needs internet)...
cd /d "%~dp0"
where python >nul 2>nul || (echo Python is not installed. Get it from https://www.python.org/downloads/ and tick "Add to PATH". & pause & exit /b)
python -m pip install --quiet edge-tts
python make_voices.py
pause
