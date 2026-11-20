import {supabase} from './supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as ImageManipulator from 'expo-image-manipulator';
import {buildWeeklyStatsUpdate} from './location/weeklyStats';
import {LOCATION_QUEUE_STORAGE_KEY, LOCATION_TASK_NAME} from './location/constants';

const STORAGE_BUCKET = 'documents';
const VEHICLE_DOCS_PREFIX = 'vehicle-documents';
const LOCATION_UPDATES_TABLE = 'driver_location_updates';
const MIN_TRACKING_SPEED_KMH = 10;
const SERVICE_VISIT_REGISTRATION_KEY = 'wrapgo-service-visit-registration';

const getServiceVisitRegistrationStorageKey = ({email, contractId}) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const normalizedContractId = contractId == null ? '' : String(contractId).trim();

    if (!normalizedEmail || !normalizedContractId) {
        throw new Error('Driver email and contract ID are required to register a service visit.');
    }

    return `${SERVICE_VISIT_REGISTRATION_KEY}:${encodeURIComponent(normalizedEmail)}:${encodeURIComponent(normalizedContractId)}`;
};

export const hasRegisteredServiceVisit = async ({email, contractId}) => {
    const storageKey = getServiceVisitRegistrationStorageKey({email, contractId});
    return (await AsyncStorage.getItem(storageKey)) === 'true';
};

export const markServiceVisitRegistered = async ({email, contractId}) => {
    const storageKey = getServiceVisitRegistrationStorageKey({email, contractId});
    await AsyncStorage.setItem(storageKey, 'true');
};

const normalizeWeeklyStat = (weeklyStat) => {
    if (!weeklyStat) {
        return {distance: [], hours: []};
    }

    if (typeof weeklyStat === 'string') {
        try {
            const parsed = JSON.parse(weeklyStat);
            return {
                distance: Array.isArray(parsed?.distance) ? parsed.distance : [],
                hours: Array.isArray(parsed?.hours) ? parsed.hours : [],
            };
        } catch {
            return {distance: [], hours: []};
        }
    }

    return {
        distance: Array.isArray(weeklyStat?.distance) ? weeklyStat.distance : [],
        hours: Array.isArray(weeklyStat?.hours) ? weeklyStat.hours : [],
    };
};

const createEmptyWeeklyStat = () => ({
    hours: [
        {data: '0 h', label: 'Week 1', value: 0},
        {data: '0 h', label: 'Week 2', value: 0},
        {data: '0 h', label: 'Week 3', value: 0},
        {data: '0 h', label: 'Week 4', value: 0},
    ],
    distance: [
        {data: '0km', label: 'Week 1', value: 0},
        {data: '0km', label: 'Week 2', value: 0},
        {data: '0km', label: 'Week 3', value: 0},
        {data: '0km', label: 'Week 4', value: 0},
    ],
});

const cacheUserData = async (driverData) => {
    if (!driverData) return;

    const normalizedUserData = {
        ...driverData,
        weeklyStat: normalizeWeeklyStat(driverData?.weeklyStat),
    };

    await AsyncStorage.setItem('userData', JSON.stringify(normalizedUserData));
};

const cacheLatestDriverLocation = async (latitude, longitude, timestamp) => {
    const userDataString = await AsyncStorage.getItem('userData');

    if (!userDataString) {
        return;
    }

    try {
        const userData = JSON.parse(userDataString);
        const nextUserData = {
            ...userData,
            lat: latitude,
            lan: longitude,
            lastLocationTimestamp: timestamp,
        };

        await AsyncStorage.setItem('userData', JSON.stringify(nextUserData));
    } catch (error) {
        console.warn('Failed to cache latest driver location:', error);
    }
};

const stopBackgroundLocationTracking = async () => {
    try {
        const trackingStarted = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);

        if (trackingStarted) {
            await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
        }
    } catch (error) {
        console.warn('Failed to stop background location tracking:', error);
    }

    await AsyncStorage.removeItem(LOCATION_QUEUE_STORAGE_KEY);
};

