require('dotenv').config();
const axios = require('axios');
const { DisconnectReason, useMultiFileAuthState, makeWASocket } = require("baileys");
const qrcode = require('qrcode-terminal');
const P = require('pino');

const logger = P({ level: 'silent' });

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const SHEET_ID = process.env.SHEET_ID;
const SHEET_RANGE = process.env.SHEET_RANGE || 'Sheet1!A:C';
const MESSAGE_TEMPLATE = process.env.MESSAGE_TEMPLATE || 'Hi {name}';

if (!GOOGLE_API_KEY || !SHEET_ID) {
    console.error('[ERROR] Missing GOOGLE_API_KEY or SHEET_ID in .env file');
    process.exit(1);
}

// Get today's date in YYYY-MM-DD format
function getTodayDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Normalize various date formats to YYYY-MM-DD
function normalizeDate(dateStr) {
    if (!dateStr) return null;
    
    const cleaned = dateStr.toString().trim();
    
    // YYYY-MM-DD or YYYY-M-D format (with or without leading zeros)
    const yyyymmdd = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (yyyymmdd) {
        const year = yyyymmdd[1];
        const month = yyyymmdd[2].padStart(2, '0');
        const day = yyyymmdd[3].padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    
    // DD/MM/YYYY format
    const ddmmyyyy = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (ddmmyyyy) {
        const day = ddmmyyyy[1].padStart(2, '0');
        const month = ddmmyyyy[2].padStart(2, '0');
        const year = ddmmyyyy[3];
        return `${year}-${month}-${day}`;
    }
    
    return null;
}

async function fetchGoogleSheetData() {
    try {
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${SHEET_RANGE}?key=${GOOGLE_API_KEY}`;
        const response = await axios.get(url);
        const rows = response.data.values;
        
        if (!rows || rows.length < 2) {
            console.error('[ERROR] No data in sheet');
            return [];
        }
        
        const headers = rows[0];
        const data = rows.slice(1).filter(row => row && row.length > 0);
        
        // Find column indices from headers (case-insensitive)
        const nameIdx = headers.findIndex(h => h && h.toString().toLowerCase().trim().includes('name'));
        const phoneIdx = headers.findIndex(h => h && (h.toString().toLowerCase().trim().includes('phone') || h.toString().toLowerCase().trim().includes('number')));
        const dateIdx = headers.findIndex(h => h && (h.toString().toLowerCase().trim().includes('date') || h.toString().toLowerCase().trim().includes('send')));
        
        if (nameIdx === -1 || phoneIdx === -1 || dateIdx === -1) {
            console.error('[ERROR] Required columns not found in sheet headers:', headers);
            console.error('Expected columns containing: "name", "phone/number", "date/send"');
            process.exit(1);
        }
        
        console.log(`[INFO] Using columns: Name=${headers[nameIdx]}, Phone=${headers[phoneIdx]}, Date=${headers[dateIdx]}\n`);
        
        const today = getTodayDate();
        console.log(`[INFO] Today's date: ${today}\n`);
        
        const allContacts = data.map(row => {
            // Validate row has enough columns
            if (!row[nameIdx] || !row[phoneIdx]) {
                return null;
            }
            return {
                Name: row[nameIdx],
                PhoneNumber: row[phoneIdx],
                SendDate: row[dateIdx] || ''
            };
        }).filter(c => c !== null);
        
        // Filter by date first, then validate phone numbers
        const contacts = allContacts.filter(c => {
            // Check date match
            const sendDate = normalizeDate(c.SendDate);
            if (!sendDate) {
                console.log(`[SKIP] ${c.Name} - Invalid date: ${c.SendDate || 'missing'}`);
                return false;
            }
            
            if (sendDate !== today) {
                console.log(`[SKIP] ${c.Name} - SendDate ${sendDate} != ${today}`);
                return false;
            }
            
            // Validate phone number
            const phone = c.PhoneNumber?.toString().replace(/\D/g, '');
            const isValid = phone && phone.length >= 10;
            if (!isValid) {
                console.log(`[SKIP] ${c.Name} - Invalid phone: ${c.PhoneNumber || 'missing'}`);
                return false;
            }
            
            return true;
        }).map(c => {
            // Add country code if missing (assuming India +91)
            const phone = c.PhoneNumber.replace(/\D/g, '');
            const normalizedPhone = phone.length === 10 ? '91' + phone : phone;
            return { ...c, PhoneNumber: normalizedPhone };
        });
        
        console.log(`\n[INFO] ${contacts.length} contacts scheduled for today (${allContacts.length - contacts.length} skipped)\n`);
        
        return contacts;
    } catch (error) {
        console.error('[ERROR]', error.message);
        process.exit(1);
    }
}

async function send(sock, contacts) {
    for (let i = 0; i < contacts.length; i++) {
        const contact = contacts[i];
        const id = `${contact.PhoneNumber}@s.whatsapp.net`;
        
        console.log(`[${i + 1}/${contacts.length}] Sending to ${contact.Name} (+${contact.PhoneNumber})`);
        
        try {
            const message = MESSAGE_TEMPLATE.replace('{name}', contact.Name);
            await sock.sendMessage(id, { text: message });
            console.log(`  ✓ Sent successfully`);
        } catch (err) {
            console.error(`  ✗ Failed: ${err.message}`);
        }
        
        // Wait 2 seconds between messages
        if (i < contacts.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
    console.log(`\n[DONE] Finished sending to ${contacts.length} contacts`);
    
    // Clean exit after sending
    setTimeout(() => {
        console.log('[INFO] Closing connection and exiting...');
        sock.end();
        process.exit(0);
    }, 3000);
}

async function connectionLogic() {
    const contacts = await fetchGoogleSheetData();
    
    // Exit if no contacts for today
    if (contacts.length === 0) {
        console.log('[INFO] No messages scheduled for today. Exiting...');
        process.exit(0);
        return;
    }
    const { state, saveCreds } = await useMultiFileAuthState("auth_info_baileys");
    const sock = makeWASocket({ 
        auth: state,
        logger: logger
    });

    sock.ev.on('connection.update', async(update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('\n[INFO] Scan QR code with WhatsApp:\n');
            qrcode.generate(qr, { small: true });
        }
        
        if (connection === 'open') {
            console.log('\n[INFO] Connected to WhatsApp!\n');
            send(sock, contacts);
        }
        
        if (connection === 'close') {
            console.log('[ERROR] Disconnected');
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) {
                console.log('[INFO] Reconnecting...');
                setTimeout(() => connectionLogic(), 3000);
            } else {
                process.exit(1);
            }
        }
    });

    sock.ev.on("creds.update", saveCreds);
}

connectionLogic();
