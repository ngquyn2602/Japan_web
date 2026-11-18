@echo off
title Japan Web - Backend API
cd /d "%~dp0apps\api"
echo ========================================================
echo   Dang khoi dong Japan Web API (http://localhost:8000)
echo ========================================================
uv run uvicorn app.main:app --reload --port 8000
pause
