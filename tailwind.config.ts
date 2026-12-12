import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base: '#08090B',
        panel: '#101216',
        'panel-2': '#16181D',
        'panel-3': '#1C1F25',
        line: '#24272E',
        'line-strong': '#33373F',
        ink: '#F2F4F7',
        muted: '#8B919D',
        dim: '#5E646F',
        racing: '#E10600',
        'racing-dark': '#8E0400',
        ok: '#17C964',
        caution: '#F5C518',
        critical: '#FF3B30',
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          '"Roboto Mono"',
          '"Cascadia Mono"',
          'Menlo',
          'Consolas',
          'monospace',
        ],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem' }],
      },
      letterSpacing: {
        label: '0.14em',
      },
      borderRadius: {
        panel: '0.375rem',
      },
      boxShadow: {
        panel: 'inset 0 1px 0 rgba(255,255,255,0.03)',
      },
    },
  },
  plugins: [],
};

export default config;
