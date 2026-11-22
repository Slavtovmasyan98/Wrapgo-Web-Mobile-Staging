import React from 'react';
import {supabase} from '../components/service/supabase';

const DriverContext = React.createContext({driver: null, refresh: async () => null});

export const useDriver = () => React.useContext(DriverContext);

export function DriverProvider({userId, children}) {
  const [driver, setDriver] = React.useState(null);
  const [loadError, setLoadError] = React.useState(null);

  const refresh = React.useCallback(async () => {
    if (!userId) {
      setDriver(null);
      setLoadError(null);
      return null;
    }

    try {
      const {data, error} = await supabase.from('drivers').select('*').eq('userid', userId).single();
      if (error) {
        console.error('[DriverContext] Query error:', error.message);
        throw error;
      }
      if (!data) {
        console.warn('[DriverContext] No driver data found for userid:', userId);
        setDriver(null);
        return null;
      }
      setDriver(data);
      setLoadError(null);
      return data;
    } catch (err) {
      console.error('[DriverContext] Refresh failed:', err);
      setLoadError(err?.message || 'Failed to load driver data');
      return null;
    }
  }, [userId]);

  React.useEffect(() => {
    if (!userId) {
      setDriver(null);
      setLoadError(null);
      return undefined;
    }

    refresh();
    
    const channel = supabase.channel(`driver-${userId}`)
      .on('postgres_changes',
          {event: 'UPDATE', schema: 'public', table: 'drivers', filter: `userid=eq.${userId}`},
          (payload) => {
            console.log('[DriverContext] Real-time update received');
            setDriver(payload.new);
          })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  const value = React.useMemo(() => ({driver, refresh, loadError}), [driver, refresh, loadError]);
  return <DriverContext.Provider value={value}>{children}</DriverContext.Provider>;
}
