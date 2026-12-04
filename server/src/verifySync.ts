import assert from 'node:assert/strict';
import { createDefaultSnapshot } from '../../shared/defaults.js';
import { processStatePush } from './syncEngine.js';

// 1. Seed initial server state (seq = 1)
const server0 = createDefaultSnapshot('test-ws', 'origin', 'Origin');
assert.equal(server0.serverSeq, 1);

// 2. Tablet B (online) edits w-bar-traffic
const tabletB = structuredClone(server0);
tabletB.lamportClock = 2;
tabletB.widgets['w-bar-traffic'].title = 'Tablet B Updated Traffic';
tabletB.widgets['w-bar-traffic'].lamport = 2;

const res1 = processStatePush(server0, {
  workspaceId: 'test-ws',
  deviceId: 'tablet-b',
  deviceName: 'Tablet B',
  baseServerSeq: 1,
  snapshot: tabletB,
  dirtyEntityKeys: ['widget:w-bar-traffic'],
});

assert.equal(res1.status, 'ok');
assert.equal(res1.nextSnapshot.serverSeq, 2);
assert.equal(res1.nextSnapshot.widgets['w-bar-traffic'].title, 'Tablet B Updated Traffic');

// 3. Laptop A (was offline at baseServerSeq=1) edits DIFFERENT widget w-kpi-mrr -> should auto-merge!
const laptopA_nonConflict = structuredClone(server0);
laptopA_nonConflict.lamportClock = 2;
laptopA_nonConflict.widgets['w-kpi-mrr'].title = 'Laptop A MRR Title';
laptopA_nonConflict.widgets['w-kpi-mrr'].lamport = 2;

const res2 = processStatePush(res1.nextSnapshot, {
  workspaceId: 'test-ws',
  deviceId: 'laptop-a',
  deviceName: 'Laptop A',
  baseServerSeq: 1,
  snapshot: laptopA_nonConflict,
  dirtyEntityKeys: ['widget:w-kpi-mrr'],
});

assert.equal(res2.status, 'ok');
assert.equal(res2.nextSnapshot.serverSeq, 3);
assert.equal(res2.nextSnapshot.widgets['w-kpi-mrr'].title, 'Laptop A MRR Title');
assert.equal(res2.nextSnapshot.widgets['w-bar-traffic'].title, 'Tablet B Updated Traffic');
assert.ok(res2.mergedNotice && res2.mergedNotice.includes('Auto-merged'));

// 4. Laptop A (was offline at baseServerSeq=1) edits SAME widget w-bar-traffic -> should detect CONFLICT!
const laptopA_conflict = structuredClone(server0);
laptopA_conflict.lamportClock = 5;
laptopA_conflict.widgets['w-bar-traffic'].title = 'Laptop A Conflicting Traffic';
laptopA_conflict.widgets['w-bar-traffic'].lamport = 5;

const res3 = processStatePush(res2.nextSnapshot, {
  workspaceId: 'test-ws',
  deviceId: 'laptop-a',
  deviceName: 'Laptop A',
  baseServerSeq: 1,
  snapshot: laptopA_conflict,
  dirtyEntityKeys: ['widget:w-bar-traffic'],
});

assert.equal(res3.status, 'conflict');
assert.equal(res3.conflicts.length, 1);
assert.equal(res3.conflicts[0].entityKey, 'widget:w-bar-traffic');
assert.equal(res3.conflicts[0].localDeviceName, 'Laptop A');
assert.equal(res3.conflicts[0].remoteDeviceName, 'Tablet B');

console.log('ALL SYNC ENGINE TESTS PASSED');
