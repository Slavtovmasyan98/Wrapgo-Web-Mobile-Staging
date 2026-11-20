# M20: AsyncStorage Replacement Plan
Replace AsyncStorage polling with real-time Supabase Realtime state management.

## Overview
- **Status:** 70% complete (DriverProvider and DriverContext created)
- **Remaining work:** Update 10+ component files to use `useDriver()` hook
- **Impact:** Removes polling overhead, enables real-time driver state updates
- **Blocking:** Phase 3 rollout (needs completed before M20 merged to main)

## Architecture

### Current State (AsyncStorage polling)
```javascript
// Old pattern - polling every X seconds
const [userData, setUserData] = useState(null);
useEffect(() => {
  const fetchData = async () => {
    const data = await AsyncStorage.getItem('userData');
    setUserData(JSON.parse(data));
  };
  const interval = setInterval(fetchData, 5000);
  return () => clearInterval(interval);
}, []);
```

### New State (DriverProvider + Realtime)
```javascript
// New pattern - real-time updates via useDriver() hook
import { useDriver } from '../state/DriverContext';
const { driver } = useDriver();
// No polling needed - Supabase Realtime handles updates
```

## Files to Update

### Priority 1: Critical (affect UI directly)
1. **src/Pages/Content/Home.js**
   - Current: Polls userData for distance, hours
   - Action: Replace AsyncStorage with useDriver(), remove polling interval
   - Lines: Scan for `AsyncStorage.getItem('userData')`

2. **src/Pages/Content/Profile.js**
   - Current: Displays user totals and vehicle info from userData
   - Action: Replace with useDriver() hook
   - Lines: Import useDriver, replace userData state

3. **src/Pages/Content/Contracts.js**
   - Current: May display user info in contracts list
   - Action: Check for userData usage, replace if needed

4. **src/components/ui/ContractItem.jsx**
   - Current: Might display driver stats
   - Action: Check for userData usage, replace if needed

### Priority 2: Important (service layer)
5. **src/components/service/service.js**
   - Current: Imports AsyncStorage but may not use it for userData
   - Action: Audit usage, remove if not needed
   - Note: May need to keep AsyncStorage for other purposes

6. **src/components/service/location/tracking.js**
   - Current: May access user data for location tracking
   - Action: Check if needs driver state, adapt if necessary

7. **src/components/service/location/sync.js**
   - Current: May update totals after location sync
   - Action: Use API response, not AsyncStorage

### Priority 3: Optional (UI polish)
8. **src/Pages/Content/SettingsScreens/PersonalInfo.jsx**
   - Current: May display user personal info
   - Action: Check if needs userData, replace if used

9. **src/Pages/Content/SettingsScreens/VehicleInformation.jsx**
   - Current: May display vehicle data
   - Action: Audit, replace if necessary

10. **src/Pages/Content/SettingsScreens/FleetCode.jsx**
    - Current: May access user/fleet data
    - Action: Check for AsyncStorage usage

11. **src/components/screens/ServiceVisit.jsx**
    - Current: May use userData
    - Action: Check and replace if needed

12. **src/components/ui/Map.jsx** and **ServiceRouteMap.jsx**
    - Current: Unlikely to need userData, but audit to be sure
    - Action: Remove AsyncStorage if imported but unused

## Implementation Steps

### Step 1: Audit Each File (5 min per file)
For each file in list above:

```bash
# Check what it's using AsyncStorage for
grep -n "AsyncStorage" src/Path/to/File.jsx
grep -n "userData" src/Path/to/File.jsx

# Understand the usage context
# - Is it reading driver location?
# - Is it reading totals (distance, hours)?
# - Is it reading vehicle info?
# - Is it caching something else?
```

### Step 2: Replace Pattern
When you find AsyncStorage usage for driver userData:

**Before:**
```javascript
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const MyComponent = () => {
  const [userData, setUserData] = useState(null);
  
  useEffect(() => {
    const loadData = async () => {
      const data = await AsyncStorage.getItem('userData');
      if (data) {
        setUserData(JSON.parse(data));
      }
    };
    loadData();
  }, []);
  
  return <View>{userData?.totaldistance}</View>;
};
```

**After:**
```javascript
import { useDriver } from '../state/DriverContext';

export const MyComponent = () => {
  const { driver } = useDriver();
  
  return <View>{driver?.totaldistance}</View>;
};
```

