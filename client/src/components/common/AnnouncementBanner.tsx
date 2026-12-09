import React, { useEffect, useState } from 'react';
import { Megaphone, X } from 'lucide-react';
import { api } from '../../services/api';
import { IAnnouncement } from '../../types';

export const AnnouncementBanner: React.FC = () => {
  const [announcement, setAnnouncement] = useState<IAnnouncement | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/announcements/active')
      .then((response) => {
        if (!active || !response.data?.success) return;
        const item = response.data.announcement as IAnnouncement | null;
        setAnnouncement(item);
        if (item) {
          void api.post(`/announcements/${item.id}/view`).catch(() => undefined);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!announcement || dismissed) return null;

  const handleClick = () => {
    void api.post(`/announcements/${announcement.id}/click`).catch(() => undefined);
  };

  return (
    <div
      role="region"
      aria-label="Platform announcement"
      className="bg-[#0F172A] text-white px-4 py-2.5 border-b border-slate-800"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleClick}
          className="min-w-0 flex items-center gap-2 text-left"
        >
          <Megaphone className="w-4 h-4 text-[#D9822B] shrink-0" />
          <span className="text-xs font-bold truncate">{announcement.title}</span>
          <span className="hidden sm:inline text-xs text-slate-300 truncate">
            {announcement.message}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
