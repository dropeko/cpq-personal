import { apiService } from './apiService.js';

async function getAll() {
  try {
    const lessons = await apiService.lessons('/', { method: 'GET' });
    return lessons;
  } catch (error) {
    console.error('[lessonService] Falha ao buscar lições:', error);
    return [];
  }
}

async function createLesson(payload = {}) {
  try {
    const lesson = await apiService.lessons('/', {
      method: 'POST',
      body: payload,
    });
    return lesson;
  } catch (error) {
    console.error('[lessonService] Falha ao criar lição:', error);
    throw error;
  }
}

async function updateLesson(id, payload = {}) {
  if (!id) throw new Error('Lesson id required');
  try {
    const lesson = await apiService.lessons(`/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return lesson;
  } catch (error) {
    console.error('[lessonService] Falha ao atualizar lição:', error);
    throw error;
  }
}

async function deleteLesson(id) {
  if (!id) return false;
  try {
    await apiService.lessons(`/${id}`, { method: 'DELETE' });
    return true;
  } catch (error) {
    console.error('[lessonService] Falha ao excluir lição:', error);
    return false;
  }
}

export const lessonService = {
  getAll,
  createLesson,
  updateLesson,
  deleteLesson,
};
