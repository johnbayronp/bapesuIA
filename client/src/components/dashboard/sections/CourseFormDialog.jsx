import { useEffect, useRef, useState } from 'react';

const MODALITIES = ['Virtual', 'Presencial', 'Híbrido'];

const INPUT = 'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/40 focus:border-fuchsia-400';
const LABEL = 'block text-xs font-medium text-gray-600 mb-1';

const toForm = (course) => ({
  title: course?.title ?? '',
  description: course?.description ?? '',
  modality: course?.modality ?? 'Virtual',
  duration: course?.duration ?? '',
  start_date: course?.start_date ?? '',
  price: course?.price != null ? String(Number(course.price)) : '',
  capacity: course?.capacity != null ? String(course.capacity) : '',
  is_active: course?.is_active ?? true,
});

/**
 * Crear (course = null) o editar un curso.
 * onSave(values) debe devolver { error } como las llamadas de Supabase.
 */
export default function CourseFormDialog({ course, enrolledCount = 0, onSave, onClose }) {
  const isEdit = Boolean(course?.id);
  const [form, setForm] = useState(() => toForm(course));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const title = form.title.trim();
    const price = form.price === '' ? 0 : Number(form.price);
    const capacity = form.capacity === '' ? null : Number(form.capacity);

    if (title.length < 3) return setError('El nombre del curso debe tener al menos 3 caracteres.');
    if (!Number.isFinite(price) || price < 0) return setError('El precio debe ser 0 o mayor.');
    if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) {
      return setError('Los cupos deben ser un número entero mayor que 0, o déjalo vacío para no tener límite.');
    }
    if (capacity !== null && capacity < enrolledCount) {
      return setError(`Este curso ya tiene ${enrolledCount} inscritos; los cupos no pueden ser menos que eso.`);
    }

    setSaving(true);
    setError('');
    const { error: saveError } = await onSave({
      title,
      description: form.description.trim() || null,
      modality: form.modality,
      duration: form.duration.trim() || null,
      start_date: form.start_date || null,
      price,
      capacity,
      is_active: form.is_active,
    });
    setSaving(false);
    if (saveError) setError(saveError.message || 'No se pudo guardar el curso.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="course-form-title">
      <div className="absolute inset-0 bg-gray-900/40" onClick={onClose} />
      <form onSubmit={submit} noValidate className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="course-form-title" className="text-lg font-bold text-gray-900">{isEdit ? 'Editar curso' : 'Nuevo curso'}</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          {isEdit ? 'Los cambios se ven de inmediato en la página de cursos.' : 'Se publicará en bapesuia.com/cursos si lo dejas activo.'}
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label className={LABEL} htmlFor="c-title">Nombre del curso *</label>
            <input id="c-title" ref={titleRef} maxLength={120} value={form.title} onChange={set('title')} className={INPUT} placeholder="Ej. Modelado 3D para principiantes" />
          </div>

          <div>
            <label className={LABEL} htmlFor="c-desc">Descripción</label>
            <textarea id="c-desc" rows={4} maxLength={1200} value={form.description} onChange={set('description')} className={INPUT} placeholder="Qué aprenderán, a quién va dirigido, qué incluye…" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL} htmlFor="c-mod">Modalidad</label>
              <select id="c-mod" value={form.modality} onChange={set('modality')} className={INPUT}>
                {MODALITIES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className={LABEL} htmlFor="c-dur">Duración</label>
              <input id="c-dur" maxLength={60} value={form.duration} onChange={set('duration')} className={INPUT} placeholder="Ej. 4 sesiones · 8 horas" />
            </div>
            <div>
              <label className={LABEL} htmlFor="c-date">Fecha de inicio</label>
              <input id="c-date" type="date" value={form.start_date} onChange={set('start_date')} className={INPUT} />
            </div>
            <div>
              <label className={LABEL} htmlFor="c-price">Precio (COP)</label>
              <input id="c-price" type="number" min="0" step="1000" value={form.price} onChange={set('price')} className={INPUT} placeholder="0 = gratis" />
            </div>
            <div>
              <label className={LABEL} htmlFor="c-cap">Cupos</label>
              <input id="c-cap" type="number" min="1" step="1" value={form.capacity} onChange={set('capacity')} className={INPUT} placeholder="Vacío = sin límite" />
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.is_active} onChange={set('is_active')} className="h-4 w-4 rounded border-gray-300 text-fuchsia-600" />
              Publicado en la página
            </label>
          </div>
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 disabled:opacity-50">
            {saving ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear curso'}
          </button>
        </div>
      </form>
    </div>
  );
}
