/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#16804A',
          greenDark: '#11663B',
          navy: '#17324D',
          navyDark: '#0F2235',
          bg: '#F5F8F6',
        },
      },
    },
  },
  plugins: [],
};
