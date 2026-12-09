import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  addSupportTicketReply,
  createSupportTicket,
  getSupportTicket,
  updateSupportTicket,
} from '../controllers/supportTicketController';
import { SupportTicket } from '../models/SupportTicket';
import { User } from '../models/User';

const makeResponse = () => {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

const makeUser = (role: 'learner' | 'admin', name: string) =>
  ({
    _id: new mongoose.Types.ObjectId(),
    name,
    email: `${name.toLowerCase()}@test.com`,
    role,
    status: 'active',
  }) as any;

const makeTicket = (requester: any) =>
  ({
    _id: new mongoose.Types.ObjectId(),
    ticketNumber: 'SUP-100',
    subject: 'Credit dispute',
    requester,
    category: 'Credit Dispute',
    priority: 'High',
    status: 'Open',
    assignedTo: undefined,
    linkedReference: undefined,
    messages: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    save: async function () {
      return this;
    },
  }) as any;

const ticketQuery = (ticket: any) => {
  const query: any = {
    populate: () => query,
    lean: async () => ticket,
    then: (resolve: (value: any) => unknown) => Promise.resolve(ticket).then(resolve),
  };
  return query;
};

test('support ticket creation persists requester and initial message', async () => {
  const requester = makeUser('learner', 'Ada');
  const ticket = makeTicket(requester);
  const originalCreate = SupportTicket.create;
  const originalFindById = SupportTicket.findById;
  (SupportTicket as any).create = async (entry: any) => {
    Object.assign(ticket, entry);
    return ticket;
  };
  (SupportTicket as any).findById = () => ticketQuery(ticket);

  const res = makeResponse();
  try {
    await createSupportTicket(
      {
        user: requester,
        body: {
          subject: 'Missing credits',
          category: 'Credit Dispute',
          priority: 'High',
          message: 'My credits did not appear.',
        },
      } as any,
      res
    );
    assert.equal(res.statusCode, 201);
    assert.equal(String(ticket.requester._id || ticket.requester), String(requester._id));
    assert.equal(ticket.messages[0].senderRole, 'user');
    assert.equal(ticket.messages[0].body, 'My credits did not appear.');
  } finally {
    SupportTicket.create = originalCreate;
    SupportTicket.findById = originalFindById;
  }
});

test('private ticket reads and replies are denied to other users', async () => {
  const owner = makeUser('learner', 'Owner');
  const stranger = makeUser('learner', 'Stranger');
  const ticket = makeTicket(owner);
  const originalFindById = SupportTicket.findById;
  (SupportTicket as any).findById = () => ticketQuery(ticket);

  const getRes = makeResponse();
  const replyRes = makeResponse();
  try {
    await getSupportTicket({ user: stranger, params: { id: ticket._id.toString() } } as any, getRes);
    assert.equal(getRes.statusCode, 404);

    await addSupportTicketReply(
      {
        user: stranger,
        params: { id: ticket._id.toString() },
        body: { body: 'Private reply attempt' },
      } as any,
      replyRes
    );
    assert.equal(replyRes.statusCode, 404);
    assert.equal(ticket.messages.length, 0);
  } finally {
    SupportTicket.findById = originalFindById;
  }
});

test('admin assignment and status updates persist', async () => {
  const owner = makeUser('learner', 'Owner');
  const admin = makeUser('admin', 'SupportAdmin');
  const ticket = makeTicket(owner);
  const originalFindById = SupportTicket.findById;
  const originalUserFindById = User.findById;
  (SupportTicket as any).findById = () => ticketQuery(ticket);
  (User as any).findById = () => ({
    select: async () => admin,
  });

  const res = makeResponse();
  try {
    await updateSupportTicket(
      {
        user: admin,
        params: { id: ticket._id.toString() },
        body: { status: 'In Progress', assignedTo: admin._id.toString() },
      } as any,
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(ticket.status, 'In Progress');
    assert.equal(String(ticket.assignedTo), String(admin._id));
  } finally {
    SupportTicket.findById = originalFindById;
    User.findById = originalUserFindById;
  }
});

test('non-admin users cannot assign or change ticket status', async () => {
  const owner = makeUser('learner', 'Owner');
  const ticket = makeTicket(owner);
  const originalFindById = SupportTicket.findById;
  (SupportTicket as any).findById = () => ticket;
  const res = makeResponse();
  try {
    await updateSupportTicket(
      {
        user: owner,
        params: { id: ticket._id.toString() },
        body: { status: 'Resolved' },
      } as any,
      res
    );
    assert.equal(res.statusCode, 403);
    assert.equal(ticket.status, 'Open');
  } finally {
    SupportTicket.findById = originalFindById;
  }
});
