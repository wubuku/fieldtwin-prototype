/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F4F0',
        paper: '#FFFFFF',
        well: '#ECEAE4',
        viewport: '#EAE8E2',
        rail: '#141416',
        ink: '#18181B',
        muted: '#63636B',
        hairline: '#E2E0D8',
        'amber-signal': '#C25E00',
        'amber-tint': '#FFF4E8',
        moss: '#15803D',
        'moss-bg': '#ECFDF3',
        crimson: '#B91C1C',
        'crimson-bg': '#FEF2F2',
      },
      fontFamily: {
        display: ['Outfit', 'system-ui', 'sans-serif'],
        sans: ['Geist', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
