// Transforms Tailwind CSS v4 output into legacy-Android-WebView-compatible CSS (Chrome 58–98).
// Removes @layer wrappers (preserving exact cascade order), resolves color-mix() and oklab(),
// converts #RRGGBBAA/#RGBA to rgba(), strips gradient color spaces, expands logical/inset properties,
// unwraps :where()/:is() selectors, and provides fallback initial values for @property vars.

function findMatchingChar(str, openIndex, openChar, closeChar) {
  let depth = 0;
  let inString = null;
  let inComment = false;
  for (let i = openIndex; i < str.length; i++) {
    const ch = str[i];
    const next = str[i + 1];
    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      if (ch === '\\') {
        i++;
      } else if (ch === inString) {
        inString = null;
      }
      continue;
    }
    if (ch === '/' && next === '*') {
      inComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = ch;
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findMatchingBrace(css, openIndex) {
  return findMatchingChar(css, openIndex, '{', '}');
}

function findMatchingParen(css, openIndex) {
  return findMatchingChar(css, openIndex, '(', ')');
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  if (clean.length === 3 || clean.length === 4) {
    const r = Number.parseInt(clean[0] + clean[0], 16);
    const g = Number.parseInt(clean[1] + clean[1], 16);
    const b = Number.parseInt(clean[2] + clean[2], 16);
    const a = clean.length === 4 ? Number.parseInt(clean[3] + clean[3], 16) / 255 : 1;
    if ([r, g, b, a].some(Number.isNaN)) return null;
    return { r, g, b, a };
  }
  if (clean.length === 6 || clean.length === 8) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    const a = clean.length === 8 ? Number.parseInt(clean.slice(6, 8), 16) / 255 : 1;
    if ([r, g, b, a].some(Number.isNaN)) return null;
    return { r, g, b, a };
  }
  return null;
}

function formatAlphaNumber(alpha) {
  const clamped = Math.max(0, Math.min(1, alpha));
  return Number(clamped.toFixed(4)).toString();
}

function formatAlpha(pctStr) {
  const val = Number.parseFloat(pctStr);
  if (Number.isNaN(val)) return '1';
  return formatAlphaNumber(val / 100);
}

function linearToSrgbByte(c) {
  const clamped = Math.max(0, Math.min(1, c));
  const srgb = clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, srgb)) * 255);
}

function oklabToRgba(L, a, b, alpha = 1) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const r = linearToSrgbByte(rLin);
  const g = linearToSrgbByte(gLin);
  const bByte = linearToSrgbByte(bLin);
  return `rgba(${r}, ${g}, ${bByte}, ${formatAlphaNumber(alpha)})`;
}

export function resolveOklabColors(css) {
  return css.replace(
    /oklab\(\s*([+-]?\d*\.?\d+)(%)?\s+([+-]?\d*\.?\d+)\s+([+-]?\d*\.?\d+)(?:\s*\/\s*([+-]?\d*\.?\d+)(%)?)?\s*\)/gi,
    (_full, lRaw, lPct, aRaw, bRaw, alphaRaw, alphaPct) => {
      const L = lPct ? Number.parseFloat(lRaw) / 100 : Number.parseFloat(lRaw);
      const a = Number.parseFloat(aRaw);
      const b = Number.parseFloat(bRaw);
      let alpha = 1;
      if (alphaRaw !== undefined) {
        alpha = alphaPct ? Number.parseFloat(alphaRaw) / 100 : Number.parseFloat(alphaRaw);
      }
      if ([L, a, b, alpha].some(Number.isNaN)) return _full;
      return oklabToRgba(L, a, b, alpha);
    },
  );
}

export function convertHexAlphaToRgba(css) {
  return css.replace(
    /(^|[:,\s(])#([0-9a-fA-F]{8}|[0-9a-fA-F]{4})(?=[;,\s)}])/g,
    (full, prefix, hex) => {
      const rgb = hexToRgb(hex);
      if (!rgb) return full;
      return `${prefix}rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${formatAlphaNumber(rgb.a)})`;
    },
  );
}

function splitTopLevelCommas(str) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(str.slice(start).trim());
  return parts;
}

