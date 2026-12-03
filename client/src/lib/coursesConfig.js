// Empresa que ofrece los cursos de /cursos y ve el módulo "Cursos" del panel.
// Debe coincidir con public.courses_company_id() en database/courses_module.sql.
export const COURSES_COMPANY_NIT = '1102874619';

// Acepta el NIT con o sin dígito de verificación ("1102874619-5").
const normalizeNit = (nit) => String(nit ?? '').split('-')[0].replace(/\D/g, '');

export const isCoursesCompany = (company) => normalizeNit(company?.nit) === COURSES_COMPANY_NIT;
