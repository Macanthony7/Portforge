import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Portforge is plain static files: `npm run build` writes them to out/ and any static host can serve them.
  output: 'export',
}

export default nextConfig
