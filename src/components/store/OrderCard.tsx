import React from 'react';
import Link from 'next/link';
import { Package, Truck, CheckCircle2, Clock, XCircle } from 'lucide-react';
import SafeImage from '@/components/ui/SafeImage';

interface OrderCardProps {
  order: {
    _id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    paymentMethod?: string;
    total: number;
    createdAt: string;
    estimatedDelivery?: string;
    trackingNumber?: string;
    trackingCarrier?: string;
    items: { name: string; image?: string; quantity: number; price: number; size?: string }[];
  };
}

export default function OrderCard({ order }: OrderCardProps) {
  const statusStyles: Record<string, { bg: string; icon: React.ReactNode }> = {
    pending: { bg: 'bg-amber-50 text-amber-800 border-amber-200', icon: <Clock size={12} /> },
    confirmed: { bg: 'bg-blue-50 text-blue-800 border-blue-200', icon: <Package size={12} /> },
    processing: { bg: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: <Package size={12} /> },
    shipped: { bg: 'bg-purple-50 text-purple-800 border-purple-200', icon: <Truck size={12} /> },
    delivered: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: <CheckCircle2 size={12} /> },
    cancelled: { bg: 'bg-red-50 text-red-700 border-red-200', icon: <XCircle size={12} /> },
    return_requested: { bg: 'bg-orange-50 text-orange-800 border-orange-200', icon: <Package size={12} /> },
    refunded: { bg: 'bg-gray-100 text-gray-800 border-gray-300', icon: <CheckCircle2 size={12} /> },
  };
  const st = statusStyles[order.status] || statusStyles.pending;

  return (
    <div className="border border-[#e5e5e5] rounded-xl p-5 bg-white hover:border-gray-400 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
        <div>
          <p className="text-sm font-bold text-black">{order.orderNumber}</p>
          <p className="text-xs text-gray-500">
            Placed on {new Date(order.createdAt).toLocaleDateString()} · Payment: {order.paymentStatus.toUpperCase()} ({order.paymentMethod?.toUpperCase() || 'CARD'})
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase border ${st.bg}`}>
          {st.icon}
          {order.status.replace('_', ' ')}
        </span>
      </div>

      <div className="py-4 space-y-3">
        {order.items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-3">
            {item.image && (
              <SafeImage src={item.image} alt={item.name} className="w-12 h-14 object-cover bg-gray-100 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-black truncate">{item.name}</p>
              <p className="text-[11px] text-gray-500">
                Qty {item.quantity} {item.size ? `· Size ${item.size}` : ''}
              </p>
            </div>
            <p className="text-xs font-bold text-black">Rs. {(item.price * item.quantity).toLocaleString()}</p>
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-gray-600">
          {order.trackingNumber && (
            <span>
              Tracking: <strong className="text-black">{order.trackingNumber}</strong>
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm font-bold text-black">Total: Rs. {order.total.toLocaleString()}</span>
          <Link
            href={`/account/orders/${order._id}`}
            className="px-3.5 py-1.5 rounded-[8px] border border-black text-[11px] font-semibold uppercase tracking-wider hover:bg-black hover:text-white transition-colors"
          >
            View Details
          </Link>
        </div>
      </div>
    </div>
  );
}
