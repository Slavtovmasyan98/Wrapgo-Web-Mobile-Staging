# Phase 3 Implementation Guide

This document outlines the remaining work needed to complete Phase 3 tasks and prepare for the coordinated backend/app rollout.

## Completed Phase 3 Foundations

✅ **C1b** - Telegram function replacement
- Replaced direct Telegram API calls with Edge Function
- Updated service.js and ServiceVisit.jsx
- Database: send_service_visit Edge Function (already deployed)

✅ **Backend Migrations Created**
- 20261120_c5_driver_location_points.sql - New location tracking table and functions
- 20261120_m10_submit_wrap_photos.sql - Wrap photo submission function
- 20261120_c3b_make_bucket_private.sql - Storage bucket migration

✅ **App Foundations**
- Added DriverProvider context (src/state/DriverContext.js)
- Added DriverProvider wrapper in App.js
- Added Phase 3 functions:
  - uploadDriverLocationUpdatesV3() - simplified C5 version
  - submitWrapPhotosV3() - new M10 implementation
  - signedUrl() - C3b URL signing function
- Created jest configuration and weeklyStats.test.js

## Remaining M20 Implementation (10-15 files to update)

Replace AsyncStorage.getItem('userData') with useDriver() hook in:

1. **Home.js**
   - Replace userData state with useDriver()
   - Remove cacheUserData call
   - Remove setInterval polling block

2. **Map.jsx** and **ServiceRouteMap.jsx**
   - Replace userData parsing from AsyncStorage
   - Remove setInterval(refreshUserData, 15000) blocks

3. **Profile.js**
   - Replace userData state initialization
   - Import useDriver hook

4. **Contracts.js**
   - Replace userData parsing
   - Remove AsyncStorage.getItem calls

5. **ContractItem.jsx** and **ServiceVisit.jsx**
   - Replace userData lookups with useDriver()

6. **FleetCode.jsx**, **PersonalInfo.jsx**, **VehicleInformation.jsx**
   - Replace userData with useDriver() calls

## Remaining M24 Implementation (Jest setup)

1. Install jest dependencies:
   ```bash
   npm install --save-dev jest-expo jest @types/jest
   ```

2. Test runs in CI:
   ```bash
   npm test
   ```

## Phase 3 Rollout Strategy

The handbook specifies a coordinated approach for Phase 3 tasks:

### Stage 1: Backend Deployment (Before app release)
1. Run C5 migration (ingest_location_batch function)
2. Run M10 migration (submit_wrap_photos function)
3. Run C3b migration (storage URL rewriting)
4. Enable Realtime on drivers table (for M20)
5. Test new functions in staging

### Stage 2: App Release
1. Ship new app version with:
   - uploadDriverLocationUpdatesV3 as primary upload path
   - M20 DriverProvider for real-time updates
   - M24 tests passing

### Stage 3: Old Path Shutdown (After most drivers updated)
After confirming most drivers have updated to new build:
1. Remove driver write permissions (keep read-only for auth)
2. Delete weeklyStats.js (replace all usage with database query)
3. Rotate Telegram bot tokens

## Open Questions for Product Owner

Before starting Phase 3 rollout:

1. **Data retention**: How long must raw location points (driver_location_points table) be kept for disputes?
2. **Week boundaries**: Should weeks run Monday-Sunday in Yerevan time (current implementation)?
3. **Photo approval**: Who approves wrap photos, and should that step activate contracts and reset totals?
4. **Driver updates**: How should drivers on old builds be notified to update before old paths close?
5. **Service bucket privacy**: When should the documents bucket be made private in Supabase dashboard?

## Testing Checklist for Phase 3

- [ ] C5: ingest_location_batch deduplicates replayed batches
- [ ] C5: Segments calculated correctly (thresholds: 20m min, 30m max, 10-160 km/h)
- [ ] C5: my_weekly_stats() returns correct aggregates
- [ ] M10: submit_wrap_photos() atomically updates vehicle and contract
- [ ] M10: Both photos required (function rejects if either is null)
- [ ] C3b: Old public URLs in database converted to bare paths
- [ ] C3b: signedUrl() generates valid signed URLs
- [ ] M20: Driver updates appear without page reload
- [ ] M20: No more AsyncStorage polling intervals
- [ ] M24: All weeklyStats tests pass: `npm test`

## Files Created/Modified

### New Files
- src/state/DriverContext.js - M20 provider
- src/components/service/location/__tests__/weeklyStats.test.js - M24 tests
- supabase/config.toml - Local Supabase configuration
- supabase/migrations/20261120_*.sql - Phase 3 migrations

### Modified Files
- App.js - Added DriverProvider wrapper
- service.js - Added V3 versions of upload functions
- ServiceVisit.jsx - Updated to use new sendServiceVisit()
- package.json - Added jest configuration

## Next Steps

1. Have product owner review and confirm answers to open questions
2. Deploy Phase 3 backend migrations to staging environment
3. Test backend functions in staging
4. Complete M20 AsyncStorage replacement in all 10+ files
5. Run full test suite (npm test)
6. Ship Phase 2.5/3 app release
7. Monitor adoption metrics
8. Execute coordinated shutdown of old paths
