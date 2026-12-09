/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fef7ed',
          100: '#fcecd5',
          200: '#f8d5aa',
          300: '#f3b875',
          400: '#ed923d',
          500: '#e97a1a',
          600: '#da6110',
          700: '#b54810',
          800: '#903914',
          900: '#783214',
          950: '#411708',
        },
      },
    },
  },
  plugins: [],
}
