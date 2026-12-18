/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: '1rem',
        sm: '1.5rem',
        lg: '2rem',
      },
      screens: {
        '2xl': '1280px',
      },
    },
    extend: {
      fontFamily: {
        sans: [
          '"Inter Variable"',
          'Inter',
          'system-ui',
          '"Hiragino Sans"',
          '"Apple SD Gothic Neo"',
          '"PingFang SC"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
        display: [
          '"Be Vietnam Pro"',
          '"Inter Variable"',
          'system-ui',
          'sans-serif',
        ],
        body: [
          '"Inter Variable"',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          '"SF Mono"',
          'Menlo',
          'monospace',
        ],
      },
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        xl: 'var(--shadow-xl)',
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
        dropdown: 'var(--shadow-dropdown)',
        modal: 'var(--shadow-modal)',
        glow: 'var(--shadow-glow)',
        float: 'var(--shadow-lg)',
        /* Aliases tương thích ngược */
        subtle: 'var(--shadow-xs)',
        premium: 'var(--shadow-md)',
        'premium-hover': 'var(--shadow-card-hover)',
        'glow-primary': 'var(--shadow-md)',
        'glow-subtle': 'var(--shadow-sm)',
      },
      borderRadius: {
        '3xl': 'calc(var(--radius) + 14px)',
        modal: '18px',
        '2xl': 'calc(var(--radius) + 6px)',
        xl: 'calc(var(--radius) + 4px)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      maxWidth: { reading: '70ch' },
      zIndex: { header: '40', overlay: '50', toast: '60' },
      transitionDuration: {
        fast: 'var(--dur-fast)', base: 'var(--dur-base)', slow: 'var(--dur-slow)',
        micro: 'var(--dur-micro)', button: 'var(--dur-button)', card: 'var(--dur-card)',
        dropdown: 'var(--dur-dropdown)', modal: 'var(--dur-modal)', reveal: 'var(--dur-reveal)',
      },
      transitionTimingFunction: {
        'out-soft': 'var(--ease-out)',
        'out-expo': 'var(--ease-out-expo)',
        spring: 'var(--ease-spring)',
      },
      colors: {
        border: "hsl(var(--border))",
        'border-strong': "hsl(var(--border-strong))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        'surface-elevated': "hsl(var(--surface-elevated))",
        'surface-sunken': "hsl(var(--surface-sunken))",
        'primary-text': "hsl(var(--primary-text))",
        'secondary-blue': "hsl(var(--secondary-blue))",
        navy: "hsl(var(--navy))",
        ink: { DEFAULT: '#14284B', 2: '#233B66', soft: '#B5C8E8' },
        mint: { DEFAULT: '#E6EEFA', 2: '#B5C8E8', surface: '#EEF3FA' },
        amber: { brand: '#F2B632', soft: '#FEF3C7', text: '#92400E' },
        /* Hai màu lấy từ logo: mái nhà và tổ */
        roof: { DEFAULT: 'hsl(var(--roof))', hover: 'hsl(var(--roof-hover))', active: 'hsl(var(--roof-active))', soft: 'hsl(var(--roof-soft))', text: 'hsl(var(--roof-text))' },
        nest: { DEFAULT: 'hsl(var(--nest))', hover: 'hsl(var(--nest-hover))', soft: 'hsl(var(--nest-soft))', text: 'hsl(var(--nest-text))', bright: 'hsl(var(--nest-bright))' },

        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          text: "hsl(var(--primary-text))",
          50: "hsl(var(--primary-50))",
          100: "hsl(var(--primary-100))",
          200: "hsl(var(--primary-200))",
          300: "hsl(var(--primary-300))",
          400: "hsl(var(--primary-400))",
          500: "hsl(var(--primary-500))",
          600: "hsl(var(--primary-600))",
          700: "hsl(var(--primary-700))",
          800: "hsl(var(--primary-800))",
          900: "hsl(var(--primary-900))",
          950: "hsl(var(--primary-950))",
        },

        'brand-accent': {
          DEFAULT: "hsl(var(--brand-accent))",
          foreground: "hsl(var(--brand-accent-foreground))",
          50: "hsl(var(--brand-accent-50))",
          100: "hsl(var(--brand-accent-100))",
          600: "hsl(var(--brand-accent-600))",
          700: "hsl(var(--brand-accent-700))",
        },

        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
          50: "hsl(var(--secondary-50))",
          100: "hsl(var(--secondary-100))",
          200: "hsl(var(--secondary-200))",
          300: "hsl(var(--secondary-300))",
          400: "hsl(var(--secondary-400))",
          500: "hsl(var(--secondary-500))",
          600: "hsl(var(--secondary-600))",
          700: "hsl(var(--secondary-700))",
          800: "hsl(var(--secondary-800))",
          900: "hsl(var(--secondary-900))",
          950: "hsl(var(--secondary-950))",
        },

        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
          50: "hsl(var(--destructive-50))",
          100: "hsl(var(--destructive-100))",
          500: "hsl(var(--destructive-500))",
          600: "hsl(var(--destructive-600))",
          700: "hsl(var(--destructive-700))",
        },

        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
          50: "hsl(var(--success-50))",
          100: "hsl(var(--success-100))",
          500: "hsl(var(--success-500))",
          600: "hsl(var(--success-600))",
          700: "hsl(var(--success-700))",
        },

        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          50: "hsl(var(--warning-50))",
          100: "hsl(var(--warning-100))",
          500: "hsl(var(--warning-500))",
          600: "hsl(var(--warning-600))",
          700: "hsl(var(--warning-700))",
        },

        error: {
          DEFAULT: "hsl(var(--error))",
          foreground: "hsl(var(--error-foreground))",
          50: "hsl(var(--error-50))",
          100: "hsl(var(--error-100))",
          500: "hsl(var(--error-500))",
          600: "hsl(var(--error-600))",
          700: "hsl(var(--error-700))",
        },

        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
          50: "hsl(var(--info-50))",
          100: "hsl(var(--info-100))",
          500: "hsl(var(--info-500))",
          600: "hsl(var(--info-600))",
          700: "hsl(var(--info-700))",
        },

        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },

        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },

        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },

        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },

        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
          6: "hsl(var(--chart-6))",
        },
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "none" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(.96)" },
          to: { opacity: "1", transform: "none" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        shimmer: "shimmer 1.4s infinite",
        "fade-up": "fade-up .42s var(--ease-out) both",
        "scale-in": "scale-in .18s var(--ease-out) both",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
