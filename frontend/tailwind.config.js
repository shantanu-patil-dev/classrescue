/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-muted': 'var(--bg-surface-muted)',
        'surface-hover': 'var(--bg-surface-hover)',
        ink: 'var(--text-primary)',
        'ink-secondary': 'var(--text-secondary)',
        'ink-muted': 'var(--text-muted)',
        line: 'var(--border-subtle)',
        'line-strong': 'var(--border-strong)',
        midnight: {
          DEFAULT: '#111827',
          deep: '#0B1120',
          soft: '#1F2937',
          border: '#1E293B',
        },
        brand: {
          indigo: '#6366F1',
          violet: '#8B5CF6',
          cyan: '#06B6D4',
          emerald: '#10B981',
          lavender: '#F5F3FF',
        },
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(17, 24, 39, 0.04)',
        card: '0 2px 10px rgba(99, 102, 241, 0.05), 0 1px 3px rgba(17, 24, 39, 0.04)',
        glow: '0 8px 24px -4px rgba(99, 102, 241, 0.35)',
        elevated: '0 20px 48px -8px rgba(17, 24, 39, 0.18), 0 4px 12px rgba(99, 102, 241, 0.08)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 55%, #06B6D4 100%)',
        'brand-indigo': 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
        'brand-cyan': 'linear-gradient(135deg, #06B6D4 0%, #6366F1 100%)',
        'brand-emerald': 'linear-gradient(135deg, #10B981 0%, #06B6D4 100%)',
      },
    },
  },
  plugins: [],
};
