const appJson = require('./app.json');
const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

module.exports = ({config}) => ({
  ...appJson.expo,
  ...config,
  ios: {
    ...appJson.expo.ios,
    ...config.ios,
    bundleIdentifier: appJson.expo.ios?.bundleIdentifier || 'com.wrapgo.app',
    config: {...appJson.expo.ios?.config, ...(mapsKey ? {googleMapsApiKey: mapsKey} : {})},
  },
  android: {
    ...appJson.expo.android,
    ...config.android,
    config: {...appJson.expo.android?.config, ...(mapsKey ? {googleMaps: {apiKey: mapsKey}} : {})},
  },
});
