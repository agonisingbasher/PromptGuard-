ALTER TABLE analyses
  ADD COLUMN IF NOT EXISTS mode VARCHAR(24) NOT NULL DEFAULT 'deterministic'
    CHECK (mode IN ('deterministic', 'server-ai', 'byok')),
  ADD COLUMN IF NOT EXISTS ai_status VARCHAR(32) NOT NULL DEFAULT 'not_requested'
    CHECK (ai_status IN ('not_requested', 'completed', 'fallback', 'cached')),
  ADD COLUMN IF NOT EXISTS fallback_reason VARCHAR(64),
  ADD COLUMN IF NOT EXISTS ai_provider VARCHAR(32),
  ADD COLUMN IF NOT EXISTS ai_model VARCHAR(80),
  ADD COLUMN IF NOT EXISTS prompt_version VARCHAR(32);

ALTER TABLE findings
  ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'deterministic'
    CHECK (source IN ('deterministic', 'ai', 'merged'));

CREATE INDEX IF NOT EXISTS idx_analyses_mode_created ON analyses (mode, created_at DESC);
