require('dotenv').config();

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable ${name}. ` +
      'Locally: copy .env.example to .env. In GitHub Actions: add it as a repository secret.'
    );
  }
  return value;
}

module.exports = {
  port: Number(process.env.PORT || 3000),
  databasePath: process.env.DATABASE_PATH || './data/products.db',
  automationUsername: process.env.AUTOMATION_USERNAME || 'automation_user',
  // No default on purpose: a committed/default password would be a real credential leak.
  automationPassword: required('AUTOMATION_PASSWORD'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
};
