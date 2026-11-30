import StoreHomeClient from '@/components/store/StoreHomeClient';
import { getServerHomeTrending } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export default async function StoreHomePage() {
  const initialTrendingMap = await getServerHomeTrending();
  return <StoreHomeClient initialTrendingMap={initialTrendingMap} />;
}
