import User from '../models/userModel.js';
import { createToken, hashPassword, checkPassword, checkUserExists, checkEmailDomain, resolveFrontendAppUrl, sendConfirmationEmail, sendResetEmail } from '../utils/helpers.js';
import logger from '../utils/logger.js';
import 'dotenv/config';
import crypto from 'crypto';
import {
  PAGE_ACCESS_OPTIONS,
  getEffectiveEditPermission,
  getEffectiveContractEditPermission,
  getEffectiveContractPermission,
  getEffectivePageAccess,
  getEffectivePermission,
  getEffectiveTeam,
  getTeamPolicies,
  getTeamPoliciesList,
  normalizeBusinessPermissionOption,
  normalizeContractPermissionOption,
  normalizeTeamOption,
  normalizePageAccessKey,
  normalizePageAccessList,
  setTeamPolicy,
} from '../utils/access.js';

const INHERIT_MARKER = '__inherit__';
const MAX_ACTIVITY_DELTA_MS = 10 * 60 * 1000;
const MAX_ACTIVITY_LOG_ENTRIES = 5000;
const DEFAULT_ACTIVITY_LOG_LIMIT = 500;
const MAX_ACTIVITY_LOG_LIMIT = 5000;

function normalizePageActivityKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

function normalizePageActivityLabel(value, fallback = '') {
  const text = String(value || fallback || '')
    .trim()
    .replace(/\s+/g, ' ');
  return text.slice(0, 120) || fallback || 'pagina';
}

function normalizeActivityBusinessTitle(value) {
  const text = String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
  return text.slice(0, 180);
}

function clampActivityDeltaMs(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.min(Math.round(numeric), MAX_ACTIVITY_DELTA_MS);
}

function toActivityMs(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.round(numeric);
}

function toPositiveInt(value, fallback = DEFAULT_ACTIVITY_LOG_LIMIT, max = MAX_ACTIVITY_LOG_LIMIT) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return fallback;
  return Math.min(Math.round(numeric), max);
}

function formatUserName(user) {
  const first = String(user?.firstName || '').trim();
  const last = String(user?.lastName || '').trim();
  const full = `${first} ${last}`.trim();
  return full || String(user?.email || '').trim() || 'Usuario';
}

function normalizePermissionValue(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function isInheritValue(value) {
  if (value === null) return true;
  const normalized = normalizePermissionValue(value);
  return normalized === INHERIT_MARKER
    || normalized === 'inherit'
    || normalized === 'herdar'
    || normalized === 'padrao da equipe'
    || normalized === 'padrao equipe';
}

function normalizePhoneEntry(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 40);
}

function normalizePhoneList(value) {
  const source = Array.isArray(value)
    ? value
    : String(value || '')
      .split(/\r?\n|;/)
      .map((entry) => entry);
  const unique = new Set();
  source.forEach((entry) => {
    const normalized = normalizePhoneEntry(entry);
    if (normalized) unique.add(normalized);
  });
  return Array.from(unique);
}

function extractUserPhones(user) {
  const directPhones = Array.isArray(user?.phones) ? user.phones : [];
  const nestedPhones = Array.isArray(user?.others?.phones) ? user.others.phones : [];
  const fallbackPhones = [
    user?.phone,
    user?.telephone,
    user?.others?.phone,
    user?.others?.telephone,
  ];
  return normalizePhoneList([...directPhones, ...nestedPhones, ...fallbackPhones]);
}

function parsePermissionInput(value, label) {
  if (value === undefined) {
    return { mode: 'unchanged' };
  }
  if (isInheritValue(value)) {
    return { mode: 'inherit' };
  }
  const normalized = normalizeBusinessPermissionOption(value);
  if (!normalized) {
    return { error: `${label} invalida.` };
  }
  return { mode: 'set', value: normalized };
}

function parseContractPermissionInput(value, label) {
  if (value === undefined) {
    return { mode: 'unchanged' };
  }
  if (isInheritValue(value)) {
    return { mode: 'inherit' };
  }
  const normalized = normalizeContractPermissionOption(value);
  if (!normalized) {
    return { error: `${label} invalida.` };
  }
  return { mode: 'set', value: normalized };
}

function parsePageAccessInput(value) {
  if (value === undefined) {
    return { mode: 'unchanged' };
  }
  if (isInheritValue(value)) {
    return { mode: 'inherit' };
  }
  if (!Array.isArray(value)) {
    return { error: 'Acesso a paginas invalido.' };
  }
  const source = value
    .map((entry) => String(entry || '').trim())
    .filter(Boolean);
  const invalid = source.filter((entry) => !normalizePageAccessKey(entry));
  if (invalid.length) {
    return { error: `Acesso a paginas invalido. Opcoes validas: ${PAGE_ACCESS_OPTIONS.join(', ')}` };
  }
  return { mode: 'set', value: normalizePageAccessList(source) };
}

