import ClarityProvider from '@/components/analytics/ClarityProvider';
import ClarityScript from '@/components/analytics/ClarityScript';
import ClarityUserTracker from '@/components/analytics/ClarityUserTracker';
import GoogleTagManager from '@/components/analytics/GoogleTagManager';
import GTMDataLayer from '@/components/analytics/GTMDataLayer';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import HydrationFix from '@/components/security/HydrationFix';
import ReactErrorBoundary from '@/components/security/ReactErrorBoundary';
import { cairo, inter } from '@/lib/fonts';
import '@mantine/core/styles.css';
import type { Metadata, Viewport } from 'next';
import { Toaster } from 'react-hot-toast';
import 'react-toastify/dist/ReactToastify.css';
import '../styles/analytics.css';
import './globals.css';
import '../styles/website.css';
import { Providers } from './providers';
import '@/lib/utils/initialize-location-fix';
import '@/lib/supabase/connection-fix';
import '@/utils/console-filter';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)',  color: '#0f172a' },
  ],
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: {
    default: 'El7lm | اختبارات كرة القدم وفرص الاحتراف واكتشاف المواهب الكروية',
    template: '%s | El7lm',
  },
  description:
    'منصة الحلم (El7lm): اكتشف تجارب الأداء واختبارات الأندية وفرص الاحتراف والبطولات الدولية للاعبي كرة القدم، وتواصل مع الأندية والأكاديميات والوكلاء المعتمدين مع المدرب الذكي نسر (Nisr AI). Football trials, pro club scouting & player opportunities worldwide.',
  keywords: [
    'تجارب أداء كرة القدم',
    'اختبارات كرة القدم',
    'فرص احتراف كرة القدم',
    'اكتشاف مواهب كرة القدم',
    'اختبارات الأندية الرياضية',
    'وكلاء لاعبين معتمدين',
    'أكاديميات كرة القدم',
    'بطولات كرة قدم للشباب',
    'المدرب الذكي نسر',
    'football trials',
    'pro football scouting',
    'soccer tryouts',
    'football opportunities',
    'Nisr AI football coach',
    'El7lm',
  ],
  authors: [{ name: 'El7lm Sports Platform' }],
  creator: 'El7lm',
  publisher: 'El7lm',
  metadataBase: new URL('https://www.el7lm.com'),
  manifest: '/manifest.json',
  alternates: {
    canonical: 'https://www.el7lm.com/',
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  },
  openGraph: {
    title: 'El7lm | اختبارات كرة القدم وفرص الاحتراف واكتشاف المواهب',
    description:
      'اكتشف فرص الاحتراف وتجارب الأداء في الأندية والأكاديميات والبطولات الدولية، وابدأ رحلتك الكروية مع المدرب الذكي نسر (Nisr AI).',
    url: 'https://www.el7lm.com',
    siteName: 'El7lm',
    images: [
      {
        url: '/images/hero-1.jpg',
        width: 1200,
        height: 630,
        alt: 'El7lm Football Trials & Scouting Platform',
      },
      {
        url: '/el7lm-logo.png',
        width: 500,
        height: 500,
        alt: 'El7lm Logo',
      },
    ],
    locale: 'ar_QA',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'El7lm | اختبارات كرة القدم وفرص الاحتراف واكتشاف المواهب',
    description:
      'تجارب أداء كرة القدم وفرص الاحتراف مع الأندية والأكاديميات والوكلاء المعتمدين والمدرب الذكي نسر.',
    images: ['/images/hero-1.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'El7lm',
      alternateName: ['منصة الحلم', 'El7lm Sports Platform'],
      url: 'https://www.el7lm.com',
      logo: 'https://www.el7lm.com/assets/img/logo-emblem.png',
      email: 'info@el7lm.com',
      telephone: '+97470542458',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Doha',
        addressCountry: 'QA',
      },
      sameAs: [
        'https://play.google.com/store/apps/details?id=com.el7lm.el7lm_mobile',
        'https://www.youtube.com/@el7lm25',
        'https://www.instagram.com/hagzzel7lm/',
        'https://www.facebook.com/profile.php?id=61577797509887',
        'https://www.tiktok.com/@meskel7lm',
      ],
    },
    {
      '@type': 'WebSite',
      name: 'El7lm - Football Trials, Pro Scouting & Opportunities',
      url: 'https://www.el7lm.com',
      inLanguage: ['ar', 'en', 'fr', 'es', 'pt'],
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://www.el7lm.com/explore?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'MobileApplication',
      name: 'El7lm - الحلم',
      operatingSystem: 'ANDROID',
      applicationCategory: 'SportsApplication',
      downloadUrl:
        'https://play.google.com/store/apps/details?id=com.el7lm.el7lm_mobile',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={`${inter.variable} ${cairo.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <GoogleTagManager gtmId={process.env.NEXT_PUBLIC_GTM_ID || 'GTM-WR4X2BD8'} />
        <ClarityScript projectId={process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || 't69agqt6n4'} />
        <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700;800;900&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" rel="stylesheet" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
        />
      </head>
      <body className={`${cairo.className} antialiased`}>
        <Providers>
          <ReactErrorBoundary>
            <HydrationFix>
              <ErrorBoundary>
                <ClarityProvider projectId={process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || 't69agqt6n4'}>
                  <ClarityUserTracker />
                  <GTMDataLayer />
                  <main id="main-content" className="flex-grow min-h-screen">
                    {children}
                  </main>
                </ClarityProvider>
              </ErrorBoundary>
            </HydrationFix>
          </ReactErrorBoundary>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#363636',
                color: '#fff',
                fontFamily: 'Cairo, sans-serif',
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
