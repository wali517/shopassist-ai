import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import Category from '@/lib/models/Category';
import Product from '@/lib/models/Product';
import User from '@/lib/models/User';
import Order from '@/lib/models/Order';
import Return from '@/lib/models/Return';
import Ticket from '@/lib/models/Ticket';
import AISession from '@/lib/models/AISession';
import StoreSettings from '@/lib/models/StoreSettings';
import StoreContent from '@/lib/models/StoreContent';
import EmailLog from '@/lib/models/EmailLog';
import { subDays, addDays } from 'date-fns';

const IMG_BASE =
  'https://pk.sapphireonline.pk/dw/image/v2/BKSB_PRD/on/demandware.static/-/Sites-sapphire-master-catalog/default';
const cdnImg = (path: string) => `${IMG_BASE}/${path}?sw=1000&sh=1200`;

const BOOTSTRAP_CATEGORIES = [
  {
    name: 'Ready to Wear',
    slug: 'ready-to-wear',
    description: 'Contemporary stitched silhouettes in Khaddar, Marina, Velvet & Festive ensembles.',
    image:
      'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/rtw_vertical_scroll_d_a2408a41-6eff-400c-ae3a-39909e4e3f9b.webp',
    sortOrder: 1,
  },
  {
    name: 'Unstitched',
    slug: 'unstitched',
    description:
      'Signature 2-piece and 3-piece unstitched fabric collections in Khaddar, Cambric & Cotton Satin.',
    image:
      'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/us_vertical_scroll_d_e4fa899b-8bf6-4480-9f46-b69c18ccf43b.webp',
    sortOrder: 2,
  },
  {
    name: 'WEST',
    slug: 'west',
    description:
      'Modern western tailoring: structured blazers, winter coats, knitwear & tailored silhouettes.',
    image:
      'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/west_vertical_scroll_d_841d1002-1201-4eb2-9e9d-b65bbf1a429e.webp',
    sortOrder: 3,
  },
  {
    name: 'Fragrances',
    slug: 'fragrances',
    description: 'Signature Eau de Parfums and botanical body mists crafted for lasting elegance.',
    image:
      'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/accessories_vertical_scroll_d.webp',
    sortOrder: 4,
  },
];

