import type { Metadata, Viewport } from 'next';
import { Toaster } from 'react-hot-toast';
import Providers from '@/components/providers/Providers';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://shopassistai.com'),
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
    'Contemporary Pakistani fashion and lifestyle online store featuring ShopAssist AI smart shopping guidance, high-quality fabric, and curated collections.',
  foundingDate: '2014',
  logo: '/shopassist-logo.svg',
  telephone: '92(0)42 111-738-245',
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'Customer Service',
    email: 'wecare@shopassistai.com',
  },
  address: {
    '@type': 'PostalAddress',
    streetAddress:
      '1.5-Km, Defence Road, Bhobtian Chowk, Off Raiwind Road, Opposite The University of Lahore',
    addressLocality: 'Lahore',
    addressRegion: 'Punjab',
    postalCode: '54000',
    addressCountry: { '@type': 'Country', name: 'PK' },
  },
};

const STORE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'ClothingStore',
  name: 'ShopAssist AI',
  image: '/shopassist-logo.svg',
  url: '/',
  telephone: '92(0)42 111-738-245',
  address: {
    '@type': 'PostalAddress',
    streetAddress:
      '1.5-Km, Defence Road, Bhobtian Chowk, Off Raiwind Road, Opposite The University of Lahore',
    addressLocality: 'Lahore',
    addressRegion: 'Punjab',
    postalCode: '54000',
    addressCountry: { '@type': 'Country', name: 'PK' },
  },
};

const WEBPAGE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': '/',
  description:
    'Contemporary South Asian fashion & lifestyle online store powered by ShopAssist AI intelligent customer care.',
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
    <html lang="en-PK">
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
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3200,
              style: {
                background: '#222222',
                color: '#FFFFFF',
                borderRadius: '10px',
                fontSize: '13px',
                fontFamily: 'var(--font-montserrat)',
                padding: '12px 16px',
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
