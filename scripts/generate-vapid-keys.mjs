import crypto from 'node:crypto';

function toBase64Url(buffer) {
  return buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

const ecdh = crypto.createECDH('prime256v1');
ecdh.generateKeys();

const publicKey = toBase64Url(ecdh.getPublicKey());
const privateKey = toBase64Url(ecdh.getPrivateKey());
const cronSecret = toBase64Url(crypto.randomBytes(32));

console.log('=== مفاتيح VAPID و CRON لتطبيق تذكير ===\n');
console.log('1) أضف المفتاح العام فقط في ملف .env بالواجهة الأمامية:');
console.log(`VITE_VAPID_PUBLIC_KEY=${publicKey}\n`);
console.log('2) أضف الأسرار التالية في Supabase Edge Functions Secrets (لا تضع المفتاح الخاص في الواجهة أبداً):');
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log('VAPID_SUBJECT=mailto:support@tazkeer.app');
console.log(`CRON_SECRET=${cronSecret}\n`);