function parseTeamPolicyPermissionInput(value, label) {
  if (value === undefined) {
    return { mode: 'unchanged' };
  }
  const normalized = normalizeBusinessPermissionOption(value);
  if (!normalized) {
    return { error: `${label} invalida.` };
  }
  return { mode: 'set', value: normalized };
}

function parseTeamPolicyContractPermissionInput(value, label) {
  if (value === undefined) {
    return { mode: 'unchanged' };
  }
  const normalized = normalizeContractPermissionOption(value);
  if (!normalized) {
    return { error: `${label} invalida.` };
  }
  return { mode: 'set', value: normalized };
}

function parseTeamPolicyPageAccessInput(value) {
  if (value === undefined) {
    return { mode: 'unchanged' };
  }
  if (!Array.isArray(value)) {
    return { error: 'Acesso a paginas invalido.' };
  }
  const source = value
    .map((entry) => String(entry || '').trim())
    .filter(Boolean);
  const invalid = source.filter((entry) => !normalizePageAccessKey(entry));
  if (invalid.length) {
    return { error: `Acesso a paginas invalido. Opcoes validas: ${PAGE_ACCESS_OPTIONS.join(', ')}` };
  }
  return { mode: 'set', value: normalizePageAccessList(source) };
}

async function toUserResponse(userDoc, teamPolicies = null) {
  if (!userDoc) return null;
  const user = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  const permissionOverride = normalizeBusinessPermissionOption(user.permission) || null;
  const editPermissionOverride = normalizeBusinessPermissionOption(user.editPermission) || null;
  const contractPermissionOverride = normalizeContractPermissionOption(user.contractPermission) || null;
  const contractEditPermissionOverride = normalizeContractPermissionOption(user.contractEditPermission) || null;
  const normalizedPageAccessOverride = Array.isArray(user.pageAccess) ? normalizePageAccessList(user.pageAccess) : [];
  const pageAccessOverride = normalizedPageAccessOverride.length ? normalizedPageAccessOverride : null;
  const phones = extractUserPhones(user);

  return {
    ...user,
    phones,
    team: getEffectiveTeam(user),
    permission: await getEffectivePermission(user, teamPolicies),
    editPermission: await getEffectiveEditPermission(user, teamPolicies),
    contractPermission: await getEffectiveContractPermission(user, teamPolicies),
    contractEditPermission: await getEffectiveContractEditPermission(user, teamPolicies),
    pageAccess: await getEffectivePageAccess(user, teamPolicies),
    permissionOverride,
    editPermissionOverride,
    contractPermissionOverride,
    contractEditPermissionOverride,
    pageAccessOverride,
  };
}

async function registerUser(req, res) {
  try {
    const { firstName, lastName, email, password } = req.body;

    if (!(await checkEmailDomain(email))) {
      return res.status(403).json({ error: 'Dominio do e-mail deve ser o da empresa' });
    }

    if (await checkUserExists(email)) {
      throw new Error('E-mail ja em uso');
    }

    const hashedPassword = await hashPassword(password);
    const confirmationCode = Math.floor(100000 + Math.random() * 900000).toString();

    const user = new User({
      firstName,
      lastName,
      email,
      private: {
        password: hashedPassword,
        confirmationCode,
        isConfirmed: process.env.EMAIL_CONFIRMED,
      }
    });
    await user.save();

    await sendConfirmationEmail(email, confirmationCode);

    logger.info('User registered', { userId: user._id, email });

    res.status(201).json({ message: 'Usuario registrado. Verifique seu e-mail para confirmar.' });
  } catch (error) {
    logger.error('User registration failed', { error: error.message, email: req.body.email });
    res.status(400).json({ error: error.message });
  }
}