const BOOTSTRAP_STORE_CONTENT = {
  key: 'global',
  logoUrl: '/shopassist-logo.svg',
  paymentIcons: {
    mastercard:
      'https://pk.sapphireonline.pk/on/demandware.static/Sites-Sapphire-Site/-/default/dw773fb566/images/online_payment_icons-03.svg',
    visa:
      'https://pk.sapphireonline.pk/on/demandware.static/Sites-Sapphire-Site/-/default/dwd105adf9/images/online_payment_icons-01.svg',
  },
  headerTopLinks: [
    { label: 'WOMAN', href: '/category/ready-to-wear', underlined: true },
    { label: 'FRAGRANCES', href: '/category/fragrances', underlined: false },
  ],
  drawerTabs: [
    {
      tab: 'WOMAN',
      items: [
        { label: 'NEW IN', href: '/products?featured=true' },
        {
          label: 'READY TO WEAR',
          href: '/category/ready-to-wear',
          sublinks: [
            { label: 'Winter Arrivals', href: '/category/ready-to-wear' },
            { label: 'Printed Khaddar Peshwas', href: '/products/printed-khaddar-peshwas' },
            { label: 'Embroidered Dobby & Marina', href: '/category/ready-to-wear?sort=newest' },
            { label: 'Festive Velvet Suits', href: '/products/2-piece-embroidered-velvet-suit' },
          ],
        },
        {
          label: 'UNSTITCHED',
          href: '/category/unstitched',
          sublinks: [
            { label: 'Winter ’26 Khaddar 3PC', href: '/category/unstitched' },
            {
              label: 'Embroidered Khaddar',
              href: '/products/3-piece-embroidered-premium-khaddar-suit-blush',
            },
            { label: 'Printed Khaddar', href: '/products/3-piece-printed-premium-khaddar-suit' },
            {
              label: 'Cotton Satin Archive',
              href: '/products/3-piece-embroidered-cotton-satin-suit',
            },
          ],
        },
        {
          label: 'WEST',
          href: '/category/west',
          sublinks: [
            { label: 'Coats & Blazers', href: '/category/west' },
            { label: 'Knitwear & Cardigans', href: '/products/double-breasted-knit-cardigan' },
            { label: 'Dresses', href: '/products/faux-suede-knot-dress' },
          ],
        },
        { label: 'MODEST WEAR', href: '/products?search=Peshwas' },
        { label: 'COMBO PICKS', href: '/products?category=combo-picks' },
        { label: 'SPECIAL OFFERS', href: '/products?sale=true' },
        { label: 'VIEW ALL WOMAN', href: '/products' },
      ],
    },
    {
      tab: 'FRAGRANCES',
      items: [
        { label: 'ALL FRAGRANCES', href: '/category/fragrances' },
        {
          label: 'EAU DE PARFUM',
          href: '/category/fragrances',
          sublinks: [
            { label: 'Rouge — 100ml', href: '/products/rouge' },
            { label: 'No.9 — 100ml', href: '/products/no-9' },
            { label: 'Echo — 100ml', href: '/products/echo' },
          ],
        },
        {
          label: 'BODY MISTS',
          href: '/products/all-about-matcha-original',
          sublinks: [{ label: 'All About Matcha', href: '/products/all-about-matcha-original' }],
        },
      ],
    },
    {
      tab: 'THE EDIT',
      items: [
        { label: 'WINTER ’26 CAMPAIGN', href: '/category/unstitched' },
        { label: 'SHAWL & KHADDAR EDIT', href: '/category/unstitched' },
        { label: 'READY TO WEAR DROP', href: '/category/ready-to-wear' },
        { label: 'WEST WINTER TAILORING', href: '/category/west' },
        { label: 'SIGNATURE SCENTS', href: '/category/fragrances' },
      ],
    },
  ],
  editSpotlights: [
    {
      title: 'UNSTITCHED WINTER ’26',
      subtitle: 'Embroidered & Printed Khaddar 3-Piece',
      href: '/category/unstitched',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/us_vertical_scroll_d_e4fa899b-8bf6-4480-9f46-b69c18ccf43b.webp',
    },
    {
      title: 'READY TO WEAR',
      subtitle: 'Velvet, Marina & Dobby',
      href: '/category/ready-to-wear',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/rtw_vertical_scroll_d_a2408a41-6eff-400c-ae3a-39909e4e3f9b.webp',
    },
    {
      title: 'WEST WINTER TAILORING',
      subtitle: 'Coats, Blazers & Knitwear',
      href: '/category/west',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/west_vertical_scroll_d_841d1002-1201-4eb2-9e9d-b65bbf1a429e.webp',
    },
    {
      title: 'FRAGRANCES',
      subtitle: 'Signature Eau de Parfums',
      href: '/category/fragrances',
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/accessories_vertical_scroll_d.webp',
    },
  ],
  heroSlides: [
    {
      id: 1,
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/winter_new_arrivals_slider.webp',
      mobileImage:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/winter_new_arrivals_mobile.webp',
      heading: 'WINTER NEW ARRIVALS',
      links: [
        { label: 'UNSTITCHED', href: '/category/unstitched' },
        { label: 'READY TO WEAR', href: '/category/ready-to-wear' },
      ],
    },
    {
      id: 2,
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/west_new_arrivals_slider.webp',
      mobileImage:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/west_new_arrivals_mobile.webp',
      heading: 'WINTER NEW ARRIVALS\nWEST',
      links: [{ label: 'SHOP NOW', href: '/category/west' }],
    },
    {
      id: 3,
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/the_velvet_edit_slider.webp',
      mobileImage:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/The_velvet_edit_mobile.webp',
      heading: 'THE VELVET EDIT',
      links: [{ label: 'SHOP NOW', href: '/products?search=velvet' }],
    },
  ],
  newInCards: [
    {
      label: 'BEST OF WINTER',
      href: '/products?sort=bestselling',
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/best_of_winter_d.webp',
    },
    {
      label: 'INTO THE EVENING',
      href: '/products?search=velvet',
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/into_the_evening_d.webp',
    },
    {
      label: 'NEW ACADEMIA',
      href: '/category/west',
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/new_in_new_academia_d.webp',
    },
    {
      label: 'SANAM SAEED x SHOPASSIST AI',
      href: '/category/ready-to-wear',
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/sanam_saeed_d.webp?v=1795425859',
    },
    {
      label: 'KHADDAR PICKS',
      href: '/products?search=khaddar',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/khaddar_picks_d_66e1335b-439b-4242-93a1-c804f1c71013.webp',
    },
    {
      label: 'SHAWL OUTFITS',
      href: '/category/unstitched',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/shawl_outfits_d_1e4c357f-3787-4aac-bd5f-0d3f511cc6cf.webp',
    },
  ],
  verticalShowcase: [
    {
      id: 'rtw',
      title: 'READY TO WEAR',
      description:
        'Experience the quintessence of enduring artistry and elegance crafted to perfection.',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/rtw_vertical_scroll_d_a2408a41-6eff-400c-ae3a-39909e4e3f9b.webp',
      mobileImage:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/rtw_vertical_scroll_m_d0c231c9-8900-4ff0-939a-911018946f39.webp',
      links: [
        { label: 'SHIRTS', href: '/products?category=ready-to-wear&search=shirt' },
        { label: 'BOTTOMS', href: '/products?category=ready-to-wear&search=pants' },
        { label: 'DUPATTAS', href: '/products?search=shawl' },
      ],
    },
    {
      id: 'unstitched',
      title: 'UNSTITCHED',
      description:
        'Discover statement fabrics, defined by craft, texture and intricate embroideries.',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/us_vertical_scroll_d_e4fa899b-8bf6-4480-9f46-b69c18ccf43b.webp',
      mobileImage:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/us_vertical_scroll_m_a58d461c-c3fc-4de2-ae4d-293c3a0c9c18.webp',
      links: [
        { label: 'SUKOON', href: '/category/unstitched' },
        { label: 'ANDAAZ', href: '/products?category=unstitched&search=khaddar' },
        { label: 'RAUNAK', href: '/products?category=unstitched&search=printed' },
      ],
    },
    {
      id: 'west',
      title: 'WEST',
      description:
        'Lightweight fabrics and relaxed silhouettes, made for the ease of transitional days.',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/west_vertical_scroll_d_841d1002-1201-4eb2-9e9d-b65bbf1a429e.webp',
      mobileImage:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/west_vertical_scroll_m_450fdd31-d6e4-4cec-a92b-ff9d1d3e4899.webp',
      links: [
        { label: 'TOPS', href: '/products?category=west&search=sweater' },
        { label: 'DRESSES', href: '/products?category=west&search=dress' },
        { label: 'COATS & BLAZERS', href: '/category/west' },
      ],
    },
    {
      id: 'accessories',
      title: 'ACCESSORIES',
      description:
        'Discover the perfect statement pieces made to complement every look this season.',
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/accessories_vertical_scroll_d.webp',
      mobileImage:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/accessories_vertical_scroll_m.webp',
      links: [
        { label: 'FRAGRANCES', href: '/category/fragrances' },
        { label: 'BODY MISTS', href: '/products/all-about-matcha-original' },
      ],
    },
  ],
  trendGrid: [
    {
      title: 'WINTER BLUES',
      href: '/products?color=Blue',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/tile_1_d_067224d4-1e8c-45b0-9f1b-bd3493fc6ffb.webp',
    },
    {
      title: 'EMBROIDERED ELEGANCE',
      href: '/products?search=embroidered',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/tile_2_d_447d5fb8-5313-41e6-85b7-c48666812a2a.webp',
    },
    {
      title: 'REGAL REDS',
      href: '/products?color=Maroon',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/tile_3_d_63e8acd7-22e7-4560-a178-b17166598d97.webp',
    },
    {
      title: 'WINTER BLACKS',
      href: '/products?color=Black',
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/tile_4_d_d4b93daf-6db1-4ec6-8257-d8c8b93f81f9.webp',
    },
  ],
  trendingTabs: [
    { key: 'ready-to-wear', label: 'READY TO WEAR' },
    { key: 'unstitched', label: 'UNSTITCHED' },
    { key: 'west', label: 'WEST' },
    { key: 'combo-picks', label: 'COMBO PICKS' },
  ],
  inspirationLooks: [
    {
      handle: '@dananeerr',
      quote:
        '"Effortless khaddar tailoring that moves seamlessly from winter mornings to festive dinners."',
      href: '/products/printed-khaddar-peshwas',
      productSlug: 'printed-khaddar-peshwas',
      productName: 'PRINTED KHADDAR PESHWAS',
      sku: '3PCCRSV9122S_999',
      price: 7990,
      color: 'Maroon',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/dananeer_pr_tile_rtw.webp?v=1795612381',
    },
    {
      handle: '@saharblues',
      quote: '"Rich velvet hues and intricate needlework — my favorite piece from the Winter Edit."',
      href: '/products/2-piece-embroidered-velvet-suit',
      productSlug: '2-piece-embroidered-velvet-suit',
      productName: '2 PIECE - EMBROIDERED VELVET SUIT',
      sku: '2PCSTFMG0510_999',
      price: 22990,
      color: 'Pink',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/sahar_hashmi_pr_tile.webp?v=1795433502',
    },
    {
      handle: '@romaisa.khan._',
      quote: '"Warm shawl pairings and cozy prints made for crisp Lahore evenings."',
      href: '/products/3-piece-embroidered-premium-khaddar-suit-beige',
      productSlug: '3-piece-embroidered-premium-khaddar-suit-beige',
      productName: '3 PIECE - EMBROIDERED PREMIUM KHADDAR SUIT',
      sku: 'PESTS26V1010',
      price: 6990,
      color: 'Beige',
      sizes: ['Unstitched 3PC'],
      image: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/romaisa_pr_tile.webp?v=1795169892',
    },
    {
      handle: '@hinaafridiofficial',
      quote: '"Clean silhouettes and statement knit textures that elevate every winter look."',
      href: '/products/asymmetrical-neck-sweater',
      productSlug: 'asymmetrical-neck-sweater',
      productName: 'ASYMMETRICAL NECK SWEATER',
      sku: 'WOTWV1026088_999',
      price: 8990,
      color: 'Off White',
      sizes: ['XS', 'S', 'M', 'L'],
      image:
        'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/hina_afridi_pr_tile.webp?v=1795169891',
    },
  ],
  serviceBar: [
    {
      label: 'ORDER TRACKING',
      href: '/track-order',
      icon: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/fast-delivery_1.png?v=1758652847',
    },
    {
      label: 'EXCHANGES & RETURNS',
      href: '/returns',
      icon: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/return.png?v=1758652847',
    },
    {
      label: 'OUR STORES',
      href: '/contact',
      icon: 'https://cdn.shopify.com/s/files/1/0027/2596/9964/files/shopping-store.png?v=1758652847',
    },
  ],
  searchSuggestions: ["Winter '26", 'Khaddar', 'Velvet', 'West', 'Rouge', 'Cambric'],
  policies: [
    {
      id: 'shipping-1',
      slug: 'shipping',
      title: 'Shipping Policy §1 — Free Shipping & Standard Rates',
      section: 'Shipping Rates & Delivery Times',
      summary:
        'Orders of Rs. 2,000 or more qualify for FREE Standard Nationwide Shipping across Pakistan. Orders under Rs. 2,000 incur a flat Rs. 200 delivery fee. Standard delivery takes 3–5 working days in major cities (Lahore, Karachi, Islamabad) and 5–7 working days nationwide. Express courier delivery is Rs. 450 (1–2 working days).',
      keywords: [
        'shipping',
        'delivery',
        'free shipping',
        'courier',
        'charges',
        'fee',
        'days',
        'how long',
        'tcs',
        'leopard',
        'delay',
        'late',
      ],
    },
    {
      id: 'shipping-2',
      slug: 'shipping',
      title: 'Shipping Policy §2 — Delivery Address Modification',
      section: 'Delivery Address Changes',
      summary:
        'Delivery addresses can be updated anytime before dispatch while order status is Pending or Confirmed via your Order Tracking page or our AI assistant. Once Processing or Shipped begins, our support team opens a courier redirect ticket.',
      keywords: [
        'address',
        'change address',
        'delivery address',
        'wrong address',
        'redirect',
        'modify address',
      ],
    },
    {
      id: 'returns-1',
      slug: 'returns',
      title: 'Return & Exchange Policy §1 — 30-Day Eligibility Window',
      section: 'Return Eligibility',
      summary:
        'ShopAssist AI offers a 30-day return and exchange window from the date of delivery. Items must be unworn, unwashed, with original tags and packaging intact. Fragrances and intimate apparel are non-returnable unless received damaged or defective.',
      keywords: ['return', 'exchange', '30 days', 'eligible', 'eligibility', 'send back', 'tags', 'unworn'],
    },
    {
      id: 'refund-1',
      slug: 'returns',
      title: 'Refund Policy §2 — Processing & Timeline',
      section: 'Refund Workflow',
      summary:
        'Once an eligible return is approved, refunds issue to your original payment method (Stripe Card) within 5–7 business days after inspection, or via store credit/bank transfer for Cash on Delivery orders.',
      keywords: ['refund', 'money back', 'credit', 'card refund', 'how do i get a refund', 'reimbursement'],
    },
    {
      id: 'privacy-1',
      slug: 'privacy',
      title: 'Privacy Policy §1 — Data & Security',
      section: 'Customer Privacy & Payment Security',
      summary:
        'Customer profiles, orders, returns, and support transcripts are stored securely with encrypted credentials and per-tab session isolation. Card payments are processed securely by Stripe Elements and card numbers are never stored on our servers.',
      keywords: ['privacy', 'security', 'data', 'card', 'stripe', 'password', 'safe'],
    },
    {
      id: 'faq-1',
      slug: 'faq',
      title: 'FAQ §1 — Order Cancellation & Modifications',
      section: 'Order Management',
      summary:
        'Orders can be cancelled directly from your Account or Order Tracking page while the status is Pending or Confirmed. After dispatch, request a return once delivered.',
      keywords: ['cancel', 'cancellation', 'stop order', 'modify order'],
    },
    {
      id: 'faq-2',
      slug: 'faq',
      title: 'FAQ §2 — Payment Methods (Stripe & COD)',
      section: 'Payments & Checkout',
      summary:
        'We accept Credit and Debit Cards securely via Stripe as well as Cash on Delivery (COD) nationwide across Pakistan.',
      keywords: ['payment', 'pay', 'stripe', 'card', 'cod', 'cash on delivery', 'visa', 'mastercard'],
    },
    {
      id: 'faq-3',
      slug: 'faq',
      title: 'FAQ §3 — Fabric Care & Sizing',
      section: 'Product Care & Measurements',
      summary:
        'Unstitched Khaddar suits include 3-piece fabric lengths (shirt, dyed trouser, and shawl/dupatta). Ready-to-Wear sizes range from XS to XL matching ShopAssist AI garment measurements. Embroidered velvet and delicate khaddar recommend dry clean or gentle cold wash.',
      keywords: ['size', 'sizing', 'fabric', 'lawn', 'khaddar', 'velvet', 'wash', 'care', 'unstitched', 'measurement'],
    },
  ],
  chatbotGreeting:
    'Welcome to ShopAssist AI! I can help you check order status, track deliveries, initiate eligible returns or refunds, check product availability, change delivery addresses, and answer shipping or return policy questions.',
  chatbotQuickActions: [
    { label: 'Where Is My Order?', prompt: 'My order has not arrived yet. Can you check it?' },
    { label: 'Return a Product', prompt: 'Can I return this product?' },
    { label: 'How to Get Refund', prompt: 'How do I get a refund?' },
    { label: 'Check Availability', prompt: 'Show me fragrances in stock' },
    { label: 'Change Address', prompt: 'Can I change my delivery address?' },
    { label: 'Under Rs. 8,000', prompt: 'Recommend Khaddar outfits under Rs. 8,000' },
  ],
  categoryQuickLinks: [
    { label: "WINTER '26", href: '/products?sort=newest' },
    { label: 'CASUAL', href: '/products?category=ready-to-wear&search=shirt' },
    { label: 'SMART CASUAL', href: '/products?category=ready-to-wear&search=khaddar' },
    { label: 'FORMAL', href: '/products?search=velvet' },
    { label: 'SHIRTS', href: '/products?search=shirt' },
    { label: 'DUPATTAS | SHAWLS', href: '/products?search=shawl' },
    { label: 'BOTTOMS', href: '/products?search=pants' },
    { label: 'UNSTITCHED', href: '/category/unstitched' },
    { label: 'WEST', href: '/category/west' },
  ],
  sizeChart: [
    { size: 'XS', chest: '18"', shoulder: '14"', length: '36"' },
    { size: 'S', chest: '19"', shoulder: '14.5"', length: '37"' },
    { size: 'M', chest: '20.5"', shoulder: '15.25"', length: '38"' },
    { size: 'L', chest: '22"', shoulder: '16"', length: '39"' },
    { size: 'XL', chest: '23.5"', shoulder: '16.75"', length: '40"' },
  ],
  filterOptions: {
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unstitched 3PC', '100ml'],
    colors: ['Black', 'Maroon', 'Beige', 'Pink', 'Blue', 'Brown', 'Teal', 'Red', 'Ivory'],
    pricePresets: [
      { label: 'Under Rs. 5,000', min: '', max: '5000' },
      { label: 'Rs. 5k – 10k', min: '5000', max: '10000' },
      { label: 'Rs. 10k+', min: '10000', max: '' },
    ],
    sortOptions: [
      { value: 'createdAt_desc', label: 'Newest' },
      { value: 'bestselling', label: 'Best Sellers' },
      { value: 'price_desc', label: 'Price High to Low' },
      { value: 'price_asc', label: 'Price Low to High' },
      { value: 'name_asc', label: 'Name: A–Z' },
    ],
  },
};

