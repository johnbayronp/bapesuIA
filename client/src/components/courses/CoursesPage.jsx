import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarBlank, Clock, MapPin, Users, X, CheckCircle, GraduationCap } from '@phosphor-icons/react';
import { coursesApi, enrollErrorMessage } from '../../api/courses';
import useSeo from '../../hooks/useSeo';
import { EASE_CLASS, FOCUS, PRIMARY_BTN, GHOST_BTN, formatCOP } from '../store/storeUi';

const formatDate = (value) => (value
  ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value))
  : 'Fecha por confirmar');

const INPUT = `w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 placeholder:text-gray-400 dark:border-white/15 dark:bg-[#111] dark:text-white ${FOCUS}`;

function useCourses() {
  return useQuery({
    queryKey: ['public-courses'],
    queryFn: async () => {
      const [{ data: courses, error }, { data: seats }] = await Promise.all([
        coursesApi.listPublic(),
        coursesApi.seatsTaken(),
      ]);
      if (error) throw error;
      const taken = Object.fromEntries((seats ?? []).map((s) => [s.course_id, s.taken]));
      return (courses ?? []).map((c) => ({
        ...c,
        seatsLeft: c.capacity == null ? null : Math.max(c.capacity - (taken[c.id] ?? 0), 0),
      }));
    },
  });
}

function EnrollDialog({ course, onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const firstInput = useRef(null);

  useEffect(() => {
    firstInput.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.fullName.trim().length < 3) {
      setError('Escribe tu nombre completo (mínimo 3 caracteres).');
      return;
    }
    setSending(true);
    setError('');
    const { error: rpcError } = await coursesApi.enroll({ courseId: course.id, ...form });
    setSending(false);
    if (rpcError) {
      setError(enrollErrorMessage(rpcError));
      return;
    }
    setDone(true);
    queryClient.invalidateQueries({ queryKey: ['public-courses'] });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="enroll-title">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#181818]">
        <button type="button" onClick={onClose} aria-label="Cerrar" className={`absolute right-4 top-4 rounded-lg p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 ${FOCUS}`}>
          <X size={20} />
        </button>

        {done ? (
          <div className="py-4 text-center">
            <CheckCircle size={48} weight="fill" className="mx-auto text-emerald-500" />
            <h2 id="enroll-title" className="mt-3 text-xl font-bold text-gray-900 dark:text-white">¡Inscripción registrada!</h2>
            <p className="mt-2 text-gray-600 dark:text-gray-400">
              {form.fullName.trim()}, quedaste inscrito en <strong>{course.title}</strong>. Te contactaremos para confirmar tu cupo.
            </p>
            <button type="button" onClick={onClose} className={`${PRIMARY_BTN} mt-6`}>Listo</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">Inscripción</p>
            <h2 id="enroll-title" className="mt-1 pr-8 text-xl font-bold text-gray-900 dark:text-white">{course.title}</h2>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Nombre completo *</span>
                <input ref={firstInput} required maxLength={120} autoComplete="name" value={form.fullName} onChange={update('fullName')} className={INPUT} placeholder="Ej. María Gómez" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Correo *</span>
                <input required type="email" maxLength={160} autoComplete="email" value={form.email} onChange={update('email')} className={INPUT} placeholder="tucorreo@ejemplo.com" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Teléfono / WhatsApp</span>
                <input type="tel" maxLength={30} autoComplete="tel" value={form.phone} onChange={update('phone')} className={INPUT} placeholder="300 000 0000" />
              </label>
            </div>

            {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={onClose} className={GHOST_BTN}>Cancelar</button>
              <button type="submit" disabled={sending} className={PRIMARY_BTN}>
                {sending ? 'Enviando…' : 'Inscribirme'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function CourseCard({ course, onEnroll }) {
  const full = course.seatsLeft === 0;
  return (
    <li className={`flex flex-col rounded-2xl border border-gray-200 bg-white p-6 hover:-translate-y-1 hover:border-indigo-300 dark:border-white/10 dark:bg-[#181818] dark:hover:border-indigo-400/40 ${EASE_CLASS}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">{course.modality}</span>
        <span className="text-lg font-bold text-gray-900 dark:text-white">{Number(course.price) > 0 ? formatCOP(course.price) : 'Gratis'}</span>
      </div>
      <h2 className="mt-4 text-xl font-bold text-gray-900 dark:text-white">{course.title}</h2>
      <p className="mt-2 flex-1 text-gray-600 dark:text-gray-400">{course.description}</p>

      <ul className="mt-5 space-y-2 text-sm text-gray-700 dark:text-gray-300">
        <li className="flex items-center gap-2"><CalendarBlank size={18} className="text-indigo-500" /> Inicia el {formatDate(course.start_date)}</li>
        {course.duration && <li className="flex items-center gap-2"><Clock size={18} className="text-indigo-500" /> {course.duration}</li>}
        <li className="flex items-center gap-2"><MapPin size={18} className="text-indigo-500" /> {course.modality}</li>
        {course.seatsLeft != null && (
          <li className="flex items-center gap-2"><Users size={18} className="text-indigo-500" />
            {full ? 'Sin cupos disponibles' : `${course.seatsLeft} cupo${course.seatsLeft === 1 ? '' : 's'} disponible${course.seatsLeft === 1 ? '' : 's'}`}
          </li>
        )}
      </ul>

      <button type="button" disabled={full} onClick={() => onEnroll(course)} className={`${PRIMARY_BTN} mt-6 w-full justify-center`}>
        {full ? 'Cupos agotados' : 'Inscribirme'}
      </button>
    </li>
  );
}

export default function CoursesPage() {
  const { data: courses = [], isLoading, isError } = useCourses();
  const [selected, setSelected] = useState(null);

  useSeo({
    title: 'Cursos | Bapesu',
    description: 'Cursos de impresión 3D e inteligencia artificial. Inscríbete en línea.',
    path: '/cursos',
  });

  return (
    <div>
      <header className="max-w-2xl">
        <p className="flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400"><GraduationCap size={20} /> Cursos</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">Aprende con nosotros</h1>
        <p className="mt-3 text-lg text-gray-600 dark:text-gray-400">Elige un curso y separa tu cupo. Solo necesitamos tu nombre y un correo para contactarte.</p>
      </header>

      {isLoading && <p className="mt-10 text-gray-500">Cargando cursos…</p>}
      {isError && <p className="mt-10 text-red-600">No pudimos cargar los cursos. Recarga la página.</p>}
      {!isLoading && !isError && courses.length === 0 && (
        <p className="mt-10 text-gray-500">Por ahora no hay cursos abiertos. Vuelve pronto.</p>
      )}

      <ul className="mt-10 grid gap-6 md:grid-cols-2">
        {courses.map((course) => <CourseCard key={course.id} course={course} onEnroll={setSelected} />)}
      </ul>

      {selected && <EnrollDialog course={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
