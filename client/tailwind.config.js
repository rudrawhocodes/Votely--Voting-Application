/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: '#F7F4EE',
        surface: '#FDFBF7',
        text: {
          primary: '#1F1B16',
          secondary: '#5E554A',
          tertiary: '#7B7266',
        },
        border: '#E5E0D8',
        accent: {
          DEFAULT: '#0071E3',
          hover: '#0077ED',
          light: '#E8F1FE',
        },
        success: '#16A34A',
        warning: '#B45309',
        error: '#DC2626',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'San Francisco', 'Helvetica Neue', 'sans-serif'],
      },
      fontSize: {
        'display': ['3.5rem', { lineHeight: '1.1', fontWeight: '500', letterSpacing: '-0.02em' }],
        'title': ['2rem', { lineHeight: '1.2', fontWeight: '500', letterSpacing: '-0.01em' }],
        'heading': ['1.25rem', { lineHeight: '1.3', fontWeight: '500', letterSpacing: '-0.01em' }],
        'subheading': ['1.0625rem', { lineHeight: '1.4', fontWeight: '400' }],
        'body': ['0.9375rem', { lineHeight: '1.5', fontWeight: '400' }],
        'small': ['0.8125rem', { lineHeight: '1.5', fontWeight: '400' }],
        'caption': ['0.75rem', { lineHeight: '1.4', fontWeight: '500' }],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      borderRadius: {
        'xl': '0.75rem',
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
      boxShadow: {
        'soft': '0 1px 2px rgba(0,0,0,0.04)',
        'card': '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
        'elevated': '0 8px 24px rgba(0,0,0,0.08), 0 2px 6px rgba(0,0,0,0.04)',
      },
    },
  },
  plugins: [],
}