const getCurrentDriverContext = async () => {
    const {data: authData, error: authError} = await supabase.auth.getUser();

    if (authError) {
        throw authError;
    }

    const currentUser = authData?.user;

    if (!currentUser) {
        return null;
    }

    return {
        userId: currentUser.id,
        email: currentUser.email || null,
    };
};

const refreshAndCacheDriverByEmail = async (email) => {
    if (!email) return null;

    const {data, error} = await supabase
        .from('drivers')
        .select('*')
        .eq('email', email)
        .single();

    if (error) {
        throw error;
    }

    await cacheUserData(data);
    return data;
};

const refreshAndCacheDriverByUserId = async (userId) => {
    if (!userId) return null;

    const {data, error} = await supabase
        .from('drivers')
        .select('*')
        .eq('userid', userId)
        .single();

    if (error) {
        throw error;
    }

    await cacheUserData(data);
    return data;
};

const listAllFilesUnderPrefix = async (bucket, prefix) => {
    const queue = [prefix];
    const filePaths = [];

    while (queue.length > 0) {
        const currentPrefix = queue.shift();
        const {data, error} = await supabase.storage
            .from(bucket)
            .list(currentPrefix, {
                limit: 1000,
                offset: 0,
                sortBy: {column: 'name', order: 'asc'},
            });

        if (error) {
            const message = String(error.message || '').toLowerCase();
            if (message.includes('not found')) {
                continue;
            }
            throw error;
        }

        for (const item of data || []) {
            const fullPath = currentPrefix ? `${currentPrefix}/${item.name}` : item.name;

            if (item?.metadata) {
                filePaths.push(fullPath);
            } else {
                queue.push(fullPath);
            }
        }
    }

    return filePaths;
};

const removeFilesByPrefixes = async (bucket, prefixes) => {
    const allFiles = [];

    for (const prefix of prefixes) {
        if (!prefix) continue;
        const files = await listAllFilesUnderPrefix(bucket, prefix);
        allFiles.push(...files);
    }

    if (allFiles.length === 0) {
        return;
    }

    const chunkSize = 100;
    for (let i = 0; i < allFiles.length; i += chunkSize) {
        const chunk = allFiles.slice(i, i + chunkSize);
        const {error} = await supabase.storage.from(bucket).remove(chunk);
        if (error) {
            throw error;
        }
    }
};

// Signup function
export async function signUpWithEmail(email, password) {
    const {data, error} = await supabase.auth.signUp({
        email,
        password,
    });
    if (error) {
        throw error;
    }
    return data.user;
}

// Signin function
export async function signInWithEmail(email, password) {
    const {data, error} = await supabase.auth.signInWithPassword({
        email,
        password,
    });
    if (error) {
        throw error;
    }
    return data.user;
}

// Ensures an authenticated session exists so RLS-protected verification steps
// (OTP lookup, document/selfie upload) work before the real account exists.
// Reuses any existing anonymous session instead of creating a new one. A real
// (non-anonymous) session should never be present here under normal navigation
// (the app routes logged-in users away from signup); sign it out defensively so
// a stray session can't get this new registration attempt's data written to it.
export async function ensureVerificationSession() {
    const {data: {session}, error: sessionError} = await supabase.auth.getSession();
    if (sessionError) {
        throw sessionError;
    }

    if (session?.user?.is_anonymous) {
        return session.user;
    }

    if (session?.user) {
        await supabase.auth.signOut();
    }

    const {data, error} = await supabase.auth.signInAnonymously();
    if (error) {
        throw error;
    }
    return data.user;
}

// Converts the temporary verification session into the real, sign-in-able account.
// Must only be called after the selfie has been captured and uploaded.
export async function finalizeAuthAccount(email, password) {
    const {data: {session}, error: sessionError} = await supabase.auth.getSession();
    if (sessionError) {
        throw sessionError;
    }

    if (session?.user?.is_anonymous) {
        const {data, error} = await supabase.auth.updateUser({email, password});
        if (error) {
            throw error;
        }
        return data.user;
    }

    if (session?.user) {
        return session.user;
    }

    return signUpWithEmail(email, password);
}

