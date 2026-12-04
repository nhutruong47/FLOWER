@echo off
rem FlowerChain: run the whole app locally from ONE window (TASK-023, TASK-027).
rem   run-local.bat        start PostgreSQL, the backend and both frontend apps in the background,
rem                        open one guide page in the browser, and keep this window as the control panel
rem   run-local.bat stop   stop the apps and the local PostgreSQL server
rem The apps run without their own windows; their logs go to %LOCALAPPDATA%\FlowerChain\logs.
rem Press a key in this window (or close it) to stop the apps.
rem Sample data (backend\dev-data\sample-data.sql) is loaded only into a database whose name ends in
rem "_dev". Set FC_SKIP_SAMPLE_DATA=1 to skip it.
rem No Docker and no admin rights needed (DEC-015, DEC-027). Secrets come from user environment
rem variables and are never printed.
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title FlowerChain - dang chay tren may

set "PG_BIN=%LOCALAPPDATA%\Programs\PostgreSQL16\pgsql\bin"
set "PG_DATA=%LOCALAPPDATA%\FlowerChain\pgdata"
set "PG_LOG=%LOCALAPPDATA%\FlowerChain\postgres.log"
set "LOG_DIR=%LOCALAPPDATA%\FlowerChain\logs"
if not defined FC_DB set "FC_DB=flowerchain_dev"
rem Port 8080 is used by another program on some machines, so the backend uses 18080 by default.
if not defined FC_BACKEND_PORT set "FC_BACKEND_PORT=18080"

if /i "%~1"=="stop" (
  call :stop_apps
  "%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" stop
  exit /b
)

echo.
echo  FlowerChain - chay toan bo he thong tren may nay
echo  ------------------------------------------------
echo [1/7] Kiem tra cong cu...
where java >nul 2>nul || (echo LOI: khong tim thay Java 21 tren PATH. & goto :fail)
where npm >nul 2>nul || (echo LOI: khong tim thay Node.js/npm tren PATH. & goto :fail)
if not exist "%PG_BIN%\pg_ctl.exe" (echo LOI: chua cai PostgreSQL portable tai "%PG_BIN%". & goto :fail)
if not defined SPRING_DATASOURCE_PASSWORD (echo LOI: chua dat bien moi truong SPRING_DATASOURCE_PASSWORD. Xem CLAUDE.md muc 3. & goto :fail)
call :port_busy %FC_BACKEND_PORT% && (echo LOI: cong %FC_BACKEND_PORT% dang bi chuong trinh khac dung. Chay "run-local.bat stop" hoac dat FC_BACKEND_PORT. & goto :fail)
call :port_busy 5173 && (echo LOI: cong 5173 dang bi dung. Chay "run-local.bat stop" truoc. & goto :fail)
call :port_busy 5174 && (echo LOI: cong 5174 dang bi dung. Chay "run-local.bat stop" truoc. & goto :fail)
if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"

echo [2/7] Bat PostgreSQL (database: %FC_DB%)...
"%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" status >nul 2>nul
if errorlevel 1 (
  "%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" -l "%PG_LOG%" -w start >nul 2>nul || (echo LOI: khong bat duoc PostgreSQL. Xem "%PG_LOG%". & goto :fail)
)
set "SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/%FC_DB%"
if not defined SPRING_DATASOURCE_USERNAME set "SPRING_DATASOURCE_USERNAME=flowerchain"
set "SERVER_PORT=%FC_BACKEND_PORT%"
set "FLOWERCHAIN_API_PROXY_TARGET=http://localhost:%FC_BACKEND_PORT%"
rem The backend has no default payment webhook secret (BUG-022). Without one in the user environment, this run
rem gets a random secret of 64 hex characters that is never shown, so no published value can sign a webhook here.
if not defined FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET call :webhook_secret
if not defined FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET (echo LOI: khong tao duoc khoa webhook ngau nhien. & goto :fail)

if not exist "frontend\node_modules" (
  echo [3/7] Cai thu vien giao dien lan dau, can Internet, mat vai phut...
  pushd frontend
  call npm ci --no-audit --no-fund || (popd & echo LOI: npm ci that bai. & goto :fail)
  popd
) else (
  echo [3/7] Thu vien giao dien da co san.
)

