import Header from '@/components/store/Header';
import Footer from '@/components/store/Footer';
import CartSidebar from '@/components/store/CartSidebar';
import SearchOverlay from '@/components/store/SearchOverlay';
import ChatBot from '@/components/store/ChatBot';

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartSidebar />
      <SearchOverlay />
      <ChatBot />
    </div>
  );
}
