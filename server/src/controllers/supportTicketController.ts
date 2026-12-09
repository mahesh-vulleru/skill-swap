import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/authMiddleware';
import {
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  SupportCategory,
  SupportPriority,
  SupportStatus,
  SupportTicket,
} from '../models/SupportTicket';
import { User } from '../models/User';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';

const ticketNumber = () =>
  `SUP-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0')}`;

const roleLabel = (role?: string) =>
  role === 'learner_mentor'
    ? 'Learner + Mentor'
    : role
      ? `${role.charAt(0).toUpperCase()}${role.slice(1)}`
      : 'Learner';

const serializeTicket = (ticket: any) => {
  const requester =
    ticket.requester && typeof ticket.requester === 'object' ? ticket.requester : null;
  const assignee =
    ticket.assignedTo && typeof ticket.assignedTo === 'object' ? ticket.assignedTo : null;
  return {
    id: `#${ticket.ticketNumber}`,
    dbId: String(ticket._id),
    subject: ticket.subject,
    userName: requester?.name || 'Unknown User',
    userEmail: requester?.email || '',
    userRole: roleLabel(requester?.role),
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    assignedTo: assignee
      ? { id: String(assignee._id), name: assignee.name, email: assignee.email }
      : null,
    lastUpdated: new Date(ticket.updatedAt).toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
    }),
    linkedRef: ticket.linkedReference
      ? {
          referenceId: ticket.linkedReference.referenceId || '',
          type: ticket.linkedReference.type || 'Account',
          skill: ticket.linkedReference.skill || '',
          date: ticket.linkedReference.date || '',
          creditsInvolved: ticket.linkedReference.creditsInvolved || 0,
        }
      : {
          referenceId: '',
          type: 'Account',
          skill: '',
          date: '',
          creditsInvolved: 0,
        },
    messages: (ticket.messages || []).map((message: any) => ({
      id: String(message._id),
      senderRole: message.senderRole,
      senderName: message.senderName,
      timestamp: new Date(message.createdAt).toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        hour: 'numeric',
        minute: '2-digit',
      }),
      body: message.body,
    })),
  };
};

const populateTicket = (query: any) =>
  query.populate('requester', 'name email role').populate('assignedTo', 'name email role');

const canViewTicket = (ticket: any, user: any) =>
  user?.role === 'admin' ||
  String(ticket.requester?._id || ticket.requester) === String(user?._id);

const parseCreateBody = (
  body: unknown
):
  | {
      ok: true;
      value: {
        subject: string;
        category: SupportCategory;
        priority: SupportPriority;
        linkedReference?: {
          referenceId: string;
          type: 'Session' | 'Exchange' | 'Account';
          skill?: string;
          date?: string;
          creditsInvolved?: number;
        };
        message: string;
      };
    }
  | { ok: false; message: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Invalid request payload.' };
  }
  const input = body as Record<string, unknown>;
  const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
  const message = typeof input.message === 'string' ? input.message.trim() : '';
  if (subject.length < 3 || subject.length > 160) {
    return { ok: false, message: 'Subject must contain 3 to 160 characters.' };
  }
  if (message.length < 1 || message.length > 4000) {
    return { ok: false, message: 'Message must contain 1 to 4000 characters.' };
  }
  if (
    typeof input.category !== 'string' ||
    !SUPPORT_CATEGORIES.includes(input.category as SupportCategory)
  ) {
    return { ok: false, message: 'Invalid support category.' };
  }
  if (
    typeof input.priority !== 'string' ||
    !SUPPORT_PRIORITIES.includes(input.priority as SupportPriority)
  ) {
    return { ok: false, message: 'Invalid support priority.' };
  }

  let linkedReference:
    | {
        referenceId: string;
        type: 'Session' | 'Exchange' | 'Account';
        skill?: string;
        date?: string;
        creditsInvolved?: number;
      }
    | undefined;
  if (input.linkedReference !== undefined) {
    if (
      !input.linkedReference ||
      typeof input.linkedReference !== 'object' ||
      Array.isArray(input.linkedReference)
    ) {
      return { ok: false, message: 'Invalid linked reference.' };
    }
    const ref = input.linkedReference as Record<string, unknown>;
    if (
      typeof ref.referenceId !== 'string' ||
      ref.referenceId.trim().length === 0 ||
      !['Session', 'Exchange', 'Account'].includes(String(ref.type))
    ) {
      return { ok: false, message: 'Linked reference requires an ID and valid type.' };
    }
    if (
      ref.creditsInvolved !== undefined &&
      (!Number.isFinite(Number(ref.creditsInvolved)) || Number(ref.creditsInvolved) < 0)
    ) {
      return { ok: false, message: 'Credits involved must be a non-negative number.' };
    }
    linkedReference = {
      referenceId: ref.referenceId.trim(),
      type: ref.type as 'Session' | 'Exchange' | 'Account',
      skill: typeof ref.skill === 'string' ? ref.skill.trim() : undefined,
      date: typeof ref.date === 'string' ? ref.date.trim() : undefined,
      creditsInvolved:
        ref.creditsInvolved === undefined ? undefined : Number(ref.creditsInvolved),
    };
  }

  return {
    ok: true,
    value: {
      subject,
      category: input.category as SupportCategory,
      priority: input.priority as SupportPriority,
      linkedReference,
      message,
    },
  };
};

