import React from 'react';
import {supabase} from '../components/service/supabase';

const DriverContext = React.createContext({driver: null, refresh: async () => null});

export const useDriver = () => React.useContext(DriverContext);

export function DriverProvider({userId, children}) {
  const [driver, setDriver] = React.useState(null);

  const refresh = React.useCallback(async () => {
    const {data, error} = await supabase.from('drivers').select('*').eq('userid', userId).single();
    if (error) throw error;
    setDriver(data);
    return data;
  }, [userId]);

  React.useEffect(() => {
    if (!userId) { setDriver(null); return undefined; }
    refresh().catch(() => {});
    const channel = supabase.channel(`driver-${userId}`)
      .on('postgres_changes',
          {event: 'UPDATE', schema: 'public', table: 'drivers', filter: `userid=eq.${userId}`},
          (payload) => setDriver(payload.new))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, refresh]);

  const value = React.useMemo(() => ({driver, refresh}), [driver, refresh]);
  return <DriverContext.Provider value={value}>{children}</DriverContext.Provider>;
}
