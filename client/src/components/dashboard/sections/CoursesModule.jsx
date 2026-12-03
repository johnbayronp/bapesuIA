import { useCallback, useEffect, useMemo, useState } from 'react';
import { coursesApi } from '../../../api';
import { useCompany } from '../../../context/CompanyContext';
import CourseFormDialog from './CourseFormDialog';

const STATUS = {
  pendiente:  { label: 'Pendiente',  cls: 'bg-amber-50 text-amber-700' },
  confirmada: { label: 'Confirmada', cls: 'bg-emerald-50 text-emerald-700' },
  cancelada:  { label: 'Cancelada',  cls: 'bg-gray-100 text-gray-500' },
};

const formatDate = (value) => (value
  ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value))
  : '—');
const formatDateTime = (value) => new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota',
}).format(new Date(value));
const formatMoney = (value) => Number(value || 0).toLocaleString('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 0,
});

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function CoursesModule() {
  const { company } = useCompany();
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [search, setSearch] = useState('');
  // null = cerrado, {} = nuevo curso, curso = editar
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    if (!company?.id) return;
    setLoading(true);
    setError('');
    const [c, e] = await Promise.all([
      coursesApi.listForCompany(company.id),
      coursesApi.listEnrollments(company.id),
    ]);
    if (c.error || e.error) setError((c.error || e.error).message);
    setCourses(c.data ?? []);
    setEnrollments(e.data ?? []);
    setLoading(false);
  }, [company?.id]);

  useEffect(() => { load(); }, [load]);

  const courseById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const activeCount = (courseId) =>
    enrollments.filter((e) => e.course_id === courseId && e.status !== 'cancelada').length;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrollments.filter((e) =>
      (courseFilter === 'all' || e.course_id === courseFilter) &&
      (!q || e.full_name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) || (e.phone ?? '').includes(q)));
  }, [enrollments, courseFilter, search]);

  const toggleCourse = async (course) => {
    const { error: err } = await coursesApi.setActive(course.id, !course.is_active);
    if (err) return setError(err.message);
    setCourses((list) => list.map((c) => (c.id === course.id ? { ...c, is_active: !c.is_active } : c)));
  };

  const byStartDate = (a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999');

  const saveCourse = async (values) => {
    const isEdit = Boolean(editing?.id);
    const result = isEdit
      ? await coursesApi.updateCourse(editing.id, values)
      : await coursesApi.createCourse(company.id, values);
    if (result.error) return result;
    setCourses((list) => (isEdit
      ? list.map((c) => (c.id === editing.id ? result.data : c))
      : [...list, result.data]).sort(byStartDate));
    setEditing(null);
    return result;
  };

  const removeCourse = async (course) => {
    const taken = enrollments.filter((e) => e.course_id === course.id).length;
    const warning = taken
      ? `¿Eliminar "${course.title}"? También se borrarán sus ${taken} inscripciones. Si solo quieres que no aparezca en la página, usa "Ocultar".`
      : `¿Eliminar "${course.title}"?`;
    if (!window.confirm(warning)) return;
    const { error: err } = await coursesApi.deleteCourse(course.id);
    if (err) return setError(err.message);
    setCourses((list) => list.filter((c) => c.id !== course.id));
    setEnrollments((list) => list.filter((e) => e.course_id !== course.id));
    if (courseFilter === course.id) setCourseFilter('all');
  };

  const changeStatus = async (enrollment, status) => {
    const { error: err } = await coursesApi.setEnrollmentStatus(enrollment.id, status);
    if (err) return setError(err.message);
    setEnrollments((list) => list.map((e) => (e.id === enrollment.id ? { ...e, status } : e)));
  };

  const remove = async (enrollment) => {
    if (!window.confirm(`¿Eliminar la inscripción de ${enrollment.full_name}?`)) return;
    const { error: err } = await coursesApi.deleteEnrollment(enrollment.id);
    if (err) return setError(err.message);
    setEnrollments((list) => list.filter((e) => e.id !== enrollment.id));
  };

  const exportCsv = () => {
    const rows = [
      ['Curso', 'Nombre', 'Correo', 'Teléfono', 'Estado', 'Fecha'],
      ...visible.map((e) => [courseById[e.course_id]?.title, e.full_name, e.email, e.phone, STATUS[e.status]?.label, formatDateTime(e.created_at)]),
    ];
    const blob = new Blob(['﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inscripciones-cursos.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Cursos</h1>
          <p className="text-sm text-gray-500">Cursos publicados en bapesuia.com/cursos y sus inscripciones.</p>
        </div>
        <div className="flex gap-2">
          <a href="/cursos" target="_blank" rel="noreferrer" className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50">Ver página pública</a>
          <button type="button" onClick={load} className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50">Actualizar</button>
          <button type="button" onClick={() => setEditing({})} className="px-3 py-2 rounded-lg bg-fuchsia-600 text-white text-sm font-semibold hover:bg-fuchsia-700">+ Nuevo curso</button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {/* Cursos */}
      <div className="grid gap-4 md:grid-cols-2">
        {loading && courses.length === 0 && <p className="text-sm text-gray-500">Cargando…</p>}
        {!loading && courses.length === 0 && (
          <p className="text-sm text-gray-500">Aún no hay cursos. Crea el primero con <strong>+ Nuevo curso</strong>.</p>
        )}
        {courses.map((c) => {
          const taken = activeCount(c.id);
          return (
            <div key={c.id} className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-gray-900">{c.title}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">{c.modality} · {c.duration || 'Duración por definir'} · Inicia {formatDate(c.start_date)}</p>
                </div>
                <span className={`text-[11px] font-semibold px-2 py-1 rounded-full ${c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                  {c.is_active ? 'Publicado' : 'Oculto'}
                </span>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className="text-2xl font-bold text-gray-900">{taken}{c.capacity ? <span className="text-sm font-medium text-gray-400"> / {c.capacity}</span> : null}</p>
                  <p className="text-xs text-gray-500">inscritos · {formatMoney(c.price)}</p>
                </div>
                <div className="flex items-center gap-3 text-xs font-medium">
                  <button type="button" onClick={() => setEditing(c)} className="text-fuchsia-600 hover:text-fuchsia-800">Editar</button>
                  <button type="button" onClick={() => toggleCourse(c)} className="text-gray-600 hover:text-gray-900">
                    {c.is_active ? 'Ocultar' : 'Publicar'}
                  </button>
                  <button type="button" onClick={() => removeCourse(c)} className="text-red-500 hover:text-red-700">Eliminar</button>
                </div>
              </div>
              {c.description && <p className="mt-3 text-xs text-gray-500 line-clamp-2">{c.description}</p>}
            </div>
          );
        })}
      </div>

      {/* Inscripciones */}
      <div className="rounded-2xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-4">
          <h2 className="font-semibold text-gray-900 mr-auto">Inscripciones ({visible.length})</h2>
          <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
            <option value="all">Todos los cursos</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nombre, correo o teléfono" className="rounded-lg border border-gray-200 px-3 py-2 text-sm w-64" />
          <button type="button" onClick={exportCsv} disabled={visible.length === 0} className="px-3 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium disabled:opacity-40">Exportar CSV</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Curso</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visible.map((e) => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{e.full_name}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{e.email}</div>
                    {e.phone && <div className="text-xs text-gray-400">{e.phone}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{courseById[e.course_id]?.title ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{formatDateTime(e.created_at)}</td>
                  <td className="px-4 py-3">
                    <select
                      value={e.status}
                      onChange={(ev) => changeStatus(e, ev.target.value)}
                      className={`rounded-full px-2 py-1 text-xs font-semibold border-0 ${STATUS[e.status]?.cls}`}
                    >
                      {Object.entries(STATUS).map(([value, s]) => <option key={value} value={value}>{s.label}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => remove(e)} className="text-xs text-red-500 hover:text-red-700">Eliminar</button>
                  </td>
                </tr>
              ))}
              {!loading && visible.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-400">Aún no hay inscripciones.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <CourseFormDialog
          course={editing.id ? editing : null}
          enrolledCount={editing.id ? activeCount(editing.id) : 0}
          onSave={saveCourse}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
