/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#16282d',
        paper: '#f3f6f6',
        line: '#d9e2e1',
        brand: { DEFAULT: '#0a7d5a', dark: '#075f45', soft: '#e1f2ec' },
        marigold: { DEFAULT: '#f2b01e', soft: '#fdf3d6' },
        danger: { DEFAULT: '#b83227', soft: '#fbe9e7' },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['"Instrument Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
