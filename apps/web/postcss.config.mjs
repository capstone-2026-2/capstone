// Load the ESM entry natively: bundling Tailwind's platform-specific native
// modules, or requiring its ESM-only dependencies, fails during CSS compilation.
const { default: tailwindcss } = await import(
  /* turbopackIgnore: true */ /* webpackIgnore: true */ '@tailwindcss/postcss'
);

export default { plugins: [tailwindcss()] };
