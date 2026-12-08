import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Users, CalendarPlus, Coins, Zap } from 'lucide-react';
import { Card } from '../../../components/common/Card';

interface QuickActionItem {
  label: string;
  description: string;
  to: string;
  icon: React.ReactNode;
  iconStyle: string;
}

const QUICK_ACTIONS: QuickActionItem[] = [
  {
    label: 'Explore Skills',
    description: 'Browse skill catalog',
    to: '/skills',
    icon: <Compass className="w-4 h-4" />,
    iconStyle: 'bg-forest-50 text-forest-700 border-forest-100',
  },
  {
    label: 'Find Mentors',
    description: 'View matched peers',
    to: '/matches',
    icon: <Users className="w-4 h-4" />,
    iconStyle: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  },
  {
    label: 'Schedule Session',
    description: 'Book 1-on-1 time',
    to: '/schedule',
    icon: <CalendarPlus className="w-4 h-4" />,
    iconStyle: 'bg-sky-50 text-sky-700 border-sky-100',
  },
  {
    label: 'View Credits',
    description: 'Wallet & rewards',
    to: '/credits',
    icon: <Coins className="w-4 h-4" />,
    iconStyle: 'bg-orange-50 text-action border-orange-100',
  },
];

export const QuickActionsCard: React.FC = () => {
  return (
    <Card>
      <div className="flex items-center justify-between pb-3 border-b border-stone-100">
        <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Zap className="w-4 h-4 text-action" />
          Quick Actions
        </h3>
        <span className="text-[11px] font-medium text-stone-400">Shortcuts</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="p-3 rounded-xl border border-stone-200/80 bg-stone-50/70 hover:bg-white hover:border-forest-600/50 transition-all flex flex-col items-center text-center gap-2 group"
          >
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-105 ${action.iconStyle}`}
            >
              {action.icon}
            </div>
            <div>
              <div className="text-xs font-bold text-stone-900">{action.label}</div>
              <div className="text-[10px] text-stone-500">{action.description}</div>
            </div>
          </Link>
        ))}
      </div>
    </Card>
  );
};
