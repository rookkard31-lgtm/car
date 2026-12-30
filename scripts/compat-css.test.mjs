import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertHexAlphaToRgba,
  expandModernProperties,
  resolveColorMix,
  resolveOklabColors,
  stripGradientColorSpaces,
  transformCssForLegacyWebView,
  unwrapAtLayers,
  unwrapLegacySelectors,
} from './compat-css.mjs';

test('unwraps @layer blocks and captures @property defaults', () => {
  const input = `
    @property --tw-border-style { syntax: "*"; inherits: false; initial-value: solid; }
    @layer components;
    @layer theme { :root { --color-white: #fff; } }
    @layer base { button { background: transparent; } }
    @layer utilities { .flex { display: flex; } }
    .custom { color: #E59A24; }
  `;
  const out = unwrapAtLayers(input);
  assert.equal(out.includes('@layer'), false);
  assert.equal(out.includes('@property'), false);
  assert.ok(out.includes('--tw-border-style: solid;'));
  assert.ok(out.includes(':root { --color-white: #fff; }'));
  assert.ok(out.includes('button { background: transparent; }'));
  assert.ok(out.includes('.flex { display: flex; }'));
  assert.ok(out.indexOf('button { background: transparent; }') < out.indexOf('.flex { display: flex; }'));
  assert.ok(out.indexOf('.flex { display: flex; }') < out.indexOf('.custom { color: #E59A24; }'));
});

test('resolves color-mix(in oklab, ...) with var() and hex colors into plain rgba()', () => {
  assert.equal(
    resolveColorMix('border-color: color-mix(in oklab, var(--color-white) 8%, transparent);'),
    'border-color: rgba(255, 255, 255, 0.08);',
  );
  assert.equal(
    resolveColorMix('background-color: color-mix(in oklab, var(--color-black) 75%, transparent);'),
    'background-color: rgba(0, 0, 0, 0.75);',
  );
  assert.equal(
    resolveColorMix('border-color: color-mix(in oklab, #E59A24 40%, transparent);'),
    'border-color: rgba(229, 154, 36, 0.4);',
  );
  assert.equal(
    resolveColorMix('color: color-mix(in oklab, currentcolor 50%, transparent);'),
    'color: currentColor;',
  );
});

test('converts oklab() and hex4/hex8 colors into plain rgba()', () => {
  const red = resolveOklabColors('border-color: oklab(57.7099% .191149 .0987651 / .6);');
  assert.match(red, /rgba\(220,\s*38,\s*38,\s*0\.6\)/);

  const dark = resolveOklabColors('background-color: oklab(15.7702% -.00200444 -.00500369 / .95);');
  assert.match(dark, /rgba\(11,\s*13,\s*15,\s*0\.95\)/);

  assert.equal(
    convertHexAlphaToRgba('background-color: #ffffff1a; --tw-gradient-from: #0000; border: 1px solid #fff3;'),
    'background-color: rgba(255, 255, 255, 0.102); --tw-gradient-from: rgba(0, 0, 0, 0); border: 1px solid rgba(255, 255, 255, 0.2);',
  );
});

test('strips gradient color spaces for Chrome < 111', () => {
  assert.equal(
    stripGradientColorSpaces('--tw-gradient-position: to bottom in oklab;'),
    '--tw-gradient-position: to bottom;',
  );
  assert.equal(
    stripGradientColorSpaces('background: linear-gradient(to right in oklch, #000, #fff);'),
    'background: linear-gradient(to right, #000, #fff);',
  );
});

test('expands inset, logical properties, translate/scale, and unwraps :where()/:is() selectors', () => {
  const input = `
    .fixed { inset: 0; }
    .px-4 { padding-inline: 1rem; }
    .py-2 { padding-block: 0.5rem; }
    .mx-auto { margin-inline: auto; }
    .my-1 { margin-block: 0.25rem; }
    .btn:active { scale: .98; }
    .center { translate: var(--tw-translate-x) var(--tw-translate-y); }
    :where(.space-y-4 > :not(:last-child)) { margin-block-start: 0px; margin-block-end: 1rem; }
    button, input:where([type="button"], [type="reset"], [type="submit"]) { cursor: pointer; }
    :is(:where(.group):hover .group-hover\\:text-amber) { color: #e59a24; }
    :where(select:is([multiple], [size])) optgroup option { padding-inline-start: 20px; }
  `;
  const out = expandModernProperties(input);
  assert.ok(out.includes('top: 0; right: 0; bottom: 0; left: 0'));
  assert.ok(out.includes('padding-left: 1rem; padding-right: 1rem'));
  assert.ok(out.includes('padding-top: 0.5rem; padding-bottom: 0.5rem'));
  assert.ok(out.includes('margin-left: auto; margin-right: auto'));
  assert.ok(out.includes('margin-top: 0.25rem; margin-bottom: 0.25rem'));
  assert.ok(out.includes('margin-top: 0px; margin-bottom: 1rem'));
  assert.ok(out.includes('padding-left: 20px'));
  assert.ok(out.includes('transform: scale(.98)'));
  assert.ok(out.includes('transform: translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0))'));
  assert.equal(/(^|[{;\s])scale\s*:/.test(out), false);
  assert.equal(/(^|[{;\s])translate\s*:/.test(out), false);
  assert.ok(out.includes('.space-y-4 > :not(:last-child)'));
  assert.ok(out.includes('input[type="button"], input[type="reset"], input[type="submit"]'));
  assert.ok(out.includes('.group:hover .group-hover\\:text-amber'));
  assert.ok(out.includes('select[multiple] optgroup option, select[size] optgroup option'));
  assert.equal(out.includes(':where('), false);
  assert.equal(out.includes(':is('), false);
});

test('full transform leaves zero @layer, @property, color-mix, oklab, :where, :is, or logical props', () => {
  const input = `
    @property --tw-border-style { syntax: "*"; inherits: false; initial-value: solid; }
    @layer properties {
      @supports (color: rgb(from red r g b)) { *, ::before, ::after { --tw-border-style: solid; } }
    }
    @layer base {
      ::placeholder { color: currentColor; @supports (color: color-mix(in lab, red, red)) { color: color-mix(in oklab, currentcolor 50%, transparent); } }
    }
    @layer utilities {
      .bg-white\\/10 {
        background-color: #ffffff1a;
        @supports (color: color-mix(in lab, red, red)) {
          background-color: color-mix(in oklab, var(--color-white) 10%, transparent);
        }
      }
      .card {
        background-color: oklab(15.7702% -.00200444 -.00500369 / .95);
        border-color: oklab(74.3247% .0461181 .142243 / .4);
      }
      .grad { --tw-gradient-position: to bottom in oklab; }
    }
  `;
  const out = transformCssForLegacyWebView(input);
  assert.equal(out.includes('@layer'), false);
  assert.equal(out.includes('@property'), false);
  assert.equal(out.includes('color-mix('), false);
  assert.equal(out.includes('oklab('), false);
  assert.equal(out.includes('in oklab'), false);
  assert.equal(out.includes('rgb(from'), false);
  assert.ok(out.includes('rgba(255, 255, 255, 0.1)'));
  assert.match(out, /rgba\(11,\s*13,\s*15,\s*0\.95\)/);
  assert.match(out, /rgba\(229,\s*154,\s*36,\s*0\.4\)/);
  assert.ok(out.includes('--tw-gradient-position: to bottom;'));
});
