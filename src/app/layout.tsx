import type { Metadata, Viewport } from 'next';
import { Montserrat, Cormorant_Garamond } from 'next/font/google';
import CustomToaster from '@/components/ui/CustomToaster';
import Providers from '@/components/providers/Providers';
import './globals.css';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-montserrat',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

function getMetadataBase(): URL {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '').trim();
  if (!raw) return new URL('https://shopassistai.com');
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return new URL('https://shopassistai.com');
  }
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    default: "Unstitched & Pret Women's Clothing – ShopAssist AI",
    template: '%s | ShopAssist AI',
  },
  description:
    "ShopAssist AI offers online shopping for unstitched clothes, women's ready to wear, dresses, fragrances, western wear, and curated winter fashion.",
  keywords: [
    'ShopAssist AI',
    'Unstitched',
    'ShopAssist AI Unstitched',
    'Three Piece',
    'Two Piece',
    'Embroidered',
    'Ready To Wear',
    'Western Wear',
    'Blouse',
    'Shalwar',
    'Jeans',
    'Chiffon Dupatta',
    'Silk Dupatta',
    'Khaddar',
    'Lawn',
    'Perfumes',
    'Luxury Pret',
    'Kurti',
    'Winter Collection',
    'Digital Print',
  ],
  authors: [{ name: 'ShopAssist AI' }],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    siteName: 'ShopAssist AI',
    url: '/',
    title: "Unstitched & Pret Women's Clothing – ShopAssist AI",
    description:
      "ShopAssist AI offers online shopping for unstitched clothes, women's ready to wear, dresses, fragrances, western wear, and curated winter fashion.",
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "Unstitched & Pret Women's Clothing – ShopAssist AI",
    description:
      "ShopAssist AI offers online shopping for unstitched clothes, women's ready to wear, dresses, fragrances, western wear, and curated winter fashion.",
  },
  icons: {
    icon: [
      { url: '/shopassist-mark.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico' },
    ],
  },
  formatDetection: {
    telephone: false,
  },
};

const ORGANIZATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'ShopAssist AI',
  url: '/',
  description:
    'Contemporary US fashion and lifestyle online store featuring ShopAssist AI smart shopping guidance, high-quality fabric, and curated collections.',
  foundingDate: '2014',
  logo: '/shopassist-logo.svg',
  telephone: '+1 (212) 555-0194',
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'Customer Service',
    email: 'wecare@shopassistai.com',
  },
  address: {
    '@type': 'PostalAddress',
    streetAddress: '350 Fifth Avenue, Suite 4200',
    addressLocality: 'New York',
    addressRegion: 'NY',
    postalCode: '10118',
    addressCountry: { '@type': 'Country', name: 'US' },
  },
};

const STORE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'ClothingStore',
  name: 'ShopAssist AI',
  image: '/shopassist-logo.svg',
  url: '/',
  telephone: '+1 (212) 555-0194',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '350 Fifth Avenue, Suite 4200',
    addressLocality: 'New York',
    addressRegion: 'NY',
    postalCode: '10118',
    addressCountry: { '@type': 'Country', name: 'US' },
  },
};

const WEBPAGE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': '/',
  description:
    'Contemporary US fashion & lifestyle online store powered by ShopAssist AI intelligent customer care.',
  name: 'ShopAssist AI',
  url: '/',
  isPartOf: {
    '@type': 'WebSite',
    '@id': '/',
    name: 'ShopAssist AI',
    url: '/',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-US" className={`${montserrat.variable} ${cormorant.variable}`}>
      <body className="font-sans bg-white text-[#222222] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(STORE_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBPAGE_SCHEMA) }}
        />
        <Providers>
          {children}
          <CustomToaster />
        </Providers>
      </body>
    </html>
  );
}
