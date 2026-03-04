@echo off
REM Security Setup Script for Lung Audio Annotation Tool

echo ===================================================================
echo   Lung Audio Annotation Tool - Security Setup
echo ===================================================================
echo.

REM Check if .env already exists
if exist .env (
    echo WARNING: .env file already exists!
    set /p OVERWRITE="Do you want to regenerate it? This will overwrite existing settings. (y/N): "
    if /i not "%OVERWRITE%"=="y" (
        echo Setup cancelled. Your existing .env file is unchanged.
        exit /b 0
    )
)

REM Copy from example
echo Creating .env from template...
copy .env.example .env >nul

REM Generate secure SECRET_KEY
echo Generating secure SECRET_KEY...
for /f %%i in ('python -c "import secrets; print(secrets.token_urlsafe(32))"') do set SECRET_KEY=%%i
powershell -Command "(Get-Content .env) -replace 'SECRET_KEY=REPLACE_WITH_RANDOM_SECRET_KEY', 'SECRET_KEY=%SECRET_KEY%' | Set-Content .env"

REM Prompt for admin password
echo.
set /p ADMIN_PASSWORD="Please enter a secure admin password (min 8 characters): "
set /p ADMIN_PASSWORD_CONFIRM="Confirm admin password: "

if not "%ADMIN_PASSWORD%"=="%ADMIN_PASSWORD_CONFIRM%" (
    echo ERROR: Passwords don't match. Setup cancelled.
    exit /b 1
)

REM Update admin password in .env
powershell -Command "(Get-Content .env) -replace 'ADMIN_PASSWORD=REPLACE_WITH_STRONG_PASSWORD', 'ADMIN_PASSWORD=%ADMIN_PASSWORD%' | Set-Content .env"

REM Prompt for CORS origins
echo.
echo Enter allowed CORS origins (comma-separated):
echo Examples:
echo   Development: http://localhost:3000,http://localhost:5173
echo   Production: https://yourdomain.com
echo.
set /p CORS_ORIGINS="CORS origins (press Enter for default): "

if "%CORS_ORIGINS%"=="" (
    set CORS_ORIGINS=http://localhost:3000,http://localhost:5173
    echo Using default: !CORS_ORIGINS!
)

REM Update CORS in .env (CORS_ORIGINS line is already in .env.example)
echo.
echo.
echo ===================================================================
echo Security setup complete!
echo.
echo Next steps:
echo   1. Review .env file for any additional configurations
echo   2. Read SECURITY.md for deployment guidelines
echo   3. Start the application:
echo      docker compose up --build
echo.
echo Default admin username: admin
echo Your admin password: (as entered above)
echo.
echo ===================================================================
pause
