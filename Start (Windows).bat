@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js 22.22.3+ or 24.15+ from https://nodejs.org & pause & exit /b)
if not exist .env copy .env.example .env >nul
if not exist node_modules\express (echo Installing server packages... & call npm install)
if errorlevel 1 (echo Server dependency installation failed. & pause & exit /b 1)
if not exist client\node_modules\@angular\cli (echo Installing Angular packages... & call npm --prefix client install)
if errorlevel 1 (echo Angular dependency installation failed. & pause & exit /b 1)
if not exist client\dist\web\server\server.mjs (echo Building the website and admin portal... & call npm run build)
if errorlevel 1 (echo Build failed. Check the Node.js version and error output. & pause & exit /b 1)
if not exist client\dist\admin\browser\index.html (echo Building the website and admin portal... & call npm run build)
if errorlevel 1 (echo Build failed. Check the Node.js version and error output. & pause & exit /b 1)
echo.
echo Starting... website: http://localhost:4000   admin: http://localhost:4000/admin/
start "" http://localhost:4000/
call npm start
pause
