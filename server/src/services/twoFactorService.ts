import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'node:crypto';
import { config } from '../config/env';

const base32Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const deriveKey = () => createHash('sha256').update(config.jwtSecret).digest();

export const encryptTwoFactorSecret = (secret: string) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return {
    encrypted: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  };
};

export const decryptTwoFactorSecret = (encrypted: string, iv: string, tag: string) => {
  const decipher = createDecipheriv('aes-256-gcm', deriveKey(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, 'base64')),
    decipher.final(),
  ]).toString('utf8');
};

const base32Encode = (buffer: Buffer): string => {
  let bits = '';
  for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
  let output = '';
  for (let index = 0; index + 5 <= bits.length; index += 5) {
    output += base32Alphabet[parseInt(bits.slice(index, index + 5), 2)];
  }
  const remainder = bits.length % 5;
  if (remainder) {
    output += base32Alphabet[parseInt(bits.slice(-remainder).padEnd(5, '0'), 2)];
  }
  return output;
};

export const generateTotpSecret = (): string => base32Encode(randomBytes(20));

const decodeBase32 = (value: string): Buffer => {
  const normalized = value.replace(/=+$/, '').toUpperCase();
  let bits = '';
  for (const character of normalized) {
    const index = base32Alphabet.indexOf(character);
    if (index < 0) throw new Error('Invalid TOTP secret.');
    bits += index.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(parseInt(bits.slice(index, index + 8), 2));
  }
  return Buffer.from(bytes);
};

export const verifyTotp = (secret: string, code: string, timestamp = Date.now()): boolean => {
  const normalized = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  const counter = Math.floor(timestamp / 30_000);
  const key = decodeBase32(secret);
  for (const offset of [-1, 0, 1]) {
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(BigInt(counter + offset));
    const digest = createHmac('sha1', key).update(buffer).digest();
    const position = digest[digest.length - 1] & 0xf;
    const value =
      ((digest[position] & 0x7f) << 24) |
      ((digest[position + 1] & 0xff) << 16) |
      ((digest[position + 2] & 0xff) << 8) |
      (digest[position + 3] & 0xff);
    if (`${value % 1_000_000}`.padStart(6, '0') === normalized) return true;
  }
  return false;
};

export const buildTotpUri = (secret: string, email: string): string =>
  `otpauth://totp/${encodeURIComponent(`SkillSwap:${email}`)}?secret=${secret}&issuer=${encodeURIComponent('SkillSwap')}&algorithm=SHA1&digits=6&period=30`;
