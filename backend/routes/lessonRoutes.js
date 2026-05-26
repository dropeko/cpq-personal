import express from 'express';
import lessonController from '../controllers/lessonController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requirePageAccess } from '../middleware/requirePageAccess.js';

const router = express.Router();
const requireLessonsAccess = requirePageAccess('lessonsLearned');

router.get('/', requireAuth, requireLessonsAccess, lessonController.getLessons);
router.post('/', requireAuth, requireLessonsAccess, lessonController.createLesson);
router.put('/:id', requireAuth, requireLessonsAccess, lessonController.updateLesson);
router.delete('/:id', requireAuth, requireLessonsAccess, lessonController.deleteLesson);

export default router;

