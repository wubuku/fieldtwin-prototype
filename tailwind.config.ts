import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F4F0',
        paper: '#FFFFFF',
        well: '#ECEAE4',
        rail: '#141416',
        ink: '#18181B',
        'slate-muted': '#63636B',
        hairline: '#E2E0D8',
        'amber-signal': '#C25E00',
        'amber-tint': '#FFF7ED',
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
      boxShadow: {
        panel: '0 1px 3px rgba(20, 20, 22, 0.04)',
        elevated: '0 12px 32px -8px rgba(20, 20, 22, 0.12)',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
