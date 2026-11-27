'use client';

import { useEffect, useState } from 'react';
import { Bot, CheckCircle, AlertTriangle, Star, MessageSquare } from 'lucide-react';

export default function AdminAIDashboardPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selected, setSelected] = useState<any>(null);

  useEffect(() => {
    fetch('/api/ai/chat', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) {
          setData(j.data);
          setSelected(j.data.sessions?.[0] || null);
        }
      });
  }, []);

  if (!data) {
    return <div className="p-8 text-neutral-500 text-sm">Loading AI analytics from MongoDB...</div>;
  }

  const { stats, sessions } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Conversations', value: stats.totalConversations, icon: MessageSquare, color: 'text-black' },
          { label: 'Resolved by AI', value: stats.resolvedConversations, icon: CheckCircle, color: 'text-emerald-600' },
          { label: 'Escalated to Human', value: stats.escalatedConversations, icon: AlertTriangle, color: 'text-amber-600' },
          { label: 'AI Resolution Rate', value: `${stats.resolutionRate}%`, icon: Bot, color: 'text-black' },
          { label: 'Customer Satisfaction', value: `${stats.avgSatisfaction} / 5`, icon: Star, color: 'text-amber-500' },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-[#e5e5e5] rounded-2xl p-4 shadow-xs">
            <c.icon className={`w-5 h-5 mb-2 ${c.color}`} />
            <div className="text-xl font-bold text-black">{c.value}</div>
            <div className="text-xs text-[#666666] mt-0.5">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-[#e5e5e5] rounded-2xl p-5 shadow-xs">
        <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em] mb-3">
          Detected Customer Intents
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {stats.intentBreakdown.map((item: any) => (
            <div
              key={item.intent}
              className="p-3 bg-[#f9f9fb] border border-[#ececec] rounded-xl flex justify-between items-center text-xs"
            >
              <span className="text-[#333333] capitalize">{item.intent.replace('_', ' ')}</span>
              <span className="font-bold text-black">{item.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#e5e5e5] rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#efefef] text-black font-semibold text-sm uppercase tracking-[0.06em]">
            Chat Sessions
          </div>
          <div className="divide-y divide-[#f2f2f2] max-h-96 overflow-y-auto">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {sessions.map((s: any) => (
              <button
                key={s._id}
                onClick={() => setSelected(s)}
                className={`w-full text-left p-4 hover:bg-[#fafafa] cursor-pointer ${
                  selected?._id === s._id ? 'bg-[#f4f4f6] border-l-2 border-black' : ''
                }`}
              >
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-bold text-black capitalize">
                    {(s.primaryIntent || 'general').replace('_', ' ')}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      s.escalated
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {s.escalated ? 'Escalated' : s.resolved ? 'Resolved' : 'Active'}
                  </span>
                </div>
                <p className="text-xs text-[#666666] truncate">
                  {s.messages?.[0]?.content || s.sessionId}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#e5e5e5] rounded-2xl p-5 shadow-xs">
          <h3 className="text-black font-semibold text-sm uppercase tracking-[0.06em] mb-3">
            Conversation Transcript
          </h3>
          {selected ? (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {selected.messages.map((m: any, i: number) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl text-xs whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-black text-white ml-8'
                      : 'bg-[#f6f6f8] border border-[#e5e5e5] text-[#222222] mr-8'
                  }`}
                >
                  <span
                    className={`font-bold uppercase text-[10px] block mb-1 ${
                      m.role === 'user' ? 'text-neutral-300' : 'text-[#666666]'
                    }`}
                  >
                    {m.role}
                  </span>
                  {m.content}
                  {m.actionsTaken?.length > 0 && (
                    <p
                      className={`text-[10px] mt-1.5 ${
                        m.role === 'user' ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      Actions: {m.actionsTaken.join(', ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-neutral-500 text-xs">No conversation selected.</p>
          )}
        </div>
      </div>
    </div>
  );
}
