import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({ resolve: (s, c, next) => { try { return next(s, c); } catch { return next(`${s}.js`, c); } } });
const { Hct, MaterialDynamicColors: M, SchemeTonalSpot, argbFromHex, hexFromArgb } = await import('@material/material-color-utilities');

const SEEDS = { meer: '#2b8c8c', himmel: '#4170d8', lavendel: '#7b5cc4', beere: '#b5497d', sonne: '#c98a1e', wald: '#4f8a3c' };
const ROLES = 'primary onPrimary primaryContainer onPrimaryContainer secondaryContainer onSecondaryContainer tertiaryContainer onTertiaryContainer error onError errorContainer onErrorContainer surface onSurface onSurfaceVariant surfaceContainerLow surfaceContainer surfaceContainerHigh surfaceContainerHighest outline outlineVariant inverseSurface inverseOnSurface inversePrimary'.split(' ');

const tone = (hex, dark) => new SchemeTonalSpot(Hct.fromInt(argbFromHex(hex)), dark, 0, '2025');
let css = '';
for (const [name, hex] of Object.entries(SEEDS)) {
  const [light, dark] = [tone(hex, false), tone(hex, true)];
  css += `[data-seed=${name}]{${ROLES.map(r => `--${r.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}:light-dark(${hexFromArgb(M[r].getArgb(light))},${hexFromArgb(M[r].getArgb(dark))})`).join(';')};--seed:${hex}}\n`;
}
writeFileSync(fileURLToPath(new URL('../src/app/theme.css', import.meta.url)), css);
