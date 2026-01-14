# Quick Start Guide

## Setup Instructions

1. **Create Google API Key:**
   - Visit: https://console.cloud.google.com/
   - Enable Google Sheets API
   - Create an API Key
   - Copy the key

2. **Create Google Sheet:**
   - Go to https://sheets.google.com
   - Create a new sheet with columns: `Name` and `PhoneNumber`
   - Add your contacts (PhoneNumber should be 10 digits without country code)

3. **Configure .env file:**
   Edit `.env` and add:
   ```
   GOOGLE_API_KEY=your_api_key_here
   SHEET_ID=your_sheet_id_here
   SHEET_RANGE=Sheet1!A:E
   ```

4. **Run the app:**
   ```bash
   node index.js
   ```

5. **Scan QR Code:**
   - When prompted, scan the QR code with WhatsApp
   - Messages will send automatically!

---

## Excel to Google Sheets Migration

If you were using `Book1.xlsx`:
- Open Excel file
- Copy the data
- Paste into Google Sheets with columns: Name, PhoneNumber
- Get the Sheet ID from URL
- Update `.env` file

Done! The app now reads from Google Sheets instead of Excel.
