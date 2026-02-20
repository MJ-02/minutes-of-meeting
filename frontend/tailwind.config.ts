import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
    darkMode: "class",
    content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
        extend: {
                colors: {
                        background: 'var(--background)',
                        foreground: 'var(--foreground)',
                        card: {
                                DEFAULT: 'var(--card)',
                                foreground: 'var(--card-foreground)'
                        },
                        popover: {
                                DEFAULT: 'var(--popover)',
                                foreground: 'var(--popover-foreground)'
                        },
                        primary: {
                                DEFAULT: 'var(--primary)',
                                foreground: 'var(--primary-foreground)'
                        },
                        secondary: {
                                DEFAULT: 'var(--secondary)',
                                foreground: 'var(--secondary-foreground)'
                        },
                        muted: {
                                DEFAULT: 'var(--muted)',
                                foreground: 'var(--muted-foreground)'
                        },
                        accent: {
                                DEFAULT: 'var(--accent)',
                                foreground: 'var(--accent-foreground)'
                        },
                        destructive: {
                                DEFAULT: 'var(--destructive)',
                                foreground: 'var(--destructive-foreground)'
                        },
                        border: 'var(--border)',
                        input: 'var(--input)',
                        ring: 'var(--ring)',
                        success: 'var(--success)',
                        warning: 'var(--warning)',
                        error: 'var(--error)',
                        chart: {
                                '1': 'var(--chart-1)',
                                '2': 'var(--chart-2)',
                                '3': 'var(--chart-3)',
                                '4': 'var(--chart-4)',
                                '5': 'var(--chart-5)'
                        },
                        beige: {
                                50: '#FDFCFB',
                                100: '#FAF8F5',
                                200: '#F5F1EB',
                                300: '#EDE8E0',
                                400: '#E0D9CD',
                                500: '#D4CAA0',
                                600: '#C9A227',
                        },
                        brown: {
                                400: '#A08B70',
                                500: '#8B7355',
                                600: '#6B5B45',
                        },
                        text: {
                                primary: '#3D3D3D',
                                secondary: '#6B6B6B',
                        }
                },
                borderRadius: {
                        lg: '0',
                        md: '0',
                        sm: '0',
                        none: '0'
                },
                boxShadow: {
                        'soft': '0 2px 8px rgba(139, 115, 85, 0.08)',
                        'medium': '0 4px 16px rgba(139, 115, 85, 0.12)',
                        'large': '0 8px 32px rgba(139, 115, 85, 0.16)',
                        'card': '0 2px 12px rgba(139, 115, 85, 0.1)',
                        'hover': '0 6px 20px rgba(139, 115, 85, 0.15)',
                }
        }
  },
  plugins: [tailwindcssAnimate],
};
export default config;
