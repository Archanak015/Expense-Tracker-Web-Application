const { connectDB, disconnectDB } = require('../src/config/db');
const { env, validateEnv } = require('../src/config/env');
const { backupCollections, restoreCollections } = require('../src/database/backup/backupService');

async function main() {
  const [command, targetDir, flag] = process.argv.slice(2);
  validateEnv();
  await connectDB(env.mongoUri);

  try {
    if (command === 'restore') {
      const restored = await restoreCollections(targetDir, {
        dropExisting: flag === '--drop',
      });
      console.log('Database restored successfully:', JSON.stringify(restored, null, 2));
    } else {
      const result = await backupCollections(targetDir);
      console.log('Database backup created:', JSON.stringify(result, null, 2));
    }
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('Database backup/restore failed:', err.message);
  process.exit(1);
});
