# Firebase Courier API - Setup Steps

## Quick Start

### Option 1: Firebase Console (Easiest)

1. Go to [Firebase Console](https://console.firebase.google.com/) → **flaxcouriers-f522d**
2. **Functions** → **Parameters** tab:
   - Add `COURIER_API_BASE_URL` with your provider's HTTPS API URL
   - Add `COURIER_ADMIN_EMAILS` with your admin emails (comma-separated)
3. **Functions** → **Secrets** tab:
   - Add `COURIER_API_KEY` with your provider's API key
4. Deploy functions:
   ```bash
   npx firebase deploy --only functions
   ```

### Option 2: Windows Setup Script

Run the provided batch file:
```cmd
setup-courier-api.bat
```

### Option 3: Manual CLI Setup

```bash
# Login first
npx firebase login

# Set parameters
npx firebase functions:config:set courier_api_base_url="https://your-provider-api.com"
npx firebase functions:config:set courier_admin_emails="ops@flaxcouriers.com,admin@flaxcouriers.com"

# Set secret
echo "your-api-key" | npx firebase functions:secrets:set COURIER_API_KEY

# Deploy
npx firebase deploy --only functions
```

## Files Created/Modified

- `.firebaserc` - Firebase project configuration
- `functions/index.js` - Updated to use dynamic admin emails
- `setup-courier-api.bat` - Windows setup script
- `setup-courier-api.sh` - Linux/Mac setup script
- `COURIER_API_SETUP.md` - Detailed setup guide

## After Configuration

1. Sign in to the portal with an admin email
2. Navigate to **Courier API** page
3. Reference data will load automatically
4. You can now book parcels, track shipments, and download labels

## Troubleshooting

| Error | Solution |
|-------|----------|
| Courier API key is not configured | Set COURIER_API_KEY secret in Firebase Console |
| Set the provider's real HTTPS API host | Set COURIER_API_BASE_URL to a real HTTPS URL |
| Only configured admin accounts can use | Add your email to COURIER_ADMIN_EMAILS |
| internal [0] for reference data | Check API key validity and base URL correctness |