export function resolveColorMix(css) {
  let out = '';
  let idx = 0;
  const token = 'color-mix(';
  const lower = css.toLowerCase();

  while (idx < css.length) {
    const pos = lower.indexOf(token, idx);
    if (pos === -1) {
      out += css.slice(idx);
      break;
    }
    const open = pos + token.length - 1;
    const close = findMatchingParen(css, open);
    if (close === -1) {
      out += css.slice(idx);
      break;
    }
    out += css.slice(idx, pos);
    const inner = css.slice(open + 1, close);
    const args = splitTopLevelCommas(inner);

    // Handle color-mix(in oklab|srgb|lab, <color> <pct>%, transparent)
    if (args.length === 3 && /^in\s+(?:oklab|srgb|lab|oklch|lch)\b/i.test(args[0]) && args[2].toLowerCase() === 'transparent') {
      const colorMatch = args[1].match(/^(.+?)\s+([0-9.]+)%$/);
      if (colorMatch) {
        const expr = colorMatch[1].trim();
        const alpha = formatAlpha(colorMatch[2]);
        const exprLower = expr.toLowerCase();
        if (expr === 'var(--color-white)' || exprLower === '#fff' || exprLower === '#ffffff' || exprLower === 'white') {
          out += `rgba(255, 255, 255, ${alpha})`;
          idx = close + 1;
          continue;
        }
        if (expr === 'var(--color-black)' || exprLower === '#000' || exprLower === '#000000' || exprLower === 'black') {
          out += `rgba(0, 0, 0, ${alpha})`;
          idx = close + 1;
          continue;
        }
        if (exprLower === 'currentcolor') {
          out += 'currentColor';
          idx = close + 1;
          continue;
        }
        if (expr.startsWith('#')) {
          const rgb = hexToRgb(expr);
          if (rgb) {
            out += `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
            idx = close + 1;
            continue;
          }
        }
        out += expr;
        idx = close + 1;
        continue;
      }
    }

    // Keep untouched if inside an @supports (color: color-mix(...)) test condition or unknown form
    out += css.slice(pos, close + 1);
    idx = close + 1;
  }

  return out;
}

export function stripGradientColorSpaces(css) {
  return css.replace(
    /(--tw-gradient-position\s*:\s*[^;{}]*?)\s+in\s+(?:oklab|oklch|srgb|lab|lch)(?=\s*[;}])/gi,
    '$1',
  ).replace(
    /((?:repeating-)?(?:linear|radial|conic)-gradient\(\s*[^,)]*?)\s+in\s+(?:oklab|oklch|srgb|lab|lch)(?=\s*,)/gi,
    '$1',
  );
}

function unwrapPseudoFunction(css, fnName) {
  let out = '';
  let idx = 0;
  while (idx < css.length) {
    const pos = css.indexOf(fnName, idx);
    if (pos === -1) {
      out += css.slice(idx);
      break;
    }
    const open = pos + fnName.length - 1;
    const close = findMatchingParen(css, open);
    if (close === -1) {
      out += css.slice(idx);
      break;
    }
    out += css.slice(idx, pos);
    const inner = unwrapPseudoFunction(css.slice(open + 1, close), fnName);
    out += inner;
    idx = close + 1;
  }
  return out;
}

export function unwrapLegacySelectors(css) {
  let result = css;

  // Specific Tailwind v4 button/input and select patterns so expanded selectors stay exact
  result = result.replace(
    /input:where\(\[type="button"\],\s*\[type="reset"\],\s*\[type="submit"\]\)/g,
    'input[type="button"], input[type="reset"], input[type="submit"]',
  );
  result = result.replace(
    /:where\(select:is\(\[multiple\],\s*\[size\]\)\)\s+optgroup\s+option/g,
    'select[multiple] optgroup option, select[size] optgroup option',
  );
  result = result.replace(
    /:where\(select:is\(\[multiple\],\s*\[size\]\)\)\s+optgroup/g,
    'select[multiple] optgroup, select[size] optgroup',
  );

  // Unwrap remaining :where(...) wrappers (Chrome < 88 drops entire rules containing :where())
  result = unwrapPseudoFunction(result, ':where(');

  // Unwrap :is(...) wrappers used in group-hover rules (Chrome < 88)
  result = unwrapPseudoFunction(result, ':is(');

  return result;
}

export function unwrapAtLayers(css) {
  let out = '';
  let i = 0;
  const defaultsFromProperties = [];

  while (i < css.length) {
    // Strip @property blocks and capture their initial values for Chrome < 85
    if (css.startsWith('@property', i) && /[\s]/.test(css[i + 9] || '')) {
      const openIdx = css.indexOf('{', i);
      if (openIdx === -1) break;
      const closeIdx = findMatchingBrace(css, openIdx);
      if (closeIdx === -1) break;
      const propName = css.slice(i + 9, openIdx).trim();
      const body = css.slice(openIdx + 1, closeIdx);
      const initMatch = body.match(/initial-value\s*:\s*([^;]+)/i);
      if (propName.startsWith('--tw-') && initMatch) {
        defaultsFromProperties.push(`${propName}: ${initMatch[1].trim()};`);
      }
      i = closeIdx + 1;
      continue;
    }

    // Unwrap @layer blocks and drop statement-only "@layer foo, bar;"
    if (css.startsWith('@layer', i) && /[\s{]/.test(css[i + 6] || '')) {
      const nextBrace = css.indexOf('{', i);
      const nextSemi = css.indexOf(';', i);
      if (nextSemi !== -1 && (nextBrace === -1 || nextSemi < nextBrace)) {
        i = nextSemi + 1;
        continue;
      }
      if (nextBrace === -1) break;
      const layerName = css.slice(i + 6, nextBrace).trim();
      const closeIdx = findMatchingBrace(css, nextBrace);
      if (closeIdx === -1) break;
      if (layerName === 'properties') {
        // Tailwind v4 puts @supports fallbacks for --tw-* vars here; unwrap them unconditionally
        // so Chrome < 99 always has --tw-border-style: solid, --tw-scale-*, etc.
        const inner = css.slice(nextBrace + 1, closeIdx);
        const supportsIdx = inner.indexOf('@supports');
        if (supportsIdx !== -1) {
          const sOpen = inner.indexOf('{', supportsIdx);
          const sClose = sOpen !== -1 ? findMatchingBrace(inner, sOpen) : -1;
          if (sOpen !== -1 && sClose !== -1) {
            out += `${inner.slice(sOpen + 1, sClose)}\n`;
          }
        }
      } else {
        out += `${unwrapAtLayers(css.slice(nextBrace + 1, closeIdx))}\n`;
      }
      i = closeIdx + 1;
      continue;
    }

    out += css[i];
    i++;
  }

  if (defaultsFromProperties.length > 0) {
    const fallbackBlock = `*, ::before, ::after { ${defaultsFromProperties.join(' ')} }\n`;
    return fallbackBlock + out;
  }
  return out;
}

function unwrapSupportsColorMix(css) {
  let unwrapped = '';
  let idx = 0;
  while (idx < css.length) {
    const pos = css.indexOf('@supports (color: color-mix(', idx);
    if (pos === -1) {
      unwrapped += css.slice(idx);
      break;
    }
    unwrapped += css.slice(idx, pos);
    const open = css.indexOf('{', pos);
    const close = open !== -1 ? findMatchingBrace(css, open) : -1;
    if (open === -1 || close === -1) {
      unwrapped += css.slice(pos);
      break;
    }
    unwrapped += unwrapSupportsColorMix(css.slice(open + 1, close));
    idx = close + 1;
  }
  return unwrapped;
}

export function expandModernProperties(css) {
  let result = css;

  // Unwrap Tailwind v4 @supports (color: color-mix(...)) blocks first so inner rules apply everywhere
  result = unwrapSupportsColorMix(result);

  // Convert color-mix(in oklab, ...), oklab(...), and #RRGGBBAA/#RGBA into plain rgba()
  result = resolveColorMix(result);
  result = resolveOklabColors(result);
  result = convertHexAlphaToRgba(result);

  // Strip "in oklab" / "in oklch" color spaces from gradient directions (Chrome < 111)
  result = stripGradientColorSpaces(result);

  // Replace inset shorthand (Chrome < 87)
  result = result.replace(
    /(^|[{;\s])inset\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => {
      const trimmed = val.trim();
      if (trimmed === 'initial') return `${prefix}inset: initial`;
      return `${prefix}top: ${trimmed}; right: ${trimmed}; bottom: ${trimmed}; left: ${trimmed}`;
    },
  );

  // Expand logical shorthand & longhand properties (Chrome < 87)
  result = result.replace(
    /(^|[{;\s])padding-inline-start\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}padding-left: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])padding-inline-end\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}padding-right: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])margin-inline-start\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}margin-left: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])margin-inline-end\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}margin-right: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])padding-block-start\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}padding-top: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])padding-block-end\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}padding-bottom: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])margin-block-start\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}margin-top: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])margin-block-end\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}margin-bottom: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])padding-inline\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}padding-left: ${val.trim()}; padding-right: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])padding-block\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}padding-top: ${val.trim()}; padding-bottom: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])margin-inline\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}margin-left: ${val.trim()}; margin-right: ${val.trim()}`,
  );
  result = result.replace(
    /(^|[{;\s])margin-block\s*:\s*([^;{}]+)(?=[;}])/g,
    (_m, prefix, val) => `${prefix}margin-top: ${val.trim()}; margin-bottom: ${val.trim()}`,
  );

  // Replace individual translate / scale properties with -webkit-transform / transform (Chrome < 104)
  // Replacing instead of keeping both prevents modern browsers from double-applying transforms.
  result = result.replace(
    /(^|[{;\s])translate\s*:\s*var\(--tw-translate-x\)\s+var\(--tw-translate-y\)(?=[;}])/g,
    '$1-webkit-transform: translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0)); transform: translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0))',
  );
  result = result.replace(
    /(^|[{;\s])scale\s*:\s*([0-9.]+)(?=[;}])/g,
    '$1-webkit-transform: scale($2); transform: scale($2)',
  );

  // Unwrap :where() and :is() selectors (Chrome < 88)
  result = unwrapLegacySelectors(result);

  return result;
}

export function transformCssForLegacyWebView(css) {
  return expandModernProperties(unwrapAtLayers(css));
}
