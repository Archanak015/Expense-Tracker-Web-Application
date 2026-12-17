const ApiError = require('../utils/ApiError');
const { parseCsvText, serializeCsv, normalizeTags } = require('../utils/csvHelper');
const { buildTransactionFilter, buildSortOption } = require('../utils/queryBuilder');
const { invalidateUserCache } = require('../utils/cacheService');
const { PAYMENT_METHODS } = require('../constants');

async function exportTransactionsCsv(Model, userId, queryParams, type) {
  const filter = buildTransactionFilter(userId, queryParams);
  const sort = buildSortOption(queryParams.sort);
  const rows = await Model.find(filter).sort(sort).limit(1000).lean();

  const headers = [
    { label: 'Title', key: 'title' },
    { label: 'Amount', value: (r) => Number(r.amount).toFixed(2) },
    { label: 'Category', key: 'category' },
    type === 'expense'
      ? { label: 'Payment Method', key: 'paymentMethod' }
      : { label: 'Source', key: 'source' },
    { label: 'Date', value: (r) => new Date(r.date).toISOString().slice(0, 10) },
    { label: 'Tags', value: (r) => (Array.isArray(r.tags) ? r.tags.join('; ') : '') },
    {
      label: 'Recurring',
      value: (r) => (r.isRecurring ? r.recurringFrequency || 'monthly' : 'no'),
    },
    { label: 'Notes', key: 'notes' },
  ];

  return serializeCsv(headers, rows);
}

async function importTransactionsFromCsv(Model, userId, csvText, type) {
  if (!csvText || typeof csvText !== 'string') {
    throw new ApiError(400, 'CSV content is required');
  }

  const parsedRows = parseCsvText(csvText);
  if (parsedRows.length === 0) {
    throw new ApiError(400, 'CSV file contains no valid data rows');
  }

  if (parsedRows.length > 200) {
    throw new ApiError(400, 'A maximum of 200 rows can be imported at once');
  }

  const docs = [];
  const skipped = [];

  parsedRows.forEach((row, idx) => {
    const title = (row.title || row.description || '').trim();
    const amount = Number(row.amount);
    const category = (row.category || (type === 'income' ? 'Other Income' : 'Others')).trim();
    const rawDate = row.date ? new Date(row.date) : new Date();
    const validDate = !Number.isNaN(rawDate.getTime()) ? rawDate : new Date();

    if (!title || !Number.isFinite(amount) || amount <= 0) {
      skipped.push({ row: idx + 2, reason: 'Missing valid title or positive amount' });
      return;
    }

    const recurringValue = (row.recurring || row.recurringfrequency || '').toLowerCase();
    const isRecurring = ['daily', 'weekly', 'monthly', 'yearly', 'yes', 'true'].includes(
      recurringValue
    );
    const recurringFrequency = ['daily', 'weekly', 'monthly', 'yearly'].includes(recurringValue)
      ? recurringValue
      : isRecurring
        ? 'monthly'
        : 'none';

    const doc = {
      user: userId,
      title: title.slice(0, 120),
      description: title.slice(0, 300),
      amount: Number(amount.toFixed(2)),
      category,
      date: validDate,
      notes: (row.notes || '').slice(0, 500),
      tags: normalizeTags(row.tags),
      isRecurring,
      recurringFrequency,
    };

    if (type === 'expense') {
      const pm = (row.paymentmethod || 'Card').trim();
      doc.paymentMethod = PAYMENT_METHODS.includes(pm) ? pm : 'Card';
    } else {
      doc.source = (row.source || '').slice(0, 100);
    }

    docs.push(doc);
  });

  if (docs.length === 0) {
    throw new ApiError(400, 'No valid rows found in CSV import', skipped);
  }

  const inserted = await Model.insertMany(docs);
  invalidateUserCache(userId);

  return {
    importedCount: inserted.length,
    skippedCount: skipped.length,
    skipped,
    records: inserted,
  };
}

module.exports = {
  exportTransactionsCsv,
  importTransactionsFromCsv,
};
