import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/api/opportunities'],
        disallow: ['/dashboard/', '/admin/', '/api/', '/auth/', '/fix-admin', '/debug'],
      },
      {
        userAgent: ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'],
        allow: ['/', '/api/opportunities'],
        disallow: ['/dashboard/', '/admin/', '/api/', '/auth/'],
      },
    ],
    sitemap: 'https://www.el7lm.com/sitemap.xml',
    host: 'https://www.el7lm.com',
  };
}
