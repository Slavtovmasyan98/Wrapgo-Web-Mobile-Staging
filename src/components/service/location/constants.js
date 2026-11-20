import * as Location from 'expo-location';

export const LOCATION_TASK_NAME = 'wrapgo-background-location-task';
export const LOCATION_QUEUE_STORAGE_KEY = 'wrapgo-location-update-queue';
export const LOCATION_PERMISSION_REQUESTED_KEY = 'wrapgo-location-permission-requested';
export const MAX_QUEUED_LOCATION_UPDATES = 3000;

export const LOCATION_TASK_OPTIONS = {
    accuracy: Location.Accuracy.High,
    activityType: Location.ActivityType.AutomotiveNavigation,
    deferredUpdatesDistance: 250,
    deferredUpdatesInterval: 60000,
    deferredUpdatesTimeout: 0,
    distanceInterval: 25,
    mayShowUserSettingsDialog: true,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    timeInterval: 15000,
    foregroundService: {
        killServiceOnDestroy: false,
        notificationTitle: 'WrapGo location tracking is active',
        notificationBody: 'Driver GPS updates continue while the app is in the background.',
        notificationColor: '#39FF14',
    },
};