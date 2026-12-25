import {initializeApp} from 'firebase/app';
import {activateAppCheck} from './appCheck';
import {appCheckDebugToken, appCheckSiteKey, firebaseOptions, useEmulators} from './config';

export const firebaseApp = initializeApp(firebaseOptions);

// App Check attests that requests come from this web app, so Firebase can reject scripts that only have the config.
// It must start before any request, so every service gets its app from here. The emulators do not check it, so it
// stays off there.
if (!useEmulators && appCheckSiteKey) {
  activateAppCheck(firebaseApp, {siteKey: appCheckSiteKey, debugToken: appCheckDebugToken});
}
