import React, { useState } from 'react';
import {
  UploadSimple, Ruler, PaintBrush, Wrench, DownloadSimple, ListNumbers,
  ArrowSquareOut, HandHeart, Target, CalendarBlank, ShareNetwork, Check,
} from '@phosphor-icons/react';
import { CROWDFUNDING_PROJECTS } from '../../lib/crowdfundingProjects';
import useSeo from '../../hooks/useSeo';
import { PRIMARY_BTN, GHOST_BTN, formatCOP } from '../store/storeUi';

const FEATURE_ICONS = {
  upload: UploadSimple,
  size: Ruler,
  paint: PaintBrush,
  fit: Wrench,
  download: DownloadSimple,
  steps: ListNumbers,
};

const DAY = 24 * 60 * 60 * 1000;

function campaignInfo(closesAt) {
  if (!closesAt) return null;
  const close = new Date(`${closesAt}T23:59:59-05:00`); // hora de Colombia
  const daysLeft = Math.ceil((close - Date.now()) / DAY);
  const label = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' }).format(close);
  return { daysLeft, label, closed: daysLeft < 0 };
}

// Ilustración de un bloque con studs (sin imágenes externas).
function BrickArt() {
  return (
    <svg viewBox="0 0 240 150" className="w-full max-w-[260px]" aria-hidden="true">
      <defs>
        <linearGradient id="brick-top" x1="0" x2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <polygon points="40,60 140,30 220,60 120,90" fill="url(#brick-top)" />
      <polygon points="40,60 120,90 120,135 40,105" fill="#4f46e5" />
      <polygon points="120,90 220,60 220,105 120,135" fill="#0891b2" />
      {[[80, 52], [120, 40], [100, 64], [140, 52], [120, 76], [160, 64], [140, 88], [180, 76]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x - 11} y={y - 10} width="22" height="10" fill="#4338ca" />
          <ellipse cx={x} cy={y} rx="11" ry="5" fill="#4338ca" />
          <ellipse cx={x} cy={y - 10} rx="11" ry="5" fill="#a5b4fc" />
        </g>
      ))}
    </svg>
  );
}

function ShareButton({ project }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const data = { title: `${project.name}: ${project.title}`, text: project.tagline, url: project.vakiUrl };
    if (navigator.share) {
      try { await navigator.share(data); } catch { /* el usuario canceló */ }
      return;
    }
    await navigator.clipboard?.writeText(project.vakiUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button type="button" onClick={share} className={`${GHOST_BTN} text-sm`}>
      {copied ? <Check size={18} /> : <ShareNetwork size={18} />}
      {copied ? 'Enlace copiado' : 'Compartir'}
    </button>
  );
}

function ProjectCard({ project }) {
  const campaign = campaignInfo(project.closesAt);
  return (
    <article className="overflow-hidden rounded-3xl border border-gray-200 bg-white dark:border-white/10 dark:bg-[#141414]">
      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.2fr_1fr]">
        {/* Texto + acciones */}
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{project.status}</span>
            {project.formats.map((f) => (
              <span key={f} className="rounded-full border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-600 dark:border-white/10 dark:text-gray-400">{f}</span>
            ))}
          </div>

          <p className="mt-5 text-sm font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">{project.name}</p>
          <h2 className="mt-1 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">{project.title}</h2>
          <p className="mt-3 text-lg text-gray-700 dark:text-gray-300">{project.tagline}</p>
          <p className="mt-2 text-gray-600 dark:text-gray-400">{project.description}</p>

          {campaign && (
            <dl className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400"><Target size={16} /> Meta de la Vaki</dt>
                <dd className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{formatCOP(project.goal)}</dd>
              </div>
              <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400"><CalendarBlank size={16} /> {campaign.closed ? 'Cerró el' : 'Cierra el'}</dt>
                <dd className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{campaign.label}</dd>
                {!campaign.closed && (
                  <dd className="text-xs text-gray-500 dark:text-gray-400">Quedan {campaign.daysLeft} día{campaign.daysLeft === 1 ? '' : 's'}</dd>
                )}
              </div>
            </dl>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <a href={project.vakiUrl} target="_blank" rel="noopener noreferrer" className={`${PRIMARY_BTN} px-5 py-3`}>
              <HandHeart size={20} weight="fill" />
              {campaign?.closed ? 'Ver la Vaki' : 'Apoyar en Vaki'}
            </a>
            <a href={project.platformUrl} target="_blank" rel="noopener noreferrer" className={`${GHOST_BTN} px-5 py-3`}>
              Probar {project.name}
              <ArrowSquareOut size={18} />
            </a>
            <ShareButton project={project} />
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            El aporte se hace directamente en Vaki. Allí ves cuánto se ha recaudado.
          </p>
        </div>

        {/* Ilustración */}
        <div className="flex items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-cyan-50 p-8 dark:from-indigo-500/10 dark:to-cyan-500/10">
          <BrickArt />
        </div>
      </div>

      {/* Qué hace */}
      <div className="border-t border-gray-200 bg-gray-50/60 p-6 sm:p-8 dark:border-white/10 dark:bg-white/[0.02]">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Qué puedes hacer con {project.name}</h3>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {project.features.map(({ icon, title, text }) => {
            const Icon = FEATURE_ICONS[icon] ?? Check;
            return (
              <li key={title} className="flex gap-3">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><Icon size={20} /></span>
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{title}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}

const STEPS = [
  { n: 1, title: 'Prueba la herramienta', text: 'Úsala con tus propios modelos y tu impresora.' },
  { n: 2, title: 'Apoya en su Vaki', text: 'Si te sirve, aporta lo que quieras para que siga creciendo.' },
  { n: 3, title: 'Más funciones para todos', text: 'Lo recaudado se invierte en desarrollar y mejorar el proyecto.' },
];

export default function CrowdfundingPage() {
  useSeo({
    title: 'Crowdfunding | Proyectos de impresión 3D | Bapesu',
    description: 'Herramientas para la comunidad de impresión 3D que estamos desarrollando. Pruébalas y apóyalas en su Vaki.',
    path: '/crowdfunding',
  });

  return (
    <div className="mx-auto max-w-5xl">
      <header className="max-w-2xl">
        <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">Crowdfunding</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-5xl">
          Proyectos para la comunidad de impresión 3D
        </h1>
        <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
          Estas son las herramientas que estamos desarrollando para quienes imprimen en 3D. Pruébalas, y si te sirven,
          apóyalas en su Vaki para que sigan creciendo.
        </p>
      </header>

      <ol className="mt-10 grid gap-4 sm:grid-cols-3">
        {STEPS.map((s) => (
          <li key={s.n} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#141414]">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">{s.n}</span>
            <p className="mt-3 font-semibold text-gray-900 dark:text-white">{s.title}</p>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{s.text}</p>
          </li>
        ))}
      </ol>

      <section aria-label="Proyectos" className="mt-12 space-y-10">
        {CROWDFUNDING_PROJECTS.map((p) => <ProjectCard key={p.id} project={p} />)}
      </section>
    </div>
  );
}
