-- Persist send request keys so retries and rapid duplicate submits cannot dispatch twice.
CREATE TABLE IF NOT EXISTS public.email_send_requests (
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    idempotency_key TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'processing'
        CHECK (status IN ('processing', 'completed', 'failed')),
    response_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, idempotency_key)
);

ALTER TABLE public.email_send_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Project owners manage email send request keys" ON public.email_send_requests
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_id AND (
                p.is_demo = TRUE
                OR (auth.uid() IS NOT NULL AND p.user_id IN (
                    SELECT id FROM public.users WHERE auth_user_id = auth.uid()
                ))
                OR p.owner_session_id = current_setting('request.headers', true)::json->>'x-session-id'
            )
        )
    );
