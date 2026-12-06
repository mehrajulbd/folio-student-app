export default {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["@prisma/client"],
  async headers() {
    return [
      {
        source: "/student/sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/student" },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
    ];
  },
};
