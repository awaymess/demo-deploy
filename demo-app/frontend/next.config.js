/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  async rewrites() {
    const backendUrl = process.env.INTERNAL_API_URL || 'http://demo-app-backend:4000';
    return [
      { source: '/health', destination: `${backendUrl}/health` },
      { source: '/api/:path*', destination: `${backendUrl}/api/:path*` },
    ];
  },
};
module.exports = nextConfig;
