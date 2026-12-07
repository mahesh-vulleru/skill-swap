import { IMessage } from '../types';

export const extractUserId = (
  party: string | { _id: string } | undefined | null
): string => {
  if (!party) return '';
  return typeof party === 'object' ? String(party._id) : String(party);
};

export const isMessageForConversation = (
  msg: Pick<IMessage, 'sender' | 'receiver'>,
  currentUserId: string | undefined,
  partnerId: string | undefined
): boolean => {
  if (!currentUserId || !partnerId) return false;
  const senderId = extractUserId(msg.sender);
  const receiverId = extractUserId(msg.receiver);

  return (
    (senderId === currentUserId && receiverId === partnerId) ||
    (senderId === partnerId && receiverId === currentUserId)
  );
};

export const appendUniqueMessage = (
  prev: IMessage[],
  incoming: IMessage
): IMessage[] => {
  if (!incoming?._id) return prev;
  if (prev.some((m) => m._id === incoming._id)) {
    return prev;
  }
  const next = [...prev, incoming];
  next.sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeA - timeB;
  });
  return next;
};

export const deduplicateMessages = (list: IMessage[]): IMessage[] => {
  const seen = new Set<string>();
  const unique: IMessage[] = [];
  for (const msg of list) {
    if (!msg?._id || seen.has(msg._id)) continue;
    seen.add(msg._id);
    unique.push(msg);
  }
  unique.sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return timeA - timeB;
  });
  return unique;
};
