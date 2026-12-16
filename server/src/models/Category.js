const mongoose = require('mongoose');
const { CATEGORY_TYPES } = require('../constants');

const categorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: [50, 'Category name cannot exceed 50 characters'],
    },
    type: {
      type: String,
      enum: CATEGORY_TYPES,
      required: [true, 'Category type is required'],
    },
    icon: {
      type: String,
      default: 'tag',
      trim: true,
    },
    color: {
      type: String,
      default: '#3B82F6',
      match: [/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid 6-digit hex code'],
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

categorySchema.index({ user: 1, type: 1, name: 1 }, { unique: true });
categorySchema.index({ user: 1, isDefault: 1 });

categorySchema.virtual('slug').get(function getSlug() {
  return this.name ? this.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '';
});

categorySchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    type: this.type,
    icon: this.icon,
    color: this.color,
    isDefault: this.isDefault,
    slug: this.slug,
  };
};

categorySchema.statics.findByUserAndType = function findByUserAndType(userId, type) {
  const filter = { user: userId };
  if (type) filter.type = type;
  return this.find(filter).sort({ type: 1, name: 1 }).lean();
};

module.exports = mongoose.model('Category', categorySchema);