async function confirmEmail(req, res) {
  try {
    const { email, code } = req.body;
    const user = await User.findOne({ email, 'private.confirmationCode': code });
    if (!user) {
      return res.status(400).json({ error: 'Codigo invalido ou usuario nao encontrado.' });
    }
    user.private.isConfirmed = true;
    user.private.confirmationCode = undefined;
    await user.save();

    res.status(200).json({ message: 'E-mail confirmado com sucesso.' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(200).json({ message: 'Se o e-mail existir, um link de redefinicao foi enviado.' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.private.resetPasswordToken = resetToken;
    user.private.resetPasswordExpires = Date.now() + 3600000;
    await user.save();

    const resetUrl = resolveFrontendAppUrl(
      req,
      `/public/reset_password.html?token=${encodeURIComponent(resetToken)}`
    );
    await sendResetEmail(user.email, resetUrl);
    logger.info('Password reset requested', { userId: user._id, email });

    return res.status(200).json({ message: 'Se o e-mail existir, um link de redefinicao foi enviado.' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao processar solicitacao.' });
  }
}

async function resetPassword(req, res) {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ error: 'Token e nova senha sao obrigatorios.' });
    }

    const user = await User.findOne({ 'private.resetPasswordToken': token });
    if (!user || !user.private.resetPasswordExpires || user.private.resetPasswordExpires < Date.now()) {
      return res.status(400).json({ error: 'Token invalido ou expirado.' });
    }

    const hashedPassword = await hashPassword(password);
    user.private.password = hashedPassword;
    user.private.resetPasswordToken = undefined;
    user.private.resetPasswordExpires = undefined;
    await user.save();
    res.status(200).json({ message: 'Senha redefinida com sucesso.' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao redefinir a senha.' });
  }
}

async function loginUser(req, res) {
  try {
    const { email, password } = req.body;

    if (!(await checkEmailDomain(email))) {
      return res.status(403).json({ error: 'Dominio do e-mail deve ser o da empresa' });
    }

    const user = await checkUserExists(email);
    if (!user) {
      throw new Error('Usuario nao encontrado');
    }
    if (!user.private.isConfirmed) {
      return res.status(403).json({ error: 'E-mail nao confirmado.' });
    }
    const isMatch = await checkPassword(password, user.private.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'E-mail ou senha invalidos.' });
    }

    logger.info('User logged in', { userId: user._id, email });

    const token = await createToken(user._id);

    res.status(200).json({
      ...user._doc,
      token,
      name: user.firstName,
      id: user._id,
      team: getEffectiveTeam(user),
      permission: await getEffectivePermission(user),
      editPermission: await getEffectiveEditPermission(user),
      pageAccess: await getEffectivePageAccess(user),
      contractPermission: await getEffectiveContractPermission(user),
      contractEditPermission: await getEffectiveContractEditPermission(user),
    });
  } catch (error) {
    logger.error('User login failed', { error: error.message, email: req.body.email });
    res.status(400).json({ error: error.message });
  }
}

async function getUsers(req, res) {
  try {
    const users = await User.find().select('firstName lastName email profilePicture role team permission editPermission contractPermission contractEditPermission pageAccess createdAt updatedAt others.phone others.telephone others.phones');
    const teamPolicies = await getTeamPolicies();
    const response = await Promise.all(users.map((user) => toUserResponse(user, teamPolicies)));
    res.status(200).json(response);
  } catch (error) {
    res.status(500).json({ error: 'Falha ao buscar usuarios' });
  }
}

async function getUserById(req, res) {
  try {
    const userId = req.params.id;
    const user = await User.findById(userId).select('firstName lastName email profilePicture role team permission editPermission contractPermission contractEditPermission pageAccess createdAt updatedAt others.phone others.telephone others.phones');
    if (!user) {
      return res.status(404).json({ error: 'Usuario nao encontrado' });
    }
    const teamPolicies = await getTeamPolicies();
    res.status(200).json(await toUserResponse(user, teamPolicies));
  } catch (error) {
    res.status(500).json({ error: 'Falha ao buscar usuario' });
  }
}

async function getProfile(req, res) {
  try {
    const user = await User.findById(req.user._id)
      .select('firstName lastName email profilePicture role team permission editPermission contractPermission contractEditPermission pageAccess createdAt updatedAt others');
    if (!user) {
      return res.status(404).json({ error: 'Usuario nao encontrado' });
    }
    const teamPolicies = await getTeamPolicies();
    res.status(200).json(await toUserResponse(user, teamPolicies));
  } catch (error) {
    res.status(500).json({ error: 'Falha ao buscar perfil' });
  }
}

async function updateProfile(req, res) {
  try {
    const { firstName, lastName, email, password, phone, phones, profilePicture } = req.body || {};
    const setData = {};
    const unsetData = {};

    if (firstName !== undefined) {
      const normalizedFirstName = String(firstName || '').trim();
      if (!normalizedFirstName) {
        return res.status(400).json({ error: 'Nome e obrigatorio.' });
      }
      setData.firstName = normalizedFirstName;
    }

    if (lastName !== undefined) {
      const normalizedLastName = String(lastName || '').trim();
      if (!normalizedLastName) {
        return res.status(400).json({ error: 'Sobrenome e obrigatorio.' });
      }
      setData.lastName = normalizedLastName;
    }

    if (email !== undefined) {
      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (!normalizedEmail) {
        return res.status(400).json({ error: 'E-mail e obrigatorio.' });
      }
      if (!(await checkEmailDomain(normalizedEmail))) {
        return res.status(403).json({ error: 'Dominio do e-mail deve ser o da empresa' });
      }
      const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: req.user._id } }).select('_id');
      if (existing) {
        return res.status(400).json({ error: 'E-mail ja em uso' });
      }
      setData.email = normalizedEmail;
    }

    if (profilePicture !== undefined) {
      const normalizedPicture = String(profilePicture || '').trim();
      if (normalizedPicture) {
        setData.profilePicture = normalizedPicture.slice(0, 1200);
      } else {
        unsetData.profilePicture = 1;
      }
    }

    if (phone !== undefined || phones !== undefined) {
      const normalizedPhones = normalizePhoneList(phones !== undefined ? phones : phone);
      if (normalizedPhones.length) {
        setData['others.phones'] = normalizedPhones;
        setData['others.phone'] = normalizedPhones[0];
      } else {
        setData['others.phones'] = [];
        unsetData['others.phone'] = 1;
        unsetData['others.telephone'] = 1;
      }
    }

    if (password !== undefined && String(password || '').trim()) {
      const normalizedPassword = String(password || '').trim();
      if (normalizedPassword.length < 6) {
        return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
      }
      setData['private.password'] = await hashPassword(normalizedPassword);
      unsetData['private.resetPasswordToken'] = 1;
      unsetData['private.resetPasswordExpires'] = 1;
    }

    if (!Object.keys(setData).length && !Object.keys(unsetData).length) {
      return res.status(400).json({ error: 'Nenhuma alteracao enviada.' });
    }

    setData.updatedAt = new Date();
    const updatePayload = {};
    if (Object.keys(setData).length) updatePayload.$set = setData;
    if (Object.keys(unsetData).length) updatePayload.$unset = unsetData;

    const user = await User.findByIdAndUpdate(req.user._id, updatePayload, { new: true })
      .select('firstName lastName email profilePicture role team permission editPermission contractPermission contractEditPermission pageAccess createdAt updatedAt others');
    const teamPolicies = await getTeamPolicies();
    res.status(200).json(await toUserResponse(user, teamPolicies));
  } catch (error) {
    res.status(500).json({ error: 'Falha ao atualizar perfil' });
  }
}

