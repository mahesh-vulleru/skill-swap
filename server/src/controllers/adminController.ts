import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { User, UserRole } from '../models/User';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';
import { escapeRegex, isValidObjectId } from '../utils/security';

export const getAllUsersAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { search, role, status } = req.query;
    const filter: any = {};

    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { location: regex }];
    }

    if (typeof role === 'string' && role !== 'all') {
      filter.role = role;
    }

    if (typeof status === 'string' && status !== 'all') {
      filter.status = status;
    }

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: users.length, users });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching users for admin.' });
  }
};

export const updateUserStatusAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, role, credits } = req.body;
    const currentAdminId = req.user?._id?.toString();

    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid user ID format.' });
      return;
    }

    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    if (id === currentAdminId && (status === 'inactive' || (role && role !== 'admin'))) {
      res.status(400).json({ success: false, message: 'You cannot deactivate or revoke your own administrator account.' });
      return;
    }

    if (status && !['active', 'inactive'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status value.' });
      return;
    }
    const validRoles: UserRole[] = ['learner', 'mentor', 'learner_mentor', 'admin'];
    if (role && !validRoles.includes(role)) {
      res.status(400).json({ success: false, message: 'Invalid role value.' });
      return;
    }
    const numericCredits = Number(credits);
    if (credits !== undefined && (!Number.isFinite(numericCredits) || numericCredits < 0)) {
      res.status(400).json({ success: false, message: 'Credits must be a non-negative number.' });
      return;
    }

    const previous = {
      status: user.status,
      role: user.role,
      credits: user.credits,
    };

    if (status) user.status = status;
    if (role) user.role = role;
    if (credits !== undefined) user.credits = numericCredits;

    await user.save();

    const action =
      role && role !== previous.role
        ? 'USER_ROLE_UPDATED'
        : status && status !== previous.status
          ? 'USER_STATUS_UPDATED'
          : 'USER_ACCOUNT_UPDATED';

    await recordAuditEvent({
      action,
      category: 'user_management',
      actorId: req.user?._id?.toString() || null,
      actorName: req.user?.name || 'Admin',
      actorRole: req.user?.role || 'admin',
      targetType: 'User',
      targetId: user._id.toString(),
      targetLabel: user.email || user.name,
      status: String(user.status || 'SUCCESS').toUpperCase(),
      details: {
        previous,
        next: {
          status: user.status,
          role: user.role,
          credits: user.credits,
        },
      },
      ipAddress: extractRequestIp(req),
    });

    const safeUser = typeof user.toObject === 'function' ? user.toObject() : { ...user };
    delete safeUser.password;
    res.status(200).json({ success: true, message: 'User updated successfully!', user: safeUser });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating user.' });
  }
};

export const deleteUserAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const currentAdminId = req.user?._id?.toString();

    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid user ID format.' });
      return;
    }
    if (id === currentAdminId) {
      res.status(400).json({ success: false, message: 'You cannot delete your own administrator account.' });
      return;
    }

    const deletedUser = await User.findByIdAndDelete(id);

    if (!deletedUser) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    await recordAuditEvent({
      action: 'USER_DELETED',
      category: 'user_management',
      actorId: req.user?._id?.toString() || null,
      actorName: req.user?.name || 'Admin',
      actorRole: req.user?.role || 'admin',
      targetType: 'User',
      targetId: deletedUser._id.toString(),
      targetLabel: deletedUser.email || deletedUser.name,
      status: 'DELETED',
      details: { deletedRole: deletedUser.role },
      ipAddress: extractRequestIp(req),
    });
    res.status(200).json({ success: true, message: 'User deleted successfully.' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error deleting user.' });
  }
};
