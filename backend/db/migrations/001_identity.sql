BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS companies (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name VARCHAR(120) NOT NULL,
 technology_stack TEXT[] NOT NULL DEFAULT '{}',
 operating_systems TEXT[] NOT NULL DEFAULT '{}',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name VARCHAR(100) NOT NULL,
 email VARCHAR(254) NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS memberships (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 role VARCHAR(32) NOT NULL CHECK(role IN ('ADMIN','TESTER','ANALYZER','EVIDENCE_VERIFIER')),
 status VARCHAR(16) NOT NULL CHECK(status IN ('INVITED','ACTIVE','DISABLED')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(company_id,user_id)
);
CREATE INDEX IF NOT EXISTS memberships_user_active_idx ON memberships(user_id,status);
CREATE TABLE IF NOT EXISTS user_sessions (
 sid VARCHAR NOT NULL COLLATE "default",
 sess JSON NOT NULL,
 expire TIMESTAMP(6) NOT NULL,
 CONSTRAINT user_sessions_pkey PRIMARY KEY(sid)
);
CREATE INDEX IF NOT EXISTS user_sessions_expire_idx ON user_sessions(expire);
COMMIT;
