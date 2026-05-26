import Lesson from '../models/lessonModel.js';
import logger from '../utils/logger.js';
import { getBusinessTeamFromUser, getEffectivePermission, isAdminUser } from '../utils/access.js';
import lessonClassificationService from '../services/lessonClassificationService.js';

const GENERAL_TEAM = 'Geral';
const ACCESS = process.env.ACCESS || 'unlimited';
const OWN_BUSINESSES_PERMISSION = 'Apenas seus negocios';
const TEAM_BUSINESSES_PERMISSION = 'Apenas negocios da sua equipe';

function resolveAuthorFromUser(user) {
  if (!user) return '';
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.name || '';
}

function buildClassificationReport(result) {
  if (!result || typeof result !== 'object') return null;
  const status = String(result.status || '').trim();
  if (!status) return null;
  if (status === 'skipped') {
    return {
      status,
      attempts: 0,
      success: 0,
      failed: 0,
      errors: result.error ? [String(result.error)] : [],
      raw_response: result.raw_response || null,
    };
  }
  const report = {
    status,
    attempts: 1,
    success: status === 'success' ? 1 : 0,
    failed: status === 'error' ? 1 : 0,
    errors: [],
    raw_response: result.raw_response || null,
  };
  if (status === 'error' && result.error) {
    report.errors.push(String(result.error));
  }
  return report;
}

function normalizeAttachments(raw) {
  return Array.isArray(raw) ? raw.filter(Boolean) : [];
}

async function buildLessonScopeFilter(user) {
  if (ACCESS === 'unlimited' || isAdminUser(user)) {
    return {};
  }
  const permission = await getEffectivePermission(user);
  if (permission === OWN_BUSINESSES_PERMISSION) {
    return { owner: user._id };
  }
  if (permission === TEAM_BUSINESSES_PERMISSION) {
    const team = getBusinessTeamFromUser(user);
    return { team: { $in: [team, GENERAL_TEAM] } };
  }
  return {};
}

async function getLessons(req, res) {
  try {
    const filter = await buildLessonScopeFilter(req.user);
    const lessons = await Lesson.find(filter)
      .sort({ createdAt: -1 })
      .populate({ path: 'owner', select: 'firstName lastName team permission role' });

    res.json(lessons);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function createLesson(req, res) {
  try {
    const { content, author, attachments, createdAt, classification, skipClassification } = req.body || {};
    const safeContent = String(content || '').trim();
    const safeAttachments = normalizeAttachments(attachments);

    if (!safeContent && safeAttachments.length === 0) {
      return res.status(400).json({ message: 'Lesson content or attachment required' });
    }

    let resolvedClassification = null;
    let classificationReport = null;
    if (classification && typeof classification === 'object') {
      const categoria = String(classification.categoria || '').trim();
      const subCategoria = String(classification.sub_categoria || '').trim();
      const justificativa = String(classification.justificativa || '').trim();
      if (categoria || subCategoria || justificativa) {
        resolvedClassification = {
          categoria,
          sub_categoria: subCategoria,
          justificativa,
        };
      }
    }

    const shouldSkipClassification = skipClassification === true;
    if (!resolvedClassification && !shouldSkipClassification) {
      const classificationResult = safeContent
        ? await lessonClassificationService.classifyLesson(safeContent)
        : { status: 'skipped', error: 'Sem conteudo para classificar.', classification: null };
      resolvedClassification = classificationResult?.classification || null;
      classificationReport = buildClassificationReport(classificationResult);
    }

    const lesson = new Lesson({
      owner: req.user._id,
      team: getBusinessTeamFromUser(req.user),
      content: safeContent,
      author: String(author || resolveAuthorFromUser(req.user)).trim(),
      attachments: safeAttachments,
      isLesson: true,
      ...(resolvedClassification ? { classification: resolvedClassification } : {}),
    });

    if (createdAt) {
      const parsed = new Date(createdAt);
      if (!Number.isNaN(parsed.getTime())) {
        lesson.createdAt = parsed;
      }
    }

    await lesson.save();
    logger.info('Created standalone lesson', { lessonId: lesson._id, owner: req.user._id });
    const response = lesson.toObject();
    if (classificationReport) {
      response.classification_report = classificationReport;
    }
    res.status(201).json(response);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function updateLesson(req, res) {
  try {
    const lessonId = req.params.id;
    const { content, author, attachments, createdAt, classification } = req.body || {};
    const updateData = {};
    const unsetData = {};

    if (content !== undefined) {
      updateData.content = String(content || '').trim();
    }
    if (author !== undefined) {
      updateData.author = String(author || '').trim();
    }
    if (attachments !== undefined) {
      updateData.attachments = normalizeAttachments(attachments);
    }
    if (createdAt !== undefined) {
      const parsed = new Date(createdAt);
      if (!Number.isNaN(parsed.getTime())) {
        updateData.createdAt = parsed;
      }
    }
    if (classification !== undefined) {
      if (classification && typeof classification === 'object') {
        const categoria = String(classification.categoria || '').trim();
        const subCategoria = String(classification.sub_categoria || '').trim();
        const justificativa = String(classification.justificativa || '').trim();
        if (categoria || subCategoria || justificativa) {
          updateData.classification = {
            categoria,
            sub_categoria: subCategoria,
            justificativa,
          };
        } else {
          unsetData.classification = 1;
        }
      } else {
        unsetData.classification = 1;
      }
    }

    const filter = await buildLessonScopeFilter(req.user);
    const updatePayload = Object.keys(unsetData).length
      ? { $set: updateData, $unset: unsetData }
      : updateData;
    const lesson = await Lesson.findOneAndUpdate(
      { _id: lessonId, ...filter },
      updatePayload,
      { new: true }
    ).populate({ path: 'owner', select: 'firstName lastName team permission role' });

    if (!lesson) {
      return res.status(404).json({ message: 'Lesson not found or not authorized' });
    }

    logger.info('Updated standalone lesson', { lessonId, owner: req.user._id });
    res.json(lesson);
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

async function deleteLesson(req, res) {
  try {
    const lessonId = req.params.id;
    const filter = isAdminUser(req.user) ? { _id: lessonId } : { _id: lessonId, owner: req.user._id };
    const lesson = await Lesson.findOneAndDelete(filter);
    if (!lesson) {
      return res.status(404).json({ message: 'Lesson not found or not authorized' });
    }
    logger.info('Deleted standalone lesson', { lessonId, owner: req.user._id });
    res.json({ message: 'Lesson deleted successfully' });
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error' });
  }
}

export default {
  getLessons,
  createLesson,
  updateLesson,
  deleteLesson,
};