const DEFAULT_WEEKLY_STAT = {
    hours: [
        {data: '0 h', label: 'Week 1', value: 0},
        {data: '0 h', label: 'Week 2', value: 0},
        {data: '0 h', label: 'Week 3', value: 0},
        {data: '0 h', label: 'Week 4', value: 0},
    ],
    distance: [
        {data: '0km', label: 'Week 1', value: 0},
        {data: '0km', label: 'Week 2', value: 0},
        {data: '0km', label: 'Week 3', value: 0},
        {data: '0km', label: 'Week 4', value: 0},
    ],
};

const DEFAULT_SCORE = {safety: 0, activity: 0, acceptance: 0};

// Creates or updates the driver's row with the full registration payload in one call.
// Only called after the selfie is uploaded, so a driver row never ends up in a
// "registered" state without a completed selfie. Safe to retry: updates in place
// instead of inserting a duplicate row if a previous attempt partially succeeded.
export async function finalizeDriverRegistration(userId, payload) {
    const {data: existing, error: existingError} = await supabase
        .from('drivers')
        .select('userid')
        .eq('userid', userId)
        .maybeSingle();

    if (existingError) {
        throw existingError;
    }

    const profile = {
        name: payload.fullName,
        email: payload.email,
        phone: payload.phoneNumber,
        dateofbirsday: payload.birthDate,
        carid: payload.otp,
        selfie: payload.selfie || null,
        status: 'In Progress',
    };

    if (existing) {
        const {data, error} = await supabase.from('drivers').update(profile).eq('userid', userId);
        if (error) {
            throw error;
        }
        await refreshAndCacheDriverByUserId(userId);
        return data;
    }

    const DEFAULT_STATS = {
        contractid: null,
        totaldistance: 0,
        lat: null,
        lan: null,
        kmtoday: 0,
        fleet: null,
        zonehourse: 0,
        current_week_distance: 0,
        current_week_hourse: 0,
        wrapped: false,
        weeklyStat: DEFAULT_WEEKLY_STAT,
        score: DEFAULT_SCORE,
    };

    const {data, error} = await supabase.from('drivers').insert([{userid: userId, ...profile, ...DEFAULT_STATS}]);
    if (error) {
        throw error;
    }

    await refreshAndCacheDriverByUserId(userId);
    return data;
}

// Save data of user in drivers table after signup
export async function saveDriverData(userId, fullName, email) {
    const {data, error} = await supabase
        .from('drivers')
        .insert([{
            userid: userId,
            name: fullName,
            contractid: null,
            totaldistance: 0,
            lat: null,
            lan: null,
            phone: null,
            kmtoday: 0,
            status: 'Pending',
            email: email,
            carid: null,
            fleet: null,
            zonehourse: 0,
            current_week_distance: 0,
            current_week_hourse: 0,
            wrapped: false,
            dateofbirsday: null,
            weeklyStat: {
                "hours": [
                    {"data": "0 h","label": "Week 1","value": 0},
                    {"data": "0 h","label": "Week 2","value": 0},
                    {"data": "0 h","label": "Week 3","value": 0},
                    {"data": "0 h","label": "Week 4","value": 0}
                ],
                "distance": [
                    {"data": "0km","label": "Week 1","value": 0},
                    {"data": "0km","label": "Week 2","value": 0},
                    {"data": "0km","label": "Week 3","value": 0},
                    {"data": "0km","label": "Week 4","value": 0}
                ]
            },
            score: {
                "safety": 0,
                "activity": 0,
                "acceptance": 0
            }
        }]);
    if (error) {
        throw error;
    }

    await refreshAndCacheDriverByUserId(userId);
    return data;
}

