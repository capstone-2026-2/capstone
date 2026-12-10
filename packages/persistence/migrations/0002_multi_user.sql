ALTER TABLE app.users ADD COLUMN email text UNIQUE,
  ADD COLUMN password_hash text,
  ADD COLUMN role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  ADD COLUMN disabled boolean NOT NULL DEFAULT false;
CREATE TABLE app.auth_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX auth_sessions_expiry ON app.auth_sessions(expires_at);
CREATE TABLE app.invitations (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  created_by uuid NOT NULL REFERENCES app.users(id),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE TABLE app.project_members (
  project_id uuid NOT NULL REFERENCES app.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,user_id)
);
CREATE INDEX project_members_user ON app.project_members(user_id);
CREATE TABLE app.audit_log (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES app.users(id),
  action text NOT NULL,
  outcome text NOT NULL CHECK(outcome IN ('ok','denied','error')),
  resource text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_recent ON app.audit_log(created_at DESC);
