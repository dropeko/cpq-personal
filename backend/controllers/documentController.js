import Document from '../models/documentModel.js';
import Business from '../models/businessModel.js';
import HistogramVersion from '../models/histogramVersionModel.js';
import CronogramVersion from '../models/cronogramVersionModel.js';
import TecProposalVersion from '../models/tecProposalVersionModel.js';
import QqpSimplificadaVersion from '../models/qqpSimplificadaVersionModel.js';
import FinancialCycleVersion from '../models/financialCycleVersionModel.js';
import logger from '../utils/logger.js';
import { buildBusinessEditScopeFilter, buildBusinessScopeFilter } from '../utils/access.js';

const ACCESS = process.env.ACCESS || 'unlimited';

// Map document type to version model
const versionModels = {
  histogram: HistogramVersion,
  cronogram: CronogramVersion,
  tecproposal: TecProposalVersion,
  qqpsimplificada: QqpSimplificadaVersion,
  ciclofinanceiro: FinancialCycleVersion
};

async function getAllowedBusinessIds(user) {
  const scopeFilter = await buildBusinessScopeFilter(user);
  if (!scopeFilter || Object.keys(scopeFilter).length === 0) {
    return null;
  }
  const businesses = await Business.find(scopeFilter).select('_id');
  return businesses.map((business) => business._id);
}

async function getEditableBusinessIds(user) {
  const scopeFilter = await buildBusinessEditScopeFilter(user);
  if (!scopeFilter || Object.keys(scopeFilter).length === 0) {
    return null;
  }
  const businesses = await Business.find(scopeFilter).select('_id');
  return businesses.map((business) => business._id);
}

/**
 * Helper: Cleans system metadata and persists a new version.
 */
async function persistVersion(rawData, type, titleOverride) {
  const sourceObject = rawData.toObject ? rawData.toObject() : rawData;
  const { _id, title, createdAt, updatedAt, __v, ...cleanData } = sourceObject;
  const version = new versionModels[type](cleanData);
  if (titleOverride) version.title = titleOverride;
  await version.save();
  return version._id;
}


/**
 * Get all documents of a given type the user has access to.
 */
