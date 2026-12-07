import http from 'http';

const API_BASE = 'http://localhost:5000/api';

interface ChatMsg {
  _id: string;
  sender: string | { _id: string; name?: string; avatar?: string };
  receiver: string | { _id: string; name?: string; avatar?: string };
  content: string;
  read: boolean;
  createdAt: string;
}

const extractUserId = (party: string | { _id: string } | undefined | null): string => {
  if (!party) return '';
  return typeof party === 'object' ? String(party._id) : String(party);
};

const isMessageForConversation = (
  msg: Pick<ChatMsg, 'sender' | 'receiver'>,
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

const appendUniqueMessage = (prev: ChatMsg[], incoming: ChatMsg): ChatMsg[] => {
  if (!incoming?._id) return prev;
  if (prev.some((m) => m._id === incoming._id)) return prev;
  return [...prev, incoming].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
};

const deduplicateMessages = (list: ChatMsg[]): ChatMsg[] => {
  const seen = new Set<string>();
  const unique: ChatMsg[] = [];
  for (const msg of list) {
    if (!msg?._id || seen.has(msg._id)) continue;
    seen.add(msg._id);
    unique.push(msg);
  }
  return unique.sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
};

interface TestResult {
  name: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

const request = (
  method: string,
  path: string,
  body?: any,
  token?: string
): Promise<{ status: number; data: any }> => {
  return new Promise((resolve, reject) => {
    const url = new URL(API_BASE + path);
    const postData = body ? JSON.stringify(body) : '';

    const req = http.request(
      url,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { 'Content-Length': Buffer.byteLength(postData) } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            const data = raw ? JSON.parse(raw) : {};
            resolve({ status: res.statusCode || 500, data });
          } catch {
            resolve({ status: res.statusCode || 500, data: raw });
          }
        });
      }
    );

    req.on('error', reject);
    if (body) req.write(postData);
    req.end();
  });
};

const assert = (name: string, condition: boolean, details?: string) => {
  results.push({ name, passed: condition, details });
  console.log(`${condition ? '  ✅ PASS' : '  ❌ FAIL'}: ${name}${details ? ` (${details})` : ''}`);
};

