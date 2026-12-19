/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#7251E8',
          deep: '#4930A8',
          50: '#F5F2FF',
          100: '#ECE6FF',
          200: '#DCD1FF',
          300: '#B9A5FF',
          400: '#9A7DF8',
          500: '#7251E8',
          600: '#5F3FD4',
          700: '#4930A8',
          800: '#3B2689',
          900: '#2E1E6B',
        },
        secondary: '#B9A5FF',
        lavender: '#B9A5FF',
        background: '#F7F5FC',
        surface: '#FFFFFF',
        dark: {
          DEFAULT: '#211B35',
          bg: '#0E0C17',
          surface: '#161324',
          elevated: '#201B33',
          border: '#2E2847',
        },
        accent: {
          DEFAULT: '#F5C76A',
          soft: '#FFF7E4',
          dark: '#D9A744',
        },
      },
      fontFamily: {
        sans: ['"Cairo"', '"IBM Plex Sans Arabic"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(33, 27, 53, 0.05), 0 1px 4px -1px rgba(114, 81, 232, 0.04)',
        card: '0 12px 32px -12px rgba(33, 27, 53, 0.08), 0 4px 12px -4px rgba(114, 81, 232, 0.05)',
        glow: '0 10px 28px -6px rgba(114, 81, 232, 0.36)',
        glass: '0 8px 32px rgba(33, 27, 53, 0.08)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '1.75rem',
      },
    },
  },
  plugins: [],
};
