/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      {
        source: '/app/knowledge',
        destination: '/app/knowledge-base',
        permanent: true,
      },
    ]
  },
}

export default nextConfig
