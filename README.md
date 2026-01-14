# WhatsApp Bulk Messenger

Automated WhatsApp message sender using Google Sheets for contact management. Send scheduled messages to contacts based on their specified date.

## Requirements

- Node.js (v14 or higher)
- Google Cloud account with Sheets API enabled
- WhatsApp account for authentication

## Google Sheets Format

Your spreadsheet must have these columns (header names are flexible but must contain these keywords):

| Name | PhoneNumber | SendDate |
|------|-------------|----------|
| John Doe | 9876543210 | 2026-01-14 |
| Jane Smith | 6290543986 | 2026-01-15 |

**Date Format:** `YYYY-MM-DD` or `YYYY-M-D` (e.g., `2026-1-14`)  
**Phone Format:** 10-digit Indian numbers (country code +91 added automatically)

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Google Sheets API:**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Enable Google Sheets API
   - Create an API key
   - Copy Sheet ID from your spreadsheet URL

3. **Create `.env` file:**
   ```env
   GOOGLE_API_KEY="your_api_key_here"
   SHEET_ID="your_sheet_id_here"
   SHEET_RANGE="Sheet1!A3:C"
   MESSAGE_TEMPLATE="Hi {name}, your message here"
   ```

4. **First run:**
   ```bash
   node index.js
   ```
   - Scan QR code with WhatsApp on first run
   - Authentication is saved for future runs

## Usage

The script automatically:
- Fetches contacts from Google Sheets
- Filters contacts where `SendDate` matches today's date
- Sends personalized messages using `{name}` placeholder
- Exits after completion

**Run manually:**
```bash
node index.js
```

**Run with Windows Task Scheduler:**
- Schedule `node index.js` to run at desired time (e.g., 8 AM daily)
- Script will only send to contacts with today's date

## Configuration

Edit `.env` to customize:
- `SHEET_RANGE`: Cell range to read (default: `Sheet1!A3:C`)
- `MESSAGE_TEMPLATE`: Message text with `{name}` placeholder

## Notes

- 2-second delay between messages to avoid rate limiting
- Invalid phone numbers and dates are automatically skipped
- Session data stored in `auth_info_baileys/` folder
- Add `.env` and `auth_info_baileys/` to `.gitignore`
