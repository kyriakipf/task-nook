/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], serif: ['Fraunces', 'Georgia', 'serif'] },
      colors: { sage: 'var(--sage)', cream: 'var(--bg)', ink: 'var(--text)' },
    },
  },
  plugins: [],
}
