const { getMonthDateRange } = require('../helpers/dateHelper');

function buildTransactionFilter(userId, queryParams = {}) {
  const { search, category, tag, isRecurring, month, startDate, endDate, minAmount, maxAmount } =
    queryParams;
  const filter = { user: userId };

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
      { notes: { $regex: escaped, $options: 'i' } },
      { tags: { $regex: escaped, $options: 'i' } },
    ];
  }

  if (category && category !== 'All') {
    filter.category = category;
  }

  if (tag && tag.trim() && tag !== 'All') {
    const escapedTag = tag.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.tags = { $regex: `^${escapedTag}$`, $options: 'i' };
  }

  if (isRecurring === 'true' || isRecurring === true) {
    filter.isRecurring = true;
  } else if (isRecurring === 'false' || isRecurring === false) {
    filter.isRecurring = false;
  }

  if (minAmount !== undefined || maxAmount !== undefined) {
    filter.amount = {};
    if (minAmount !== undefined && minAmount !== '') filter.amount.$gte = Number(minAmount);
    if (maxAmount !== undefined && maxAmount !== '') filter.amount.$lte = Number(maxAmount);
  }

  if (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    const { start, end } = getMonthDateRange(month);
    filter.date = { $gte: start, $lt: end };
  } else if (startDate || endDate) {
    filter.date = {};
    if (startDate) filter.date.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  return filter;
}

function buildSortOption(sort) {
  switch (sort) {
    case 'oldest':
      return { date: 1, createdAt: 1 };
    case 'highest':
      return { amount: -1, date: -1 };
    case 'lowest':
      return { amount: 1, date: -1 };
    case 'latest':
    default:
      return { date: -1, createdAt: -1 };
  }
}

async function paginateModel(Model, userId, queryParams = {}, options = {}) {
  const page = Math.max(1, Number(queryParams.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(queryParams.limit) || 10));
  const skip = (page - 1) * limit;

  const filter = buildTransactionFilter(userId, queryParams);
  const sortOption = buildSortOption(queryParams.sort);

  let findQuery = Model.find(filter).sort(sortOption).skip(skip).limit(limit);
  if (options.select || queryParams.fields) {
    findQuery = findQuery.select(options.select || String(queryParams.fields).split(',').join(' '));
  }
  if (options.populate) {
    findQuery = findQuery.populate(options.populate);
  }
  findQuery = findQuery.lean();

  const [items, total, sumAgg] = await Promise.all([
    findQuery,
    Model.countDocuments(filter),
    Model.aggregate([
      { $match: filter },
      { $group: { _id: null, totalAmount: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    data: items,
    total,
    totalAmount: Number((sumAgg[0]?.totalAmount || 0).toFixed(2)),
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

module.exports = {
  buildTransactionFilter,
  buildSortOption,
  paginateModel,
};
