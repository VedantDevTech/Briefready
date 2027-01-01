import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: '1.5rem',
      screens: {
        '2xl': '1280px',
      },
    },
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        background: '#F8FAFC',
        surface: '#FFFFFF',
        foreground: '#0F172A',
        muted: {
          DEFAULT: '#F1F5F9',
          foreground: '#64748B',
        },
        border: '#E2E8F0',
        primary: {
          DEFAULT: '#4F46E5',
          hover: '#4338CA',
          foreground: '#FFFFFF',
          soft: '#EEF2FF',
        },
        confirmed: {
          DEFAULT: '#059669',
          bg: '#ECFDF5',
          border: '#A7F3D0',
          foreground: '#065F46',
        },
        unclear: {
          DEFAULT: '#D97706',
          bg: '#FFFBEB',
          border: '#FDE68A',
          foreground: '#92400E',
        },
        missing: {
          DEFAULT: '#BE123C',
          bg: '#FFF1F2',
          border: '#FECDD3',
          foreground: '#9F1239',
        },
      },
      borderRadius: {
        lg: '12px',
        md: '10px',
        sm: '8px',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgb(15 23 42 / 0.04)',
        card: '0 1px 3px 0 rgb(15 23 42 / 0.06), 0 1px 2px -1px rgb(15 23 42 / 0.04)',
        elevated: '0 10px 28px -10px rgb(15 23 42 / 0.12), 0 2px 6px -2px rgb(15 23 42 / 0.05)',
      },
    },
  },
  plugins: [],
}

export default config
