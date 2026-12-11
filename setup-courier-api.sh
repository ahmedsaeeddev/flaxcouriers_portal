#!/bin/bash

# Firebase Courier API Configuration Script
# Run this script to configure the required Firebase Function parameters

set -e

echo "=== Firebase Courier API Configuration ==="
echo ""
echo "This script will configure the required Firebase Function parameters."
echo "Make sure you are logged into Firebase CLI first (firebase login)"
echo ""

# Check if user is logged in
if ! npx firebase login --list 2>/dev/null | grep -q "logged in"; then
    echo "ERROR: You are not logged into Firebase CLI."
    echo "Please run: npx firebase login"
    exit 1
fi

# Prompt for COURIER_API_BASE_URL
echo ""
echo "Enter the Courier Provider API Base URL (e.g., https://api.courier-provider.com):"
read -r BASE_URL

if [ -z "$BASE_URL" ]; then
    echo "ERROR: Base URL is required."
    exit 1
fi

# Validate URL
if [[ ! "$BASE_URL" =~ ^https:// ]]; then
    echo "ERROR: Base URL must start with https://"
    exit 1
fi

# Set COURIER_API_BASE_URL parameter
echo ""
echo "Setting COURIER_API_BASE_URL parameter..."
npx firebase functions:config:set courier_api_base_url="$BASE_URL"

# Prompt for COURIER_API_KEY
echo ""
echo "Enter the Courier Provider API Key:"
read -s API_KEY

if [ -z "$API_KEY" ]; then
    echo "ERROR: API Key is required."
    exit 1
fi

# Set COURIER_API_KEY secret
echo ""
echo "Setting COURIER_API_KEY secret..."
echo "$API_KEY" | npx firebase functions:secrets:set COURIER_API_KEY

# Optional: Prompt for COURIER_ADMIN_EMAILS
echo ""
echo "Enter admin emails for Courier API access (comma-separated, default: ops@flaxcouriers.com,admin@flaxcouriers.com):"
read -r ADMIN_EMAILS

if [ -z "$ADMIN_EMAILS" ]; then
    ADMIN_EMAILS="ops@flaxcouriers.com,admin@flaxcouriers.com"
fi

# Set COURIER_ADMIN_EMAILS parameter
echo ""
echo "Setting COURIER_ADMIN_EMAILS parameter..."
npx firebase functions:config:set courier_admin_emails="$ADMIN_EMAILS"

echo ""
echo "=== Configuration Complete ==="
echo ""
echo "The following parameters have been configured:"
echo "  - COURIER_API_BASE_URL: $BASE_URL"
echo "  - COURIER_API_KEY: *** (secret)"
echo "  - COURIER_ADMIN_EMAILS: $ADMIN_EMAILS"
echo ""
echo "Now deploy the functions to apply these changes:"
echo "  npx firebase deploy --only functions"
echo ""
