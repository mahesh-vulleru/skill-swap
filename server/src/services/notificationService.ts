import mongoose from 'mongoose';
import { INotification, Notification, NotificationType } from '../models/Notification';
import { emitNotificationToUser } from '../sockets/chatSocket';

export interface CreateNotificationInput {
  user: string | mongoose.Types.ObjectId | undefined | null;
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
}

const defaultCreateNotification = (payload: Partial<INotification>) => Notification.create(payload);

export const notificationPersistenceDeps = {
  create: defaultCreateNotification,
};

/**
 * Creates a persistent Notification in MongoDB and pushes it over Socket.IO
 * if the recipient is currently connected. Non-fatal on transient errors or
 * disconnected unit-test environments.
 */
export const createAndEmitNotification = async (
  input: CreateNotificationInput
): Promise<INotification | null> => {
  try {
    if (!input.user) {
      return null;
    }

    const isDefaultCreate = notificationPersistenceDeps.create === defaultCreateNotification;
    if (isDefaultCreate && mongoose.connection.readyState !== 1) {
      return null;
    }

    const userId = String(input.user);
    const created = await notificationPersistenceDeps.create({
      user: new mongoose.Types.ObjectId(userId),
      title: input.title,
      message: input.message,
      type: input.type,
      link: input.link || '',
    });

    emitNotificationToUser(userId, created);
    return created;
  } catch (error) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Notification] Failed to create/emit notification:', error);
    }
    return null;
  }
};
