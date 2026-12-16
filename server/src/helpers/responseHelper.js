function sendSuccess(res, { statusCode = 200, message = 'Success', data = {}, extra = {} } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    ...extra,
  });
}

module.exports = { sendSuccess };
