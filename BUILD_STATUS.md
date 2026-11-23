# 📱 WrapGo Build & Deploy Guide

## Status: Building 🔨

Your WrapGo app is currently being built for Google Play!

### 📊 Build Tracking

**Build ID:** 15f98a94-4006-4194-8c39-f5ce16e19607  
**Platform:** Android  
**Profile:** Production (AAB for Google Play)

**Track your build here:**
👉 https://expo.dev/accounts/azngload/projects/wrapgo_application/builds

### 📋 Build Information

- **App Name:** WrapGo
- **Package ID:** com.wrapgo.app
- **Version:** 1.0.0
- **Version Code:** 2
- **Bundle Type:** AAB (Android App Bundle) - для Google Play

### 🔐 Build Signing

- **Automatically signed** by Expo's production keystore
- **Keystore:** Stored securely on Expo servers
- **No manual signing required**

### ✅ Next Steps After Build Completes

1. **Download AAB File**
   - Go to Build dashboard
   - Click on successful build
   - Download `wrapgo_application-1.0.0.aab`

2. **Upload to Google Play Console**
   - Login to https://play.google.com/console/
   - Create app or select existing WrapGo app
   - Go to **Release** → **Testing** → **Internal Testing**
   - Add testers and test the app first
   - Then upload to **Production**

3. **Fill Required Information**
   - App title and description
   - Screenshots (at least 2)
   - Category
   - Content rating
   - Privacy policy URL
   - Support email
   - Website (optional)

4. **Submit for Review**
   - Review all information
   - Click "Send to review"
   - Wait 1-3 days for Google's approval

### 🆘 Troubleshooting

**If build fails:**
1. Check EAS logs at the build link above
2. Common issues:
   - Missing dependencies: Run `npm install`
   - Version conflicts: Check `package.json`
   - Permissions missing: Check `app.json` android.permissions

**To rebuild:**
```bash
npx eas-cli build --platform android --profile production --clear-cache
```

### 📞 Support

- EAS Documentation: https://docs.expo.dev/build/
- Google Play Help: https://support.google.com/googleplay/android-developer
- Expo Support: https://expo.dev/support

---

**Last updated:** 2026-11-22
