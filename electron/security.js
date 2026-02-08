const crypto = require('crypto');

// This is a fixed internal key for obfuscation. 
// In a real high-security app, this would be derived or more complex.
const APP_SECRET = 'Eagle_POS_Internal_Secret_2026';

/**
 * simple XOR/Base64 obfuscator for string data
 * This makes the database fields unreadable to normal SQL viewers
 */
function obfuscate(text) {
    if (!text) return text;
    const str = String(text);
    let result = '';
    for (let i = 0; i < str.length; i++) {
        result += String.fromCharCode(str.charCodeAt(i) ^ APP_SECRET.charCodeAt(i % APP_SECRET.length));
    }
    return Buffer.from(result).toString('base64');
}

function deobfuscate(encoded) {
    if (!encoded) return encoded;
    try {
        const str = Buffer.from(encoded, 'base64').toString();
        let result = '';
        for (let i = 0; i < str.length; i++) {
            result += String.fromCharCode(str.charCodeAt(i) ^ APP_SECRET.charCodeAt(i % APP_SECRET.length));
        }
        return result;
    } catch (e) {
        return encoded; // Fallback if not obfuscated
    }
}

/**
 * Hash password for security
 * We store the hash, not the plain text
 */
function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

module.exports = {
    obfuscate,
    deobfuscate,
    hashPassword
};
