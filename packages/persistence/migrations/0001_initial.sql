CREATE SCHEMA IF NOT EXISTS app;
CREATE SCHEMA IF NOT EXISTS agent;
CREATE TABLE app.users (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  library_revision bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.projects (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES app.users(id),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleting')),
  revision bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_owner ON app.projects(owner_id);
CREATE TABLE app.sessions (
  id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES app.users(id), title text NOT NULL,
  status text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','provisioning','running','paused','interrupted','error','deleting')),
  sandbox_name text NOT NULL UNIQUE, sandbox_id text,
  project_id uuid REFERENCES app.projects(id), library_state jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_owner_updated ON app.sessions(owner_id, updated_at DESC);
CREATE INDEX sessions_project ON app.sessions(project_id);
CREATE TABLE app.requests (
  id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES app.sessions(id), request_id uuid NOT NULL,
  text text NOT NULL, status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed','interrupted','cancelled')),
  submission_id bigint, kind text NOT NULL DEFAULT 'input' CHECK(kind IN ('input','continue')),
  continuation_of uuid UNIQUE REFERENCES app.requests(id), finished_at timestamptz,
  library_prepared boolean NOT NULL DEFAULT false,
  skill_ids jsonb NOT NULL DEFAULT '[]', skills jsonb NOT NULL DEFAULT '[]',
  position bigserial NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(session_id, request_id)
);
CREATE INDEX requests_queue ON app.requests(session_id, status, position);
CREATE TABLE app.tools (
  session_id uuid NOT NULL REFERENCES app.sessions(id), call_id text NOT NULL, task_id bigint NOT NULL,
  name text NOT NULL, arguments jsonb NOT NULL, status text NOT NULL CHECK(status IN ('running','completed','interrupted','retry','accepted')),
  output text NOT NULL DEFAULT '', result jsonb, PRIMARY KEY(session_id, call_id)
);
CREATE TABLE app.events (id bigserial PRIMARY KEY, session_id uuid NOT NULL REFERENCES app.sessions(id), type text NOT NULL, data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX events_replay ON app.events(session_id, id);
CREATE TABLE agent.stores (id uuid PRIMARY KEY, next_id bigint NOT NULL DEFAULT 2, version integer NOT NULL DEFAULT 1);
CREATE TABLE agent.commits (store_id uuid NOT NULL REFERENCES agent.stores(id), seq bigint NOT NULL, writes jsonb NOT NULL, PRIMARY KEY(store_id, seq));
CREATE TABLE app.file_objects (
  key text PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES app.users(id)
);
CREATE TABLE app.library_files (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES app.users(id),
  project_id uuid REFERENCES app.projects(id),
  name text NOT NULL,
  object_key text NOT NULL UNIQUE REFERENCES app.file_objects(key),
  size bigint NOT NULL CHECK (size >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (owner_id, project_id, name)
);
CREATE TABLE app.artifacts (
  session_id uuid NOT NULL REFERENCES app.sessions(id),
  path text NOT NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, path)
);
CREATE TABLE app.workspaces (
  id uuid PRIMARY KEY,
  name text NOT NULL
);
CREATE TABLE app.workspace_members (
  workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  user_id uuid NOT NULL REFERENCES app.users(id),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE TABLE app.skills (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES app.workspaces(id),
  author_id uuid NOT NULL REFERENCES app.users(id),
  visibility text NOT NULL CHECK (visibility IN ('personal', 'workspace')),
  name text NOT NULL,
  description text NOT NULL,
  files jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  source_skill_id uuid,
  registration_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, author_id) REFERENCES app.workspace_members(workspace_id, user_id),
  UNIQUE (workspace_id, author_id, registration_key)
);
CREATE UNIQUE INDEX skills_personal_name ON app.skills(workspace_id, author_id, name) WHERE visibility='personal';
CREATE UNIQUE INDEX skills_workspace_name ON app.skills(workspace_id, name) WHERE visibility='workspace';
CREATE INDEX skills_visible ON app.skills(workspace_id, visibility, author_id);
