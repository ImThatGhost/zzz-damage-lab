# Google Drive save sync setup

The Save Sync page uses Google Identity Services to request the Google Drive `drive.appdata` scope. It stores one JSON save in the app-specific Drive folder. The app does not receive or store a Google password, and the access token stays in page memory for the current browser session.

## Google Cloud setup

1. Create or select a project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable the Google Drive API for that project.
3. Configure the OAuth consent screen. For an external app in testing mode, add the Google accounts that will test it.
4. Create an OAuth client ID with application type **Web application**.
5. Add each exact site origin under **Authorized JavaScript origins**, including the production domain and `http://localhost:3000` for local development. This browser token flow does not use a redirect URI.
6. Copy the client ID. Do not create or expose a client secret for this client-side flow.

## Vercel setup

In the Vercel project, add the environment variable `NEXT_PUBLIC_GOOGLE_CLIENT_ID` with the OAuth client ID. Apply it to Production and Preview as needed, then redeploy so Next.js includes the client ID in the browser bundle. Set the same value in `.env.local` when testing locally.

Users connect the same Google account on each device. On the source device, choose **Upload this device to Drive**. On the destination device, choose **Restore from Drive** and confirm replacement of that browser's local app data. The app-data folder is private to this app and is not shown in the regular Drive file list.

The OAuth client ID and authorized origins must match the deployed website. Google may require additional consent-screen review before the app can be used broadly outside the configured test users.
