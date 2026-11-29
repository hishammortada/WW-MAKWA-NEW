/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f7',
          100: '#d4dde8',
          200: '#a9bcd1',
          300: '#7e9bba',
          400: '#4f6f96',
          500: '#34527a',
          600: '#274263',
          700: '#1d3450',
          800: '#15263d',
          900: '#0f1b2e',
          950: '#0a1320',
        },
        teal: {
          50: '#effcf9',
          100: '#cbf7ee',
          200: '#97eddd',
          300: '#5bdbc8',
          400: '#2ec0b0',
          500: '#17a294',
          600: '#0f8278',
          700: '#106863',
          800: '#115351',
          900: '#124544',
          950: '#042827',
        },
        sand: {
          50: '#fbf8f3',
          100: '#f4ecdc',
          200: '#e8d6b4',
        },
      },
      fontFamily: {
        sans: ['"Cairo"', '"Tajawal"', 'system-ui', 'sans-serif'],
        display: ['"Cairo"', '"Tajawal"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '80%, 100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.6s ease-out both',
        'fade-in': 'fade-in 0.5s ease-out both',
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.215,0.61,0.355,1) infinite',
        'float': 'float 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
