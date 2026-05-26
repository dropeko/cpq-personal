import mongoose from 'mongoose';

const fileMetadataSchema = new mongoose.Schema(
  {
    repoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true,
    },
    driveItemId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    starred: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
    collection: 'fileMetadata',
  }
);

fileMetadataSchema.index({ repoId: 1, driveItemId: 1 }, { unique: true });

const FileMetadata = mongoose.model('FileMetadata', fileMetadataSchema);

export default FileMetadata;

