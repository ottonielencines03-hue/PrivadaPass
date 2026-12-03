import bcrypt from 'bcryptjs';

const password = process.argv[2];

if (!password) {
  console.error('Uso: node scripts/hash.js <contraseña>');
  process.exit(1);
}

const saltRounds = 10;

bcrypt.hash(password, saltRounds)
  .then((hash) => {
    console.log('Password original:', password);
    console.log('Hash bcrypt:');
    console.log(hash);
  })
  .catch((err) => {
    console.error('Error generando hash:', err);
    process.exit(1);
  });
