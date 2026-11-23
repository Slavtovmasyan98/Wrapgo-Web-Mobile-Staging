#!/usr/bin/env bash
# WrapGo - Build Script for Google Play

echo "🚀 Starting WrapGo build for Google Play..."
echo ""

# Check if logged in to Expo
echo "✓ Checking Expo login status..."
eas whoami > /dev/null 2>&1
if [ $? -ne 0 ]; then
  echo "❌ Not logged in to Expo. Please run:"
  echo "   npx eas-cli login"
  exit 1
fi
echo "✓ Logged in to Expo"
echo ""

# Check app.json version
echo "✓ Checking app configuration..."
VERSION=$(grep '"version"' app.json | head -1 | sed 's/.*"version": "\(.*\)".*/\1/')
VERSION_CODE=$(grep '"versionCode"' app.json | sed 's/.*"versionCode": \(.*\).*/\1/')
echo "  - Version: $VERSION"
echo "  - Version Code: $VERSION_CODE"
echo ""

# Build for Android
echo "🔨 Building Android App Bundle (AAB) for Google Play..."
echo ""
npx eas-cli build --platform android --profile production

echo ""
echo "✓ Build started! Monitor progress at: https://expo.dev/dashboard"
echo ""
echo "📝 When the build completes:"
echo "   1. Download the .aab file from EAS Dashboard"
echo "   2. Upload to Google Play Console"
echo "   3. Fill in store listing details"
echo "   4. Submit for review"
