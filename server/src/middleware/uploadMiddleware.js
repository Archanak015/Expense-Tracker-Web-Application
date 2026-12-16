const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ApiError = require('../utils/ApiError');
const { logSecurityEvent } = require('../services/securityAuditService');

const uploadDir = path.resolve(__dirname, '../../uploads/avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, uploadDir);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.png';
    const safeUserId = req.user ? req.user._id.toString() : 'anon';
    cb(null, `avatar-${safeUserId}-${Date.now()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Only JPEG, PNG, WEBP, and GIF images are allowed'), false);
  }
}

/**
 * Inspect magic-byte file signatures to ensure uploaded files are genuine images.
 */
function hasValidImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 4) return false;
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return true;
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }
  // GIF: GIF8
  if (buffer.slice(0, 4).toString('ascii') === 'GIF8') {
    return true;
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

/**
 * Pluggable malware/virus scan hook (rejects EICAR signature and script headers by default).
 */
async function scanBufferForThreats(buffer) {
  const preview = buffer.slice(0, 512).toString('utf8');
  if (preview.includes('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR') || /<\s*script/i.test(preview)) {
    return { clean: false, reason: 'Suspicious payload detected by virus scan hook' };
  }
  return { clean: true };
}

async function verifyUploadedImage(req, _res, next) {
  if (!req.file) return next();

  const filePath = req.file.path;
  try {
    const buffer = fs.readFileSync(filePath);
    const validMagic = hasValidImageMagicBytes(buffer);
    const scanResult = await scanBufferForThreats(buffer);

    if (!validMagic || !scanResult.clean) {
      fs.unlinkSync(filePath);
      req.file = undefined;
      const reason = !validMagic
        ? 'Uploaded file content does not match a valid image signature'
        : scanResult.reason;
      await logSecurityEvent({
        user: req.user?._id || null,
        actorEmail: req.user?.email || '',
        event: 'UPLOAD_REJECTED',
        severity: 'high',
        req,
        details: { reason },
      });
      return next(new ApiError(400, reason));
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

const uploadAvatar = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

module.exports = {
  uploadAvatar,
  uploadDir,
  hasValidImageMagicBytes,
  scanBufferForThreats,
  verifyUploadedImage,
};
