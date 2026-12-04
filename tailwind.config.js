/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0b0618',
        panel: '#160d2e',
        electric: '#a855f7',
        neon: '#facc15',
        teal: { 350: '#2dd4bf' },
      },
      fontFamily: {
        display: ['"Bungee"', 'system-ui', 'sans-serif'],
        body: ['"Outfit"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        pop: { '0%': { transform: 'scale(.6)', opacity: 0 }, '70%': { transform: 'scale(1.08)' }, '100%': { transform: 'scale(1)', opacity: 1 } },
        bump: { '0%,100%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.25)' } },
        fall: { '0%': { transform: 'translateY(-10vh) rotate(0)' }, '100%': { transform: 'translateY(110vh) rotate(720deg)' } },
        glow: { '0%,100%': { boxShadow: '0 0 20px #a855f7aa' }, '50%': { boxShadow: '0 0 45px #facc15cc' } },
      },
      animation: {
        pop: 'pop .45s ease-out both',
        bump: 'bump .5s ease-in-out',
        fall: 'fall linear forwards',
        glow: 'glow 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
