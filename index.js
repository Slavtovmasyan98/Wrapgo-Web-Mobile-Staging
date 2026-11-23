import { registerRootComponent } from 'expo';

console.log('[App Startup] Loading app...');

import App from './App';

console.log('[App Startup] App component imported');

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

console.log('[App Startup] Root component registered');