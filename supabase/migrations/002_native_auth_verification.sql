-- ============================================================================
-- BriefReady X - Native Auth & 6-Digit Email Verification Support
-- ============================================================================
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS password_hash TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS verification_code_hash TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS verification_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reset_code_hash TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS reset_expires_at TIMESTAMPTZ;