function buildInitialProducts(categoryDocs: Record<string, { _id: mongoose.Types.ObjectId }>) {
  return [
    {
      name: 'PRINTED KHADDAR PESHWAS',
      slug: 'printed-khaddar-peshwas',
      sku: '3PCCRSV9122S_999',
      price: 7990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Winter RTW',
      images: [
        cdnImg('dwc6466b5c/images/Nov26/campaign/3PCCRSV9122S_999_2.jpg'),
        cdnImg('dw07bcb5c5/images/Nov26/campaign/3PCCRSV9122S_999_3.jpg'),
        cdnImg('dwa70951ff/images/Nov26/campaign/3PCCRSV9122S_999_4.jpg'),
        cdnImg('dw9c5db9e9/images/Nov26/campaign/3PCCRSV9122S_999_5.jpg'),
      ],
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Maroon'],
      material: '100% Pure Winter Khaddar',
      careInstructions: 'Cold gentle hand wash separately. Do not tumble dry. Steam iron inside out.',
      modelInfo: 'Model Height: 5 Feet 6 Inches | Model Wears Size: S',
      description:
        'Step out in style in our printed maroon khaddar peshwas featuring a round neckline with keyhole detailing and graceful panelled flare.',
      shortDescription: 'Regular Fit Maroon Printed Khaddar Peshwas',
      tags: ['winter', 'khaddar', 'peshwas', 'printed', 'rtw', 'ready-to-wear'],
      stock: 42,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 64,
      soldCount: 142,
    },
    {
      name: 'EMBROIDERED MARINA JACKET',
      slug: 'embroidered-marina-jacket',
      sku: '2PCSTCSV984S_999',
      price: 8990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Winter Jackets',
      images: [
        cdnImg('dw21445bd0/images/Nov26/24thNov26/2PCSTCSV984S_999_2.JPG'),
        cdnImg('dw4fc39cd7/images/Nov26/24thNov26/2PCSTCSV984S_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Black'],
      material: 'Viscose Marina',
      careInstructions: 'Dry clean recommended.',
      modelInfo: 'Model Height: 5 Feet 7 Inches | Model Wears Size: S',
      description:
        'Structured black viscose marina embroidered jacket crafted with refined tonal threadwork along the placket and cuffs.',
      shortDescription: 'Tailored Black Viscose Marina Embroidered Jacket',
      tags: ['winter', 'marina', 'jacket', 'embroidered', 'rtw', 'ready-to-wear'],
      stock: 28,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 41,
      soldCount: 95,
    },
    {
      name: '2 PIECE - EMBROIDERED DOBBY SUIT',
      slug: '2-piece-embroidered-dobby-suit',
      sku: '2PCSTCSV9142_999',
      price: 8990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: '2 Piece Suits',
      images: [
        cdnImg('dw8592af36/images/Nov26/prnov20/2PCSTCSV9142_999_2.jpeg'),
        cdnImg('dw3000d951/images/Nov26/prnov20/2PCSTCSV9142_999_3.jpeg'),
      ],
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Rust'],
      material: '3D Dobby Textured Cotton Blend',
      careInstructions: 'Hand wash cold with mild detergent.',
      modelInfo: 'Model Height: 5 Feet 6 Inches | Model Wears Size: S',
      description:
        'Elevate your winter wardrobe with this rust 2-piece embroidered dobby ensemble paired with tailored trousers.',
      shortDescription: '2-Piece Rust Embroidered 3D Dobby Shirt & Trouser',
      tags: ['winter', 'dobby', 'embroidered', 'rtw', 'ready-to-wear'],
      stock: 34,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 29,
      soldCount: 83,
    },
    {
      name: '2 PIECE - EMBROIDERED VELVET SUIT',
      slug: '2-piece-embroidered-velvet-suit',
      sku: '2PCSTFMG0510_999',
      price: 22990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Formal Velvet',
      images: [
        cdnImg('dwc3e568fa/images/Nov26/RTW9Nov/2PCSTFMG0510_999_2.jpg'),
        cdnImg('dwc9a8f8d2/images/Nov26/RTW9Nov/2PCSTFMG0510_999_3.jpg'),
        cdnImg('dw4de90619/images/Nov26/RTW9Nov/2PCSTFMG0510_999_4.jpg'),
      ],
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Pink'],
      material: 'Micro Velvet & Raw Silk',
      careInstructions: 'Professional dry clean only. Do not iron directly on embroidery.',
      modelInfo: 'Model Height: 5 Feet 7 Inches | Model Wears Size: S',
      description:
        'Regal rose-pink 2-piece embroidered micro velvet shirt finished with zardozi accents and paired with raw silk trousers.',
      shortDescription: 'Luxury Embroidered Pink Velvet & Raw Silk 2PC',
      tags: ['velvet', 'formal', 'festive', 'winter', 'rtw', 'ready-to-wear'],
      stock: 16,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 52,
      soldCount: 68,
    },
    {
      name: 'EMBROIDERED BEDFORD SHIRT',
      slug: 'embroidered-bedford-shirt',
      sku: '2PCSTCRC003S_999',
      price: 5990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Daily Wear',
      images: [
        cdnImg('dwd06f37f3/images/Nov26/24thNov26/2PCSTCRC003S_999_2.JPG'),
        cdnImg('dwb1b13afc/images/Nov26/24thNov26/2PCSTCRC003S_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: ['Dark Beige'],
      material: '100% Winter Bedford Cord',
      careInstructions: 'Machine wash cold gentle cycle.',
      modelInfo: 'Model Height: 5 Feet 5 Inches | Model Wears Size: S',
      description:
        'Relaxed dark beige Bedford shirt embellished with fine geometric sleeve and neckline embroidery for everyday sophistication.',
      shortDescription: 'Dark Beige Embroidered Winter Bedford Shirt',
      tags: ['winter', 'bedford', 'shirt', 'daily', 'rtw', 'ready-to-wear'],
      stock: 46,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.7,
      reviewCount: 23,
      soldCount: 79,
    },
    {
      name: 'EMBROIDERED KHADDAR TOP',
      slug: 'embroidered-khaddar-top',
      sku: '2PCSTFSV950S_999',
      price: 6990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Combo Picks',
      images: [
        cdnImg('dw3071a47d/images/Nov26/RTW3Nov/2PCSTFSV950S_999_2.JPG'),
        cdnImg('dw8ed03666/images/Nov26/RTW3Nov/2PCSTFSV950S_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Brown'],
      material: 'Slub Khaddar',
      careInstructions: 'Gentle wash separately in cold water.',
      modelInfo: 'Model Height: 5 Feet 6 Inches | Model Wears Size: S',
      description:
        'Earthy brown embroidered slub khaddar top designed as part of our mix-and-match winter separates capsule.',
      shortDescription: 'Earthy Brown Embroidered Khaddar Top',
      tags: ['winter', 'khaddar', 'combo', 'rtw', 'ready-to-wear'],
      stock: 30,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 19,
      soldCount: 54,
    },
    {
      name: '3 PIECE - EMBROIDERED PREMIUM KHADDAR SUIT',
      slug: '3-piece-embroidered-premium-khaddar-suit-blush',
      sku: 'PESTS26V1011',
      price: 6590,
      category: categoryDocs['unstitched']._id,
      subcategory: 'Winter Unstitched 3PC',
      images: [
        cdnImg('dw2cece76f/images/Nov26/uns23Nov/PESTS26V1011_2.jpg'),
        cdnImg('dwc64edbd0/images/Nov26/uns23Nov/PESTS26V1011_3.jpg'),
      ],
      sizes: ['Unstitched 3PC'],
      colors: ['Blush Pink'],
      material: 'Premium Winter Khaddar (Shirt, Dyed Shalwar & Shawl)',
      careInstructions: 'Dry clean or cold gentle hand wash.',
      modelInfo: 'Unstitched 3-Piece Fabric Kit',
      description:
        'Three-piece blush pink premium winter khaddar unstitched suit featuring an embroidered front, patterned shawl, and matching dyed bottoms.',
      shortDescription: 'Blush Pink Embroidered Khaddar 3-Piece Suit',
      tags: ['winter', 'khaddar', 'unstitched', '3pc', 'embroidered'],
      stock: 52,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 74,
      soldCount: 165,
    },
    {
      name: '3 PIECE - EMBROIDERED PREMIUM KHADDAR SUIT',
      slug: '3-piece-embroidered-premium-khaddar-suit-beige',
      sku: 'PESTS26V1010',
      price: 6990,
      category: categoryDocs['unstitched']._id,
      subcategory: 'Winter Unstitched 3PC',
      images: [
        cdnImg('dw4fc7d2be/images/Nov26/campaign/PESTS26V1010_2.jpg'),
        cdnImg('dwbd5b00f9/images/Nov26/campaign/PESTS26V1010_3.jpg'),
        cdnImg('dw78faf731/images/Nov26/campaign/PESTS26V1010_4.JPG'),
      ],
      sizes: ['Unstitched 3PC'],
      colors: ['Beige'],
      material: 'Premium Winter Khaddar',
      careInstructions: 'Dry clean recommended.',
      modelInfo: 'Unstitched 3-Piece Fabric Kit',
      description:
        'Warm beige three-piece unstitched khaddar suit paired with an embroidered organza border and signature winter shawl.',
      shortDescription: 'Beige Embroidered Khaddar 3-Piece Suit',
      tags: ['winter', 'khaddar', 'unstitched', '3pc'],
      stock: 39,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 47,
      soldCount: 112,
    },
    {
      name: '3 PIECE - EMBROIDERED PREMIUM KHADDAR SUIT',
      slug: '3-piece-embroidered-premium-khaddar-suit-black',
      sku: 'PESTS26V1043',
      price: 7590,
      category: categoryDocs['unstitched']._id,
      subcategory: 'Winter Unstitched 3PC',
      images: [
        cdnImg('dw007fdf90/images/Nov26/campaign/PESTS26V1043_2.jpg'),
        cdnImg('dw03edbc56/images/Nov26/campaign/PESTS26V1043_3.jpg'),
        cdnImg('dwb83dfc0e/images/Nov26/campaign/PESTS26V1043_4.JPG'),
      ],
      sizes: ['Unstitched 3PC'],
      colors: ['Black'],
      material: 'Premium Winter Khaddar',
      careInstructions: 'Cold wash separately.',
      modelInfo: 'Unstitched 3-Piece Fabric Kit',
      description:
        'Classic jet-black embroidered three-piece unstitched khaddar suit highlighted by contrasting winter floral motifs.',
      shortDescription: 'Jet Black Embroidered Khaddar 3-Piece Suit',
      tags: ['winter', 'khaddar', 'unstitched', '3pc', 'black'],
      stock: 44,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 58,
      soldCount: 129,
    },
    {
      name: '3 PIECE - EMBROIDERED PREMIUM KHADDAR SUIT',
      slug: '3-piece-embroidered-premium-khaddar-suit-shawl',
      sku: '3PESTS26V105',
      price: 6990,
      category: categoryDocs['unstitched']._id,
      subcategory: 'Winter Unstitched 3PC',
      images: [
        cdnImg('dw1330228d/images/Nov26/campaign/3PESTS26V105_2.JPG'),
        cdnImg('dw18abf697/images/Nov26/campaign/3PESTS26V105_3.JPG'),
        cdnImg('dwc3d2ded4/images/Nov26/campaign/3PESTS26V105_4.JPG'),
      ],
      sizes: ['Unstitched 3PC'],
      colors: ['Black'],
      material: 'Khaddar & Printed Wool-Blend Shawl',
      careInstructions: 'Cold gentle hand wash.',
      modelInfo: 'Unstitched 3-Piece Fabric Kit',
      description:
        'Charcoal black embroidered khaddar shirt completed with a rich Heritage printed wool-blend shawl and dyed trouser.',
      shortDescription: 'Black Khaddar 3PC with Printed Winter Shawl',
      tags: ['winter', 'khaddar', 'unstitched', 'shawl'],
      stock: 36,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 33,
      soldCount: 88,
    },
    {
      name: 'CROPPED TAILORED BLAZER',
      slug: 'cropped-tailored-blazer',
      sku: 'WOTWV1026106_999',
      price: 14990,
      category: categoryDocs['west']._id,
      subcategory: 'Coats & Blazers',
      images: [
        cdnImg('dw11c937af/images/oct26/west2oct/WOTWV1026106_999_2.JPG'),
        cdnImg('dw47bbe2bd/images/oct26/west2oct/WOTWV1026106_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Black'],
      material: 'Structured Wool-Blend Suiting',
      careInstructions: 'Dry clean only.',
      modelInfo: 'Model Height: 5 Feet 8 Inches | Model Wears Size: S',
      description:
        'Sharp cropped double-breasted tailored blazer in crisp black suiting, structured with notch lapels and concealed welt pockets.',
      shortDescription: 'WEST Tailored Black Cropped Blazer',
      tags: ['west', 'blazer', 'outerwear', 'winter'],
      stock: 22,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 41,
      soldCount: 74,
    },
    {
      name: 'FAUX SUEDE KNOT DRESS',
      slug: 'faux-suede-knot-dress',
      sku: 'WTOPV1026026_999',
      price: 6990,
      category: categoryDocs['west']._id,
      subcategory: 'Dresses',
      images: [
        cdnImg('dwff41fe7f/images/oct26/west2oct/WTOPV1026026_999_2.JPG'),
        cdnImg('dwcfd222d5/images/oct26/west2oct/WTOPV1026026_999_3.JPG'),
        cdnImg('dw64f9be3e/images/oct26/west2oct/WTOPV1026026_999_4.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Olive Green'],
      material: 'Brushed Faux Suede',
      careInstructions: 'Spot clean or cold delicate hand wash.',
      modelInfo: 'Model Height: 5 Feet 7 Inches | Model Wears Size: S',
      description:
        'Soft brushed olive faux suede midi dress featuring a sculpted waist knot and fluid A-line drape.',
      shortDescription: 'Olive Green Faux Suede Knot Dress',
      tags: ['west', 'dress', 'suede', 'winter'],
      stock: 25,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 28,
      soldCount: 63,
    },
    {
      name: 'ASYMMETRICAL NECK SWEATER',
      slug: 'asymmetrical-neck-sweater',
      sku: 'WOTWV1026088_999',
      price: 8990,
      category: categoryDocs['west']._id,
      subcategory: 'Knitwear',
      images: [
        cdnImg('dw5a5dfb6f/images/Nov26/West11Nov/WOTWV1026088_999_2.JPG'),
        cdnImg('dw216a48a9/images/Nov26/West11Nov/WOTWV1026088_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Off White'],
      material: 'Fine Ribbed Acrylic-Wool Knit',
      careInstructions: 'Cold hand wash flat dry.',
      modelInfo: 'Model Height: 5 Feet 7 Inches | Model Wears Size: S',
      description:
        'Refined off-white knitted pullover featuring a modern asymmetrical folded neckline and soft balloon sleeves.',
      shortDescription: 'Off White Asymmetrical Knit Pullover',
      tags: ['west', 'sweater', 'knitwear', 'winter'],
      stock: 31,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 35,
      soldCount: 81,
    },
    {
      name: 'DOUBLE BREASTED KNIT CARDIGAN',
      slug: 'double-breasted-knit-cardigan',
      sku: 'WOTWV1026053_999',
      price: 9990,
      category: categoryDocs['west']._id,
      subcategory: 'Knitwear',
      images: [
        cdnImg('dw8b188570/images/Nov26/West11Nov/WOTWV1026053_999_2.JPG'),
        cdnImg('dw860b7786/images/Nov26/West11Nov/WOTWV1026053_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Black'],
      material: 'Heavy Gauge Merino Blend Knit',
      careInstructions: 'Dry clean or fold flat after cold wash.',
      modelInfo: 'Model Height: 5 Feet 8 Inches | Model Wears Size: S',
      description:
        'Relaxed black double-breasted knit cardigan anchored with matte tortoiseshell buttons and patch pockets.',
      shortDescription: 'Black Double Breasted Winter Knit Cardigan',
      tags: ['west', 'cardigan', 'knitwear', 'winter'],
      stock: 27,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 22,
      soldCount: 59,
    },
    {
      name: 'OVERSIZED DOUBLE-BREASTED LONG COAT',
      slug: 'oversized-double-breasted-long-coat',
      sku: 'WOTWV1026123_999',
      price: 15990,
      category: categoryDocs['west']._id,
      subcategory: 'Coats & Blazers',
      images: [
        cdnImg('dw75a3ff0e/images/oct26/west2oct/WOTWV1026123_999_2.JPG'),
        cdnImg('dw0d8523c9/images/oct26/west2oct/WOTWV1026123_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Brown'],
      material: 'Brushed Wool Felt Outerwear',
      careInstructions: 'Dry clean only.',
      modelInfo: 'Model Height: 5 Feet 8 Inches | Model Wears Size: S',
      description:
        'Espresso-brown oversized long coat tailored with storm lapels, full satin lining, and double-breasted horn closures.',
      shortDescription: 'Brown Oversized Double-Breasted Long Coat',
      tags: ['west', 'coat', 'outerwear', 'winter'],
      stock: 19,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 44,
      soldCount: 77,
    },
    {
      name: 'EMBROIDERED KHADDAR FLARED PANTS',
      slug: 'embroidered-khaddar-flared-pants',
      sku: '2PCSTFSV950T_999',
      price: 3990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Combo Picks',
      images: [
        cdnImg('dw4e3e9714/images/Nov26/RTW3Nov/2PCSTFSV950T_999_2.JPG'),
        cdnImg('dwcbd9ac34/images/Nov26/RTW3Nov/2PCSTFSV950T_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Brown'],
      material: 'Slub Khaddar',
      careInstructions: 'Cold gentle hand wash.',
      modelInfo: 'Model Height: 5 Feet 6 Inches | Model Wears Size: S',
      description:
        'Wide-leg brown khaddar flared trousers finished with intricate hem embroidery to pair effortlessly with winter tunics.',
      shortDescription: 'Embroidered Brown Khaddar Flared Pants',
      tags: ['winter', 'khaddar', 'combo', 'trousers', 'pants', 'rtw'],
      stock: 38,
      isFeatured: false,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.7,
      reviewCount: 16,
      soldCount: 49,
    },
    {
      name: 'ROUGE',
      slug: 'rouge',
      sku: '000000FRL090',
      price: 6990,
      category: categoryDocs['fragrances']._id,
      subcategory: 'Eau De Parfum',
      images: [
        cdnImg('dw8c08263f/images/oct26/fragrances/000000FRL090_2.jpg'),
        cdnImg('dwafe60394/images/oct26/fragrances/000000FRL090_3.jpg'),
        cdnImg('dwd7eb5874/images/oct26/fragrances/000000FRL090_4.JPG'),
      ],
      sizes: ['100ml'],
      colors: ['Ruby Glass'],
      material: 'Eau De Parfum — Saffron, Jasmine & Warm Amberwood',
      careInstructions: 'Store in a cool dry place away from direct sunlight.',
      modelInfo: '100 ml / 3.4 fl. oz. Vaporisateur',
      description:
        'ShopAssist AI signature Eau de Parfum Rouge blends luminous jasmine petals, rich saffron spice, and velvet cedarwood into a long-lasting trail.',
      shortDescription: 'Signature Floral Oriental Eau de Parfum — 100ml',
      tags: ['fragrance', 'perfume', 'edp', 'rouge', 'fragrances'],
      stock: 48,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 88,
      soldCount: 194,
    },
    {
      name: 'PRINTED CAMBRIC SHIRT',
      slug: 'printed-cambric-shirt',
      sku: '2PCSTCV9100S_999',
      price: 3990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Combo Picks',
      images: [
        cdnImg('dw8d6406fd/images/Nov26/RTW3Nov/2PCSTCV9100S_999_2.JPG'),
        cdnImg('dw403af444/images/Nov26/RTW3Nov/2PCSTCV9100S_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Blue'],
      material: '100% Fine Cambric',
      careInstructions: 'Machine wash cold.',
      modelInfo: 'Model Height: 5 Feet 6 Inches | Model Wears Size: S',
      description:
        'Crisp indigo printed cambric straight shirt designed for effortless everyday wear and layered transitional styling.',
      shortDescription: 'Blue Printed Everyday Cambric Shirt',
      tags: ['cambric', 'combo', 'rtw', 'ready-to-wear', 'shirt'],
      stock: 45,
      isFeatured: false,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.7,
      reviewCount: 21,
      soldCount: 64,
    },
    {
      name: '2 PIECE - EMBROIDERED CAMBRIC SUIT',
      slug: '2-piece-embroidered-cambric-suit',
      sku: 'PRS26SCH6135_999',
      price: 5495,
      comparePrice: 10990,
      category: categoryDocs['ready-to-wear']._id,
      subcategory: 'Special Offers',
      images: [
        cdnImg('dw6db80236/images/May26/7thMay26/PRS26SCH6135_999_2.JPG'),
        cdnImg('dwe3c0a191/images/May26/7thMay26/PRS26SCH6135_999_3.JPG'),
      ],
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Rust'],
      material: 'Cambric & Raw Silk Accent',
      careInstructions: 'Cold gentle hand wash.',
      modelInfo: 'Model Height: 5 Feet 6 Inches | Model Wears Size: S',
      description:
        'Season archive 2-piece embroidered rust cambric outfit offered at Special Offer pricing for a limited run.',
      shortDescription: '2PC Rust Embroidered Cambric Ensemble',
      tags: ['sale', 'cambric', 'rtw', 'ready-to-wear'],
      stock: 18,
      isFeatured: false,
      isTrending: true,
      badge: '50% OFF',
      rating: 4.8,
      reviewCount: 39,
      soldCount: 118,
    },
    {
      name: '3 PIECE - PRINTED PREMIUM KHADDAR SUIT',
      slug: '3-piece-printed-premium-khaddar-suit',
      sku: '3PDYS26V1042',
      price: 3690,
      category: categoryDocs['unstitched']._id,
      subcategory: 'Winter Unstitched 3PC',
      images: [
        cdnImg('dwc52d37a5/images/Nov26/campaign/3PDYS26V1042_2.jpg'),
        cdnImg('dwde6e25d6/images/Nov26/campaign/3PDYS26V1042_3.JPG'),
        cdnImg('dw78aac906/images/Nov26/campaign/3PDYS26V1042_4.JPG'),
      ],
      sizes: ['Unstitched 3PC'],
      colors: ['Mustard'],
      material: 'Printed Winter Khaddar',
      careInstructions: 'Cold wash separately.',
      modelInfo: 'Unstitched 3-Piece Fabric Kit',
      description:
        'Vibrant mustard three-piece printed khaddar suit featuring an intricate geometric winter print and warm shawl.',
      shortDescription: 'Mustard Printed Premium Khaddar 3-Piece Suit',
      tags: ['winter', 'khaddar', 'printed', 'unstitched', '3pc'],
      stock: 60,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 45,
      soldCount: 137,
    },
    {
      name: '3 PIECE - EMBROIDERED COTTON SATIN SUIT',
      slug: '3-piece-embroidered-cotton-satin-suit',
      sku: '3PESGS26V773',
      price: 5692,
      comparePrice: 7590,
      category: categoryDocs['unstitched']._id,
      subcategory: 'Special Offers',
      images: [
        cdnImg('dw3cbe798c/images/July26/28thJuly26/3PESGS26V773_2.JPG'),
        cdnImg('dwcb922bc0/images/July26/28thJuly26/3PESGS26V773_3.JPG'),
      ],
      sizes: ['Unstitched 3PC'],
      colors: ['Sage Green'],
      material: 'Embroidered Cotton Satin',
      careInstructions: 'Dry clean recommended.',
      modelInfo: 'Unstitched 3-Piece Fabric Kit',
      description:
        'Serene sage-green embroidered cotton satin three-piece unstitched ensemble crafted with delicate threadwork and chiffon dupatta.',
      shortDescription: 'Sage Green Embroidered Cotton Satin 3PC',
      tags: ['sale', 'cotton-satin', 'unstitched', '3pc'],
      stock: 24,
      isFeatured: false,
      isTrending: true,
      badge: '25% OFF',
      rating: 4.8,
      reviewCount: 31,
      soldCount: 84,
    },
    {
      name: 'NO.9',
      slug: 'no-9',
      sku: '000000FRU002',
      price: 5490,
      category: categoryDocs['fragrances']._id,
      subcategory: 'Eau De Parfum',
      images: [cdnImg('dw4fa065f5/images/oct26/fragrances/000000FRU002_2.JPG')],
      sizes: ['100ml'],
      colors: ['Amber Glass'],
      material: 'Aromatic Woody Unisex Fragrance — Bergamot, Neroli & Musk',
      careInstructions: 'Keep tightly capped away from heat.',
      modelInfo: '100 ml / 3.4 fl. oz. Spray',
      description:
        'Modern aromatic fragrance balancing crisp citrus bergamot with warm white musk and cedarwood notes.',
      shortDescription: 'Aromatic Unisex Eau de Parfum — 100ml',
      tags: ['fragrance', 'perfume', 'edp', 'fragrances'],
      stock: 35,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.8,
      reviewCount: 42,
      soldCount: 103,
    },
    {
      name: 'ECHO',
      slug: 'echo',
      sku: '000000FRM047',
      price: 5490,
      category: categoryDocs['fragrances']._id,
      subcategory: 'Eau De Parfum',
      images: [
        cdnImg('dw113af01b/images/oct26/fragrances/000000FRM047_2.JPG'),
        cdnImg('dw296364fd/images/oct26/fragrances/000000FRM047_3.JPG'),
      ],
      sizes: ['100ml'],
      colors: ['Forest Glass'],
      material: 'Citrus Aromatic Scent — Grapefruit, Sage & Vetiver',
      careInstructions: 'Keep in cool dry place.',
      modelInfo: '100 ml / 3.4 fl. oz. Spray',
      description:
        'Vibrant citrus-woody Eau de Parfum pairing bright grapefruit zest with aromatic clary sage and smoky vetiver.',
      shortDescription: 'Citrus Vetiver Eau de Parfum — 100ml',
      tags: ['fragrance', 'perfume', 'edp', 'fragrances'],
      stock: 33,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.7,
      reviewCount: 27,
      soldCount: 76,
    },
    {
      name: 'ALL ABOUT MATCHA - Original',
      slug: 'all-about-matcha-original',
      sku: '000000BML041',
      price: 1390,
      category: categoryDocs['fragrances']._id,
      subcategory: 'Body Mists',
      images: [
        cdnImg('dw6df6ff6e/images/Nov26/matchacampaign/000000BML041_2.JPG'),
        cdnImg('dwa1afa66e/images/Nov26/matchacampaign/000000BML041_3.JPG'),
        cdnImg('dw7512c6c5/images/Nov26/matchacampaign/000000BML041_4.JPG'),
      ],
      sizes: ['150ml'],
      colors: ['Matcha Green'],
      material: 'Fine Body Mist — Matcha Green Tea, Bergamot & Creamy Vanilla',
      careInstructions: 'For external use only.',
      modelInfo: '150 ml Body Mist Bottle',
      description:
        'Refreshing daily body mist blending soothing green matcha notes with uplifting bergamot and soft vanilla.',
      shortDescription: 'Matcha Botanical Fine Fragrance Mist — 150ml',
      tags: ['fragrance', 'mist', 'matcha', 'fragrances'],
      stock: 64,
      isFeatured: true,
      isTrending: true,
      badge: 'NEW IN',
      rating: 4.9,
      reviewCount: 51,
      soldCount: 158,
    },
  ];
}

let seedDone = false;
let seedPromise: Promise<{ seeded: boolean }> | null = null;

export async function ensureSeeded(): Promise<{ seeded: boolean }> {
  if (seedDone) {
    return { seeded: false };
  }
  if (!seedPromise) {
    seedPromise = seedDatabase(false)
      .then((res) => {
        seedDone = true;
        return res;
      })
      .catch((err) => {
        seedPromise = null;
        throw err;
      });
  }
  return seedPromise;
}

export async function seedDatabase(force = false): Promise<{ seeded: boolean }> {
  if (force) {
    seedDone = false;
    seedPromise = null;
  }
  await connectDB();

  if (!force) {
    const [hasLatestProduct, hasMigratedContent] = await Promise.all([
      Product.exists({ sku: 'PRS26SCH6135_999' }),
      StoreContent.exists({
        key: 'global',
        'filterOptions.sizes.0': { $exists: true },
        'categoryQuickLinks.0': { $exists: true },
        'sizeChart.0': { $exists: true },
      }),
    ]);
    if (hasLatestProduct && hasMigratedContent) {
      return { seeded: false };
    }
  }

  const existingProducts = await Product.countDocuments();
  const hasContent = Boolean(await StoreContent.exists({ key: 'global' }));
  const hasLegacyCategories = Boolean(
    await Category.exists({ slug: { $in: ['men', 'kids', 'home'] } })
  );
  const hasLatestCatalog = Boolean(await Product.exists({ sku: 'PRS26SCH6135_999' }));
  const shouldMigrateCatalog =
    existingProducts > 0 && !force && (hasLegacyCategories || !hasLatestCatalog);

  if (existingProducts > 0 && hasContent && !force && !shouldMigrateCatalog) {
    await Promise.all([
      StoreContent.updateMany(
        { key: 'global', logoUrl: { $regex: 'sapphire-logo', $options: 'i' } },
        { $set: { logoUrl: '/shopassist-logo.svg' } }
      ),
      StoreSettings.updateMany(
        {
          key: 'global',
          $or: [{ supportEmail: /sapphire/i }, { storeName: /sapphire/i }],
        },
        {
          $set: {
            storeName: 'ShopAssist AI',
            supportEmail: 'wecare@shopassistai.com',
            supportPhone: '+92 (0)42 111-738-245',
          },
        }
      ),
    ]);

    const existingContent = await StoreContent.findOne({ key: 'global' });
    if (existingContent) {
      let dirty = false;
      if (
        /sapphire/i.test(existingContent.chatbotGreeting || '') ||
        /mongodb/i.test(existingContent.chatbotGreeting || '') ||
        /^Welcome to ShopAssist AI\. Your orders/i.test(existingContent.chatbotGreeting || '')
      ) {
        existingContent.chatbotGreeting =
          'Welcome to ShopAssist AI! I can help you check order status, track deliveries, initiate eligible returns or refunds, check product availability, change delivery addresses, and answer shipping or return policy questions.';
        dirty = true;
      }
      if (
        !Array.isArray(existingContent.chatbotQuickActions) ||
        existingContent.chatbotQuickActions.length < 6 ||
        existingContent.chatbotQuickActions.some((a) => a.label === 'Signature Scents' || a.label === 'Track an Order')
      ) {
        existingContent.chatbotQuickActions = BOOTSTRAP_STORE_CONTENT.chatbotQuickActions;
        dirty = true;
      }
      if (!Array.isArray(existingContent.categoryQuickLinks) || existingContent.categoryQuickLinks.length === 0) {
        existingContent.categoryQuickLinks = BOOTSTRAP_STORE_CONTENT.categoryQuickLinks;
        dirty = true;
      }
      if (!Array.isArray(existingContent.sizeChart) || existingContent.sizeChart.length === 0) {
        existingContent.sizeChart = BOOTSTRAP_STORE_CONTENT.sizeChart;
        dirty = true;
      }
      if (
        !existingContent.filterOptions ||
        !Array.isArray(existingContent.filterOptions.sizes) ||
        existingContent.filterOptions.sizes.length === 0 ||
        !Array.isArray(existingContent.filterOptions.sortOptions) ||
        existingContent.filterOptions.sortOptions.length === 0
      ) {
        existingContent.filterOptions = BOOTSTRAP_STORE_CONTENT.filterOptions;
        dirty = true;
      }
      if (Array.isArray(existingContent.newInCards)) {
        for (const card of existingContent.newInCards) {
          if (/sapphire/i.test(card.label || '')) {
            card.label = card.label.replace(/SAPPHIRE/gi, 'SHOPASSIST AI');
            dirty = true;
          }
        }
      }
      if (Array.isArray(existingContent.policies)) {
        for (const pol of existingContent.policies) {
          if (/sapphire/i.test(pol.summary || '') || /in mongodb/i.test(pol.summary || '')) {
            pol.summary = pol.summary
              .replace(/SAPPHIRE Online Store|SAPPHIRE/gi, 'ShopAssist AI')
              .replace(/\s*in MongoDB\b/gi, '')
              .replace(/with encrypted bcrypt credentials/gi, 'with encrypted credentials');
            dirty = true;
          }
        }
      }
      if (dirty) {
        await existingContent.save();
      }
    }

    const legacyProducts = await Product.find({ description: /sapphire/i });
    for (const prod of legacyProducts) {
      prod.description = prod.description.replace(
        /SAPPHIRE Online Store|Sapphire/gi,
        'ShopAssist AI'
      );
      await prod.save();
    }

    const legacyEmails = await EmailLog.find({ subject: /sapphire/i });
    for (const emailDoc of legacyEmails) {
      emailDoc.subject = emailDoc.subject.replace(
        /SAPPHIRE Online Store|Sapphire/gi,
        'ShopAssist AI'
      );
      await emailDoc.save();
    }

    return { seeded: false };
  }

  if (force) {
    await Promise.all([
      Category.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
      Return.deleteMany({}),
      Ticket.deleteMany({}),
      AISession.deleteMany({}),
      EmailLog.deleteMany({}),
      StoreContent.deleteMany({}),
    ]);
  } else if (shouldMigrateCatalog) {
    await Promise.all([Category.deleteMany({}), Product.deleteMany({})]);
  }

  // 1. Settings
  await StoreSettings.findOneAndUpdate(
    { key: 'global' },
    {
      $setOnInsert: {
        key: 'global',
        storeName: 'ShopAssist AI',
        supportEmail: 'wecare@shopassistai.com',
        supportPhone: '+92 (0)42 111-738-245',
        address:
          '1.5-Km, Defence Road, Bhobtian Chowk, Off Raiwind Road, Opposite The University of Lahore, Lahore - 54000, Pakistan',
        freeShippingThreshold: 2000,
        standardShippingCost: 200,
        expressShippingCost: 450,
        returnWindowDays: 30,
        stripeEnabled: true,
        codEnabled: true,
        aiEnabled: true,
        aiBotName: 'ShopAssist AI',
      },
    },
    { upsert: true, new: true }
  );

  // 2. Storefront CMS / Content stored in MongoDB
  await StoreContent.findOneAndUpdate(
    { key: 'global' },
    force ? BOOTSTRAP_STORE_CONTENT : { $setOnInsert: BOOTSTRAP_STORE_CONTENT },
    { upsert: true, new: true }
  );

  if (existingProducts > 0 && !force && !shouldMigrateCatalog) {
    return { seeded: false };
  }

  // 3. Users (Admin + Demo Customer)
  let adminUser = await User.findOne({ email: 'admin@shopassist.ai' });
  if (!adminUser) {
    adminUser = await User.create({
      name: 'Store Administrator',
      email: 'admin@shopassist.ai',
      password: 'admin123',
      role: 'admin',
      phone: '+92 300 0000001',
      addresses: [
        {
          label: 'HQ Office',
          street: '42-B Main Boulevard, Gulberg III',
          city: 'Lahore',
          province: 'Punjab',
          postalCode: '54660',
          isDefault: true,
        },
      ],
    });
  }

  let customerUser = await User.findOne({ email: 'ayesha@example.com' });
  if (!customerUser) {
    customerUser = await User.create({
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      password: 'customer123',
      role: 'customer',
      phone: '+92 321 4567890',
      addresses: [
        {
          label: 'Home',
          street: 'House 14, Street 7, DHA Phase 5',
          city: 'Lahore',
          province: 'Punjab',
          postalCode: '54792',
          isDefault: true,
        },
      ],
    });
  }
  void adminUser;

  // 4. Categories
  const categoryDocs: Record<string, { _id: mongoose.Types.ObjectId }> = {};
  for (const catData of BOOTSTRAP_CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { slug: catData.slug },
      { ...catData, isActive: true },
      { upsert: true, new: true }
    );
    categoryDocs[catData.slug] = doc;
  }

  // 5. Products (24 verified Sapphire items stored in MongoDB)
  const productsData = buildInitialProducts(categoryDocs);
  const createdProducts = await Product.insertMany(productsData);

  const existingOrdersCount = await Order.countDocuments();
  if (!force && existingOrdersCount > 0) {
    const skuMap = new Map(createdProducts.map((p) => [p.sku, p]));
    const orders = await Order.find({});
    for (const ord of orders) {
      let changed = false;
      for (const it of ord.items) {
        const matched = it.sku ? skuMap.get(it.sku) : undefined;
        if (matched && String(it.product) !== String(matched._id)) {
          it.product = matched._id;
          it.image = matched.images[0] || it.image;
          changed = true;
        }
      }
      if (changed) await ord.save();
    }
    return { seeded: true };
  }

  // 6. Orders, Returns, Tickets, AISessions
  const now = new Date();
  const order1 = await Order.create({
    orderNumber: 'SA-2026-1001',
    user: customerUser._id,
    guestEmail: customerUser.email,
    guestName: customerUser.name,
    items: [
      {
        product: createdProducts[0]._id,
        name: createdProducts[0].name,
        image: createdProducts[0].images[0],
        price: createdProducts[0].price,
        quantity: 1,
        size: 'S',
        color: 'Maroon',
        sku: createdProducts[0].sku,
      },
      {
        product: createdProducts[16]._id,
        name: createdProducts[16].name,
        image: createdProducts[16].images[0],
        price: createdProducts[16].price,
        quantity: 1,
        size: '100ml',
        color: 'Ruby Glass',
        sku: createdProducts[16].sku,
      },
    ],
    shippingAddress: {
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      phone: '+92 321 4567890',
      street: 'House 14, Street 7, DHA Phase 5',
      city: 'Lahore',
      province: 'Punjab',
      postalCode: '54792',
    },
    subtotal: 14980,
    shippingCost: 0,
    discount: 0,
    tax: 0,
    total: 14980,
    status: 'shipped',
    paymentStatus: 'paid',
    paymentMethod: 'stripe',
    trackingNumber: 'TCS-PK-8849201',
    trackingCarrier: 'TCS Express',
    trackingUrl: '/track-order?order=SA-2026-1001',
    estimatedDelivery: subDays(now, 1),
    notes: 'Weather transit delay at regional hub; priority delivery requested.',
    statusHistory: [
      { status: 'pending', timestamp: subDays(now, 8), note: 'Order placed online via Stripe Card' },
      { status: 'confirmed', timestamp: subDays(now, 7), note: 'Payment verified' },
      { status: 'processing', timestamp: subDays(now, 6), note: 'Packed at Lahore Flagship Fulfillment Center' },
      { status: 'shipped', timestamp: subDays(now, 4), note: 'Dispatched via TCS Express — delayed due to motorway fog' },
    ],
  });

  const order2 = await Order.create({
    orderNumber: 'SA-2026-1002',
    user: customerUser._id,
    guestEmail: customerUser.email,
    guestName: customerUser.name,
    items: [
      {
        product: createdProducts[1]._id,
        name: createdProducts[1].name,
        image: createdProducts[1].images[0],
        price: createdProducts[1].price,
        quantity: 1,
        size: 'M',
        color: 'Black',
        sku: createdProducts[1].sku,
      },
    ],
    shippingAddress: {
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      phone: '+92 321 4567890',
      street: 'House 14, Street 7, DHA Phase 5',
      city: 'Lahore',
      province: 'Punjab',
      postalCode: '54792',
    },
    subtotal: 8990,
    shippingCost: 0,
    discount: 0,
    tax: 0,
    total: 8990,
    status: 'delivered',
    paymentStatus: 'paid',
    paymentMethod: 'stripe',
    trackingNumber: 'TCS-PK-7731044',
    trackingCarrier: 'TCS Express',
    estimatedDelivery: subDays(now, 6),
    deliveredAt: subDays(now, 5),
    statusHistory: [
      { status: 'pending', timestamp: subDays(now, 10), note: 'Order placed' },
      { status: 'confirmed', timestamp: subDays(now, 9), note: 'Payment confirmed' },
      { status: 'shipped', timestamp: subDays(now, 7), note: 'Dispatched via TCS Express' },
      { status: 'delivered', timestamp: subDays(now, 5), note: 'Delivered and signed by customer' },
    ],
  });

  const order3 = await Order.create({
    orderNumber: 'SA-2026-1003',
    user: customerUser._id,
    guestEmail: customerUser.email,
    guestName: customerUser.name,
    items: [
      {
        product: createdProducts[6]._id,
        name: createdProducts[6].name,
        image: createdProducts[6].images[0],
        price: createdProducts[6].price,
        quantity: 1,
        size: 'Unstitched 3PC',
        color: 'Blush Pink',
        sku: createdProducts[6].sku,
      },
    ],
    shippingAddress: {
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      phone: '+92 321 4567890',
      street: 'House 14, Street 7, DHA Phase 5',
      city: 'Lahore',
      province: 'Punjab',
      postalCode: '54792',
    },
    subtotal: 6590,
    shippingCost: 0,
    discount: 0,
    tax: 0,
    total: 6590,
    status: 'confirmed',
    paymentStatus: 'paid',
    paymentMethod: 'stripe',
    estimatedDelivery: addDays(now, 4),
    statusHistory: [
      { status: 'pending', timestamp: subDays(now, 1), note: 'Order placed' },
      { status: 'confirmed', timestamp: now, note: 'Awaiting warehouse packing' },
    ],
  });

  await Order.create({
    orderNumber: 'SA-2026-0988',
    user: customerUser._id,
    guestEmail: customerUser.email,
    guestName: customerUser.name,
    items: [
      {
        product: createdProducts[10]._id,
        name: createdProducts[10].name,
        image: createdProducts[10].images[0],
        price: createdProducts[10].price,
        quantity: 1,
        size: 'S',
        color: 'Black',
        sku: createdProducts[10].sku,
      },
    ],
    shippingAddress: {
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      phone: '+92 321 4567890',
      street: 'House 14, Street 7, DHA Phase 5',
      city: 'Lahore',
      province: 'Punjab',
      postalCode: '54792',
    },
    subtotal: 14990,
    shippingCost: 0,
    discount: 0,
    tax: 0,
    total: 14990,
    status: 'delivered',
    paymentStatus: 'paid',
    paymentMethod: 'cod',
    trackingNumber: 'LEOP-PK-119201',
    trackingCarrier: 'Leopards Courier',
    deliveredAt: subDays(now, 45),
    statusHistory: [
      { status: 'pending', timestamp: subDays(now, 50), note: 'Order placed' },
      { status: 'delivered', timestamp: subDays(now, 45), note: 'Delivered' },
    ],
  });

  const sampleReturn = await Return.create({
    returnNumber: 'RET-2026-401',
    order: order2._id,
    orderNumber: order2.orderNumber,
    user: customerUser._id,
    customerEmail: customerUser.email,
    customerName: customerUser.name,
    items: [
      {
        product: createdProducts[1]._id,
        name: createdProducts[1].name,
        quantity: 1,
        price: createdProducts[1].price,
        reason: 'wrong_size',
        condition: 'unopened',
      },
    ],
    reason: 'wrong_size',
    description: 'Need size S instead of M',
    status: 'approved',
    refundAmount: 8990,
    refundStatus: 'initiated',
    refundReference: 'MOCK-REF-90211',
    refundMethod: 'stripe',
    initiatedByAI: true,
    statusHistory: [
      { status: 'pending', timestamp: subDays(now, 2), note: 'Return submitted via ShopAssist AI' },
      { status: 'approved', timestamp: subDays(now, 1), note: 'Approved by automated eligibility check' },
    ],
  });

  const ticket1 = await Ticket.create({
    ticketNumber: 'TKT-2026-701',
    user: customerUser._id,
    guestEmail: customerUser.email,
    guestName: customerUser.name,
    subject: 'Delay inquiry for Order SA-2026-1001',
    category: 'shipping',
    status: 'open',
    priority: 'high',
    relatedOrder: order1._id,
    messages: [
      {
        sender: 'ai',
        content:
          'Escalated automatically: Shipment TCS-PK-8849201 passed estimated delivery date due to motorway fog delay. Customer requested priority follow-up.',
        timestamp: subDays(now, 1),
      },
    ],
  });

  await AISession.insertMany([
    {
      sessionId: 'demo-session-tracking-1',
      user: customerUser._id,
      guestEmail: customerUser.email,
      primaryIntent: 'order_tracking',
      orderNumberContext: 'SA-2026-1001',
      resolved: true,
      escalated: false,
      satisfactionRating: 5,
      messages: [
        { role: 'user', content: 'My order SA-2026-1001 has not arrived yet. Can you check it?', timestamp: subDays(now, 2) },
        {
          role: 'assistant',
          content:
            'I checked Order SA-2026-1001 (TCS-PK-8849201). It is currently Shipped and experienced a 1-day weather transit delay. Expected updated delivery is within 24 hours.',
          timestamp: subDays(now, 2),
          actionsTaken: ['track_order:SA-2026-1001'],
          intent: 'order_tracking',
          sources: [{ type: 'policy', title: 'Shipping Policy §1 — Free Shipping & Standard Rates', url: '/policies/shipping' }],
        },
      ],
    },
    {
      sessionId: 'demo-session-return-2',
      user: customerUser._id,
      guestEmail: customerUser.email,
      primaryIntent: 'return_request',
      orderNumberContext: 'SA-2026-1002',
      resolved: true,
      escalated: false,
      satisfactionRating: 5,
      messages: [
        { role: 'user', content: 'Can I return my Embroidered Marina Jacket from order SA-2026-1002 for a refund?', timestamp: subDays(now, 2) },
        {
          role: 'assistant',
          content:
            'Your order SA-2026-1002 was delivered 5 days ago and is eligible under our 30-day Return Policy. I have created Return Request RET-2026-401 and initiated refund reference MOCK-REF-90211 for Rs. 8,990.',
          timestamp: subDays(now, 2),
          actionsTaken: ['create_return:RET-2026-401', 'mock_refund:MOCK-REF-90211'],
          intent: 'return_request',
          sources: [
            { type: 'policy', title: 'Return & Exchange Policy §1 — 30-Day Eligibility Window', url: '/policies/returns' },
            { type: 'policy', title: 'Refund Policy §2 — Processing & Timeline', url: '/policies/returns#refunds' },
          ],
        },
      ],
    },
    {
      sessionId: 'demo-session-escalated-3',
      user: customerUser._id,
      guestEmail: customerUser.email,
      primaryIntent: 'escalation',
      orderNumberContext: 'SA-2026-1001',
      resolved: false,
      escalated: true,
      relatedTicket: ticket1._id,
      satisfactionRating: 4,
      messages: [
        { role: 'user', content: 'Please escalate SA-2026-1001 to a human supervisor for priority courier coordination.', timestamp: subDays(now, 1) },
        {
          role: 'assistant',
          content: 'I have created Support Ticket TKT-2026-701 with the full conversation summary and notified our human support team.',
          timestamp: subDays(now, 1),
          actionsTaken: ['create_ticket:TKT-2026-701'],
          intent: 'escalation',
        },
      ],
    },
  ]);

  await EmailLog.create({
    to: customerUser.email,
    subject: `Order Confirmed — ${order3.orderNumber} | ShopAssist AI`,
    type: 'order_confirmation',
    orderNumber: order3.orderNumber,
    status: 'simulated',
    htmlPreview: `<p>Order ${order3.orderNumber} confirmed for ${customerUser.name} — Total Rs. 6,590.</p>`,
  });

  void order1;
  void sampleReturn;
  return { seeded: true };
}
