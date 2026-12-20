export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/;
export const USERNAME_POLICY_ERROR = 'El usuario debe tener entre 3 y 24 letras, números o guion bajo (_).';
export const PASSWORD_POLICY_ERROR = `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`;

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);
}

export function computeAccuracy(correctChars, errors) {
  const safeCorrect = Math.max(0, Number(correctChars) || 0);
  const safeErrors = Math.max(0, Number(errors) || 0);
  const total = safeCorrect + safeErrors;
  if (!total) return 100;
  return Math.round((1000 * safeCorrect) / total) / 10;
}

export function computeWpm(correctChars, durationSec) {
  const safeChars = Math.max(0, Number(correctChars) || 0);
  const safeSec = Number(durationSec) || 0;
  if (safeSec <= 0 || safeChars <= 0) return 0;
  return Math.round(((safeChars / 5) / (safeSec / 60)) * 10) / 10;
}

export function isLessonUnlocked(index, progressList = []) {
  if (!Number.isInteger(index) || index < 0) return false;
  if (index === 0) return true;
  return progressList.some(item => Number(item.lesson) === index - 1 && !!item.passed);
}

export function countCompletedLessons(progressList = []) {
  const passedSet = new Set();
  for (const item of progressList) {
    if (Number.isInteger(Number(item.lesson)) && item.passed) {
      passedSet.add(Number(item.lesson));
    }
  }
  return passedSet.size;
}

export function nextLessonIndex(progressList = [], totalLessons = 0) {
  if (totalLessons <= 0) return 0;
  const passed = new Set(progressList.filter(x => x.passed).map(x => Number(x.lesson)));
  for (let i = 0; i < totalLessons; i++) {
    if (!passed.has(i)) return i;
  }
  return totalLessons - 1;
}

export function formatTypingHtml(text, pos, typedArr = null, wrongFrom = Infinity, lastIdx = -1) {
  const chars = [...String(text ?? '')];
  let out = '';
  let inWord = false;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const isSpace = c === ' ';
    const recentClass = i === lastIdx ? ' is-recent' : '';
    if (isSpace) {
      if (inWord) {
        out += '</span>';
        inWord = false;
      }
      if (i < pos) {
        const typed = typedArr ? typedArr[i] : c;
        const ok = typed === c && i < wrongFrom;
        out += `<span class="sp ${ok ? 'typed' : 'wrong'}${recentClass}">${ok ? ' ' : esc(typed === ' ' ? '␣' : typed)}</span>`;
      } else {
        out += `<span class="sp ${i === pos ? 'cursor' : ''}"> </span>`;
      }
    } else {
      if (!inWord) {
        out += '<span class="word">';
        inWord = true;
      }
      if (i < pos) {
        const typed = typedArr ? typedArr[i] : c;
        const ok = typed === c && i < wrongFrom;
        const shown = ok ? c : typed === ' ' ? '␣' : typed;
        out += `<span class="${ok ? 'typed' : 'wrong'}${recentClass}">${esc(shown)}</span>`;
      } else {
        out += `<span class="${i === pos ? 'cursor' : ''}">${esc(c)}</span>`;
      }
    }
  }
  if (inWord) out += '</span>';
  return out;
}

export function buildWpmChartSvg(series = [], errPoints = [], options = {}) {
  const pts = series.length >= 2 ? series : [series[0] || 0, series[0] || 0];
  const width = 560;
  const height = 140;
  const padX = 34;
  const padY = 18;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const maxVal = Math.max(20, ...pts, 10);
  const ceilMax = Math.ceil(maxVal / 10) * 10;
  const label = options.label || 'Evolución de velocidad (PPM)';

  const coords = pts.map((val, i) => {
    const x = padX + (pts.length > 1 ? (i / (pts.length - 1)) * plotW : plotW / 2);
    const y = padY + plotH - (Math.max(0, val) / ceilMax) * plotH;
    return [x, y, val];
  });

  const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${(padY + plotH).toFixed(1)} L${coords[0][0].toFixed(1)},${(padY + plotH).toFixed(1)} Z`;

  const gridLines = [0, 0.5, 1]
    .map(frac => {
      const y = padY + plotH - frac * plotH;
      const val = Math.round(frac * ceilMax);
      return `<line x1="${padX}" y1="${y.toFixed(1)}" x2="${width - padX}" y2="${y.toFixed(1)}" class="chart-grid" />
        <text x="${padX - 6}" y="${(y + 4).toFixed(1)}" class="chart-label" text-anchor="end">${val}</text>`;
    })
    .join('');

  const errDots = (errPoints || [])
    .filter(sec => sec >= 0 && sec < coords.length)
    .map(sec => {
      const [x, y] = coords[sec];
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="chart-err-dot"><title>Error en segundo ${sec + 1}</title></circle>`;
    })
    .join('');

  const endPt = coords[coords.length - 1];
  return `<div class="speed-chart-box">
    <div class="speed-chart-head">
      <span>${esc(label)}</span>
      <span><i class="legend-line"></i> PPM &nbsp; <i class="legend-err"></i> Errores</span>
    </div>
    <svg viewBox="0 0 ${width} ${height}" class="speed-chart-svg" role="img" aria-label="${esc(label)}">
      ${gridLines}
      <path d="${areaPath}" class="chart-area" />
      <path d="${linePath}" class="chart-line" />
      ${errDots}
      <circle cx="${endPt[0].toFixed(1)}" cy="${endPt[1].toFixed(1)}" r="4.5" class="chart-end-dot" />
    </svg>
  </div>`;
}
