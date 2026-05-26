export function getUserDisplayName(user = {}) {
  return [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
    || String(user.name || user.email || '').trim()
    || 'Usuario';
}

export function normalizeApprovalParticipant(participant = {}, users = []) {
  const userId = String(participant.userId || participant.id || participant._id || '').trim();
  const matchedUser = users.find((user) => String(user?._id || user?.id || '') === userId) || null;
  const name = String(participant.name || getUserDisplayName(matchedUser || participant)).trim();
  const email = String(participant.email || matchedUser?.email || '').trim();

  if (!userId && !name) return null;

  return {
    userId,
    name: name || email || 'Usuario',
    email,
    signedAt: participant.signedAt || null,
    signedBy: participant.signedBy || null,
  };
}

export function normalizeApprovalParticipants(participants = [], users = []) {
  if (!Array.isArray(participants)) return [];

  const seen = new Set();
  return participants
    .map((participant) => (
      typeof participant === 'string'
        ? normalizeApprovalParticipant({ name: participant }, users)
        : normalizeApprovalParticipant(participant, users)
    ))
    .filter(Boolean)
    .filter((participant) => {
      const key = participant.userId || participant.email || participant.name;
      const normalizedKey = String(key || '').trim().toLowerCase();
      if (!normalizedKey || seen.has(normalizedKey)) return false;
      seen.add(normalizedKey);
      return true;
    });
}

export function toggleApprovalParticipant(participants = [], user = {}, selected = true) {
  const normalized = normalizeApprovalParticipants(participants);
  const nextParticipant = normalizeApprovalParticipant({
    userId: user._id || user.id,
    name: getUserDisplayName(user),
    email: user.email,
  });
  if (!nextParticipant?.userId) return normalized;

  if (!selected) {
    return normalized.filter((participant) => participant.userId !== nextParticipant.userId);
  }

  if (normalized.some((participant) => participant.userId === nextParticipant.userId)) {
    return normalized;
  }

  return [...normalized, nextParticipant];
}

export function signApprovalParticipant(participants = [], user = {}) {
  const userId = String(user._id || user.id || user.userId || '').trim();
  if (!userId) return normalizeApprovalParticipants(participants);

  const signedAt = new Date().toISOString();
  return normalizeApprovalParticipants(participants).map((participant) => (
    participant.userId === userId
      ? { ...participant, signedAt, signedBy: userId }
      : participant
  ));
}

export function isParticipantPendingSignature(participant = {}, userId = '') {
  return String(participant.userId || '') === String(userId || '') && !participant.signedAt;
}
