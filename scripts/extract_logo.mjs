import fs from 'node:fs';

const txt = fs.readFileSync(
  'C:\\Users\\user\\.gemini\\antigravity\\brain\\57d1801f-5daa-4591-b7d4-a494c3ee39b0\\.system_generated\\steps\\370\\output.txt',
  'utf8'
);
const m = txt.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
if (!m) throw new Error('No base64 found');
const buf = Buffer.from(m[1], 'base64');
fs.mkdirSync('src/assets', { recursive: true });
fs.writeFileSync('src/assets/brum-logo.png', buf);
console.log('Saved src/assets/brum-logo.png bytes:', buf.length);