async function updateUserAccess(req, res) {
  try {
    const { id } = req.params;
    const { team, permission, editPermission, contractPermission, contractEditPermission, pageAccess, phones } = req.body || {};

    const setData = {};
    const unsetData = {};

    if (team !== undefined) {
      const normalizedTeam = normalizeTeamOption(team);
      if (!normalizedTeam) {
        return res.status(400).json({ error: 'Equipe invalida.' });
      }
      setData.team = normalizedTeam;
    }

    const parsedPermission = parsePermissionInput(permission, 'Permissao de visualizacao');
    if (parsedPermission.error) {
      return res.status(400).json({ error: parsedPermission.error });
    }
    if (parsedPermission.mode === 'set') {
      setData.permission = parsedPermission.value;
    } else if (parsedPermission.mode === 'inherit') {
      unsetData.permission = 1;
    }

    const parsedEditPermission = parsePermissionInput(editPermission, 'Permissao de edicao');
    if (parsedEditPermission.error) {
      return res.status(400).json({ error: parsedEditPermission.error });
    }
    if (parsedEditPermission.mode === 'set') {
      setData.editPermission = parsedEditPermission.value;
    } else if (parsedEditPermission.mode === 'inherit') {
      unsetData.editPermission = 1;
    }

    const parsedContractPermission = parseContractPermissionInput(contractPermission, 'Permissao de visualizacao de contratos');
    if (parsedContractPermission.error) {
      return res.status(400).json({ error: parsedContractPermission.error });
    }
    if (parsedContractPermission.mode === 'set') {
      setData.contractPermission = parsedContractPermission.value;
    } else if (parsedContractPermission.mode === 'inherit') {
      unsetData.contractPermission = 1;
    }

    const parsedContractEditPermission = parseContractPermissionInput(contractEditPermission, 'Permissao de edicao de contratos');
    if (parsedContractEditPermission.error) {
      return res.status(400).json({ error: parsedContractEditPermission.error });
    }
    if (parsedContractEditPermission.mode === 'set') {
      setData.contractEditPermission = parsedContractEditPermission.value;
    } else if (parsedContractEditPermission.mode === 'inherit') {
      unsetData.contractEditPermission = 1;
    }

    const parsedPageAccess = parsePageAccessInput(pageAccess);
    if (parsedPageAccess.error) {
      return res.status(400).json({ error: parsedPageAccess.error });
    }
    if (parsedPageAccess.mode === 'set') {
      setData.pageAccess = parsedPageAccess.value;
    } else if (parsedPageAccess.mode === 'inherit') {
      unsetData.pageAccess = 1;
    }

    if (phones !== undefined) {
      const normalizedPhones = normalizePhoneList(phones);
      if (normalizedPhones.length) {
        setData['others.phones'] = normalizedPhones;
        setData['others.phone'] = normalizedPhones[0];
      } else {
        setData['others.phones'] = [];
        unsetData['others.phone'] = 1;
        unsetData['others.telephone'] = 1;
      }
    }

    if (!Object.keys(setData).length && !Object.keys(unsetData).length) {
      return res.status(400).json({ error: 'Nenhuma alteracao enviada.' });
    }

    const updatePayload = {};
    if (Object.keys(setData).length) updatePayload.$set = setData;
    if (Object.keys(unsetData).length) updatePayload.$unset = unsetData;

    const user = await User.findByIdAndUpdate(id, updatePayload, { new: true })
      .select('firstName lastName email profilePicture role team permission editPermission contractPermission contractEditPermission pageAccess createdAt updatedAt others.phone others.telephone others.phones');
    if (!user) {
      return res.status(404).json({ error: 'Usuario nao encontrado' });
    }

    const teamPolicies = await getTeamPolicies();
    res.status(200).json(await toUserResponse(user, teamPolicies));
  } catch (error) {
    res.status(500).json({ error: 'Falha ao atualizar usuario' });
  }
}

