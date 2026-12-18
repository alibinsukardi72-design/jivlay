import React, { useEffect, useState } from 'react';
import { CustomerDriverWalletsPage } from './CustomerDriverWalletsPage';
import { PlatformWalletPage } from './PlatformWalletPage';

export const SmartWalletHubPage: React.FC<{ initialTab?: 'platform' | 'users_drivers' }> = ({
  initialTab = 'platform',
}) => {
  const [tab, setTab] = useState<'platform' | 'users_drivers'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('platform')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'platform' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Smart Wallet Platform (/platform_wallets)
        </button>
        <button
          type="button"
          onClick={() => setTab('users_drivers')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'users_drivers' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Dompet Customer &amp; Driver (/customer_wallets · /driver_wallets)
        </button>
      </div>

      {tab === 'platform' ? <PlatformWalletPage /> : <CustomerDriverWalletsPage />}
    </div>
  );
};
