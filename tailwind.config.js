/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cafe: {
          950: '#0d0b0a', // Deep Roasted Espresso
          900: '#14110f', // Dark Mocha
          850: '#1a1613', // Warm Roast Surface
          800: '#231d19', // Hazelnut Surface
          700: '#322b24', // Warm Charcoal Border
          amber: {
            light: '#fbbf24',
            DEFAULT: '#e59b20', // Signature Warm Amber Crema
            dark: '#b45309',
            glow: '#f59e0b',
          },
          crimson: {
            light: '#f43f5e',
            DEFAULT: '#e11d48', // Rich Bordeaux Crimson (Tasteful Cafe Red)
            dark: '#9f1239',
            glow: '#fb7185',
          },
          cream: {
            100: '#fdfaf6',
            200: '#f7f2ea',
            300: '#ede4d6',
          }
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        display: ['Outfit', 'sans-serif'],
      },
      boxShadow: {
        'warm-amber': '0 0 25px rgba(229, 155, 32, 0.28)',
        'warm-crimson': '0 0 25px rgba(225, 29, 72, 0.25)',
        'cafe-card': '0 10px 30px -10px rgba(0, 0, 0, 0.5), 0 0 1px 1px rgba(229, 155, 32, 0.1)',
      },
      animation: {
        'pulse-glow': 'pulseGlow 3s infinite ease-in-out',
        'steam': 'steamRise 4s infinite linear',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { opacity: '0.4', transform: 'scale(1)' },
          '50%': { opacity: '0.8', transform: 'scale(1.05)' },
        },
        steamRise: {
          '0%': { transform: 'translateY(0) scale(1)', opacity: '0.6' },
          '100%': { transform: 'translateY(-40px) scale(1.6)', opacity: '0' },
        }
      }
    },
  },
  plugins: [],
}