async function createUserAdmin(req, res) {
  try {
    const { firstName, lastName, email, password, team, permission, editPermission, contractPermission, contractEditPermission, pageAccess, role, phones } = req.body || {};

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ error: 'Nome, sobrenome, e-mail e senha sao obrigatorios.' });
    }

    if (!(await checkEmailDomain(email))) {
      return res.status(403).json({ error: 'Dominio do e-mail deve ser o da empresa' });
    }

    if (await checkUserExists(email)) {
      return res.status(400).json({ error: 'E-mail ja em uso' });
    }

    const normalizedTeam = team !== undefined ? normalizeTeamOption(team) : undefined;
    if (team !== undefined && !normalizedTeam) {
      return res.status(400).json({ error: 'Equipe invalida.' });
    }

    const parsedPermission = parsePermissionInput(permission, 'Permissao de visualizacao');
    if (parsedPermission.error) {
      return res.status(400).json({ error: parsedPermission.error });
    }

    const parsedEditPermission = parsePermissionInput(editPermission, 'Permissao de edicao');
    if (parsedEditPermission.error) {
      return res.status(400).json({ error: parsedEditPermission.error });
    }

    const parsedContractPermission = parseContractPermissionInput(contractPermission, 'Permissao de visualizacao de contratos');
    if (parsedContractPermission.error) {
      return res.status(400).json({ error: parsedContractPermission.error });
    }

    const parsedContractEditPermission = parseContractPermissionInput(contractEditPermission, 'Permissao de edicao de contratos');
    if (parsedContractEditPermission.error) {
      return res.status(400).json({ error: parsedContractEditPermission.error });
    }

    const parsedPageAccess = parsePageAccessInput(pageAccess);
    if (parsedPageAccess.error) {
      return res.status(400).json({ error: parsedPageAccess.error });
    }

    const hashedPassword = await hashPassword(password);
    const userPayload = {
      firstName,
      lastName,
      email,
      role: role === 'admin' ? 'admin' : 'user',
      team: normalizedTeam,
      private: {
        password: hashedPassword,
        isConfirmed: true,
      },
    };
    const normalizedPhones = normalizePhoneList(phones);
    if (normalizedPhones.length) {
      userPayload.others = {
        phones: normalizedPhones,
        phone: normalizedPhones[0],
      };
    }

    if (parsedPermission.mode === 'set') {
      userPayload.permission = parsedPermission.value;
    }
    if (parsedEditPermission.mode === 'set') {
      userPayload.editPermission = parsedEditPermission.value;
    }
    if (parsedContractPermission.mode === 'set') {
      userPayload.contractPermission = parsedContractPermission.value;
    }
    if (parsedContractEditPermission.mode === 'set') {
      userPayload.contractEditPermission = parsedContractEditPermission.value;
    }
    if (parsedPageAccess.mode === 'set') {
      userPayload.pageAccess = parsedPageAccess.value;
    }

    const user = new User(userPayload);
    await user.save();

    const teamPolicies = await getTeamPolicies();
    res.status(201).json(await toUserResponse(user, teamPolicies));
  } catch (error) {
    res.status(500).json({ error: 'Falha ao criar usuario' });
  }
}

async function updateUserPasswordAdmin(req, res) {
  try {
    const { id } = req.params;
    const { password } = req.body || {};
    if (!password) {
      return res.status(400).json({ error: 'Senha obrigatoria.' });
    }
    const hashedPassword = await hashPassword(password);
    const user = await User.findByIdAndUpdate(
      id,
      {
        'private.password': hashedPassword,
        'private.resetPasswordToken': undefined,
        'private.resetPasswordExpires': undefined,
      },
      { new: true }
    ).select('firstName lastName email profilePicture role team permission editPermission contractPermission contractEditPermission pageAccess createdAt updatedAt');
    if (!user) {
      return res.status(404).json({ error: 'Usuario nao encontrado' });
    }
    const teamPolicies = await getTeamPolicies();
    res.status(200).json(await toUserResponse(user, teamPolicies));
  } catch (error) {
    res.status(500).json({ error: 'Falha ao atualizar senha' });
  }
}

