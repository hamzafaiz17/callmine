import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';

// Load .env variables
function loadEnv() {
    for (const file of ['.env.local', '.env']) {
        const full = path.join(process.cwd(), file);
        if (!fs.existsSync(full)) continue;
        for (const line of fs.readFileSync(full, 'utf8').split('\n')) {
            const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
            if (!match) continue;
            const [, key, rawValue] = match;
            if (process.env[key] !== undefined) continue;
            process.env[key] = rawValue.replace(/^["']|["']$/g, '').trim();
        }
    }
}
loadEnv();

const db = new PrismaClient();

console.log('================================================================');
console.log('   CALLMINEAI / CALLORA - BASELINE HEALTH & INTEGRATION AUDIT   ');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

function assertCheck(name, condition, details = '') {
    if (condition) {
        console.log(`  [PASS] ${name} ${details ? '--> ' + details : ''}`);
        passCount++;
    } else {
        console.error(`  [FAIL] ${name} ${details ? '--> ' + details : ''}`);
        failCount++;
    }
}

try {
    // 1. Database Connection
    let dbConnected = false;
    let dbVersion = '';
    try {
        const res = await db.$queryRaw`SELECT VERSION() as v`;
        dbConnected = true;
        dbVersion = res?.[0]?.v ?? 'MySQL';
    } catch {
        dbConnected = false;
    }
    assertCheck('Database Connection', dbConnected, dbVersion ? `Version: ${dbVersion}` : 'Could not query MySQL');

    // 2. Encryption Key (APP_KEY)
    let cryptoWorks = false;
    const rawKey = process.env.APP_KEY || '';
    if (rawKey.startsWith('base64:')) {
        try {
            const k = Buffer.from(rawKey.slice(7), 'base64');
            const iv = crypto.randomBytes(16);
            const cipher = crypto.createCipheriv('aes-256-cbc', k, iv);
            const testPlain = 'callora-verification-ping';
            const enc = Buffer.concat([cipher.update(testPlain, 'utf8'), cipher.final()]).toString('base64');
            const mac = crypto.createHmac('sha256', k).update(iv.toString('base64') + enc).digest('hex');
            
            // Decrypt
            const decipher = crypto.createDecipheriv('aes-256-cbc', k, iv);
            const dec = Buffer.concat([decipher.update(Buffer.from(enc, 'base64')), decipher.final()]).toString('utf8');
            cryptoWorks = dec === testPlain && mac.length === 64;
        } catch {
            cryptoWorks = false;
        }
    }
    assertCheck('APP_KEY Symmetric Encryption (AES-256-CBC + HMAC)', cryptoWorks, cryptoWorks ? 'Valid 32-byte Base64 Key' : 'Invalid or missing APP_KEY');

    // 3. Super Admin Presence
    const superAdmin = await db.adminUser.findFirst({
        where: { status: 'ACTIVE' },
        include: { admin_role: { include: { roles: true } } }
    });
    const hasSuperAdmin = !!superAdmin && superAdmin.admin_role.some(r => r.roles.key === 'SUPER_ADMIN' || r.roles.name === 'Super Admin');
    assertCheck('Active Super Admin User', hasSuperAdmin, superAdmin ? `Email: ${superAdmin.email}` : 'No active Super Admin');

    // 4. Client / Tenant Account
    const clientUser = await db.user.findFirst({
        where: { client_id: { not: null }, role: 'client', status: 'active' },
        include: { clients: true }
    });
    assertCheck('Active Client Tenant Account', !!clientUser, clientUser ? `User: ${clientUser.email} (Tenant: ${clientUser.clients?.name})` : 'No client tenant found');

    // 5. Query Integration Settings Table
    const twilioRow = await db.integrationSetting.findFirst({ where: { key: 'twilio' } });
    const plivoRow = await db.integrationSetting.findFirst({ where: { key: 'plivo' } });
    const openaiRow = await db.integrationSetting.findFirst({ where: { key: 'openai' } });
    const elevenlabsRow = await db.integrationSetting.findFirst({ where: { key: 'elevenlabs' } });

    // 6. Twilio Status (DB or ENV)
    const twilioPresent = !!(twilioRow?.config || (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN));
    assertCheck('Twilio Telephony Credentials', twilioPresent, twilioPresent ? 'Credentials present (DB or .env)' : 'Not configured yet');

    // 7. Plivo Status (DB or ENV)
    const plivoPresent = !!(plivoRow?.config || (process.env.PLIVO_AUTH_ID && process.env.PLIVO_AUTH_TOKEN));
    assertCheck('Plivo Telephony Credentials', plivoPresent, plivoPresent ? 'Credentials present (DB or .env)' : 'Not configured yet');

    // 8. OpenAI Status (DB or ENV)
    const openaiPresent = !!(openaiRow?.config || process.env.OPENAI_API_KEY);
    assertCheck('OpenAI LLM Credentials', openaiPresent, openaiPresent ? `Configured (Model: ${process.env.OPENAI_MODEL || 'gpt-4o-mini'})` : 'API Key missing');

    // 9. ElevenLabs Status (Pool or ENV)
    const keyCount = await db.elevenLabsKey.count({ where: { status: 'active' } }).catch(() => 0);
    const elevenlabsPresent = keyCount > 0 || !!elevenlabsRow?.config || !!process.env.ELEVENLABS_API_KEY;
    assertCheck('ElevenLabs Voice Synthesis Pool', elevenlabsPresent, elevenlabsPresent ? `${keyCount} active keys in database pool` : 'No keys in pool');

    // 10. Voice Library
    const voiceCount = await db.voice.count();
    assertCheck('Synced Voice Profiles', voiceCount > 0, `${voiceCount} voices in database`);

    // 11. Plans and Limits
    const activePlans = await db.plan.count({ where: { enabled: true } });
    assertCheck('SaaS Plans Configured', activePlans > 0, `${activePlans} active plans configured`);

    // 12. Background Worker Heartbeat
    const heartbeatRow = await db.cache.findUnique({ where: { key: 'scheduler_last_run' } }).catch(() => null);
    let workerActive = false;
    let workerAgeSec = 0;
    if (heartbeatRow?.value) {
        workerAgeSec = Math.floor(Date.now() / 1000) - Number(heartbeatRow.value);
        workerActive = workerAgeSec < 300; // within 5 minutes
    }
    assertCheck('Background Worker Cron Heartbeat', workerActive, workerActive ? `Last heartbeat: ${workerAgeSec}s ago` : `Worker idle or stopped (Last run: ${heartbeatRow ? workerAgeSec + 's ago' : 'Never'})`);

    console.log('\n----------------------------------------------------------------');
    console.log(`  Audit Result: ${passCount} Checks Passed, ${failCount} Attention Points`);
    console.log('----------------------------------------------------------------\n');
} catch (err) {
    console.error('Fatal execution error:', err.message);
} finally {
    await db.$disconnect();
}
