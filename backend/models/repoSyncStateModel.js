import mongoose from 'mongoose';

const repoSyncStateSchema = new mongoose.Schema(
  {
    repoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      unique: true,
      index: true,
    },
    deltaLink: {
      type: String,
      default: '',
    },
    lastPolledAt: {
      type: Date,
    },
    lastNotificationAt: {
      type: Date,
    },
    lastSyncedAt: {
      type: Date,
    },
    lastError: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'repoSyncState',
  }
);

const RepoSyncState = mongoose.model('RepoSyncState', repoSyncStateSchema);

export default RepoSyncState;

