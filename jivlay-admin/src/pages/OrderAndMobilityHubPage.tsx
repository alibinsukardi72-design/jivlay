import React, { useEffect, useState } from 'react';
import { LiveMobilityPage } from './LiveMobilityPage';
import { OrderDispatchPage } from './OrderDispatchPage';

export const OrderAndMobilityHubPage: React.FC<{ initialTab?: 'orders' | 'live_map' }> = ({
  initialTab = 'orders',
}) => {
  const [tab, setTab] = useState<'orders' | 'live_map'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'orders' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Order &amp; Dispatch (/trips · /orders)
        </button>
        <button
          type="button"
          onClick={() => setTab('live_map')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'live_map' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Live Mobility Map (/trip_tracking · /gps · /locations)
        </button>
      </div>

      {tab === 'orders' ? <OrderDispatchPage /> : <LiveMobilityPage />}
    </div>
  );
};
