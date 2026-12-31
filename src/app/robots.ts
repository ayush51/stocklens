import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/pricing", "/legal"],
        disallow: [
          "/api/",
          "/dashboard",
          "/portfolios",
          "/companies",
          "/theses",
          "/alerts",
          "/settings",
          "/signal-convergence",
          "/earnings",
          "/imports",
          "/journal",
          "/scenarios",
          "/auth",
        ],
      },
    ],
  };
}