const runChatReliabilityTests = async () => {
  console.log('\n======================================================');
  console.log('🧪 RUNNING SKILLSWAP CHAT RELIABILITY & DEDUP SUITE');
  console.log('======================================================\n');

  // --- PART 1: Frontend Utility Unit Tests ---
  console.log('--- 1. Deduplication & Conversation Isolation Logic ---');
  const msg1: any = {
    _id: 'msg-101',
    sender: { _id: 'user-a', name: 'User A', avatar: '' },
    receiver: { _id: 'user-b', name: 'User B', avatar: '' },
    content: 'hi',
    read: false,
    createdAt: '2026-12-07T10:00:00.000Z',
  };
  const msg2SameText: any = {
    _id: 'msg-102',
    sender: { _id: 'user-a', name: 'User A', avatar: '' },
    receiver: { _id: 'user-b', name: 'User B', avatar: '' },
    content: 'hi',
    read: false,
    createdAt: '2026-12-07T10:00:05.000Z',
  };
  const msgOtherConv: any = {
    _id: 'msg-103',
    sender: { _id: 'user-c', name: 'User C', avatar: '' },
    receiver: { _id: 'user-b', name: 'User B', avatar: '' },
    content: 'hey from C',
    read: false,
    createdAt: '2026-12-07T10:00:10.000Z',
  };

  // API + Socket arrival with same _id
  let list = appendUniqueMessage([], msg1);
  list = appendUniqueMessage(list, { ...msg1 }); // duplicate socket event
  assert('API + duplicate socket event with same _id yields 1 message', list.length === 1, `Count: ${list.length}`);

  // Repeated identical text ("hi" sent twice intentionally)
  list = appendUniqueMessage(list, msg2SameText);
  assert(
    'Two legitimate "hi" messages with distinct _ids are both preserved',
    list.length === 2 && list[0]._id === 'msg-101' && list[1]._id === 'msg-102',
    `Count: ${list.length}`
  );

  // Batch deduplicateMessages preserves order
  const deduped = deduplicateMessages([msg2SameText, msg1, msg1]);
  assert(
    'deduplicateMessages removes duplicates and sorts chronologically',
    deduped.length === 2 && deduped[0]._id === 'msg-101' && deduped[1]._id === 'msg-102'
  );

  // Conversation isolation check
  assert(
    'isMessageForConversation accepts A <-> B message when viewing A <-> B',
    isMessageForConversation(msg1, 'user-a', 'user-b') === true
  );
  assert(
    'isMessageForConversation rejects C <-> B message when viewing A <-> B',
    isMessageForConversation(msgOtherConv, 'user-a', 'user-b') === false
  );

  // --- PART 2: Live Backend API & MongoDB Integration Tests ---
  console.log('\n--- 2. Live API Persistence, Sender/Receiver Mapping & Isolation ---');
  try {
    const ts = Date.now();
    const u1 = await request('POST', '/auth/register', { name: 'Chat User 1', email: `chat1_${ts}@example.com`, password: 'Password@123' });
    const u2 = await request('POST', '/auth/register', { name: 'Chat User 2', email: `chat2_${ts}@example.com`, password: 'Password@123' });
    const u3 = await request('POST', '/auth/register', { name: 'Chat User 3', email: `chat3_${ts}@example.com`, password: 'Password@123' });

    const t1 = u1.data?.token;
    const id1 = u1.data?.user?._id;
    const t2 = u2.data?.token;
    const id2 = u2.data?.user?._id;
    const id3 = u3.data?.user?._id;

    assert('Registered 3 test chat users', Boolean(t1 && t2 && id1 && id2 && id3));

    // Send first "hi" from User 1 to User 2
    const send1 = await request('POST', '/messages', { receiverId: id2, content: 'hi' }, t1);
    assert(
      'First "hi" persisted with correct sender and receiver IDs',
      send1.status === 201 && send1.data?.message?.sender?._id === id1 && send1.data?.message?.receiver?._id === id2
    );

    // Fetch history for User 1 <-> User 2 (should be 1 message)
    const hist1 = await request('GET', `/messages/${id2}`, undefined, t1);
    assert(
      'History after single send contains exactly 1 "hi" (no duplicate DB write)',
      hist1.status === 200 && hist1.data?.messages?.length === 1 && hist1.data.messages[0].content === 'hi',
      `Count: ${hist1.data?.messages?.length}`
    );

    // Send second intentional "hi" from User 1 to User 2
    const send2 = await request('POST', '/messages', { receiverId: id2, content: 'hi' }, t1);
    assert('Second intentional "hi" persisted with distinct _id', send2.status === 201 && send2.data?.message?._id !== send1.data?.message?._id);

    // Refresh simulation: re-fetch from User 2's perspective
    const hist2FromU2 = await request('GET', `/messages/${id1}`, undefined, t2);
    assert(
      'Refresh/receiver history contains both intentional "hi" messages in order',
      hist2FromU2.status === 200 && hist2FromU2.data?.messages?.length === 2,
      `Count: ${hist2FromU2.data?.messages?.length}`
    );

    // User 1 sends message to User 3
    const sendToU3 = await request('POST', '/messages', { receiverId: id3, content: 'private to user 3' }, t1);
    assert('Message to User 3 persisted', sendToU3.status === 201);

    // Verify conversation isolation between User 2 and User 3
    const histU1U2After = await request('GET', `/messages/${id2}`, undefined, t1);
    const histU1U3After = await request('GET', `/messages/${id3}`, undefined, t1);

    const u1u2HasLeak = (histU1U2After.data?.messages || []).some((m: any) => m.content === 'private to user 3');
    const u1u3HasLeak = (histU1U3After.data?.messages || []).some((m: any) => m.content === 'hi');

    assert('User 1 <-> User 2 history has zero messages from User 3 conversation', !u1u2HasLeak && histU1U2After.data?.messages?.length === 2);
    assert('User 1 <-> User 3 history has zero messages from User 2 conversation', !u1u3HasLeak && histU1U3After.data?.messages?.length === 1);
  } catch (err: any) {
    assert('Live API chat tests execution', false, err.message);
  }

  console.log('\n======================================================');
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;
  console.log(`CHAT RELIABILITY TEST RESULTS: ${passed}/${total} PASSED (${failed} FAILED)`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
};

runChatReliabilityTests();