### Step 3: Remove Polling Intervals
If the file has polling intervals:

**Before:**
```javascript
useEffect(() => {
  const interval = setInterval(() => {
    fetchUserData();
  }, 5000); // Poll every 5 seconds
  
  return () => clearInterval(interval);
}, []);
```

**After:**
```javascript
// Remove interval - Supabase Realtime will push updates automatically
// No polling needed!
```

### Step 4: Test Each Change
After updating each file:

```bash
# Check syntax
npx eslint src/Path/to/File.jsx

# Run the app
npm start
# or for expo
expo start
```

## Implementation Checklist

- [ ] **Phase 1: Audit** - Scan all 10 files, document AsyncStorage usage
- [ ] **Phase 2: Home.js** - Replace userData polling with useDriver()
- [ ] **Phase 3: Profile.js** - Replace userData with useDriver()
- [ ] **Phase 4: Contracts.js** - Audit and update if needed
- [ ] **Phase 5: ContractItem.jsx** - Audit and update if needed
- [ ] **Phase 6: service.js** - Audit and update if needed
- [ ] **Phase 7: tracking.js** - Audit and update if needed
- [ ] **Phase 8: sync.js** - Audit and update if needed
- [ ] **Phase 9: Settings files** - Audit and update if needed
- [ ] **Phase 10: Map/ServiceRouteMap** - Audit and cleanup
- [ ] **Testing:** `npm test` - Run full test suite
- [ ] **Build test:** `npx expo prebuild --clean`
- [ ] **Integration test:** Manual smoke test on device

## Open Questions for Product Owner

Before releasing M20:

1. **Data Retention:** How many weeks of driver location history should we keep?
   - Current code: 28 days (4 weeks)
   - Option A: Keep 4 weeks
   - Option B: Keep longer (e.g., 90 days) for analytics
   - Option C: Keep longer with separate archive table

2. **Weekly Boundaries:** Should weeks be Monday-Sunday or Sunday-Saturday?
   - Current assumption: Monday-Sunday (Yerevan time, `date_trunc('week', ...)`)
   - Confirm this is correct

3. **Photo Approval Workflow:** How should wrap photos be handled?
   - Current flow: Driver uploads → Contract marked "under review"
   - Should: Admin reviews and marks as "approved"?
   - Or: Auto-verify without admin review?

4. **Driver Notifications:** When should drivers be notified?
   - On location upload success?
   - On weekly stats calculation?
   - On contract status change?

## Deployment Order

1. **Apply Phase 1 migrations** (C2, C3a, C1a, etc.) ← **Currently blocked** (waiting for user to apply SQL in Dashboard)
2. **Complete M20 AsyncStorage replacement** ← **Currently in progress**
3. **Run test suite:** `npm test`
4. **Build and test app:** `npx expo prebuild --clean`
5. **Get product owner answers** on 4 open questions above
6. **Phase 3 app release** (coordinate with backend M10, C5, C3b)
7. **Coordinate backend deployment** (apply Phase 3 migrations after app is live)

## Related Files

- **DriverProvider:** `src/state/DriverContext.js` (M20 implementation)
- **Phase 3 Guide:** `PHASE3_IMPLEMENTATION.md`
- **Handbook:** `HANDBOOK.md` (master task list)
- **Migration Files:** `supabase/migrations/20261120_*.sql`
- **Dashboard Guide:** `SUPABASE_DASHBOARD_QUICK_GUIDE.md` (for Phase 1 setup)

## Effort Estimate

- **Audit:** 60 minutes (6 files × 10 min)
- **Updates:** 90 minutes (10 files × 9 min average)
- **Testing:** 60 minutes (manual smoke tests + npm test)
- **Total:** ~4 hours

## Notes

- AsyncStorage is still needed for non-driver data (settings, cache, etc.) - don't remove all imports
- DriverProvider requires Supabase Realtime enabled on `drivers` table (should be default)
- Realtime updates are opt-in via useDriver() hook - no performance impact on other components
- If a component doesn't need real-time updates, it's fine to keep AsyncStorage fallback for now

---

**Last updated:** Current session
**Status:** Ready to execute (after Phase 1 SQL migrations applied)
**Blocking:** Phase 3 rollout
