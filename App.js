import { StatusBar } from 'expo-status-bar';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { supabase } from './src/components/service/supabase';
import { useRecovering } from './src/components/service/authFlow';
import { DriverProvider } from './src/state/DriverContext';
import Content from './src/Pages/Content';
import LocationPermissionGate from './src/components/screens/LocationPermissionGate';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import {
  ensureLocationTrackingStarted,
  getLocationTrackingPrerequisites,
  hasRequestedLocationPermissionsBefore,
  requestLocationTrackingPermissions,
  subscribeToLocationQueueSync,
} from './src/components/service/location/tracking';

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

SplashScreen.preventAutoHideAsync();

function AppContent() {
  const [fontsLoaded, fontError] = useFonts({
    LufgaThin: require('./src/styles/lufga/LufgaThin.ttf'),
    LufgaExtraLight: require('./src/styles/lufga/LufgaExtraLight.ttf'),
    LufgaLight: require('./src/styles/lufga/LufgaLight.ttf'),
    LufgaRegular: require('./src/styles/lufga/LufgaRegular.ttf'),
    LufgaMedium: require('./src/styles/lufga/LufgaMedium.ttf'),
    LufgaSemiBold: require('./src/styles/lufga/LufgaSemiBold.ttf'),
    LufgaBold: require('./src/styles/lufga/LufgaBold.ttf'),
    LufgaExtraBold: require('./src/styles/lufga/LufgaExtraBold.ttf'),
    LufgaBlack: require('./src/styles/lufga/LufgaBlack.ttf'),
  });

  if (fontError) {
    console.error('[App] Font loading error:', fontError);
  }

  console.log('[App] AppContent mounted. Fonts loaded:', fontsLoaded, 'Font error:', !!fontError);

  const [session, setSession] = React.useState(undefined);
  const recovering = useRecovering();

  const [trackingState, setTrackingState] = React.useState(() => ({
    loading: !isExpoGo,
    ready: isExpoGo,
    status: null,
    errorMessage: '',
  }));
  const queueSyncSubscriptionRef = React.useRef(null);
  const trackingReadyRef = React.useRef(false);

  React.useEffect(() => {
    trackingReadyRef.current = trackingState.ready;
  }, [trackingState.ready]);

  React.useEffect(() => {
    supabase.auth.getSession().then(({data}) => setSession(data.session ?? null));
    const {data: sub} = supabase.auth.onAuthStateChange((_event, next) => setSession(next ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const isLogined = session === undefined
    ? null
    : Boolean(session && !session.user.is_anonymous && !recovering);

  const ready = (fontsLoaded || fontError) && isLogined !== null;

  console.log('[App] State - session:', !!session, 'isLogined:', isLogined, 'ready:', ready, 'trackingState.ready:', trackingState.ready, 'isExpoGo:', isExpoGo);

  React.useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  const refreshLocationTracking = React.useCallback(async ({
    requestPermissions = false,
  } = {}) => {
    try {
      setTrackingState((currentState) => ({
        ...currentState,
        loading: true,
        errorMessage: '',
      }));

      let status = await getLocationTrackingPrerequisites();

      if (requestPermissions) {
        await requestLocationTrackingPermissions();
        status = await getLocationTrackingPrerequisites();
      }

      const result = await ensureLocationTrackingStarted(status);

      if (queueSyncSubscriptionRef.current) {
        queueSyncSubscriptionRef.current.remove();
        queueSyncSubscriptionRef.current = null;
      }

      if (result.ready) {
        queueSyncSubscriptionRef.current = subscribeToLocationQueueSync((error) => {
          console.warn('Location queue sync failed:', error);
        });
      }

      setTrackingState({
        loading: false,
        ready: result.ready,
        status: result.status,
        errorMessage: result.error?.message || '',
      });
    } catch (error) {
      const status = await getLocationTrackingPrerequisites().catch(() => null);

      setTrackingState({
        loading: false,
        ready: false,
        status,
        errorMessage:
          error?.message || 'Unable to initialize continuous location tracking.',
      });
    }
  }, []);

  React.useEffect(() => {
    if (isExpoGo) {
      return undefined;
    }

    if (!isLogined) {
      return undefined;
    }

    refreshLocationTracking();

    const appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && !trackingReadyRef.current) {
        refreshLocationTracking();
      }
    });

    return () => {
      appStateSubscription.remove();
      if (queueSyncSubscriptionRef.current) {
        queueSyncSubscriptionRef.current.remove();
        queueSyncSubscriptionRef.current = null;
      }
    };
  }, [refreshLocationTracking, isLogined]);

  // Add Supabase token refresh handlers
  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => subscription.remove();
  }, []);

  if (!ready) {
    return null;
  }

  if (isLogined && !trackingState.ready) {
    console.log('[App] Showing LocationPermissionGate. isLogined:', isLogined, 'trackingState:', trackingState);
    return (
      <View style={styles.screen}>
        <LocationPermissionGate
          busy={trackingState.loading}
          errorMessage={trackingState.errorMessage}
          status={trackingState.status}
          onOpenSettings={() => Linking.openSettings().catch(() => {})}
          onRetry={() => {
            const shouldRequestPermissions =
              !trackingState.status?.hasForegroundPermission ||
              !trackingState.status?.hasBackgroundPermission;

            refreshLocationTracking({
              requestPermissions: shouldRequestPermissions,
            });
          }}
        />
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {isLogined && session?.user?.id ? (
        <DriverProvider userId={session.user.id}>
          <Content isLogined={isLogined} />
        </DriverProvider>
      ) : (
        <Content isLogined={isLogined} />
      )}
      <StatusBar style="light" />
    </View>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AppContent />
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#040404',
  },
});