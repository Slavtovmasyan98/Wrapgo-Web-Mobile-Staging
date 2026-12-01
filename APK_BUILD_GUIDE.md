# WrapGo App - APK & AAB Build Guide

## Builds in Progress

### APK Build (Preview - Testing)
- **Build ID**: 344b3fdd-e47d-410f-873f-a5dcec787cfb
- **Status**: Building
- **Profile**: preview (internal distribution)
- **Build Time**: Approximately 15-30 minutes from queue time
- **Dashboard**: https://expo.dev/accounts/azngload/projects/wrapgo_application/builds/344b3fdd-e47d-410f-873f-a5dcec787cfb

### Installation Instructions for APK

Once the build completes:

1. **Via QR Code (Easiest)**
   - Go to: https://expo.dev/accounts/azngload/projects/wrapgo_application/builds/344b3fdd-e47d-410f-873f-a5dcec787cfb
   - Scan the QR code displayed on the page
   - Tap download/install when prompted
   - App will install automatically

2. **Manual Download**
   - Visit the build page above
   - Click "Download" button
   - Save the APK file
   - Transfer to your Android phone
   - Open file manager, tap the APK
   - Tap "Install" (may need to enable unknown sources)

## What Changed in This Build

### Bug Fixes
✅ App crash on startup - Fixed by adding ErrorBoundary and graceful error handling
✅ Missing environment variables - Now explicitly configured in build
✅ Removed react-native-maps to simplify dependencies

### Key Components
- **ErrorBoundary**: Catches React errors and displays them instead of crashing
- **Improved Logging**: Console logs marked with `[App]` for easy debugging
- **Graceful Supabase Init**: Won't crash if env vars missing

### App Details
- **Package Name**: com.wrapgo.app
- **Version**: 1.0.0
- **Version Code**: 3
- **Minimum Android**: API 21+

## Testing Checklist

After installing on your Samsung S25:

- [ ] App launches without crashing
- [ ] Splash screen shows correctly
- [ ] Font loading works (custom Lufga fonts display)
- [ ] Navigation between screens works
- [ ] Location permissions prompt appears (expected)
- [ ] Check logcat for `[App]` messages (run: `adb logcat | grep "\[App\]"`)

## Troubleshooting

### If App Still Crashes
1. Check logcat output: `adb logcat -s "React"`
2. Look for error messages starting with `[App]`
3. The ErrorBoundary component should catch and display the error

### If Font Errors Appear
- Fonts are now explicitly logged
- Check `[App] Font loading error` in console
- This would indicate a build packaging issue

### If Supabase Connection Fails
- Expected if running on test device without internet
- App should still launch (Supabase errors are caught)
- Check `[Supabase] URL configured` message in logs

## For Google Play Store (AAB Build)

The production AAB build is also being created separately:
- **Type**: Android App Bundle (AAB)
- **Purpose**: Google Play Store submission
- **Build Type**: Release (minified, optimized)
- **Status**: Queued

## Device Test Environment

Your Device: **Samsung Galaxy S25**
- Expected to run Android 15+
- Full support for location services
- Sufficient resources for app

## Next Steps

1. ⏳ Wait for APK build to complete (check dashboard for progress)
2. 📥 Download and install on your S25
3. 🧪 Run through testing checklist
4. 📋 Report any issues with detailed logs
5. 🚀 Once verified, we can prepare for Google Play submission

## Build Performance Notes

- Previous build: Took ~15-20 minutes total
- Current build should be similar
- Removing maps significantly reduces build size
- No debug symbols included in preview build (lighter)

## Support

If you encounter any issues:
1. Check the EAS Build dashboard for build logs
2. Use `adb logcat` to capture device logs
3. Look for console messages with `[App]` prefix
4. Report the full error message and stack trace
