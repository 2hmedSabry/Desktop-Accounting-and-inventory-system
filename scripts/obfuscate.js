const JavaScriptObfuscator = require('javascript-obfuscator');
const fs = require('fs');
const path = require('path');

/**
 * This script is intended to be run during the build process.
 * It obfuscates the electron files in place. 
 * WARNING: DO NOT RUN THIS LOCALLY ON YOUR SOURCE FILES UNLESS YOU HAVE A BACKUP!
 * 
 * In a real production CI/CD, you'd run this on a copy of the files.
 */

const filesToObfuscate = [
    'electron/main.js',
    'electron/db.js',
    'electron/preload.js',
    'electron/security.js'
];

// Check if we are running in a build environment or if explicitly forced
if (process.env.NODE_ENV !== 'production' && !process.argv.includes('--force')) {
    console.log('⚠️ Skipping obfuscation in non-production environment.');
    console.log('Use --force to obfuscate anyway (Warning: this overwrites source code!)');
    process.exit(0);
}

console.log('🚀 Starting Code Obfuscation...');

filesToObfuscate.forEach(file => {
    const filePath = path.join(__dirname, '..', file);
    if (fs.existsSync(filePath)) {
        console.log(`🔒 Obfuscating: ${file}`);
        const code = fs.readFileSync(filePath, 'utf8');
        const obfuscationResult = JavaScriptObfuscator.obfuscate(code, {
            compact: true,
            controlFlowFlattening: true,
            controlFlowFlatteningThreshold: 0.75,
            deadCodeInjection: true,
            deadCodeInjectionThreshold: 0.4,
            debugProtection: true,
            debugProtectionInterval: 5000,
            disableConsoleOutput: true,
            identifierNamesGenerator: 'hexadecimal',
            log: false,
            renameGlobals: false,
            rotateStringArray: true,
            selfDefending: true,
            stringArray: true,
            stringArrayEncoding: ['base64'],
            stringArrayThreshold: 0.75,
            unicodeEscapeSequence: false
        });
        
        fs.writeFileSync(filePath, obfuscationResult.getObfuscatedCode());
    }
});

console.log('✅ Obfuscation Complete!');
