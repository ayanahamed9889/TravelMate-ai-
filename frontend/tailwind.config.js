/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      // One brand palette for the whole app: Royal Indigo + Sunset Saffron (+ emerald for money/success)
      colors: {
        primary: '#1e1b4b',    // Royal Indigo
        secondary: '#f97316',  // Sunset Saffron
        tertiary: '#059669',   // Emerald - costs, success
        surface: '#faf8ff',
        surfaceDim: '#d2d9f4',
        onSurface: '#131b2e',
        outline: '#787680',
      },
      keyframes: {
        blob: { '0%,100%': { transform: 'translate(0,0) scale(1)' }, '33%': { transform: 'translate(40px,-50px) scale(1.12)' }, '66%': { transform: 'translate(-30px,30px) scale(0.92)' } },
        floaty: { '0%,100%': { transform: 'translateY(0) rotate(var(--r,0deg))' }, '50%': { transform: 'translateY(-14px) rotate(var(--r,0deg))' } },
        twinkle: { '0%,100%': { opacity: '0.15', transform: 'scale(0.8)' }, '50%': { opacity: '0.9', transform: 'scale(1.3)' } },
        fly: { '0%': { transform: 'translate(-12vw, 8vh) rotate(8deg)', opacity: '0' }, '10%': { opacity: '0.9' }, '90%': { opacity: '0.9' }, '100%': { transform: 'translate(110vw, -14vh) rotate(8deg)', opacity: '0' } },
        gradientx: { '0%,100%': { backgroundPosition: '0% 50%' }, '50%': { backgroundPosition: '100% 50%' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        kenburns: { '0%': { transform: 'scale(1)' }, '100%': { transform: 'scale(1.14)' } },
        rise: { '0%': { opacity: '0', transform: 'translateY(18px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        blob: 'blob 18s ease-in-out infinite',
        floaty: 'floaty 6s ease-in-out infinite',
        twinkle: 'twinkle 4s ease-in-out infinite',
        fly: 'fly 26s linear infinite',
        gradientx: 'gradientx 8s ease infinite',
        kenburns: 'kenburns 9s ease-out forwards',
        shimmer: 'shimmer 1.4s infinite',
        rise: 'rise 0.6s ease-out both',
      },
      boxShadow: {
        glass: '0 4px 20px -2px rgba(15, 23, 42, 0.04), 0 2px 6px -1px rgba(15, 23, 42, 0.02)',
        glow: '0 10px 25px -4px rgba(249, 115, 22, 0.25)',
        float: '0 20px 40px -12px rgba(30, 27, 75, 0.35)',
      },
    },
  },
  plugins: [],
};
