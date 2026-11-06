import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
// OWASP's lower-memory scrypt profile: 16 MiB, five parallelization passes.
export const SCRYPT = { N: 16384, r: 8, p: 5, maxmem: 32 * 1024 * 1024 };
export const randomToken = () => randomBytes(32).toString('hex');
export const digest = value => createHash('sha256').update(value).digest('hex');
export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
 const value = await new Promise((resolve,reject) => scrypt(password, salt, 64, SCRYPT, (err,key) => err?reject(err):resolve(key)));
 return `scrypt-v1$${salt}$${value.toString('hex')}`;
}
export async function verifyPassword(password, encoded) {
 const [version,salt,hash] = encoded.split('$');
 if(version!=='scrypt-v1'||!salt||!hash)return false;
 const candidate = (await hashPassword(password,salt)).split('$')[2];
 const a=Buffer.from(candidate,'hex'),b=Buffer.from(hash,'hex');
 return a.length===b.length&&timingSafeEqual(a,b);
}
export function same(a,b) {
 if(typeof a!=='string'||typeof b!=='string')return false;
 const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);
}
