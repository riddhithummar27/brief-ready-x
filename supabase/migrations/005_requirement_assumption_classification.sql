-- The analyzer stores unsupported implementation choices as `assumption`.
-- Keep the production constraint aligned with the application enum.
ALTER TABLE public.requirements
    DROP CONSTRAINT IF EXISTS requirements_classification_check;

ALTER TABLE public.requirements
    ADD CONSTRAINT requirements_classification_check
    CHECK (classification IN ('confirmed', 'unclear', 'missing', 'assumption', 'contradictory'));
