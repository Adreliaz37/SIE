// Prints one entry for the SIE_USERS variable. The password is read from the terminal, never from the command line.
//   npm run user:hash -- <usuario> "<Nombre visible>"
import { createRequire } from 'node:module';
import readline from 'node:readline';
const { hashPassword } = createRequire(import.meta.url)('../lib/auth.js');
const [u, name = u] = process.argv.slice(2);
if (!u || u.length > 64 || u !== u.trim()) { console.error('Uso: npm run user:hash -- <usuario> "<Nombre>"'); process.exit(1); }
const rl = readline.createInterface({ input: process.stdin, output: process.stderr, terminal: true });
rl._writeToOutput = (s) => { if (s.includes('Contraseña')) process.stderr.write(s); };
rl.question('Contraseña (no se muestra): ', (pw) => {
  rl.close(); process.stderr.write('\n');
  if (pw.length < 10 || pw.length > 256) { console.error('Usa entre 10 y 256 caracteres.'); process.exit(1); }
  console.log(JSON.stringify([{ u, name, hash: hashPassword(pw) }]));
});