// Get Vehicle data by OTP
export async function getVehicleDataByOTP(code) {
    const {data, error} = await supabase.rpc('lookup_vehicle', {code});
    if (error) throw error;
    if (!data?.length) throw new Error('Invite code not found or already used.');
    return data[0];
}

export async function getMyVehicle() {
    const {data: {user}} = await supabase.auth.getUser();
    const {data, error} = await supabase.from('vehicles')
        .select('mark, model, year, plate, invite_code').eq('signeddriveremail', user.email).maybeSingle();
    if (error) throw error;
    return data;
}

// Upload image file to Supabase Storage
export async function uploadImageToStorage({
    uri,
    storagePath,
    bucket = STORAGE_BUCKET,
    contentType = 'image/jpeg',
}) {
    const small = await ImageManipulator.manipulateAsync(
        uri, [{resize: {width: 1600}}], {compress: 0.7, format: ImageManipulator.SaveFormat.JPEG});
    const response = await fetch(small.uri);
    if (!response.ok) throw new Error('Could not read the selected image.');
    const body = await response.arrayBuffer();

    const {error} = await supabase.storage
        .from(bucket)
        .upload(storagePath, body, {
            contentType: 'image/jpeg',
            upsert: false,
        });

    if (error) {
        if (String(error.message || '').toLowerCase().includes('bucket')) {
            throw new Error(`Bucket "${bucket}" not found. Create this bucket in Supabase Storage or set EXPO_PUBLIC_SUPABASE_STORAGE_BUCKET.`);
        }
        throw error;
    }

    const {data} = supabase.storage.from(bucket).getPublicUrl(storagePath);
    return {
        path: storagePath,
        publicUrl: data.publicUrl,
    };
}

// Update Driver data in drivers table after verification
export async function updateDriverData(updatedData) {
    // const id = user.id;
    const {data, error} = await supabase
        .from('drivers')
        .update([{
            name: updatedData.fullName,
            phone: updatedData.phoneNumber,
            email: updatedData.email,
            dateofbirsday: updatedData.birthDate,
            contractid: null,
            totaldistance: 0,
            lat: null,
            lan: null,
            kmtoday: 0,
            status: 'In Progress',
            carid: updatedData.otp,
            fleet: null,
            zonehourse: 0,
            wrapped: false,
            selfie: updatedData.selfie || null,
        }])
        .eq('email', updatedData.email);
    if (error) {
        throw error;
    }

    await refreshAndCacheDriverByEmail(updatedData.email);
    return data;
}

// Update Vehicle data in vehicles table after verification
export async function updateVehicleData(vehicleId, updatedData) {
    const {data, error} = await supabase
        .from('vehicles')
        .update([{
            left_img: updatedData.vehiclePhoto.leftSide,
            right_img: updatedData.vehiclePhoto.rightSide,
            used: true,
            registration_front: updatedData.vehicleRegistrationDoc.frontView,
            registration_back: updatedData.vehicleRegistrationDoc.backView,
            signeddriveremail: updatedData.email,
            status: 'in progress',
        }])
        .eq('invite_code', vehicleId);
    if (error) {
        throw error;
    }
    return data;
}