async function getDocuments(req, res) {
  try {
    let filter = {};
    if (ACCESS !== 'unlimited') {
      filter.access = req.user._id;
      const allowedBusinessIds = await getAllowedBusinessIds(req.user);
      if (allowedBusinessIds) {
        filter.business = { $in: allowedBusinessIds };
      }
    }
    if (req.query.type) filter.type = req.query.type;

    const documents = await Document.find(filter).populate({ path: 'business', select: 'title' });
    res.status(200).json(documents);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

/**
 * Get a specific document by ID with its versions populated.
 */
async function getDocument(req, res) {
  try {
    let document;
    if (ACCESS == 'unlimited') {
      document = await Document.findOne({ _id: req.params.id })
        .populate('versions')
        .populate({ path: 'owner', select: 'firstName lastName' })
        .populate({ path: 'business', select: 'client title serviceExecutionPlace' });
    } else {
      const filter = { _id: req.params.id, access: req.user._id };
      const allowedBusinessIds = await getAllowedBusinessIds(req.user);
      if (allowedBusinessIds) {
        filter.business = { $in: allowedBusinessIds };
      }
      document = await Document.findOne(filter)
        .populate('versions')
        .populate({ path: 'owner', select: 'firstName lastName' })
        .populate({ path: 'business', select: 'client title serviceExecutionPlace' });
    }

    if (!document) {
      return res.status(403).json({ error: 'Access denied or document not found' });
    }

    res.status(200).json(document);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

/**
 * Create a new document and its initial version.
 */
async function createDocument(req, res) {
  const requestedBy = req.user._id;
  try {
    const { type, versions } = req.body;
    if (!type || !versionModels[type]) {
      return res.status(400).json({ error: 'Invalid or missing document type' });
    }

    if (ACCESS !== 'unlimited') {
      const scopeFilter = await buildBusinessEditScopeFilter(req.user);
      if (scopeFilter && Object.keys(scopeFilter).length) {
        const allowedBusiness = await Business.findOne({ _id: req.body.business, ...scopeFilter }).select('_id');
        if (!allowedBusiness) {
          return res.status(403).json({ error: 'Business not found or access denied' });
        }
      }
    }

    // If versions array is provided, persist each version and collect their IDs
    let versionIds = [];
    if (Array.isArray(versions) && versions.length > 0) {
      for (const version of versions) {
        const versionId = await persistVersion(version, type);
        versionIds.push(versionId);
      }
    } else {
      // Fallback: persist the whole body as a single version
      const versionId = await persistVersion(req.body, type);
      versionIds.push(versionId);
    }

    const { _id, owner, access, versions: _v, business, ...cleanDocumentData } = req.body;
    const document = new Document({
      ...cleanDocumentData,
      type,
      business,
      owner: requestedBy,
      access: [requestedBy],
      versions: versionIds,
      versionModel: versionModels[type].modelName
    });

    await document.save();
    logger.info('Created document', { documentId: document._id, owner: requestedBy, type });
    res.status(201).json(document);
  } catch (error) {
    logger.error('Failed to create document', { error: error.message, requestedBy });
    res.status(400).json({ error: error.message });
  }
}

/**
 * Create a new version for an existing document by cloning the last version.
 */
async function createDocumentVersion(req, res) {
  const documentId = req.params.id;
  const versionId = req.body.versionId;
  const versionTitle = req.body.title;
  const requestedBy = req.user._id;
  try {
    const filter = { _id: documentId };
    if (ACCESS !== 'unlimited') {
      filter.access = req.user._id;
      const editableBusinessIds = await getEditableBusinessIds(req.user);
      if (editableBusinessIds) {
        filter.business = { $in: editableBusinessIds };
      }
    }
    const document = await Document.findOne(filter).populate('versions');
    if (!document) {
      return res.status(404).json({ error: 'Document not found or not authorized' });
    }
    const version = document.versions.find(v => v._id.toString() === versionId);
    const newVersionId = await persistVersion(version, document.type, versionTitle);
    document.versions.push(newVersionId);
    await document.save();

    logger.info('Created new document version (clone)', { documentId, versionId: newVersionId, requestedBy });
    res.status(201).json({ versionId: newVersionId });
  } catch (error) {
    logger.error('Failed to create document version', { error: error.message, documentId, requestedBy });
    res.status(400).json({ error: error.message });
  }
}

/**
 * Delete a document and all its versions.
 */
async function deleteDocument(req, res) {
  try {
    const document = await Document.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!document) {
      return res.status(404).json({ error: 'Document not found or not authorized' });
    }
    const VersionModel = versionModels[document.type];
    await VersionModel.deleteMany({ _id: { $in: document.versions } });

    logger.info('Deleted document and its versions', { documentId: req.params.id, owner: req.user._id });
    res.status(200).json({ message: 'Document and its versions deleted successfully' });
  } catch (error) {
    logger.error('Failed to delete document', { error: error.message, documentId: req.params.id, requestedBy: req.user?._id });
    res.status(400).json({ error: error.message });
  }
}

async function deleteVersion(req, res) {
  try {
    const { versionId } = req.params;
    let document;
    if (ACCESS !== 'unlimited') {
      const filter = { versions: versionId, access: req.user._id };
      const editableBusinessIds = await getEditableBusinessIds(req.user);
      if (editableBusinessIds) {
        filter.business = { $in: editableBusinessIds };
      }
      document = await Document.findOne(filter);
    } else {
      document = await Document.findOne({ versions: versionId });
    }
    if (!document) {
      return res.status(404).json({ error: 'Document or version not found or not authorized' });
    }

    const VersionModel = versionModels[document.type];
    await VersionModel.findByIdAndDelete(versionId);
    document.versions = (document.versions || []).filter(
      (item) => String(item) !== String(versionId)
    );
    const consolidatedId = document.consolidated?._id || document.consolidated;
    if (consolidatedId && String(consolidatedId) === String(versionId)) {
      document.consolidated = false;
    }
    await document.save();

    logger.info('Deleted document version', { versionId, documentId: document._id, requestedBy: req.user?._id });
    res.status(200).json({ message: 'Document version deleted successfully' });
  } catch (error) {
    logger.error('Failed to delete document version', { error: error.message, versionId: req.params.versionId, requestedBy: req.user?._id });
    res.status(400).json({ error: error.message });
  }
}

/**
 * Update document metadata or specific version fields.
 */
async function updateDocument(req, res) {
  try {
    let document;
    if (ACCESS !== 'unlimited') {
      const filter = { _id: req.params.id, access: req.user._id };
      const editableBusinessIds = await getEditableBusinessIds(req.user);
      if (editableBusinessIds) {
        filter.business = { $in: editableBusinessIds };
      }
      document = await Document.findOne(filter);
    } else {
      document = await Document.findOne({ _id: req.params.id });
    }
    if (!document) {
      return res.status(404).json({ error: 'Document not found or not authorized' });
    }

    if ('access' in req.body && document.owner.toString() !== req.user._id.toString()) {
      const normalizeAccess = (list) => {
        if (!Array.isArray(list)) return [];
        const ids = list.map((item) => {
          if (!item) return '';
          if (typeof item === 'string' || typeof item === 'number') return String(item);
          if (typeof item === 'object') return String(item._id || item.id || item.value || '');
          return '';
        }).filter(Boolean);
        return Array.from(new Set(ids)).sort();
      };
      const incoming = normalizeAccess(req.body.access);
      const current = normalizeAccess(document.access || []);
      const sameAccess = incoming.length === current.length
        && incoming.every((value, index) => value === current[index]);
      if (!sameAccess) {
        return res.status(403).json({ error: 'Only the owner can update access' });
      }
      delete req.body.access;
    }

    // Update individual versions if provided
    if (req.body.versions && Array.isArray(req.body.versions)) {
      const VersionModel = versionModels[document.type];
      for (const versionUpdate of req.body.versions) {
        await VersionModel.findByIdAndUpdate(versionUpdate._id, versionUpdate, { new: true });
      }
    }
    // Update document metadata
    Object.assign(document, req.body);
    await document.save();

    logger.info('Updated document', {
      documentId: req.params.id,
      updatedVersions: req.body.versions?.map(v => v._id),
      requestedBy: req.user?._id
    });

    res.status(200).json(document);
  } catch (error) {
    logger.error('Failed to update document', { error: error.message, documentId: req.params.id, requestedBy: req.user?._id });
    res.status(400).json({ error: error.message });
  }
}

/**
 * Update a single version by its ID.
 * Expects: req.params.versionId, req.body with fields to update (e.g. title, description)
 */
async function updateVersion(req, res) {
  try {
    const { versionId } = req.params;

    let document;
    if (ACCESS !== 'unlimited') {
      const filter = { versions: versionId, access: req.user._id };
      const editableBusinessIds = await getEditableBusinessIds(req.user);
      if (editableBusinessIds) {
        filter.business = { $in: editableBusinessIds };
      }
      document = await Document.findOne(filter);
    } else {
      document = await Document.findOne({ versions: versionId });
    }
    if (!document) {
      return res.status(404).json({ error: 'Document or version not found or not authorized' });
    }

    // Update only the version, not the document
    const VersionModel = versionModels[document.type];
    const updatedVersion = await VersionModel.findByIdAndUpdate(versionId, req.body, { new: true });
    if (!updatedVersion) {
      return res.status(404).json({ error: 'Version not found' });
    }

    logger.info('Updated version', {
      versionId,
      documentId: document._id,
      requestedBy: req.user?._id
    });
    res.status(200).json(updatedVersion);
  } catch (error) {
    logger.error('Failed to update version', { error: error.message, versionId: req.params.versionId, requestedBy: req.user?._id });
    res.status(400).json({ error: error.message });
  }
}

export default {
  getDocuments,
  getDocument,
  createDocument,
  createDocumentVersion,
  deleteDocument,
  deleteVersion,
  updateDocument,
  updateVersion
};
