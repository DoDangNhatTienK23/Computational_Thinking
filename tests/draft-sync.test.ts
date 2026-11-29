import test from "node:test";
import assert from "node:assert/strict";
import { createDraftSync, type DraftBackup } from "../src/services/draft-sync";
import { WritingApiError } from "../src/services/writing-api";
import type { SessionView } from "../src/domain/writing";

const session = (content = "", version = 0): SessionView => ({
  id: "s1", promptCode: "education-ai", mode: "practice", status: "active", durationSeconds: 1200,
  remainingSeconds: 1200, content, version, savedAt: null, revisionOf: null,
});
function memory(initial: DraftBackup | null = null) {
  let value = initial;
  return { read: () => value, write: (next: DraftBackup) => { value = next; }, clear: () => { value = null; } };
}
const server = () => {
  const calls: [string, number][] = [];
  return { calls, send: async (content: string, base: number) => { calls.push([content, base]); return session(content, base + 1); } };
};

test("only changed text is sent and the version follows the server", async () => {
  const api = server();
  const backup = memory();
  const sync = createDraftSync(session(), { send: api.send, backup });
  assert.equal(await sync.flush(), true);
  assert.equal(api.calls.length, 0);
  sync.edit("hello");
  assert.equal(sync.state.status, "dirty");
  assert.deepEqual(backup.read(), { content: "hello", baseVersion: 0 });
  assert.equal(await sync.flush(), true);
  assert.deepEqual([sync.state.status, sync.state.version, backup.read()], ["saved", 1, null]);
  sync.edit("hello again");
  await sync.flush();
  assert.deepEqual(api.calls, [["hello", 0], ["hello again", 1]]);
});

test("a failed save keeps the text in the browser and is retried", async () => {
  const api = server();
  const backup = memory();
  let online = false;
  const sync = createDraftSync(session(), {
    send: (content, base) => online ? api.send(content, base) : Promise.reject(new TypeError("offline")), backup,
  });
  sync.edit("kept words");
  assert.equal(await sync.flush(), false);
  assert.equal(sync.state.status, "offline");
  assert.equal(backup.read()?.content, "kept words");
  online = true;
  assert.equal(await sync.flush(), true);
  assert.equal(backup.read(), null);
});

test("typing during a save stays unsaved until the next one, and saves never overlap", async () => {
  const calls: string[] = [];
  let release = () => {};
  const backup = memory();
  const sync = createDraftSync(session(), {
    backup,
    send: async (content, base) => {
      calls.push(content);
      if (calls.length === 1) await new Promise<void>((resolve) => { release = resolve; });
      return session(content, base + 1);
    },
  });
  sync.edit("one");
  const first = sync.flush();
  sync.edit("one two");
  const second = sync.flush();
  assert.deepEqual(calls, ["one"]);
  release();
  await Promise.all([first, second]);
  assert.deepEqual(calls, ["one", "one two"]);
  assert.deepEqual([sync.state.version, sync.state.status], [2, "saved"]);
});

test("a conflict keeps the local text until the learner takes the server version", async () => {
  const remote = session("from the phone", 4);
  const sync = createDraftSync(session("old", 3), {
    backup: memory(), send: async () => { throw new WritingApiError("conflict", "x", 409, remote); },
  });
  sync.edit("from the laptop");
  assert.equal(await sync.flush(), false);
  assert.deepEqual([sync.state.status, sync.state.content, sync.state.remote?.content], ["conflict", "from the laptop", "from the phone"]);
  sync.edit("ignored while unresolved");
  assert.equal(sync.state.content, "from the laptop");
  sync.useRemote();
  assert.deepEqual([sync.state.status, sync.state.content, sync.state.version], ["saved", "from the phone", 4]);
});

test("a closed session stops saving", async () => {
  const sync = createDraftSync(session(), { backup: memory(), send: async () => { throw new WritingApiError("closed", "x", 409); } });
  sync.edit("late");
  await sync.flush();
  assert.equal(sync.state.status, "closed");
});

test("unsent text survives a reload only when the server has not moved on", () => {
  const resumed = createDraftSync(session("saved", 2), { backup: memory({ content: "saved and more", baseVersion: 2 }), send: server().send });
  assert.deepEqual([resumed.state.content, resumed.state.status], ["saved and more", "dirty"]);
  const stale = createDraftSync(session("newer", 5), { backup: memory({ content: "older", baseVersion: 2 }), send: server().send });
  assert.deepEqual([stale.state.status, stale.state.content, stale.state.remote?.content], ["conflict", "older", "newer"]);
});

test("newer server text is adopted when there is nothing unsaved", () => {
  const sync = createDraftSync(session("a", 1), { backup: memory(), send: server().send });
  sync.receive(session("a b", 2));
  assert.deepEqual([sync.state.content, sync.state.version], ["a b", 2]);
  sync.edit("a b c");
  sync.receive(session("other", 3));
  assert.deepEqual([sync.state.status, sync.state.content], ["conflict", "a b c"]);
});
