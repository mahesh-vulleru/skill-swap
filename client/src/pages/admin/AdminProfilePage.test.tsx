import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAdminPassword } from './AdminProfilePage';

test('admin password policy rejects weak passwords and accepts a strong one', () => {
  assert.equal(validateAdminPassword('password123'), false);
  assert.equal(validateAdminPassword('Weak1!'), false);
  assert.equal(validateAdminPassword('Strong-Admin1!'), true);
});
