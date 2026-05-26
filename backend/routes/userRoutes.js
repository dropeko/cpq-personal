import express from 'express';
import userController from '../controllers/userController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

// sign up
router.post('/signup', userController.registerUser);

// confirm email
router.post('/confirm-email', userController.confirmEmail);

// forgot password
router.post('/forgot-password', userController.forgotPassword);

// reset password
router.post('/reset-password', userController.resetPassword);

// login
router.post('/login', userController.loginUser);

// get all users
router.get('/info', requireAuth, userController.getUsers);

router.get('/profile', requireAuth, userController.getProfile);
router.put('/profile', requireAuth, userController.updateProfile);

// get user by id
router.get('/info/:id', requireAuth, userController.getUserById);

// page activity
router.put('/activity/page', requireAuth, userController.updatePageActivity);

// team access policies (admin only)
router.get('/admin/team-policies', requireAuth, requireAdmin, userController.getTeamPoliciesAdmin);
router.put('/admin/team-policies/:team', requireAuth, requireAdmin, userController.updateTeamPolicyAdmin);
router.get('/admin/activity-report', requireAuth, requireAdmin, userController.getPageActivityReportAdmin);
router.get('/admin/activity-log', requireAuth, requireAdmin, userController.getPageActivityLogAdmin);

// update team/permission (admin only)
router.put('/admin/:id', requireAuth, requireAdmin, userController.updateUserAccess);

// admin create user
router.post('/admin', requireAuth, requireAdmin, userController.createUserAdmin);

// admin reset password
router.put('/admin/:id/password', requireAuth, requireAdmin, userController.updateUserPasswordAdmin);

// admin delete user
router.delete('/admin/:id', requireAuth, requireAdmin, userController.deleteUserAdmin);

export default router;
