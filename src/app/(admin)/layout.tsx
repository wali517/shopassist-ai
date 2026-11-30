import AdminShell from '@/components/admin/AdminShell';
import { StoreDataProvider } from '@/components/providers/Providers';
import { getServerStoreBootstrap } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const initialData = await getServerStoreBootstrap();

  return (
    <StoreDataProvider initialData={initialData}>
      <AdminShell>{children}</AdminShell>
    </StoreDataProvider>
  );
}
