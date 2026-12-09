import { existsSync, readFileSync } from 'node:fs';
import { LARAVEL_LOG } from './env.js';

/** Everything the `log` mailer wrote so far, with MIME quoted-printable line wraps and escapes undone. */
export function readMailLog() {
    if (!existsSync(LARAVEL_LOG)) return '';

    return readFileSync(LARAVEL_LOG, 'utf8')
        .replace(/=\r?\n/g, '')
        .replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/** The reset-password link mailed to an address, or null. */
export function latestResetLinkFor(email) {
    const messages = readMailLog().split(/(?=\[\d{4}-\d{2}-\d{2} [\d:]+\] testing\.DEBUG: )/).reverse();

    for (const message of messages) {
        if (!message.includes(email)) continue;
        const link = message.match(/https?:\/\/[^\s"'<>]*\/reset-password\/[^\s"'<>)]+/)?.[0];
        if (link) return link;
    }

    return null;
}

/**
 * Latest 6-digit OTP mailed to an address. The log mailer is the only way to read it:
 * the app stores just a hash of the code in cache.
 */
export function latestOtpFor(email) {
    const log = readMailLog();
    const messages = log.split(/(?=\[\d{4}-\d{2}-\d{2} [\d:]+\] testing\.DEBUG: )/);

    for (const message of messages.reverse()) {
        if (!message.includes(`To: ${email}`) && !message.includes(`<${email}>`)) continue;
        // The code is the bold 6-digit number of the plain-text part ("**123456**"); other 6-digit runs
        // (colour codes in the HTML part) must not be mistaken for it.
        const code = message.match(/\*\*(\d{6})\*\*/)?.[1];
        if (code && /Kode OTP/i.test(message)) return code;
    }

    return null;
}

/** Temporary password from the "akun internal dibuat" mail sent to an address, or null. */
export function latestTemporaryPasswordFor(email) {
    const messages = readMailLog().split(/(?=\[\d{4}-\d{2}-\d{2} [\d:]+\] testing\.DEBUG: )/).reverse();

    for (const message of messages) {
        if (!message.includes(email) || !message.includes('Kata sandi sementara')) continue;
        const match = message.match(/Kata sandi sementara[\s\S]{0,200}?(?:\*\*|<strong>)([^*<\s]+)(?:\*\*|<\/strong>)/);
        if (match) return match[1];
    }

    return null;
}
