const { connectDB, disconnectDB } = require('../src/config/db');
const { env, validateEnv } = require('../src/config/env');
const { seedDatabase, ensureAllIndexes } = require('../src/database/seeders/seedDatabase');

async function main() {
  const args = process.argv.slice(2);
  const dropExisting = args.includes('--fresh') || args.includes('--drop');
  const indexesOnly = args.includes('--indexes-only');

  validateEnv();
  await connectDB(env.mongoUri);

  try {
    await ensureAllIndexes();
    console.log('Database indexes synchronized.');

    if (!indexesOnly) {
      const result = await seedDatabase({ dropExisting });
      console.log('Database seeded successfully:', JSON.stringify(result, null, 2));
    }
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('Database seed failed:', err.message);
  process.exit(1);
});
