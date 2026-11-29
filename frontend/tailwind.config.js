/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#6366F1',
          hover: '#4F46E5',
          tint: '#EEF2FF',
          foreground: '#FFFFFF',
          glow: '#818CF8',
        },
        teal: {
          DEFAULT: '#14B8A6',
          hover: '#0D9488',
          tint: '#CCFBF1',
          foreground: '#FFFFFF',
        },
        success: {
          DEFAULT: '#22C55E',
          tint: '#DCFCE7',
          foreground: '#FFFFFF',
        },
        warning: {
          DEFAULT: '#F59E0B',
          tint: '#FEF3C7',
          foreground: '#FFFFFF',
        },
        danger: {
          DEFAULT: '#EF4444',
          tint: '#FEE2E2',
          foreground: '#FFFFFF',
        },
        accent: {
          DEFAULT: '#F472B6',
          tint: '#FCE7F3',
          foreground: '#FFFFFF',
        },
        neutral: {
          50: '#F8FAFC',
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          800: '#1E293B',
          900: '#0F172A',
        },
        background: '#F8FAFC',
        surface: '#FFFFFF',
        border: '#E2E8F0',
        'text-primary': '#0F172A',
        'text-muted': '#64748B',
        'text-body': '#334155',
      },
      borderRadius: {
        card: '12px',
        input: '8px',
        button: '8px',
        xl: '16px',
        full: '9999px',
      },
      boxShadow: {
        sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        md: '0 4px 6px -1px rgb(0 0 0 / 0.08), 0 2px 4px -2px rgb(0 0 0 / 0.06)',
        hover: '0 10px 15px -3px rgb(0 0 0 / 0.08), 0 4px 6px -4px rgb(0 0 0 / 0.05)',
        glow: '0 0 20px rgb(99 102 241 / 0.25)',
        'glow-teal': '0 0 20px rgb(20 184 166 / 0.25)',
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      animation: {
        'fade-in': 'fadeIn 150ms ease-out',
        'slide-up': 'slideUp 200ms ease-out',
        'pulse-soft': 'pulseSoft 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
      },
    },
  },
  plugins: [],
};