export const listSupportTickets = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const filter: Record<string, unknown> =
      req.user?.role === 'admin' ? {} : { requester: req.user?._id };
    const { status, category, search } = req.query;
    if (status && status !== 'All') {
      if (typeof status !== 'string' || !SUPPORT_STATUSES.includes(status as SupportStatus)) {
        res.status(400).json({ success: false, message: 'Invalid ticket status filter.' });
        return;
      }
      filter.status = status;
    }
    if (category && category !== 'All Categories') {
      if (
        typeof category !== 'string' ||
        !SUPPORT_CATEGORIES.includes(category as SupportCategory)
      ) {
        res.status(400).json({ success: false, message: 'Invalid ticket category filter.' });
        return;
      }
      filter.category = category;
    }
    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(
        search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
      filter.$or = [{ ticketNumber: regex }, { subject: regex }];
    }

    const tickets = await populateTicket(
      SupportTicket.find(filter).sort({ updatedAt: -1 }).limit(200)
    ).lean();
    res.status(200).json({ success: true, tickets: tickets.map(serializeTicket) });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching support tickets.',
    });
  }
};

export const getSupportTicket = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.' });
      return;
    }
    const ticket = await populateTicket(SupportTicket.findById(id)).lean();
    if (!ticket || !canViewTicket(ticket, req.user)) {
      res.status(404).json({ success: false, message: 'Support ticket not found.' });
      return;
    }
    res.status(200).json({ success: true, ticket: serializeTicket(ticket) });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching support ticket.',
    });
  }
};

export const createSupportTicket = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const parsed = parseCreateBody(req.body);
    if (!parsed.ok) {
      res.status(400).json({ success: false, message: parsed.message });
      return;
    }
    const value = parsed.value;
    const ticket = await SupportTicket.create({
      ticketNumber: ticketNumber(),
      subject: value.subject,
      requester: req.user?._id,
      category: value.category,
      priority: value.priority,
      status: 'Open',
      linkedReference: value.linkedReference,
      messages: [
        {
          sender: req.user?._id,
          senderRole: 'user',
          senderName: req.user?.name || 'User',
          body: value.message,
          createdAt: new Date(),
        },
      ],
    });
    const populated = await populateTicket(SupportTicket.findById(ticket._id)).lean();
    res.status(201).json({ success: true, ticket: serializeTicket(populated || ticket) });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error creating support ticket.',
    });
  }
};

export const updateSupportTicket = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Admin access required.',
        code: 'FORBIDDEN_ROLE',
      });
      return;
    }
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.' });
      return;
    }
    const ticket = await SupportTicket.findById(id);
    if (!ticket) {
      res.status(404).json({ success: false, message: 'Support ticket not found.' });
      return;
    }
    const { status, assignedTo } = req.body ?? {};
    if (status !== undefined && !SUPPORT_STATUSES.includes(status as SupportStatus)) {
      res.status(400).json({ success: false, message: 'Invalid ticket status.' });
      return;
    }
    if (assignedTo !== undefined) {
      if (assignedTo !== null && !mongoose.Types.ObjectId.isValid(String(assignedTo))) {
        res.status(400).json({ success: false, message: 'Invalid assignee ID.' });
        return;
      }
      if (assignedTo) {
        const assignee = await User.findById(assignedTo).select('_id role status');
        if (!assignee || assignee.role !== 'admin' || assignee.status !== 'active') {
          res.status(400).json({ success: false, message: 'Assignee must be an active admin.' });
          return;
        }
      }
      ticket.assignedTo = assignedTo || undefined;
    }
    if (status !== undefined) ticket.status = status as SupportStatus;
    await ticket.save();

    await recordAuditEvent({
      action: 'SUPPORT_TICKET_UPDATED',
      category: 'system',
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      targetType: 'SupportTicket',
      targetId: ticket._id.toString(),
      targetLabel: ticket.ticketNumber,
      status: 'SUCCESS',
      details: { status: ticket.status, assignedTo: ticket.assignedTo || null },
      ipAddress: extractRequestIp(req),
    });

    const populated = await populateTicket(SupportTicket.findById(ticket._id)).lean();
    res.status(200).json({ success: true, ticket: serializeTicket(populated || ticket) });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating support ticket.',
    });
  }
};

export const addSupportTicketReply = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.' });
      return;
    }
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    if (!body || body.length > 4000) {
      res.status(400).json({
        success: false,
        message: 'Reply must contain 1 to 4000 characters.',
      });
      return;
    }
    const ticket = await SupportTicket.findById(id);
    if (!ticket || !canViewTicket(ticket, req.user)) {
      res.status(404).json({ success: false, message: 'Support ticket not found.' });
      return;
    }
    const isSupport = req.user?.role === 'admin';
    ticket.messages.push({
      sender: req.user?._id as mongoose.Types.ObjectId,
      senderRole: isSupport ? 'support' : 'user',
      senderName: req.user?.name || 'User',
      body,
      createdAt: new Date(),
    });
    if (isSupport && ticket.status === 'Open') ticket.status = 'In Progress';
    if (req.body?.resolve === true && isSupport) ticket.status = 'Resolved';
    await ticket.save();

    const populated = await populateTicket(SupportTicket.findById(ticket._id)).lean();
    res.status(200).json({ success: true, ticket: serializeTicket(populated || ticket) });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Error replying to support ticket.',
    });
  }
};
