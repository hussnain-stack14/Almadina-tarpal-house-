const apiOrigin = process.env.API_ORIGIN || "http://127.0.0.1:4000";
const target = new URL(apiOrigin);
if (
  target.origin !== apiOrigin ||
  !(
    target.protocol === "https:" ||
    (target.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname))
  )
)
  throw Error("API_ORIGIN requires HTTPS or loopback HTTP");
export default {
  distDir: process.env.ATH_TEST_BUILD === "1" ? ".next-qa" : ".next",
  devIndicators: false,
  images: {
    deviceSizes: [
      480, 640, 750, 828, 1080, 1200, 1280, 1440, 1600, 1920, 2048, 3840,
    ],
    qualities: [60, 75, 85],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; font-src 'self' data:; img-src 'self' data: blob: https:; connect-src 'self'" +
              (process.env.NODE_ENV === "development" ? " ws: wss:" : "") +
              "; worker-src 'self' blob:; media-src 'none'",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: apiOrigin + "/api/:path*",
      },
    ];
  },
};
