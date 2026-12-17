@echo off
title P2B SuperApp Terintegrasi - UIN Maliki Malang
cd /d "%~dp0"

echo ======================================================================
echo   P2B SUPERAPP TERINTEGRASI - UIN Maulana Malik Ibrahim Malang
echo   Portal Publik + Dashboard P2B + SiCAKeP v1.5 + SiCanTik V2.1
echo   URL: http://127.0.0.1:8080
echo ======================================================================
echo.
echo   Login Admin Awal (Kepala P2B):
echo     Username : kepala.p2b
echo     Password : AdminP2B#2026!UIN
echo.
echo   Tekan Ctrl + C untuk menghentikan server.
echo ======================================================================
echo.

start "" http://127.0.0.1:8080

if exist "venv\Scripts\python.exe" (
    venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload
    goto end
)

where python >nul 2>nul
if %ERRORLEVEL% equ 0 (
    python -m uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload
    goto end
)

where py >nul 2>nul
if %ERRORLEVEL% equ 0 (
    py -3 -m uvicorn app.main:app --host 127.0.0.1 --port 8080 --reload
    goto end
)

echo [ERROR] Python tidak ditemukan. Instal Python 3.11+ lalu jalankan:
echo         pip install -r requirements.txt
pause
:end
