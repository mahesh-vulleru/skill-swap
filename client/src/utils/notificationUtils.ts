import { INotification } from '../types';

export const mergeIncomingNotification = (
  notifications: INotification[],
  incoming: INotification
) => ({
  next: [incoming, ...notifications].slice(0, 20),
});
