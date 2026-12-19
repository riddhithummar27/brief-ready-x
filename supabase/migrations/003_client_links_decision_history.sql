-- Expiring client links and an auditable history of decisions received from clients.
CREATE TABLE IF NOT EXISTS public.client_share_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    owner_session_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_client_share_links_project
    ON public.client_share_links(project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.project_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    decision_type TEXT NOT NULL,
    subject TEXT NOT NULL,
    decision_text TEXT NOT NULL,
    actor_name TEXT NOT NULL DEFAULT '',
    actor_email TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_decisions_project
    ON public.project_decisions(project_id, created_at DESC);

ALTER TABLE public.client_share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_decisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Project owners manage client share links" ON public.client_share_links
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

CREATE POLICY "Project owners read decision history" ON public.project_decisions
    FOR SELECT USING (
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

-- Inserts and updates are performed by the trusted backend service role after
-- validating the project's owner or its signed client share link.
