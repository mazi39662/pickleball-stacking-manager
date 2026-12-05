/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#14213D',
          50: '#EEF2F9',
          100: '#D5DFF0',
          200: '#ACC0E1',
          300: '#7E9BCE',
          400: '#4F74B7',
          500: '#2E5194',
          600: '#203B6E',
          700: '#182C53',
          800: '#14213D',
          900: '#0D1629',
        },
        winner: '#16A34A',
        loser: '#DC2626',
        waiting: '#F59E0B',
        playing: '#2563EB',
        surface: '#FFFFFF',
        canvas: '#F8FAFC',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
