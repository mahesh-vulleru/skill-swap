import { Response } from 'express';
import { Notification } from '../models/Notification';
import { AuthRequest } from '../middleware/authMiddleware';
import { isValidObjectId } from '../utils/security';
import { isInMemoryMode } from '../config/db';
import { listMemoryNotifications, markMemoryNotificationsRead } from '../config/memoryStore';

export const getNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (isInMemoryMode()) {
      const { notifications, unreadCount } = listMemoryNotifications(String(userId));
      res.status(200).json({ success: true, count: notifications.length, unreadCount, notifications });
      return;
    }
    const notifications = await Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(20);
    const unreadCount = await Notification.countDocuments({ user: userId, read: false });

    res.status(200).json({ success: true, count: notifications.length, unreadCount, notifications });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching notifications.' });
  }
};

export const markAsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const rawId = req.params.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    if (isInMemoryMode()) {
      markMemoryNotificationsRead(String(req.user?._id), id);
      res.status(200).json({
        success: true,
        message: id === 'all' ? 'All notifications marked as read.' : 'Notification marked as read.',
      });
      return;
    }
    if (id === 'all') {
      await Notification.updateMany({ user: userId }, { $set: { read: true } });
      res.status(200).json({ success: true, message: 'All notifications marked as read.' });
      return;
    }

    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid notification ID format.' });
      return;
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, user: userId },
      { $set: { read: true } },
      { new: true }
    );
    if (!updated) {
      res.status(404).json({ success: false, message: 'Notification not found or access denied.' });
      return;
    }
    res.status(200).json({ success: true, message: 'Notification marked as read.' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating notification.' });
  }
};
