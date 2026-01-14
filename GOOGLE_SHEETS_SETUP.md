# Google Sheets Setup Guide

## Step 1: Get Google API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or use existing)
3. Search for "Google Sheets API" and enable it
4. Click "Create Credentials" → Choose "API Key"
5. Copy the API key and paste it in `.env` file as `GOOGLE_API_KEY`

## Step 2: Create Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new spreadsheet
3. Add columns: **Name** and **PhoneNumber** (exact names, case-sensitive)
4. Example:
   ```
   Name           | PhoneNumber
   John Doe       | 9876543210
   Jane Smith     | 9123456789
   ```

## Step 3: Get Sheet ID

1. Open your Google Sheet
2. Copy the URL: `https://docs.google.com/spreadsheets/d/SHEET_ID_HERE/edit`
3. Extract the SHEET_ID (long string between `/d/` and `/edit`)
4. Paste it in `.env` file as `SHEET_ID`

## Step 4: Configure .env

Edit `.env` file with:
```
GOOGLE_API_KEY=YOUR_API_KEY_HERE
SHEET_ID=YOUR_SHEET_ID_HERE
SHEET_RANGE=Sheet1!A:E
```

## Step 5: Run

```bash
npm install
node index.js
```

Scan the QR code with WhatsApp, and messages will be sent automatically!

---

## Troubleshooting

**Error: "Missing configuration"**
- Make sure `.env` file has `GOOGLE_API_KEY` and `SHEET_ID`

**Error: "No data found in Google Sheet"**
- Make sure your sheet has data in columns starting from row 2
- Make sure column headers are "Name" and "PhoneNumber"

**Error: "API quota exceeded"**
- Google has rate limits. Wait a few minutes and try again.
