/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        // Internal admin app
        "./projects/internal-app/src/**/*.{html,ts}",
        // Storefront (customer-facing shop)
        "./projects/storefront/src/**/*.{html,ts}",
        // Shared UI kit library
        "./projects/ui-kit/src/**/*.{html,ts}",
        // Shared core library
        "./projects/core/src/**/*.{html,ts}",
    ],
    theme: {
        extend: {
            colors: {
                theme: {
                    primary: 'var(--theme-primary)',
                    secondary: 'var(--theme-secondary)',
                    accent: 'var(--theme-accent)',
                    bg: 'var(--theme-bg)',
                },
                slate: {
                    50: '#f8fafc',
                    100: '#f1f5f9',
                    200: '#e2e8f0',
                    300: '#cbd5e1',
                    400: '#94a3b8',
                    500: '#64748b',
                    600: '#475569',
                    700: '#334155',
                    800: '#1e293b',
                    900: '#0f172a',
                    950: '#020617',
                }
            },
            backgroundImage: {
                'theme-pattern': 'var(--theme-pattern)',
            }
        },
    },
    plugins: [],
}
