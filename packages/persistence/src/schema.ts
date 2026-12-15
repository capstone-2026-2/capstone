import {
  pgSchema,
  uuid,
  text,
  timestamp,
  bigserial,
  bigint,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
  integer,
  foreignKey,
  unique,
  boolean,
} from 'drizzle-orm/pg-core';

export const app = pgSchema('app');
export const agent = pgSchema('agent');
export const users = app.table('users', {
  id: uuid().primaryKey(),
  name: text().notNull(),
  email: text().unique(),
  passwordHash: text('password_hash'),
  role: text().notNull().default('member').$type<'admin' | 'member'>(),
  disabled: boolean().notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  libraryRevision: bigint('library_revision', { mode: 'bigint' }).notNull().default(0n),
});
export const workspaces = app.table('workspaces', {
  id: uuid().primaryKey(),
  name: text().notNull(),
});
export const workspaceMembers = app.table(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] })],
);
export const skills = app.table(
  'skills',
  {
    id: uuid().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id),
    visibility: text().notNull().$type<'personal' | 'workspace'>(),
    name: text().notNull(),
    description: text().notNull(),
    files: jsonb().notNull().$type<import('@workspace/contracts/skills').SkillFile[]>(),
    revision: integer().notNull().default(1),
    sourceSkillId: uuid('source_skill_id'),
    registrationKey: text('registration_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.workspaceId, t.authorId],
      foreignColumns: [workspaceMembers.workspaceId, workspaceMembers.userId],
    }),
    unique().on(t.workspaceId, t.authorId, t.registrationKey),
    index('skills_visible').on(t.workspaceId, t.visibility, t.authorId),
  ],
);
export const projects = app.table('projects', {
  id: uuid().primaryKey(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id),
  name: text().notNull(),
  status: text().notNull().default('active'),
  revision: bigint({ mode: 'bigint' }).notNull().default(0n),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
export const sessions = app.table(
  'sessions',
  {
    id: uuid().primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    title: text().notNull(),
    status: text().notNull().default('idle'),
    sandboxName: text('sandbox_name').notNull(),
    sandboxId: text('sandbox_id'),
    projectId: uuid('project_id').references(() => projects.id),
    libraryState: jsonb('library_state').$type<import('@workspace/contracts').LibrarySyncState>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('sessions_owner_updated').on(t.ownerId, t.updatedAt)],
);
export const fileObjects = app.table('file_objects', {
  key: text().primaryKey(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id),
});
export const libraryFiles = app.table(
  'library_files',
  {
    id: uuid().primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    projectId: uuid('project_id').references(() => projects.id),
    name: text().notNull(),
    objectKey: text('object_key')
      .notNull()
      .unique()
      .references(() => fileObjects.key),
    size: bigint({ mode: 'number' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [unique().on(t.ownerId, t.projectId, t.name).nullsNotDistinct()],
);
export const artifacts = app.table(
  'artifacts',
  {
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id),
    path: text().notNull(),
    title: text().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.path] })],
);
export const requests = app.table(
  'requests',
  {
    id: uuid().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id),
    requestId: uuid('request_id').notNull(),
    text: text().notNull(),
    status: text().notNull().default('queued'),
    submissionId: bigint('submission_id', { mode: 'number' }),
    libraryPrepared: boolean('library_prepared').notNull().default(false),
    skillIds: jsonb('skill_ids').notNull().default([]).$type<string[]>(),
    skills: jsonb()
      .notNull()
      .default([])
      .$type<import('@workspace/contracts/skills').SkillSnapshot[]>(),
    kind: text().notNull().default('input'),
    continuationOf: uuid('continuation_of').unique(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    position: bigserial({ mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('requests_idempotent').on(t.sessionId, t.requestId),
    index('requests_queue').on(t.sessionId, t.status, t.position),
    foreignKey({ columns: [t.continuationOf], foreignColumns: [t.id] }),
  ],
);
export const tools = app.table(
  'tools',
  {
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id),
    callId: text('call_id').notNull(),
    taskId: bigint('task_id', { mode: 'number' }).notNull(),
    name: text().notNull(),
    arguments: jsonb().notNull(),
    status: text().notNull(),
    output: text().notNull().default(''),
    result: jsonb(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.callId] })],
);
export const events = app.table(
  'events',
  {
    id: bigserial({ mode: 'bigint' }).primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id),
    type: text().notNull(),
    data: jsonb().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('events_replay').on(t.sessionId, t.id)],
);
export const stores = agent.table('stores', {
  id: uuid().primaryKey(),
  nextId: bigint('next_id', { mode: 'number' }).notNull().default(2),
  version: integer().notNull().default(1),
});
export const commits = agent.table(
  'commits',
  {
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id),
    seq: bigint({ mode: 'number' }).notNull(),
    writes: jsonb().notNull(),
  },
  (t) => [primaryKey({ columns: [t.storeId, t.seq] })],
);
