@echo off
rem FlowerChain: run the whole app locally with one double-click (TASK-023).
rem   run-local.bat        start PostgreSQL, the backend and both frontend apps, then open the browser
rem   run-local.bat stop   stop the local PostgreSQL server (close the other windows to stop the apps)
rem Sample data (backend\dev-data\sample-data.sql) is loaded only into a database whose name ends in
rem "_dev". Set FC_SKIP_SAMPLE_DATA=1 to skip it.
rem No Docker and no admin rights needed (DEC-015, DEC-027). Secrets come from user environment
rem variables and are never printed.
setlocal
chcp 65001 >nul
cd /d "%~dp0"

set "PG_BIN=%LOCALAPPDATA%\Programs\PostgreSQL16\pgsql\bin"
set "PG_DATA=%LOCALAPPDATA%\FlowerChain\pgdata"
set "PG_LOG=%LOCALAPPDATA%\FlowerChain\postgres.log"
if not defined FC_DB set "FC_DB=flowerchain_dev"
rem Port 8080 is used by another program on some machines, so the backend uses 18080 by default.
if not defined FC_BACKEND_PORT set "FC_BACKEND_PORT=18080"

if /i "%~1"=="stop" (
  "%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" stop
  exit /b
)

echo [1/5] Kiem tra cong cu...
where java >nul 2>nul || (echo LOI: khong tim thay Java 21 tren PATH. & goto :fail)
where npm >nul 2>nul || (echo LOI: khong tim thay Node.js/npm tren PATH. & goto :fail)
if not exist "%PG_BIN%\pg_ctl.exe" (echo LOI: chua cai PostgreSQL portable tai "%PG_BIN%". & goto :fail)
if not defined SPRING_DATASOURCE_PASSWORD (echo LOI: chua dat bien moi truong SPRING_DATASOURCE_PASSWORD. Xem CLAUDE.md muc 3. & goto :fail)

echo [2/5] Bat PostgreSQL (database: %FC_DB%)...
"%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" status >nul 2>nul
if errorlevel 1 (
  "%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" -l "%PG_LOG%" -w start >nul 2>nul || (echo LOI: khong bat duoc PostgreSQL. Xem "%PG_LOG%". & goto :fail)
)
set "SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/%FC_DB%"
if not defined SPRING_DATASOURCE_USERNAME set "SPRING_DATASOURCE_USERNAME=flowerchain"
set "SERVER_PORT=%FC_BACKEND_PORT%"
set "FLOWERCHAIN_API_PROXY_TARGET=http://localhost:%FC_BACKEND_PORT%"
netstat -ano | findstr /r /c:":%FC_BACKEND_PORT% .*LISTENING" >nul && (echo LOI: cong %FC_BACKEND_PORT% dang bi chuong trinh khac dung. Dat FC_BACKEND_PORT sang cong khac. & goto :fail)

if not exist "frontend\node_modules" (
  echo [3/5] Cai thu vien frontend lan dau, can Internet, mat vai phut...
  pushd frontend
  call npm ci --no-audit --no-fund || (popd & echo LOI: npm ci that bai. & goto :fail)
  popd
) else (
  echo [3/5] Thu vien frontend da co san.
)

echo [4/5] Mo backend va 2 giao dien trong cac cua so rieng...
start "FlowerChain backend :%FC_BACKEND_PORT%" cmd /k "cd /d backend && .\mvnw.cmd -q clean spring-boot:run"
start "FlowerChain storefront :5173" cmd /k "cd /d frontend && npm run dev --workspace=@flowerchain/storefront"
start "FlowerChain admin :5174" cmd /k "cd /d frontend && npm run dev --workspace=@flowerchain/admin"

echo [5/5] Cho backend san sang (lan dau co the mat 1-2 phut)...
set /a tries=0
:wait
set /a tries+=1
curl.exe -s --max-time 3 -o nul -w "%%{http_code}" http://localhost:%FC_BACKEND_PORT%/actuator/health > "%TEMP%\flowerchain-health.txt" 2>nul
set /p code=<"%TEMP%\flowerchain-health.txt"
if "%code%"=="200" goto :ready
if %tries% geq 120 (echo CANH BAO: backend chua len sau 4 phut. Xem cua so "FlowerChain backend". & goto :open)
timeout /t 2 /nobreak >nul
goto :wait

:ready
echo Backend da san sang: http://localhost:%FC_BACKEND_PORT%/actuator/health
call :seed
:open
start "" http://localhost:5173
start "" http://localhost:5174
echo.
echo Cua hang (storefront): http://localhost:5173   (che do demo: http://localhost:5173/?demo=1)
echo Quan tri (admin):      http://localhost:5174
echo Tai khoan mau (mat khau FlowerDemo#2026): owner@flowerchain.local, quanly.q1@flowerchain.local,
echo   quanly.hn@flowerchain.local, giaohang.q1@flowerchain.local (quan tri); khach@flowerchain.local (khach hang)
echo Dung: dong 3 cua so FlowerChain; tat PostgreSQL bang "run-local.bat stop".
endlocal
exit /b 0

:seed
if defined FC_SKIP_SAMPLE_DATA exit /b 0
if /i not "%FC_DB:~-4%"=="_dev" (echo Bo qua du lieu mau: database "%FC_DB%" khong ket thuc bang _dev. & exit /b 0)
echo Nap du lieu mau (chi cho database dev, chay lai nhieu lan van an toan)...
set "PGPASSWORD=%SPRING_DATASOURCE_PASSWORD%"
"%PG_BIN%\psql.exe" -h localhost -U %SPRING_DATASOURCE_USERNAME% -d %FC_DB% -v ON_ERROR_STOP=1 -q -f "backend\dev-data\sample-data.sql" >nul
if errorlevel 1 echo CANH BAO: nap du lieu mau that bai. Xem thong bao loi o tren.
set "PGPASSWORD="
exit /b 0

:fail
echo.
pause
endlocal
exit /b 1
