import { db } from './db';

const slugify = (text) => String(text ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .slice(0, 60);

const ENROLL_ERRORS = {
  COURSE_NOT_FOUND: 'Este curso ya no está disponible.',
  COURSE_FULL: 'Este curso ya no tiene cupos disponibles.',
  ALREADY_ENROLLED: 'Ya hay una inscripción con este correo en este curso.',
  INVALID_NAME: 'Escribe tu nombre completo (mínimo 3 caracteres).',
  INVALID_EMAIL: 'Escribe un correo válido.',
  INVALID_PHONE: 'El teléfono es demasiado largo.',
};

export const enrollErrorMessage = (error) => {
  const code = Object.keys(ENROLL_ERRORS).find((k) => error?.message?.includes(k));
  return code ? ENROLL_ERRORS[code] : 'No pudimos registrar tu inscripción. Intenta de nuevo.';
};

export const coursesApi = {
  // ── Público ──
  listPublic: () =>
    db.from('bapesu_courses')
      .select('id, slug, title, description, modality, duration, start_date, price, capacity')
      .eq('is_active', true)
      .order('start_date', { ascending: true }),

  seatsTaken: () => db.rpc('course_seats_taken'),

  enroll: ({ courseId, fullName, email, phone }) =>
    db.rpc('enroll_in_course', {
      p_course_id: courseId,
      p_full_name: fullName,
      p_email: email,
      p_phone: phone || null,
    }),

  // ── Panel (empresa dueña) ──
  listForCompany: (companyId) =>
    db.from('bapesu_courses')
      .select('*')
      .eq('company_id', companyId)
      .order('start_date', { ascending: true }),

  setActive: (id, isActive) =>
    db.from('bapesu_courses').update({ is_active: isActive }).eq('id', id),

  // El slug debe ser único por empresa: si ya existe se le agrega un sufijo.
  createCourse: async (companyId, values) => {
    const base = slugify(values.title) || 'curso';
    let result = await db.from('bapesu_courses')
      .insert({ ...values, company_id: companyId, slug: base })
      .select().single();
    if (result.error?.code === '23505') {
      result = await db.from('bapesu_courses')
        .insert({ ...values, company_id: companyId, slug: `${base}-${Date.now().toString(36)}` })
        .select().single();
    }
    return result;
  },

  updateCourse: (id, values) =>
    db.from('bapesu_courses').update(values).eq('id', id).select().single(),

  deleteCourse: (id) =>
    db.from('bapesu_courses').delete().eq('id', id),

  listEnrollments: (companyId) =>
    db.from('bapesu_course_enrollments')
      .select('id, course_id, full_name, email, phone, status, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),

  setEnrollmentStatus: (id, status) =>
    db.from('bapesu_course_enrollments').update({ status }).eq('id', id),

  deleteEnrollment: (id) =>
    db.from('bapesu_course_enrollments').delete().eq('id', id),
};
