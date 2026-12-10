-- ============================================================================
-- BriefReady X - Supabase PostgreSQL Initial Schema Migration
-- ============================================================================
-- Run this migration in Supabase SQL Editor or via Supabase CLI.
-- Supports both authenticated Supabase Auth users and anonymous demo/trial
-- sessions isolated by `owner_session_id`.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users profile table (mirrors auth.users when Supabase Auth is enabled)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID UNIQUE,
    email TEXT UNIQUE,
    full_name TEXT,
    avatar_url TEXT,
    role TEXT DEFAULT 'member',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Projects
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    owner_session_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Web Application',
    summary TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft',
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    completeness_score INTEGER NOT NULL DEFAULT 0 CHECK (completeness_score >= 0 AND completeness_score <= 100),
    completeness_explanation TEXT DEFAULT '',
    completeness_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
    brief_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_owner_session ON public.projects(owner_session_id);
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON public.projects(updated_at DESC);

-- 3. Original Project Requests & Uploaded Document Metadata
CREATE TABLE IF NOT EXISTS public.project_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    raw_text TEXT NOT NULL,
    additional_context TEXT DEFAULT '',
    analysis_depth TEXT NOT NULL DEFAULT 'standard',
    source_type TEXT NOT NULL DEFAULT 'text',
    original_filename TEXT,
    file_size_bytes INTEGER,
    storage_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_requests_project_id ON public.project_requests(project_id);

-- 4. Analyses
CREATE TABLE IF NOT EXISTS public.analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    request_id UUID REFERENCES public.project_requests(id) ON DELETE SET NULL,
    model_used TEXT NOT NULL DEFAULT 'gemini-3.5-flash-lite',
    status TEXT NOT NULL DEFAULT 'completed',
    stage_timings JSONB NOT NULL DEFAULT '{}'::jsonb,
    raw_validated_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analyses_project_id ON public.analyses(project_id);

-- 5. Requirements
CREATE TABLE IF NOT EXISTS public.requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    analysis_id UUID REFERENCES public.analyses(id) ON DELETE SET NULL,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    requirement_type TEXT NOT NULL DEFAULT 'functional',
    classification TEXT NOT NULL CHECK (classification IN ('confirmed', 'unclear', 'missing', 'contradictory')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
    confidence DOUBLE PRECISION NOT NULL DEFAULT 0.75 CHECK (confidence >= 0 AND confidence <= 1),
    reasoning TEXT NOT NULL DEFAULT '',
    clarification TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'needs_review', 'archived')),
    related_requirement_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
    conflict_pair_quote TEXT,
    evidence_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requirements_project_id ON public.requirements(project_id);
CREATE INDEX IF NOT EXISTS idx_requirements_classification ON public.requirements(project_id, classification);

-- 6. Requirement Evidence (Source Quotations & Positions)
CREATE TABLE IF NOT EXISTS public.requirement_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requirement_id UUID NOT NULL REFERENCES public.requirements(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    quote TEXT NOT NULL,
    start_offset INTEGER,
    end_offset INTEGER,
    verified_in_source BOOLEAN NOT NULL DEFAULT FALSE,
    verification_note TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requirement_evidence_req_id ON public.requirement_evidence(requirement_id);
CREATE INDEX IF NOT EXISTS idx_requirement_evidence_project_id ON public.requirement_evidence(project_id);

-- 7. Deliverables
CREATE TABLE IF NOT EXISTS public.deliverables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Frontend',
    source_origin TEXT NOT NULL DEFAULT 'ai_suggested' CHECK (source_origin IN ('explicitly_requested', 'ai_suggested', 'user_added')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    related_requirement_code TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deliverables_project_id ON public.deliverables(project_id);

-- 8. Client Questions
CREATE TABLE IF NOT EXISTS public.client_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    related_requirement_code TEXT,
    priority TEXT NOT NULL DEFAULT 'high' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
    expected_response_type TEXT NOT NULL DEFAULT 'decision',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'answered', 'dismissed')),
    client_answer TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_questions_project_id ON public.client_questions(project_id);

-- 9. Risks (Scope Creep & Project Risks)
CREATE TABLE IF NOT EXISTS public.risks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'scope_expansion',
    severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('critical', 'high', 'medium', 'low')),
    reason TEXT NOT NULL DEFAULT '',
    potential_impact TEXT NOT NULL DEFAULT '',
    recommended_action TEXT NOT NULL DEFAULT '',
    related_requirement_code TEXT,
    is_source_supported BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'mitigated', 'accepted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_risks_project_id ON public.risks(project_id);

-- 10. Dependencies
CREATE TABLE IF NOT EXISTS public.dependencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    source_node TEXT NOT NULL,
    target_node TEXT NOT NULL,
    dependency_type TEXT NOT NULL DEFAULT 'technical' CHECK (dependency_type IN ('functional', 'technical', 'integration', 'blocker')),
    origin TEXT NOT NULL DEFAULT 'ai_inferred' CHECK (origin IN ('explicit', 'ai_inferred')),
    explanation TEXT NOT NULL DEFAULT '',
    is_blocker BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dependencies_project_id ON public.dependencies(project_id);

-- 11. Brief Versions
CREATE TABLE IF NOT EXISTS public.brief_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    brief_snapshot JSONB NOT NULL,
    requirements_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    change_summary TEXT NOT NULL DEFAULT 'Initial analysis version',
    created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (project_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_brief_versions_project_id ON public.brief_versions(project_id, version_number DESC);

-- 12. Chat Conversations
CREATE TABLE IF NOT EXISTS public.chat_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    owner_session_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT 'Project Assistant Session',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_project ON public.chat_conversations(project_id);

-- 13. Chat Messages
CREATE TABLE IF NOT EXISTS public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    proposed_action JSONB,
    action_applied BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON public.chat_messages(conversation_id, created_at ASC);

-- 14. Project Activity (Audit & Notifications)
CREATE TABLE IF NOT EXISTS public.project_activity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    owner_session_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    title TEXT NOT NULL,
    detail TEXT DEFAULT '',
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'success', 'warning', 'error')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_activity_session ON public.project_activity(owner_session_id, created_at DESC);

-- Automatic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'users', 'projects', 'analyses', 'requirements',
        'deliverables', 'client_questions', 'risks', 'chat_conversations'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
            tbl, tbl
        );
    END LOOP;
END $$;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirement_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_activity ENABLE ROW LEVEL SECURITY;

-- Users can manage their own profile
CREATE POLICY "Users manage own profile" ON public.users
    FOR ALL USING (auth.uid() = auth_user_id);

-- Projects owned by authenticated user or matching anonymous session header
CREATE POLICY "Projects owner access" ON public.projects
    FOR ALL USING (
        is_demo = TRUE
        OR (auth.uid() IS NOT NULL AND user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()))
        OR owner_session_id = current_setting('request.headers', true)::json->>'x-session-id'
    );

-- Child tables inherit access through parent project
CREATE POLICY "Project requests access" ON public.project_requests
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Analyses access" ON public.analyses
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Requirements access" ON public.requirements
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Evidence access" ON public.requirement_evidence
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Deliverables access" ON public.deliverables
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Questions access" ON public.client_questions
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Risks access" ON public.risks
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Dependencies access" ON public.dependencies
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Versions access" ON public.brief_versions
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Chat conversations access" ON public.chat_conversations
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Chat messages access" ON public.chat_messages
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
CREATE POLICY "Activity access" ON public.project_activity
    FOR ALL USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id));
