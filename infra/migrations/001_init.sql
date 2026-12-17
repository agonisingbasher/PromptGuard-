CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_hash CHAR(64) NOT NULL,
  input_type VARCHAR(20) NOT NULL CHECK (input_type IN ('code', 'sql', 'dockerfile', 'prompt')),
  language VARCHAR(40) NOT NULL DEFAULT 'plain',
  content_preview TEXT NOT NULL,
  content_length INTEGER NOT NULL CHECK (content_length >= 0),
  token_estimate INTEGER NOT NULL CHECK (token_estimate >= 0),
  token_heuristic VARCHAR(120) NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
  critical_count INTEGER NOT NULL DEFAULT 0 CHECK (critical_count >= 0),
  high_count INTEGER NOT NULL DEFAULT 0 CHECK (high_count >= 0),
  medium_count INTEGER NOT NULL DEFAULT 0 CHECK (medium_count >= 0),
  low_count INTEGER NOT NULL DEFAULT 0 CHECK (low_count >= 0),
  info_count INTEGER NOT NULL DEFAULT 0 CHECK (info_count >= 0),
  engine_version VARCHAR(32) NOT NULL,
  cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  rule_id VARCHAR(64) NOT NULL,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('security', 'performance', 'maintainability', 'reliability', 'prompt-hygiene')),
  severity VARCHAR(16) NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  line INTEGER CHECK (line IS NULL OR line >= 1),
  col INTEGER CHECK (col IS NULL OR col >= 1),
  evidence TEXT NOT NULL,
  explanation TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  suggested_diff TEXT,
  no_diff_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_cache (
  content_hash CHAR(64) PRIMARY KEY,
  analysis_id UUID NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  engine_version VARCHAR(32) NOT NULL,
  input_type VARCHAR(20) NOT NULL CHECK (input_type IN ('code', 'sql', 'dockerfile', 'prompt')),
  hit_count INTEGER NOT NULL DEFAULT 0 CHECK (hit_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_input_type_created ON analyses (input_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_content_hash ON analyses (content_hash);
CREATE INDEX IF NOT EXISTS idx_findings_analysis_id ON findings (analysis_id);
CREATE INDEX IF NOT EXISTS idx_findings_severity ON findings (severity);
CREATE INDEX IF NOT EXISTS idx_analysis_cache_engine_version ON analysis_cache (engine_version);
