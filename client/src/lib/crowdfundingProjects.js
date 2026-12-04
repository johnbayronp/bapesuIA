// Proyectos que se muestran en /crowdfunding.
// Para agregar uno nuevo, copia el bloque de STLego y cambia sus datos.
//   goal      → meta de la Vaki en COP (solo se muestra, no se calcula lo recaudado)
//   closesAt  → fecha de cierre de la Vaki (AAAA-MM-DD)
export const CROWDFUNDING_PROJECTS = [
  {
    id: 'stlego',
    name: 'STLego',
    title: 'Convierte STL a LEGO',
    tagline: 'Tu modelo 3D convertido en bloques tipo LEGO que imprimes y armas.',
    description:
      'Sube un archivo STL o 3MF y STLego lo convierte en bloques encajables listos para imprimir en 3D, '
      + 'con los archivos separados por color y un manual de armado paso a paso.',
    status: 'Disponible para probar',
    formats: ['STL', '3MF'],
    platformUrl: 'https://easy3dlego.vercel.app',
    vakiUrl: 'https://vaki.co/vaki/convierte-stl-a-lego-imprime-en-3d',
    goal: 20000000,
    closesAt: '2027-03-05',
    features: [
      { icon: 'upload', title: 'Sube tu modelo', text: 'Acepta STL y 3MF, y respeta los colores del 3MF.' },
      { icon: 'size', title: 'Ajusta tamaño y detalle', text: 'Ladrillos para armar rápido o placas para más detalle. Vaciar el interior ahorra plástico.' },
      { icon: 'paint', title: 'Pinta el modelo', text: 'Cambia colores por pieza, por capa o por stud.' },
      { icon: 'fit', title: 'Calibra el encaje', text: 'Perfiles para FDM o resina y piezas de prueba para ajustar tolerancias.' },
      { icon: 'download', title: 'Descarga para imprimir', text: 'ZIP con los STL por color, acomodados para la cama de tu impresora.' },
      { icon: 'steps', title: 'Instrucciones de armado', text: 'Montaje capa por capa, inventario de piezas y manual en PDF.' },
    ],
  },
];
