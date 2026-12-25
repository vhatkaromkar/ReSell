# ReSell Apps Script backend

## 1. Create the project

1. Open [Google Apps Script](https://script.google.com/).
2. Create a new project named **ReSell Backend**.
3. Open the default `Code.gs`, replace its contents with this repository's `Code.gs`.
4. Click **+ → HTML**, name the file exactly `Bridge`, and paste `Bridge.html`.
5. Save the project.

## 2. Initialize the database

1. In the function selector, choose `setupResell`.
2. Click **Run** and authorize the requested Google Sheets and Drive permissions.
3. The script creates a private spreadsheet named **ReSell Marketplace Database**, a Drive folder named **ReSell Listing Images**, and the required Script Properties.
4. Open the execution log to see the links to the spreadsheet and image folder. Keep both private.

The spreadsheet contains the following tabs: Users, Listings, Favorites, Conversations, Messages and Reports.

## 3. Deploy as a web app

1. Click **Deploy → New deployment**.
2. Choose **Web app**.
3. Set **Execute as** to **Me**.
4. Set **Who has access** to **Anyone**.
5. Click **Deploy**, authorize if prompted, and copy the URL ending in `/exec`.
6. The frontend bridge URL is that same URL with `?view=bridge` appended.

Example:

```
https://script.google.com/macros/s/DEPLOYMENT_ID/exec?view=bridge
```

Do not use the Apps Script editor URL. Use the deployed web-app URL.

## 4. Connect the GitHub Pages frontend

1. Open `src/config.js` in the ReSell GitHub repository.
2. Set `GAS_BRIDGE_URL` to the full bridge URL from step 3.
3. Commit the change to `main`.
4. In GitHub, open **Actions → Deploy ReSell to GitHub Pages** and confirm the latest build and deploy jobs succeed.

The bridge currently accepts its parent only from `https://vhatkaromkar.github.io`. If you change the GitHub Pages owner or use a custom domain, update `ALLOWED_PARENT` in `Bridge.html` to that exact origin and redeploy the Apps Script web app.

## 5. Enable Google sign-in

Email/password sign-in works without an OAuth client. For Google sign-in:

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project and configure the OAuth consent screen.
3. Create an OAuth 2.0 Client ID of type **Web application**.
4. Add `https://vhatkaromkar.github.io` as an authorized JavaScript origin.
5. In Apps Script, open **Project Settings → Script Properties**.
6. Add `GOOGLE_CLIENT_ID` with the web client ID (not a client secret).
7. Deploy a new version of the Apps Script web app.

The browser obtains a Google ID token; the backend verifies its signature/audience through Google's token verification endpoint before creating a session. Never put a Google client secret in frontend code or in this repository.

## Features in this backend foundation

- Email/password account creation and sign-in.
- Google ID-token verification and sign-in.
- Six-hour sessions.
- Listing creation, editing, removal and search.
- Listing image upload to Drive.
- Favorites.
- Conversation creation and message history.
- Message sending and read receipts.
- Listing reports.

## Operational and security notes

- Passwords are salted and HMAC-SHA256 iterated using a secret held in Apps Script Script Properties; they are not stored in plain text.
- Login attempts are throttled per email address.
- Private operations require a valid session token and check listing/conversation ownership.
- The database spreadsheet must remain private. Do not share it publicly.
- Listing photos are public view links because they are marketplace images. Do not upload private documents or personal photos.
- The backend is a small-launch foundation, not an unlimited production service. Apps Script quotas and Sheets concurrency/performance limits apply.
- Before a public launch, add stronger abuse/rate controls, admin moderation workflows, account recovery, privacy policy/terms, backups, deletion/export flows, security review and end-to-end testing.
- Do not use this system for payments or hold buyer funds. Arrange transactions safely between users until a separately reviewed payment flow is implemented.