async function getTeamPoliciesAdmin(req, res) {
  try {
    const policies = await getTeamPoliciesList();
    res.status(200).json(policies);
  } catch (error) {
    res.status(500).json({ error: 'Falha ao buscar permissoes de equipe' });
  }
}

async function updateTeamPolicyAdmin(req, res) {
  try {
    const { team } = req.params;
    const { permission, editPermission, contractPermission, contractEditPermission, pageAccess } = req.body || {};

    const parsedPermission = parseTeamPolicyPermissionInput(permission, 'Permissao de visualizacao');
    if (parsedPermission.error) {
      return res.status(400).json({ error: parsedPermission.error });
    }

    const parsedEditPermission = parseTeamPolicyPermissionInput(editPermission, 'Permissao de edicao');
    if (parsedEditPermission.error) {
      return res.status(400).json({ error: parsedEditPermission.error });
    }

    const parsedContractPermission = parseTeamPolicyContractPermissionInput(contractPermission, 'Permissao de visualizacao de contratos');
    if (parsedContractPermission.error) {
      return res.status(400).json({ error: parsedContractPermission.error });
    }

    const parsedContractEditPermission = parseTeamPolicyContractPermissionInput(contractEditPermission, 'Permissao de edicao de contratos');
    if (parsedContractEditPermission.error) {
      return res.status(400).json({ error: parsedContractEditPermission.error });
    }

    const parsedPageAccess = parseTeamPolicyPageAccessInput(pageAccess);
    if (parsedPageAccess.error) {
      return res.status(400).json({ error: parsedPageAccess.error });
    }

    const payload = {};
    if (parsedPermission.mode === 'set') payload.permission = parsedPermission.value;
    if (parsedEditPermission.mode === 'set') payload.editPermission = parsedEditPermission.value;
    if (parsedContractPermission.mode === 'set') payload.contractPermission = parsedContractPermission.value;
    if (parsedContractEditPermission.mode === 'set') payload.contractEditPermission = parsedContractEditPermission.value;
    if (parsedPageAccess.mode === 'set') payload.pageAccess = parsedPageAccess.value;

    if (!Object.keys(payload).length) {
      return res.status(400).json({ error: 'Nenhuma alteracao enviada.' });
    }

    const updated = await setTeamPolicy(team, payload);
    res.status(200).json(updated);
  } catch (error) {
    if (error?.message === 'Equipe invalida.') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Falha ao atualizar permissoes de equipe' });
  }
}

async function updatePageActivity(req, res) {
  try {
    const pageKey = normalizePageActivityKey(req.body?.pageKey);
    if (!pageKey) {
      return res.status(400).json({ error: 'Chave da pagina invalida.' });
    }

    const pageOpenDeltaMs = clampActivityDeltaMs(req.body?.pageOpenDeltaMs);
    const mouseActiveDeltaMs = clampActivityDeltaMs(req.body?.mouseActiveDeltaMs);
    if (pageOpenDeltaMs <= 0 && mouseActiveDeltaMs <= 0) {
      return res.status(200).json({ updated: false });
    }

    const pageLabel = normalizePageActivityLabel(req.body?.pageLabel, pageKey);
    const lastPath = String(req.body?.lastPath || '').trim().slice(0, 260);
    const businessTitle = normalizeActivityBusinessTitle(req.body?.businessTitle);
    const nowIso = new Date().toISOString();
    const basePath = `others.pageActivity.${pageKey}`;
    const updatePayload = {
      $set: {
        [`${basePath}.pageKey`]: pageKey,
        [`${basePath}.pageLabel`]: pageLabel,
        [`${basePath}.updatedAt`]: nowIso,
      },
    };
    if (lastPath) {
      updatePayload.$set[`${basePath}.lastPath`] = lastPath;
    }
    if (businessTitle) {
      updatePayload.$set[`${basePath}.businessTitle`] = businessTitle;
    }

    const existingActivity = req.user?.others?.pageActivity?.[pageKey];
    if (!existingActivity?.firstSeenAt) {
      updatePayload.$set[`${basePath}.firstSeenAt`] = nowIso;
    }

    const incrementPayload = {};
    if (pageOpenDeltaMs > 0) {
      incrementPayload[`${basePath}.pageOpenMs`] = pageOpenDeltaMs;
    }
    if (mouseActiveDeltaMs > 0) {
      incrementPayload[`${basePath}.mouseActiveMs`] = mouseActiveDeltaMs;
    }
    if (Object.keys(incrementPayload).length) {
      updatePayload.$inc = incrementPayload;
    }

    const logEntry = {
      pageKey,
      pageLabel,
      pageOpenDeltaMs,
      mouseActiveDeltaMs,
      loggedAt: nowIso,
    };
    if (businessTitle) {
      logEntry.businessTitle = businessTitle;
    }
    if (lastPath) {
      logEntry.lastPath = lastPath;
    }
    updatePayload.$push = {
      'others.pageActivityLog': {
        $each: [logEntry],
        $slice: -MAX_ACTIVITY_LOG_ENTRIES,
      },
    };

    await User.updateOne({ _id: req.user._id }, updatePayload);
    res.status(200).json({
      updated: true,
      pageKey,
      pageLabel,
      pageOpenDeltaMs,
      mouseActiveDeltaMs,
      businessTitle,
    });
  } catch (error) {
    res.status(500).json({ error: 'Falha ao atualizar atividade da pagina.' });
  }
}

