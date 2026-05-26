import mongoose from 'mongoose';

const repositorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    siteId: {
      type: String,
      required: true,
      trim: true,
    },
    driveId: {
      type: String,
      required: true,
      trim: true,
    },
    rootFolderId: {
      type: String,
      trim: true,
      default: '',
    },
    rootPath: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'repositories',
  }
);

repositorySchema.index({ driveId: 1, rootFolderId: 1 });

const Repository = mongoose.model('Repository', repositorySchema);

export default Repository;

