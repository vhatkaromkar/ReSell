# ReSell

A lightweight local marketplace, starting in Mumbai.

## Architecture

- Frontend: React + Vite, deployed on GitHub Pages.
- Backend: Google Apps Script HTML-service bridge.
- Database: Google Sheets.
- Listing images: Google Drive.
- Authentication: email/password and Google Identity Services token verification.

## Backend setup

Follow [the backend setup guide](backend/apps-script/README.md) after creating the Apps Script project. Once deployed, paste the bridge URL into `src/config.js`, commit it, and let GitHub Actions redeploy the website.

The bridge URL format is:

```
https://script.google.com/macros/s/DEPLOYMENT_ID/exec?view=bridge
```

Do not commit private OAuth client secrets, database credentials, or user data.

## Current implementation status

The repository includes the marketplace preview and an Apps Script backend foundation. The live frontend-to-backend feature integration and production security review are still required before accepting real users or payments.

## Local development

```bash
npm install
npm run dev
npm run build
```

## Deployment

Push to `main`. GitHub Actions builds the Vite app and deploys `dist` to GitHub Pages.
