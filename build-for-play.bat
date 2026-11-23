@echo off
REM WrapGo - Build Script for Google Play (Windows)

echo.
echo 🚀 Starting WrapGo build for Google Play...
echo.

REM Check if logged in to Expo
echo ✓ Checking Expo login status...
npx eas-cli whoami > nul 2>&1
if errorlevel 1 (
  echo ❌ Not logged in to Expo. Please run:
  echo    npx eas-cli login
  exit /b 1
)
echo ✓ Logged in to Expo
echo.

REM Check app.json version
echo ✓ Checking app configuration...
for /f "tokens=2 delims=: " %%a in ('findstr /c:"version" app.json ^| findstr /v versionCode') do (
  set VERSION=%%a
  set VERSION=!VERSION:"=!
  set VERSION=!VERSION: =!
)
for /f "tokens=2 delims=: " %%a in ('findstr /c:"versionCode" app.json') do (
  set VERSION_CODE=%%a
  set VERSION_CODE=!VERSION_CODE:,=!
  set VERSION_CODE=!VERSION_CODE: =!
)
echo   - Version: %VERSION%
echo   - Version Code: %VERSION_CODE%
echo.

REM Build for Android
echo 🔨 Building Android App Bundle (AAB) for Google Play...
echo.
call npx eas-cli build --platform android --profile production

echo.
echo ✓ Build started! Monitor progress at: https://expo.dev/dashboard
echo.
echo 📝 When the build completes:
echo    1. Download the .aab file from EAS Dashboard
echo    2. Upload to Google Play Console
echo    3. Fill in store listing details
echo    4. Submit for review
echo.
pause
