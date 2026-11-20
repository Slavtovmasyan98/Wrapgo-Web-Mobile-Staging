import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Network from 'expo-network';

import {
    LOCATION_QUEUE_STORAGE_KEY,
    LOCATION_TASK_NAME,
    MAX_QUEUED_LOCATION_UPDATES,
} from './constants';
import {uploadDriverLocationUpdates} from '../service';
import {supabase} from '../supabase';

let isFlushingQueue = false;
let queueLock = Promise.resolve();
let lastFlushAt = 0;
const FLUSH_INTERVAL_MS = 60000;
const FLUSH_QUEUE_SIZE = 40;

const isMissingAuthSessionError = (error) =>
    error?.name === 'AuthSessionMissingError' ||
    /auth session missing|refresh token/i.test(error?.message || '');

const stopOrphanedLocationTracking = async () => {
    try {
        const trackingStarted = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);

        if (trackingStarted) {
            await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
        }
    } catch (stopError) {
        console.warn('Failed to stop orphaned background location task:', stopError);
    }

    await AsyncStorage.removeItem(LOCATION_QUEUE_STORAGE_KEY);
};

const readQueuedLocationUpdates = async () => {
    const rawValue = await AsyncStorage.getItem(LOCATION_QUEUE_STORAGE_KEY);

    if (!rawValue) {
        return [];
    }

    try {
        const parsedValue = JSON.parse(rawValue);
        return Array.isArray(parsedValue) ? parsedValue : [];
    } catch (error) {
        console.warn('Failed to parse queued location updates:', error);
        return [];
    }
};

const writeQueuedLocationUpdates = async (updates) => {
    await AsyncStorage.setItem(
        LOCATION_QUEUE_STORAGE_KEY,
        JSON.stringify(updates)
    );
};

const normalizeLocationUpdate = (location) => {
    const coords = location?.coords || {};

    if (typeof coords.latitude !== 'number' || typeof coords.longitude !== 'number') {
        return null;
    }

    return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        altitude: coords.altitude ?? null,
        accuracy: coords.accuracy ?? null,
        heading: coords.heading ?? null,
        speed: coords.speed ?? null,
        timestamp: location?.timestamp || Date.now(),
        mocked: location?.mocked ?? false,
        source: 'expo-location-task',
    };
};

const getDriverId = async () => {
    const {data} = await supabase.auth.getSession();
    return data.session?.user?.id || null;
};

export const enqueueLocationUpdates = async (updates) => {
    if (!Array.isArray(updates) || updates.length === 0) {
        return;
    }

    const driverId = await getDriverId();
    if (!driverId) {
        return;
    }

    const queuedUpdates = await readQueuedLocationUpdates();
    const stampedUpdates = updates.map((u) => ({...u, driver_id: driverId}));
    const nextQueue = [...queuedUpdates, ...stampedUpdates].slice(-MAX_QUEUED_LOCATION_UPDATES);

    await writeQueuedLocationUpdates(nextQueue);
};

export const flushLocationQueue = async () => {
    return new Promise((resolve) => {
        queueLock = queueLock.then(async () => {
            if (isFlushingQueue) {
                return false;
            }

            isFlushingQueue = true;

            try {
                const networkState = await Network.getNetworkStateAsync();

                if (!networkState.isConnected || networkState.isInternetReachable === false) {
                    resolve(false);
                    return false;
                }

                const queuedUpdates = await readQueuedLocationUpdates();

                if (queuedUpdates.length === 0) {
                    resolve(true);
                    return true;
                }

                const pendingUpdates = [...queuedUpdates];
                const chunkSize = 25;

                while (pendingUpdates.length > 0) {
                    const chunk = pendingUpdates.slice(0, chunkSize);
                    await uploadDriverLocationUpdates(chunk);
                    pendingUpdates.splice(0, chunk.length);
                    await writeQueuedLocationUpdates(pendingUpdates);
                }

                resolve(true);
                return true;
            } finally {
                isFlushingQueue = false;
            }
        });
    });
};

export const persistLocationBatch = async (locations) => {
    const normalizedUpdates = (Array.isArray(locations) ? locations : [])
        .map(normalizeLocationUpdate)
        .filter(Boolean);

    if (normalizedUpdates.length === 0) {
        return;
    }

    await enqueueLocationUpdates(normalizedUpdates);

    try {
        const queued = await readQueuedLocationUpdates();
        if (Date.now() - lastFlushAt < FLUSH_INTERVAL_MS && queued.length < FLUSH_QUEUE_SIZE) {
            return;
        }
        lastFlushAt = Date.now();
        await flushLocationQueue();
    } catch (error) {
        if (isMissingAuthSessionError(error)) {
            console.warn('No authenticated driver session; stopping background location tracking.');
            await stopOrphanedLocationTracking();
            return;
        }

        console.warn('Location queue flush failed, updates remain queued:', error);
    }
};