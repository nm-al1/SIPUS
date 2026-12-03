// Create the first admin, or promote and reset an existing account, in the database from the env.
// Usage (PowerShell): node scripts/create-admin.js admin@sekolah.sch.id "Nama Admin"
// The password is asked at the prompt so it never lands in the shell history.
const bcrypt = require('bcryptjs');
const readline = require('node:readline');
const { pool } = require('../src/config/db');

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => rl.output.write(text.includes(question) ? text : '');
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const [email, ...nameParts] = process.argv.slice(2);
  const name = nameParts.join(' ').trim() || 'Admin SIPUS';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Tulis email admin: node scripts/create-admin.js email@domain "Nama"');
  const password = await askHidden('Kata sandi admin (min. 8 karakter): ');
  if (password.length < 8 || password.length > 72) throw Error('Kata sandi minimal 8 karakter.');
  const hash = await bcrypt.hash(password, 10);
  await pool.execute(
    "INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin') ON DUPLICATE KEY UPDATE password=VALUES(password),role='admin'",
    [name, email.toLowerCase(), hash],
  );
  const [[user]] = await pool.execute('SELECT id FROM users WHERE email=?', [email.toLowerCase()]);
  await pool.execute('DELETE FROM sessions WHERE user_id=?', [user.id]);
  console.log('Admin siap: ' + email.toLowerCase());
}

main()
  .catch((error) => {
    console.error(error.code || error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
