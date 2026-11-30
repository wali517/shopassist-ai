import Header from '@/components/store/Header';
import Footer from '@/components/store/Footer';
import CartSidebar from '@/components/store/CartSidebar';
import SearchOverlay from '@/components/store/SearchOverlay';
import ChatBot from '@/components/store/ChatBot';
import { StoreDataProvider } from '@/components/providers/Providers';
import { getServerStoreBootstrap } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialData = await getServerStoreBootstrap();

  return (
    <StoreDataProvider initialData={initialData}>
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <CartSidebar />
        <SearchOverlay />
        <ChatBot />
      </div>
    </StoreDataProvider>
  );
}
