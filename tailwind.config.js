/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Golos Text"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: {
          DEFAULT: '#F6F5F0',
          subtle: '#EFECE6',
          surface: '#FFFFFF',
          border: '#E2DFD7',
          borderStrong: '#CBC6BA',
        },
        ink: {
          DEFAULT: '#16181A',
          secondary: '#4A4F55',
          muted: '#73787E',
        },
        brand: {
          50: '#ECF6F3',
          100: '#D3EBE3',
          200: '#A8D7C9',
          500: '#1C8568',
          600: '#146C54',
          700: '#0F5441',
          800: '#0B3E30',
        },
      },
      boxShadow: {
        panel: '0 1px 2px rgba(22, 24, 26, 0.04), 0 4px 12px rgba(22, 24, 26, 0.03)',
        elevated: '0 12px 32px -4px rgba(22, 24, 26, 0.12), 0 4px 12px -2px rgba(22, 24, 26, 0.06)',
      },
    },
  },
  plugins: [],
};
