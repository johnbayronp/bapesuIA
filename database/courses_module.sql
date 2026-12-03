-- =====================================================================
-- Módulo de Cursos (bapesuia.com/cursos + panel /dashboard/courses)
--
-- Solo aplica a UNA empresa: la que tiene NIT 1102874619 en
-- bapesu_companies (se acepta con o sin dígito de verificación,
-- p. ej. "1102874619" o "1102874619-5").
--
-- Ejecutar en el SQL Editor de Supabase después de schema.sql.
-- Es idempotente: se puede volver a ejecutar sin duplicar datos.
-- =====================================================================

-- ── Empresa dueña de los cursos ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.courses_company_id()
RETURNS UUID LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
    SELECT id FROM public.bapesu_companies
    WHERE regexp_replace(split_part(COALESCE(nit, ''), '-', 1), '\D', '', 'g') = '1102874619'
    ORDER BY created_at
    LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.courses_company_id() TO anon, authenticated;

-- ── Cursos ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.bapesu_courses (
    id           UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    company_id   UUID        NOT NULL REFERENCES public.bapesu_companies(id) ON DELETE CASCADE,
    slug         TEXT        NOT NULL,
    title        TEXT        NOT NULL,
    description  TEXT,
    modality     TEXT        DEFAULT 'Virtual',
    duration     TEXT,
    start_date   DATE,
    price        NUMERIC(12,2) NOT NULL DEFAULT 0,
    capacity     INTEGER     CHECK (capacity IS NULL OR capacity > 0),
    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    updated_at   TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (company_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_courses_company ON public.bapesu_courses(company_id);

DROP TRIGGER IF EXISTS trg_bapesu_courses_updated_at ON public.bapesu_courses;
CREATE TRIGGER trg_bapesu_courses_updated_at
    BEFORE UPDATE ON public.bapesu_courses
    FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ── Inscripciones ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.bapesu_course_enrollments (
    id           UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
    course_id    UUID        NOT NULL REFERENCES public.bapesu_courses(id) ON DELETE CASCADE,
    company_id   UUID        NOT NULL REFERENCES public.bapesu_companies(id) ON DELETE CASCADE,
    full_name    TEXT        NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 3 AND 120),
    email        TEXT        NOT NULL CHECK (char_length(email) <= 160),
    phone        TEXT        CHECK (phone IS NULL OR char_length(phone) <= 30),
    status       TEXT        NOT NULL DEFAULT 'pendiente'
                 CHECK (status IN ('pendiente', 'confirmada', 'cancelada')),
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_course_enrollment_email
    ON public.bapesu_course_enrollments(course_id, lower(email));
CREATE INDEX IF NOT EXISTS idx_course_enrollments_company
    ON public.bapesu_course_enrollments(company_id, created_at DESC);

-- ── RLS ──────────────────────────────────────────────────────────────
ALTER TABLE public.bapesu_courses            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bapesu_course_enrollments ENABLE ROW LEVEL SECURITY;

-- Cualquier visitante ve los cursos activos de la empresa de cursos.
DROP POLICY IF EXISTS "courses_public_read" ON public.bapesu_courses;
CREATE POLICY "courses_public_read" ON public.bapesu_courses
    FOR SELECT TO anon, authenticated
    USING (is_active AND company_id = public.courses_company_id());

-- Los usuarios de esa empresa administran sus cursos.
DROP POLICY IF EXISTS "courses_company_all" ON public.bapesu_courses;
CREATE POLICY "courses_company_all" ON public.bapesu_courses
    FOR ALL TO authenticated
    USING (company_id = public.current_user_company_id()
           AND company_id = public.courses_company_id())
    WITH CHECK (company_id = public.current_user_company_id()
                AND company_id = public.courses_company_id());

-- Las inscripciones solo las ve/gestiona la empresa. El público inscribe
-- a través de la función enroll_in_course (abajo), no con INSERT directo.
DROP POLICY IF EXISTS "course_enrollments_company_all" ON public.bapesu_course_enrollments;
CREATE POLICY "course_enrollments_company_all" ON public.bapesu_course_enrollments
    FOR ALL TO authenticated
    USING (company_id = public.current_user_company_id()
           AND company_id = public.courses_company_id())
    WITH CHECK (company_id = public.current_user_company_id()
                AND company_id = public.courses_company_id());

GRANT SELECT ON public.bapesu_courses TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bapesu_courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bapesu_course_enrollments TO authenticated;

-- ── Inscripción pública ──────────────────────────────────────────────
-- Valida el curso, los datos y el cupo; devuelve los cupos restantes.
CREATE OR REPLACE FUNCTION public.enroll_in_course(
    p_course_id UUID,
    p_full_name TEXT,
    p_email     TEXT,
    p_phone     TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_course public.bapesu_courses%ROWTYPE;
    v_name   TEXT := btrim(regexp_replace(COALESCE(p_full_name, ''), '\s+', ' ', 'g'));
    v_email  TEXT := lower(btrim(COALESCE(p_email, '')));
    v_phone  TEXT := NULLIF(btrim(COALESCE(p_phone, '')), '');
    v_taken  INTEGER;
BEGIN
    SELECT * INTO v_course FROM public.bapesu_courses
    WHERE id = p_course_id AND is_active AND company_id = public.courses_company_id()
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'COURSE_NOT_FOUND';
    END IF;

    IF char_length(v_name) < 3 OR char_length(v_name) > 120 THEN
        RAISE EXCEPTION 'INVALID_NAME';
    END IF;
    IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR char_length(v_email) > 160 THEN
        RAISE EXCEPTION 'INVALID_EMAIL';
    END IF;
    IF v_phone IS NOT NULL AND char_length(v_phone) > 30 THEN
        RAISE EXCEPTION 'INVALID_PHONE';
    END IF;

    SELECT count(*) INTO v_taken FROM public.bapesu_course_enrollments
    WHERE course_id = v_course.id AND status <> 'cancelada';
    IF v_course.capacity IS NOT NULL AND v_taken >= v_course.capacity THEN
        RAISE EXCEPTION 'COURSE_FULL';
    END IF;

    BEGIN
        INSERT INTO public.bapesu_course_enrollments (course_id, company_id, full_name, email, phone)
        VALUES (v_course.id, v_course.company_id, v_name, v_email, v_phone);
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'ALREADY_ENROLLED';
    END;

    RETURN jsonb_build_object(
        'ok', true,
        'seats_left', CASE WHEN v_course.capacity IS NULL THEN NULL
                           ELSE v_course.capacity - v_taken - 1 END
    );
END;
$$;
REVOKE ALL ON FUNCTION public.enroll_in_course(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enroll_in_course(UUID, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Cupos ocupados por curso (para mostrar disponibilidad en la página pública).
CREATE OR REPLACE FUNCTION public.course_seats_taken()
RETURNS TABLE (course_id UUID, taken INTEGER)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
    SELECT e.course_id, count(*)::int
    FROM public.bapesu_course_enrollments e
    JOIN public.bapesu_courses c ON c.id = e.course_id
    WHERE c.is_active AND c.company_id = public.courses_company_id()
      AND e.status <> 'cancelada'
    GROUP BY e.course_id
$$;
GRANT EXECUTE ON FUNCTION public.course_seats_taken() TO anon, authenticated;

-- ── Los dos cursos iniciales ─────────────────────────────────────────
INSERT INTO public.bapesu_courses
    (company_id, slug, title, description, modality, duration, start_date, price, capacity)
SELECT public.courses_company_id(), v.slug, v.title, v.description, v.modality, v.duration,
       v.start_date, v.price, v.capacity
FROM (VALUES
    ('impresion-3d-desde-cero',
     'Impresión 3D desde cero',
     'Aprende a calibrar tu impresora, elegir el filamento correcto, laminar en Cura/Orca y sacar piezas limpias a la primera. Incluye prácticas guiadas y solución de fallas comunes.',
     'Presencial', '4 sesiones · 8 horas', DATE '2027-01-16', 180000::numeric, 15),
    ('ia-para-tu-negocio',
     'Inteligencia Artificial para tu negocio',
     'Usa herramientas de IA para crear contenido, responder clientes, cotizar y organizar tu negocio. Sales con flujos de trabajo listos para aplicar desde el primer día.',
     'Virtual', '3 sesiones · 6 horas', DATE '2027-01-23', 150000::numeric, 30)
) AS v(slug, title, description, modality, duration, start_date, price, capacity)
WHERE public.courses_company_id() IS NOT NULL
ON CONFLICT (company_id, slug) DO NOTHING;

-- Verificación: debe devolver la empresa y los 2 cursos.
-- SELECT public.courses_company_id();
-- SELECT title, start_date, price, capacity FROM public.bapesu_courses;
