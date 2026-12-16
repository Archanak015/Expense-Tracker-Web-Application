const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../services/tokenService');

const protect = asyncHandler(async (req, _res, next) => {
  let token = null;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token) {
    throw new ApiError(401, 'Not authorized. Authentication token missing.');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, 'Not authorized. Token is invalid or expired.');
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    throw new ApiError(401, 'Not authorized. User account not found.');
  }

  req.user = user;
  req.token = token;
  next();
});

const authorizeOwnership = (resourceUserId, currentUserId, label = 'resource') => {
  if (resourceUserId.toString() !== currentUserId.toString()) {
    throw new ApiError(403, `Not authorized to access this ${label}`);
  }
};

module.exports = { protect, authorizeOwnership };
