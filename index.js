require('dotenv').config();
const axios = require('axios');
const { DisconnectReason, useMultiFileAuthState, makeWASocket } = require("baileys");
const qrcode = require('qrcode-terminal');
const P = require('pino');

const logger = P({ level: 'silent' });

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const SHEET_ID = process.env.SHEET_ID;
const SHEET_RANGE = process.env.SHEET_RANGE || 'Sheet1!A:E';

if (!GOOGLE_API_KEY || !SHEET_ID) {
    console.error('[ERROR] Missing GOOGLE_API_KEY or SHEET_ID in .env file');
    process.exit(1);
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
        
        const allContacts = data.map(row => ({
            Name: row[0],
            PhoneNumber: row[1]
        }));
        
        // Filter valid phone numbers (digits only, 10+ chars)
        const contacts = allContacts.filter(c => {
            const phone = c.PhoneNumber?.toString().replace(/\D/g, '');
            const isValid = phone && phone.length >= 10;
            if (!isValid) {
                console.log(`[SKIP] ${c.Name} - Invalid phone: ${c.PhoneNumber || 'missing'}`);
            }
            return isValid;
        }).map(c => {
            // Add country code if missing (assuming India +91)
            let phone = c.PhoneNumber.replace(/\D/g, '');
            if (phone.length === 10) {
                phone = '91' + phone; // Add India country code
            }
            return { ...c, PhoneNumber: phone };
        });
        
        console.log(`\n[INFO] Loaded ${contacts.length} valid contacts (${allContacts.length - contacts.length} skipped)\n`);
        
        return contacts;
    } catch (error) {
        console.error('[ERROR]', error.message);
        process.exit(1);
    }
}

async function send(sock, contacts) {
    for (let i = 0; i < contacts.length; i++) {
        const contact = contacts[i];
        const phoneNumber = contact.PhoneNumber.replace(/\D/g, '');
        const id = `${phoneNumber}@s.whatsapp.net`;
        
        console.log(`[${i + 1}/${contacts.length}] Sending to ${contact.Name} (+${phoneNumber})`);
        
        try {
            await sock.sendMessage(id, { text: `Hi ${contact.Name}, its crazy it works no?` });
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
}

async function connectionLogic() {
    const contacts = await fetchGoogleSheetData();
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
            }
        }
    });

    sock.ev.on("creds.update", saveCreds);
}

connectionLogic();