// Update Personal Information in drivers table after changing in the settings screen.
// The drivers row is matched by the authenticated user's id (drivers.userid), never by
// the new email (which doesn't exist in the table yet -- that was the cause of PGRST116).
// Email changes go through Supabase Auth; drivers.email is set to the email Auth reports,
// so it only changes once a required confirmation is completed. Auth and the table are
// separate operations (not atomic); if the table write fails after Auth succeeded, the
// error says so and a retry re-syncs drivers.email from Auth.
// Returns {emailChangePending, pendingEmail}.
export async function updatePersonalInfo(updatedData) {
    const {data: authData, error: authError} = await supabase.auth.getUser();
    if (authError) {
        throw authError;
    }

    const currentUser = authData?.user;
    if (!currentUser?.id) {
        throw new Error('You are not signed in. Please sign in again.');
    }

    const newEmail = String(updatedData.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
        throw new Error('Please enter a valid email address.');
    }
    const emailChanged = newEmail.toLowerCase() !== String(currentUser.email || '').toLowerCase();

    // Verify the profile row is visible/owned before touching Auth to avoid partial updates.
    const {data: existingRow, error: existingError} = await supabase
        .from('drivers')
        .select('userid')
        .eq('userid', currentUser.id)
        .maybeSingle();
    if (existingError) {
        throw existingError;
    }
    if (!existingRow) {
        throw new Error('Your driver profile was not found (or access is blocked by security rules). Email was not changed.');
    }

    let authEmail = currentUser.email || newEmail;
    let emailChangePending = false;
    if (emailChanged) {
        const {data: updateData, error: emailError} = await supabase.auth.updateUser({email: newEmail});
        if (emailError) {
            throw emailError;
        }
        authEmail = updateData?.user?.email || authEmail;
        emailChangePending = authEmail.toLowerCase() !== newEmail.toLowerCase();
    }

    const {data: updatedRows, error: updateError} = await supabase
        .from('drivers')
        .update({
            name: updatedData.fullName,
            phone: updatedData.PhoneNumber,
            dateofbirsday: updatedData.birthDate,
            email: authEmail,
        })
        .eq('userid', currentUser.id)
        .select('*');

    const partialNote = emailChanged
        ? (emailChangePending
            ? ' A confirmation email was sent, but your profile was not saved.'
            : ' Your login email was changed, but your profile was not saved. Tap Save again to retry.')
        : '';
    if (updateError) {
        throw new Error(`${updateError.message || 'Profile update failed.'}${partialNote}`);
    }
    if (!updatedRows || updatedRows.length !== 1) {
        throw new Error(`Profile record was not updated.${partialNote}`);
    }

    await cacheUserData(updatedRows[0]);
    return {emailChangePending, pendingEmail: emailChangePending ? newEmail : null};
}

// Re-syncs drivers.email with the Auth email (e.g. after the user confirmed a pending change).
export async function syncDriverEmailWithAuth() {
    const {data: authData, error: authError} = await supabase.auth.getUser();
    if (authError || !authData?.user?.email) {
        return null;
    }

    const {id, email} = authData.user;
    const {data: rows, error} = await supabase
        .from('drivers')
        .update({email})
        .eq('userid', id)
        .neq('email', email)
        .select('*');
    if (error || !rows?.length) {
        return null;
    }

    await cacheUserData(rows[0]);
    return rows[0];
}

// Update fleet code (carid) in drivers table and refresh cached user data.
const requireAuthUserId = async () => {
    const context = await getCurrentDriverContext();
    if (!context?.userId) {
        throw new Error('You are not signed in. Please sign in again.');
    }
    return context.userId;
};

// Updates the signed-in user's drivers row (matched by userid) and fails if no row changed.
const updateCurrentDriverRow = async (userId, values) => {
    const {data, error} = await supabase
        .from('drivers')
        .update(values)
        .eq('userid', userId)
        .select('*');

    if (error) {
        throw error;
    }
    if (!data || data.length !== 1) {
        throw new Error('Driver profile was not updated (record missing or access denied).');
    }

    await cacheUserData(data[0]);
    return data[0];
};

// Update fleet code (carid) in drivers table and refresh cached user data.
export async function updateDriverFleetCode(email, fleetCode) {
    const userId = await requireAuthUserId();
    const row = await updateCurrentDriverRow(userId, {carid: fleetCode});

    const {error: vehicleError} = await supabase
        .from('vehicles')
        .update([{
            signeddriveremail: row.email || email,
        }])
        .eq('invite_code', fleetCode);

    if (vehicleError) {
        throw vehicleError;
    }

    return row;
}

// Update profile selfie URL in drivers table.
export async function updateDriverSelfie(email, selfieUrl) {
    const userId = await requireAuthUserId();
    return updateCurrentDriverRow(userId, {selfie: selfieUrl});
}


