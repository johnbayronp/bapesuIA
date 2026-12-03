// Convierte montos a letras en español (formato de documentos colombianos).
const UNIDADES = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'];
const DECENAS = ['', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function seccionMenor1000(n) {
  if (n === 0) return '';
  if (n <= 20) return UNIDADES[n];
  if (n < 30) return `veinti${UNIDADES[n - 20]}`;
  if (n < 100) {
    const d = Math.floor(n / 10);
    const u = n % 10;
    return u === 0 ? DECENAS[d] : `${DECENAS[d]} y ${UNIDADES[u]}`;
  }
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100);
  const r = n % 100;
  return r === 0 ? CENTENAS[c] : `${CENTENAS[c]} ${seccionMenor1000(r)}`;
}

function convertirGrupo(n) {
  if (n < 1000) return seccionMenor1000(n);
  const miles = Math.floor(n / 1000);
  const resto = n % 1000;
  const prefijo = miles === 1 ? 'mil' : `${seccionMenor1000(miles)} mil`;
  return resto > 0 ? `${prefijo} ${seccionMenor1000(resto)}` : prefijo;
}

function aplicarApocope(texto) {
  return texto
    .replace(/\bveintiuno\b(?=\s+(mil|millones|millón|billones|billón|pesos|dólares))/g, 'veintiún')
    .replace(/\buno\b(?=\s+(mil|millones|millón|billones|billón|pesos|dólares))/g, 'un')
    .replace(/\s+/g, ' ')
    .trim();
}

export function numeroALetrasES(num, currency = 'COP') {
  const entero = Math.floor(Math.abs(num || 0));
  const centavos = Math.round((Math.abs(num || 0) - entero) * 100);
  const sufijo = currency === 'USD' ? 'dólares' : 'pesos';

  const construir = (n) => {
    if (n === 0) return 'cero';
    const billones  = Math.floor(n / 1_000_000_000_000);
    const restoBill = n % 1_000_000_000_000;
    const millones  = Math.floor(restoBill / 1_000_000);
    const restoMill = restoBill % 1_000_000;
    const miles     = Math.floor(restoMill / 1000);
    const resto     = restoMill % 1000;

    const partes = [];
    if (billones > 0) partes.push(billones === 1 ? 'un billón' : `${convertirGrupo(billones)} billones`);
    if (millones > 0) partes.push(millones === 1 ? 'un millón' : `${convertirGrupo(millones)} millones`);
    if (miles > 0)    partes.push(miles === 1 ? 'mil' : `${convertirGrupo(miles)} mil`);
    if (resto > 0)    partes.push(seccionMenor1000(resto));
    return partes.join(' ');
  };

  let texto = `${construir(entero)} ${sufijo}`;
  if (currency === 'USD') {
    const cents = String(centavos).padStart(2, '0');
    texto += ` con ${cents}/100 USD`;
  } else {
    texto += ' m/cte';
  }
  texto = aplicarApocope(texto);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
