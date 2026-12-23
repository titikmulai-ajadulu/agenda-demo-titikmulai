import path from 'path'
import type { NextConfig } from 'next'

// Situs statis murni (tanpa server / database): hasil build ada di folder "out".
const nextConfig: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.symlinks = false
    webpackConfig.resolve.alias = {
      ...webpackConfig.resolve.alias,
      exceljs$: path.resolve(process.cwd(), 'node_modules/exceljs/dist/exceljs.min.js'),
    }
    return webpackConfig
  },
  poweredByHeader: false,
  typescript: { ignoreBuildErrors: false },
}

export default nextConfig
