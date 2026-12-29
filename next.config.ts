import type { NextConfig } from "next";

// Off Vercel (local dev/prod) the Python API runs on :8000 (`npm run dev` starts both). On Vercel, /api/py/* is
// served by the Python function in api/index.py (see vercel.json).
const nextConfig: NextConfig = {
  async rewrites() {
    return !process.env.VERCEL
      ? [{ source: "/api/py/:path*", destination: "http://127.0.0.1:8000/api/py/:path*" }]
      : [];
  },
};

export default nextConfig;