// Change Password functions
// - Send OTP to email
export const sendOTP = async (email) => {
    const {error} = await supabase.auth.signInWithOtp({
        email,
        options: {
            shouldCreateUser: false,
        },
    });
    if (error) {
        throw error;
    }
};

// - Verify OTP
export const verifyOTP = async (email, token) => {
    const {error} = await supabase.auth.verifyOtp({
        email,
        token,
        type: 'email',
    });
    if (error) {
        console.log(error.message);
        return false;
    }
    return true;
};

// - Reset Password
export const changePassword = async (newPassword) => {
    const {error} = await supabase.auth.updateUser({
        password: newPassword,
    });
    if (error) {
        throw error;
    }
};

// Get all UserData from drivers table
export async function getUserDataById(id) {
    const {data, error} = await supabase
        .from('drivers')
        .select('*')
        .eq('userid', id)
        .single();
    if (error) {
        throw error;
    }

    await cacheUserData(data);
    return data;
}

export async function uploadDriverLocationUpdates(locationUpdates) {
    if (!Array.isArray(locationUpdates) || locationUpdates.length === 0) {
        return {uploaded: 0};
    }

    const sortedUpdates = [...locationUpdates]
        .filter((update) => update && Number.isFinite(Number(update.timestamp)))
        .sort((a, b) => Number(a.timestamp) - Number(b.timestamp));

    if (sortedUpdates.length === 0) {
        return {uploaded: 0};
    }

    const driverContext = await getCurrentDriverContext();

    if (!driverContext?.userId && !driverContext?.email) {
        throw new Error('No authenticated driver is available for location upload yet.');
    }

    const latestUpdate = sortedUpdates[sortedUpdates.length - 1];
    const row = {
        user_id: latestUpdate.userId || driverContext.userId || null,
        driver_email: latestUpdate.email || driverContext.email || null,
        latitude: latestUpdate.latitude,
        longitude: latestUpdate.longitude,
        altitude: latestUpdate.altitude,
        accuracy: latestUpdate.accuracy,
        heading: latestUpdate.heading,
        speed: latestUpdate.speed,
        recorded_at: new Date(latestUpdate.timestamp).toISOString(),
        payload: latestUpdate,
    };

    if (!row.driver_email) {
        throw new Error('Driver email is required to upsert the latest location row.');
    }

    const {data: existingRow, error: existingRowError} = await supabase
        .from(LOCATION_UPDATES_TABLE)
        .select('id, latitude, longitude, speed, recorded_at, payload')
        .eq('driver_email', row.driver_email)
        .order('recorded_at', {ascending: false})
        .limit(1)
        .maybeSingle();

    if (existingRowError) {
        const message = String(existingRowError.message || '').toLowerCase();

        if (message.includes('relation') || message.includes('schema cache')) {
            throw new Error(
                `Supabase table "${LOCATION_UPDATES_TABLE}" is missing. Apply supabase/sql/20260717_driver_location_updates.sql before enabling continuous tracking in production.`
            );
        }

        throw existingRowError;
    }

    if (existingRow?.id) {
        const {error: updateLocationError} = await supabase
            .from(LOCATION_UPDATES_TABLE)
            .update(row)
            .eq('id', existingRow.id);

        if (updateLocationError) {
            throw updateLocationError;
        }
    } else {
        const {error: insertLocationError} = await supabase
            .from(LOCATION_UPDATES_TABLE)
            .insert(row);

        if (insertLocationError) {
            const message = String(insertLocationError.message || '').toLowerCase();

            if (message.includes('relation') || message.includes('schema cache')) {
                throw new Error(
                    `Supabase table "${LOCATION_UPDATES_TABLE}" is missing. Apply supabase/sql/20260717_driver_location_updates.sql before enabling continuous tracking in production.`
                );
            }

            throw insertLocationError;
        }
    }

    const identifierColumn = driverContext.userId ? 'userid' : 'email';
    const identifierValue = driverContext.userId || driverContext.email;

    const {data: driverRow, error: driverRowError} = await supabase
        .from('drivers')
        .select('weeklyStat, current_week_distance, current_week_hourse, totaldistance, zonehourse')
        .eq(identifierColumn, identifierValue)
        .maybeSingle();

    if (driverRowError) {
        throw driverRowError;
    }

    const previousPayload = existingRow?.payload || {};
    const previousPoint = {
        latitude: Number.isFinite(Number(previousPayload?.latitude))
            ? Number(previousPayload.latitude)
            : Number(existingRow?.latitude),
        longitude: Number.isFinite(Number(previousPayload?.longitude))
            ? Number(previousPayload.longitude)
            : Number(existingRow?.longitude),
        speed: Number.isFinite(Number(previousPayload?.speed))
            ? Number(previousPayload.speed)
            : Number(existingRow?.speed),
        timestamp: Number.isFinite(Number(previousPayload?.timestamp))
            ? Number(previousPayload.timestamp)
            : new Date(existingRow?.recorded_at || 0).getTime(),
    };

    const weeklyStatsUpdate = buildWeeklyStatsUpdate({
        weeklyStat: driverRow?.weeklyStat,
        currentWeekDistance: driverRow?.current_week_distance,
        currentWeekHours: driverRow?.current_week_hourse,
        previousPoint,
        locationUpdates: sortedUpdates,
        minSpeedKmh: MIN_TRACKING_SPEED_KMH,
        referenceTimestamp: latestUpdate.timestamp,
    });

    const nextTotalDistance = Number(
        ((Number(driverRow?.totaldistance) || 0) + weeklyStatsUpdate.batchDistanceKm).toFixed(4)
    );
    const nextZoneHours = Number(
        ((Number(driverRow?.zonehourse) || 0) + weeklyStatsUpdate.batchHours).toFixed(4)
    );

    const {error: updateDriverError} = await supabase
        .from('drivers')
        .update([{
            lat: latestUpdate.latitude,
            lan: latestUpdate.longitude,
            totaldistance: nextTotalDistance,
            zonehourse: nextZoneHours,
            current_week_distance: weeklyStatsUpdate.currentWeekDistance,
            current_week_hourse: weeklyStatsUpdate.currentWeekHours,
            weeklyStat: weeklyStatsUpdate.weeklyStat,
        }])
        .eq(identifierColumn, identifierValue);

    if (updateDriverError) {
        throw updateDriverError;
    }

    await cacheLatestDriverLocation(
        latestUpdate.latitude,
        latestUpdate.longitude,
        latestUpdate.timestamp
    );

    return {uploaded: 1};
}

