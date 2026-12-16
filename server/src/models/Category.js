const mongoose = require('mongoose');
const { CATEGORY_TYPES } = require('../constants');

const categorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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
    },
    color: {
      type: String,
      default: '#3B82F6',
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

module.exports = mongoose.model('Category', categorySchema);
