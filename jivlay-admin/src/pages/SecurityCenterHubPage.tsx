import React, { useEffect, useState } from 'react';
import { EmergencyIncidentPage } from './EmergencyIncidentPage';
import { SecurityCenterPage } from './SecurityCenterPage';
import { VideoModerationPage } from './VideoModerationPage';

export const SecurityCenterHubPage: React.FC<{
  initialTab?: 'security' | 'videos' | 'emergency';
}> = ({ initialTab = 'security' }) => {
  const [tab, setTab] = useState<'security' | 'videos' | 'emergency'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('security')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'security' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Security 3-Layer &amp; Risk AI
        </button>
        <button
          type="button"
          onClick={() => setTab('videos')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'videos' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Moderasi Video (/videos)
        </button>
        <button
          type="button"
          onClick={() => setTab('emergency')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'emergency' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          SOS, Laporan &amp; Insiden (/sos_alerts · /laporan)
        </button>
      </div>

      {tab === 'security' && <SecurityCenterPage />}
      {tab === 'videos' && <VideoModerationPage />}
      {tab === 'emergency' && <EmergencyIncidentPage />}
    </div>
  );
};