// Get Tasks
// const { data, error } = await supabase
//     .from("tasks")
//     .select("*");

//     if (error) {
//     console.error(error);
//     } else {
//     console.log(data);
//     }


export const getTasks = async () => {
    const {data, error} = await supabase
        .from('tasks')
        .select('id, created_at, task_name, task_target, task_value_column_name')
        .order('created_at', {ascending: false});

    if (error) {
        const message = String(error.message || '').toLowerCase();

        if (message.includes('relation') && message.includes('tasks')) {
            throw new Error('Table "tasks" does not exist in Supabase.');
        }

        throw error;
    }

    return Array.isArray(data) ? data : [];
}

export const getCampaignById = async (campaignId) => {
    if (campaignId == null || campaignId === '') {
        return null;
    }

    const {data, error} = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', campaignId)
        .maybeSingle();

    if (error) {
        const message = String(error.message || '').toLowerCase();

        if (message.includes('relation') && message.includes('campaigns')) {
            throw new Error('Table "campaigns" does not exist in Supabase.');
        }

        throw error;
    }

    return data || null;
};

export const updateVehicleWrapPhotos = async ({
    inviteCode,
    leftImageUrl,
    rightImageUrl,
    driverEmail,
    contractId,
}) => {
    if (!inviteCode) {
        throw new Error('Invite code is required to update vehicle wrap photos.');
    }

    const vehiclePayload = {};

    if (leftImageUrl != null) {
        vehiclePayload.left_img = leftImageUrl;
    }

    if (rightImageUrl != null) {
        vehiclePayload.right_img = rightImageUrl;
    }

    if (Object.keys(vehiclePayload).length === 0) {
        throw new Error('At least one photo URL is required to update vehicle wrap photos.');
    }

    const {data: vehicleData, error: vehicleError} = await supabase
        .from('vehicles')
        .update([vehiclePayload])
        .eq('invite_code', inviteCode)
        .select('*')
        .maybeSingle();

    if (vehicleError) {
        const message = String(vehicleError.message || '').toLowerCase();

        if (message.includes('relation') && message.includes('vehicles')) {
            throw new Error('Table "vehicles" does not exist in Supabase.');
        }

        throw vehicleError;
    }

    const isBothSidesUploaded = Boolean(leftImageUrl) && Boolean(rightImageUrl);

    let signedContractData = null;

    if (isBothSidesUploaded && driverEmail) {
        if (contractId == null) {
            throw new Error('Contract ID is required to activate wrap contract.');
        }

        const signedAtIso = new Date().toISOString();
        const {data: signedContractRow, error: signedContractError} = await supabase
            .from('fleet_signed_contracts')
            .update([{
                status: 'under review',
                signed_at: signedAtIso,
            }])
            .eq('driver_email', driverEmail)
            .eq('contract_id', contractId)
            .select('*')
            .maybeSingle();

        if (signedContractError) {
            throw signedContractError;
        }

        signedContractData = signedContractRow || null;

        const {error: driverError} = await supabase
            .from('drivers')
            .update([{
                active_contract_id: contractId,
                contractid: null,
                totaldistance: 0,
                zonehourse: 0,
                current_week_distance: 0,
                current_week_hourse: 0,
                weeklyStat: createEmptyWeeklyStat(),
            }])
            .eq('email', driverEmail);

        if (driverError) {
            throw driverError;
        }

        await refreshAndCacheDriverByEmail(driverEmail);
    }

    return {
        vehicleData: vehicleData || null,
        signedContract: signedContractData,
    };
};