echo [4/7] Khoi dong backend (chay ngam, nhat ky: "%LOG_DIR%\backend.log")...
start "" /b cmd /c "cd /d backend && .\mvnw.cmd -q clean spring-boot:run > "%LOG_DIR%\backend.log" 2>&1 < nul"
call :wait_http "http://localhost:%FC_BACKEND_PORT%/actuator/health" 150 || (echo LOI: backend chua chay duoc sau 5 phut. Xem "%LOG_DIR%\backend.log". & goto :fail_stop)
echo       Backend san sang: http://localhost:%FC_BACKEND_PORT%

echo [5/7] Nap du lieu mau...
call :seed

echo [6/7] Khoi dong cua hang va trang quan tri (chay ngam)...
start "" /b cmd /c "cd /d frontend && npm run dev --workspace=@flowerchain/storefront > "%LOG_DIR%\storefront.log" 2>&1 < nul"
start "" /b cmd /c "cd /d frontend && npm run dev --workspace=@flowerchain/admin > "%LOG_DIR%\admin.log" 2>&1 < nul"
call :wait_http "http://localhost:5173/" 60 || (echo LOI: cua hang chua chay. Xem "%LOG_DIR%\storefront.log". & goto :fail_stop)
call :wait_http "http://localhost:5174/" 60 || (echo LOI: trang quan tri chua chay. Xem "%LOG_DIR%\admin.log". & goto :fail_stop)

echo [7/7] Mo cua hang FlowerChain tren trinh duyet...
if not defined FC_NO_BROWSER start "" "http://localhost:5173"

echo.
echo  ================================================================
echo   FlowerChain DANG CHAY:
echo     Cua hang        : http://localhost:5173
echo     Quan tri        : http://localhost:5174
echo     Nhat ky         : %LOG_DIR%
echo  ================================================================
echo   Nhan phim bat ky (hoac dong cua so nay) de DUNG toan bo.
echo  ================================================================
pause >nul
echo Dang dung backend va giao dien...
call :stop_apps
echo Da dung. PostgreSQL van chay; tat bang "run-local.bat stop".
endlocal
exit /b 0

rem ---------------------------------------------------------------- helpers
:webhook_secret
for /f "delims=" %%s in ('powershell -NoProfile -Command "$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join $b.ForEach({ $_.ToString('x2') })"') do set "FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET=%%s"
exit /b 0

:port_busy
netstat -ano | findstr /r /c:":%~1 .*LISTENING" >nul
exit /b %errorlevel%

:wait_http
rem %1 = URL, %2 = number of 2-second attempts
set /a fc_tries=0
:wait_http_loop
set /a fc_tries+=1
set "fc_code="
for /f %%c in ('%SystemRoot%\System32\curl.exe -s --max-time 3 -o nul -w "%%{http_code}" "%~1" 2^>nul') do set "fc_code=%%c"
if "%fc_code%"=="200" exit /b 0
if %fc_tries% geq %~2 exit /b 1
%SystemRoot%\System32\timeout.exe /t 2 /nobreak >nul
goto :wait_http_loop

:stop_apps
for %%p in (%FC_BACKEND_PORT% 5173 5174) do (
  for /f "tokens=5" %%i in ('netstat -ano ^| findstr /r /c:":%%p .*LISTENING"') do taskkill /F /T /PID %%i >nul 2>&1
)
exit /b 0

:seed
if defined FC_SKIP_SAMPLE_DATA (echo       Bo qua theo FC_SKIP_SAMPLE_DATA. & exit /b 0)
if /i not "%FC_DB:~-4%"=="_dev" (echo       Bo qua: database "%FC_DB%" khong ket thuc bang _dev. & exit /b 0)
set "PGPASSWORD=%SPRING_DATASOURCE_PASSWORD%"
"%PG_BIN%\psql.exe" -h localhost -U %SPRING_DATASOURCE_USERNAME% -d %FC_DB% -v ON_ERROR_STOP=1 -q -f "backend\dev-data\sample-data.sql" >nul
if errorlevel 1 (echo       CANH BAO: nap du lieu mau that bai.) else (echo       Xong ^(chay lai nhieu lan van an toan^).)
set "PGPASSWORD="
exit /b 0

:fail_stop
call :stop_apps
:fail
echo.
pause
endlocal
exit /b 1
