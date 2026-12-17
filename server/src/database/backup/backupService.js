const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const User = require('../../models/User');
const Category = require('../../models/Category');
const Income = require('../../models/Income');
const Expense = require('../../models/Expense');
const Budget = require('../../models/Budget');
const Notification = require('../../models/Notification');

const { EJSON } = mongoose.mongo.BSON;

const COLLECTIONS = [
  { key: 'users', Model: User },
  { key: 'categories', Model: Category },
  { key: 'income', Model: Income },
  { key: 'expenses', Model: Expense },
  { key: 'budgets', Model: Budget },
  { key: 'notifications', Model: Notification },
];

/**
 * Export all MongoDB collections into Extended JSON (EJSON) snapshots preserving ObjectIds and Dates.
 */
async function backupCollections(targetDir) {
  const backupDir =
    targetDir ||
    path.resolve(__dirname, '../../../backups', new Date().toISOString().replace(/[:.]/g, '-'));
  fs.mkdirSync(backupDir, { recursive: true });

  const manifest = {
    createdAt: new Date().toISOString(),
    format: 'EJSON',
    collections: {},
  };

  for (const { key, Model } of COLLECTIONS) {
    const query =
      key === 'users'
        ? Model.find({}).select(
            '+password +refreshTokenHash +resetPasswordToken +resetPasswordExpire'
          )
        : Model.find({});
    const docs = await query.lean();
    const filePath = path.join(backupDir, `${key}.json`);
    fs.writeFileSync(filePath, EJSON.stringify(docs, null, 2), 'utf8');
    manifest.collections[key] = docs.length;
  }

  fs.writeFileSync(
    path.join(backupDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  return { backupDir, manifest };
}

/**
 * Restore MongoDB collections from an EJSON snapshot directory created by `backupCollections`.
 */
async function restoreCollections(sourceDir, { dropExisting = false } = {}) {
  if (!sourceDir || !fs.existsSync(sourceDir)) {
    throw new Error(`Backup directory does not exist: ${sourceDir}`);
  }

  if (dropExisting) {
    await Promise.all(COLLECTIONS.map(({ Model }) => Model.deleteMany({})));
  }

  const restored = {};
  for (const { key, Model } of COLLECTIONS) {
    const filePath = path.join(sourceDir, `${key}.json`);
    if (!fs.existsSync(filePath)) {
      restored[key] = 0;
      continue;
    }
    const docs = EJSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(docs) && docs.length > 0) {
      await Model.collection.insertMany(docs, { ordered: false }).catch((err) => {
        if (err?.code !== 11000) throw err;
      });
    }
    restored[key] = Array.isArray(docs) ? docs.length : 0;
  }

  return restored;
}

module.exports = {
  backupCollections,
  restoreCollections,
};
