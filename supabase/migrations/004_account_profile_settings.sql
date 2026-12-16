-- Account profile fields and verification state for secure settings updates.
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS username TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS pending_email TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS email_change_code_hash TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS email_change_expires_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower_unique
    ON public.users (lower(username))
    WHERE username <> '';