async function getPageActivityLogAdmin(req, res) {
  try {
    const limit = toPositiveInt(req.query?.limit, DEFAULT_ACTIVITY_LOG_LIMIT, MAX_ACTIVITY_LOG_LIMIT);
    const users = await User.find().select('firstName lastName email others.pageActivityLog');
    const grouped = new Map();
    const recentEntries = [];

    users.forEach((user) => {
      const userId = String(user?._id || '');
      const userName = formatUserName(user);
      const userEmail = String(user?.email || '').trim();
      const rawLog = Array.isArray(user?.others?.pageActivityLog) ? user.others.pageActivityLog : [];
      rawLog.forEach((rawEntry) => {
        if (!rawEntry || typeof rawEntry !== 'object') return;

        const pageKey = normalizePageActivityKey(rawEntry.pageKey);
        if (!pageKey) return;
        const pageLabel = normalizePageActivityLabel(rawEntry.pageLabel, pageKey);
        const pageOpenDeltaMs = toActivityMs(rawEntry.pageOpenDeltaMs);
        const mouseActiveDeltaMs = toActivityMs(rawEntry.mouseActiveDeltaMs);
        const businessTitle = normalizeActivityBusinessTitle(rawEntry.businessTitle);
        if (pageOpenDeltaMs <= 0 && mouseActiveDeltaMs <= 0) return;

        const loggedAt = rawEntry.loggedAt || null;
        const lastPath = String(rawEntry.lastPath || '');
        const aggregateKey = `${userId}:${pageKey}:${businessTitle}`;

        if (!grouped.has(aggregateKey)) {
          grouped.set(aggregateKey, {
            userId,
            userName,
            userEmail,
            pageKey,
            pageLabel,
            businessTitle,
            events: 0,
            totalPageOpenMs: 0,
            totalMouseActiveMs: 0,
            firstLoggedAt: loggedAt,
            lastLoggedAt: loggedAt,
            lastPath,
          });
        }
        const aggregate = grouped.get(aggregateKey);
        aggregate.events += 1;
        aggregate.totalPageOpenMs += pageOpenDeltaMs;
        aggregate.totalMouseActiveMs += mouseActiveDeltaMs;
        if (loggedAt && (!aggregate.firstLoggedAt || loggedAt < aggregate.firstLoggedAt)) {
          aggregate.firstLoggedAt = loggedAt;
        }
        if (loggedAt && (!aggregate.lastLoggedAt || loggedAt > aggregate.lastLoggedAt)) {
          aggregate.lastLoggedAt = loggedAt;
          aggregate.lastPath = lastPath || aggregate.lastPath;
        }

        recentEntries.push({
          userId,
          userName,
          userEmail,
          pageKey,
          pageLabel,
          businessTitle,
          pageOpenDeltaMs,
          mouseActiveDeltaMs,
          lastPath,
          loggedAt,
        });
      });
    });

    const groupedByUserPage = Array.from(grouped.values())
      .sort((a, b) => {
        if (b.totalPageOpenMs !== a.totalPageOpenMs) {
          return b.totalPageOpenMs - a.totalPageOpenMs;
        }
        return String(b.lastLoggedAt || '').localeCompare(String(a.lastLoggedAt || ''));
      });

    recentEntries.sort((a, b) => String(b.loggedAt || '').localeCompare(String(a.loggedAt || '')));

    const totals = groupedByUserPage.reduce((acc, row) => {
      acc.totalEvents += row.events;
      acc.totalPageOpenMs += row.totalPageOpenMs;
      acc.totalMouseActiveMs += row.totalMouseActiveMs;
      acc.users.add(row.userId);
      acc.pages.add(row.pageKey);
      return acc;
    }, {
      totalEvents: 0,
      totalPageOpenMs: 0,
      totalMouseActiveMs: 0,
      users: new Set(),
      pages: new Set(),
    });

    res.status(200).json({
      generatedAt: new Date().toISOString(),
      groupedByUserPage,
      recentEntries: recentEntries.slice(0, limit),
      totals: {
        totalEvents: totals.totalEvents,
        totalPageOpenMs: totals.totalPageOpenMs,
        totalMouseActiveMs: totals.totalMouseActiveMs,
        users: totals.users.size,
        pages: totals.pages.size,
        groupedRows: groupedByUserPage.length,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Falha ao gerar log de atividade.' });
  }
}

async function getPageActivityReportAdmin(req, res) {
  try {
    const users = await User.find().select('firstName lastName email others.pageActivity');
    const pageAggregation = new Map();
    const userRows = [];
    const usersWithActivity = new Set();

    users.forEach((user) => {
      const userId = String(user?._id || '');
      const userName = formatUserName(user);
      const userEmail = String(user?.email || '').trim();
      const pageActivity = user?.others?.pageActivity;
      if (!pageActivity || typeof pageActivity !== 'object') return;

      Object.entries(pageActivity).forEach(([rawPageKey, rawEntry]) => {
        if (!rawEntry || typeof rawEntry !== 'object') return;
        const pageKey = normalizePageActivityKey(rawEntry.pageKey || rawPageKey);
        if (!pageKey) return;
        const pageLabel = normalizePageActivityLabel(rawEntry.pageLabel, pageKey);
        const businessTitle = normalizeActivityBusinessTitle(rawEntry.businessTitle);
        const pageOpenMs = toActivityMs(rawEntry.pageOpenMs);
        const mouseActiveMs = toActivityMs(rawEntry.mouseActiveMs);
        if (pageOpenMs <= 0 && mouseActiveMs <= 0) return;

        usersWithActivity.add(userId);
        userRows.push({
          userId,
          userName,
          userEmail,
          pageKey,
          pageLabel,
          businessTitle,
          pageOpenMs,
          mouseActiveMs,
          lastPath: String(rawEntry.lastPath || ''),
          updatedAt: rawEntry.updatedAt || null,
        });

        if (!pageAggregation.has(pageKey)) {
          pageAggregation.set(pageKey, {
            pageKey,
            pageLabel,
            totalPageOpenMs: 0,
            totalMouseActiveMs: 0,
            users: new Set(),
          });
        }
        const aggregate = pageAggregation.get(pageKey);
        aggregate.totalPageOpenMs += pageOpenMs;
        aggregate.totalMouseActiveMs += mouseActiveMs;
        aggregate.users.add(userId);
      });
    });

    const pages = Array.from(pageAggregation.values())
      .map((entry) => ({
        pageKey: entry.pageKey,
        pageLabel: entry.pageLabel,
        users: entry.users.size,
        totalPageOpenMs: entry.totalPageOpenMs,
        totalMouseActiveMs: entry.totalMouseActiveMs,
      }))
      .sort((a, b) => b.totalPageOpenMs - a.totalPageOpenMs);

    userRows.sort((a, b) => b.pageOpenMs - a.pageOpenMs);

    const totals = pages.reduce((acc, row) => {
      acc.totalPageOpenMs += row.totalPageOpenMs;
      acc.totalMouseActiveMs += row.totalMouseActiveMs;
      return acc;
    }, { totalPageOpenMs: 0, totalMouseActiveMs: 0 });

    res.status(200).json({
      generatedAt: new Date().toISOString(),
      pages,
      userRows,
      totals: {
        ...totals,
        usersWithActivity: usersWithActivity.size,
        pagesTracked: pages.length,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Falha ao gerar relatorio de atividade.' });
  }
}

async function deleteUserAdmin(req, res) {
  try {
    const { id } = req.params;
    if (req.user?._id?.toString() === String(id)) {
      return res.status(400).json({ error: 'Nao e possivel excluir o proprio usuario.' });
    }
    const user = await User.findByIdAndDelete(id)
      .select('firstName lastName email profilePicture role team permission editPermission contractPermission contractEditPermission pageAccess createdAt updatedAt');
    if (!user) {
      return res.status(404).json({ error: 'Usuario nao encontrado' });
    }
    res.status(200).json({ message: 'Usuario excluido com sucesso', userId: id });
  } catch (error) {
    res.status(500).json({ error: 'Falha ao excluir usuario' });
  }
}

export default {
  forgotPassword,
  registerUser,
  confirmEmail,
  loginUser,
  getUsers,
  getUserById,
  getProfile,
  updateProfile,
  resetPassword,
  updateUserAccess,
  createUserAdmin,
  updateUserPasswordAdmin,
  deleteUserAdmin,
  getTeamPoliciesAdmin,
  updateTeamPolicyAdmin,
  updatePageActivity,
  getPageActivityReportAdmin,
  getPageActivityLogAdmin,
};
