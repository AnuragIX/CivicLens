import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        civic: {
          canvas: '#F8FAFC',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          ink: '#0F172A',
          navy: '#1E3A5F',
          'navy-hover': '#162D4B',
          muted: '#475569',
          subtle: '#64748B',
          teal: '#0D9488',
          'teal-bg': '#F0FDFA',
          'teal-border': '#99F6E4',
          amber: '#D97706',
          'amber-bg': '#FFFBEB',
          'amber-border': '#FDE68A',
          crimson: '#DC2626',
          'crimson-bg': '#FEF2F2',
          'crimson-border': '#FECACA',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
