import { Response } from 'express';
import { ExchangeRequest, ExchangeStatus } from '../models/ExchangeRequest';
import { User } from '../models/User';
import { AuthRequest } from '../middleware/authMiddleware';
import { createAndEmitNotification } from '../services/notificationService';
import { isValidObjectId } from '../utils/security';
import { isInMemoryMode } from '../config/db';
import { listMemoryExchanges } from '../config/memoryStore';

export const getExchanges = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (isInMemoryMode()) {
      const exchanges = listMemoryExchanges(String(userId));
      res.status(200).json({ success: true, count: exchanges.length, exchanges });
      return;
    }
    const filter = { $or: [{ sender: userId }, { receiver: userId }] };

    const exchanges = await ExchangeRequest.find(filter)
      .populate('sender', 'name avatar role location rating reputationScore skillsOffered skillsWanted')
      .populate('receiver', 'name avatar role location rating reputationScore skillsOffered skillsWanted')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: exchanges.length, exchanges });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching exchanges.' });
  }
};

export const createExchange = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const senderId = req.user?._id;
    const { receiverId, skillOffered, skillWanted, message } = req.body;

    if (!senderId) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (!receiverId || !skillOffered || !skillWanted) {
      res.status(400).json({ success: false, message: 'Receiver, skill offered, and skill wanted are required.' });
      return;
    }

    if (!isValidObjectId(receiverId)) {
      res.status(400).json({ success: false, message: 'Invalid receiver user ID.' });
      return;
    }
    if (senderId.toString() === receiverId.toString()) {
      res.status(400).json({ success: false, message: 'Cannot propose a skill exchange to yourself.' });
      return;
    }

    const receiver = await User.findById(receiverId);
    if (!receiver || receiver.status === 'inactive') {
      res.status(404).json({ success: false, message: 'Recipient user not found or inactive.' });
      return;
    }
    const cleanOffered = String(skillOffered).trim();
    const cleanWanted = String(skillWanted).trim();
    const cleanMessage = message ? String(message).trim() : '';
    if (cleanOffered.length < 2 || cleanWanted.length < 2 || cleanMessage.length > 1000) {
      res.status(400).json({ success: false, message: 'Invalid skill names or message length.' });
      return;
    }

    // Prevent duplicate pending requests for the same skill pairing
    const existingPending = await ExchangeRequest.findOne({
      sender: senderId,
      receiver: receiverId,
      status: 'pending',
    });

    if (existingPending) {
      res.status(400).json({
        success: false,
        message: 'An active pending exchange request for this skill is already awaiting response from this partner.',
      });
      return;
    }

    const exchange = await ExchangeRequest.create({
      sender: senderId,
      receiver: receiverId,
      skillOffered: cleanOffered,
      skillWanted: cleanWanted,
      message: cleanMessage,
      status: 'pending',
    });

    // Notify receiver (non-blocking)
    await createAndEmitNotification({
      user: receiverId,
      title: 'New Skill Exchange Request',
      message: `${req.user?.name || 'A user'} wants to exchange '${cleanOffered}' for your '${cleanWanted}'!`,
      type: 'exchange_request',
      link: '/exchange-requests',
    });

    const populated = await ExchangeRequest.findById(exchange._id)
      .populate('sender', 'name avatar role location rating reputationScore')
      .populate('receiver', 'name avatar role location rating reputationScore');

    res.status(201).json({ success: true, message: 'Exchange request sent successfully!', exchange: populated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error creating exchange request.' });
  }
};

export const updateExchangeStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const currentUser = req.user;
    const currentUserId = currentUser?._id?.toString();
    const isAdmin = req.user?.role === 'admin';

    if (!currentUser) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: 'Invalid exchange ID format.' });
      return;
    }
    const allowedStatuses: ExchangeStatus[] = ['accepted', 'rejected', 'completed', 'cancelled'];
    if (!allowedStatuses.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status.' });
      return;
    }

    const exchange = await ExchangeRequest.findById(id);
    if (!exchange) {
      res.status(404).json({ success: false, message: 'Exchange request not found.' });
      return;
    }

    const senderId = exchange.sender.toString();
    const receiverId = exchange.receiver.toString();
    const isSender = currentUserId === senderId;
    const isReceiver = currentUserId === receiverId;

    if (!isSender && !isReceiver && !isAdmin) {
      res.status(403).json({ success: false, message: 'You are not authorized to modify this exchange request.' });
      return;
    }

    if (['completed', 'cancelled', 'rejected'].includes(exchange.status)) {
      res.status(400).json({
        success: false,
        message: `Cannot change status of an exchange that is already ${exchange.status}.`,
      });
      return;
    }
    if (['accepted', 'rejected'].includes(status) && !isReceiver && !isAdmin) {
      res.status(403).json({ success: false, message: 'Only the recipient can accept or reject this exchange request.' });
      return;
    }
    if (['accepted', 'rejected'].includes(status) && exchange.status !== 'pending') {
      res.status(400).json({ success: false, message: `Cannot transition from '${exchange.status}' to '${status}'.` });
      return;
    }
    if (status === 'cancelled' && exchange.status === 'pending' && !isSender && !isAdmin) {
      res.status(403).json({ success: false, message: 'Only the sender can cancel a pending request.' });
      return;
    }
    if (status === 'completed' && exchange.status !== 'accepted') {
      res.status(400).json({ success: false, message: 'Only accepted exchanges can be marked completed.' });
      return;
    }

    exchange.status = status;
    await exchange.save();

    // Create notification for the other participant (non-blocking)
    const notifyTarget = currentUserId === senderId ? receiverId : senderId;
    await createAndEmitNotification({
      user: notifyTarget,
      title: `Exchange Request ${status.toUpperCase()}`,
      message: `The exchange request for '${exchange.skillWanted}' was marked as ${status}.`,
      type: 'exchange_request',
      link: '/exchange-requests',
    });

    res.status(200).json({ success: true, message: `Exchange request ${status}!`, exchange });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating exchange request.' });
  }
};