// Get all signed Contracts 
export const getSignedContracts = async ({email}) => {
    if (!email) {
        return [];
    }

    const {data, error} = await supabase
        .from('fleet_signed_contracts')
        .select('*')
        .eq('driver_email', email)
        .order('created_at', {ascending: false});

    if (error) {
        throw error;
    }

    return data || [];
};

// Get service location
export const getServiceLocation = async () => {
    const {data, error} = await supabase
        .from('wrap_services')
        .select('*')
        .order('created_at', {ascending: false});

    if (error) {
        throw error;
    }

    return data || [];
}

export const sendServiceVisitTelegramMessage = async ({botToken, chatId, message}) => {
    const normalizedBotToken = String(botToken || '').trim();
    const normalizedChatId = String(chatId || '').trim();
    const normalizedMessage = String(message || '').trim();

    if (!normalizedBotToken) {
        throw new Error('bot_token is missing for selected service.');
    }

    if (!normalizedChatId) {
        throw new Error('chatid is missing for selected service.');
    }

    if (!normalizedMessage) {
        throw new Error('Message is empty.');
    }

    const response = await fetch(`https://api.telegram.org/bot${normalizedBotToken}/sendMessage`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            chat_id: normalizedChatId,
            text: normalizedMessage,
        }),
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok || !payload?.ok) {
        throw new Error(payload?.description || `Telegram request failed with status ${response.status}`);
    }

    return payload?.result || null;
}


// LOGOUT
export const logout = async () => {
        await stopBackgroundLocationTracking();
        const {error} = await supabase.auth.signOut();
        await AsyncStorage.clear();
    await AsyncStorage.setItem('howItWorksCompleted', 'true');

        return {error};
};