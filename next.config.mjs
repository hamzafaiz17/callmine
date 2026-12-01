/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: false,
    poweredByHeader: false,
    eslint: { ignoreDuringBuilds: true },
    serverExternalPackages: ['@prisma/client', 'bcryptjs', 'nodemailer'],
    async headers() {
        // Mirrors App\Http\Middleware\SecureHeaders, while allowing /f/* to be embedded in iframes.
        return [
            {
                source: '/:path*',
                headers: [
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                    { key: 'X-XSS-Protection', value: '0' },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(self), geolocation=()',
                    },
                ],
            },
            {
                source: '/((?!f/).*)',
                headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
            },
        ];
    },
};

export default nextConfig;
