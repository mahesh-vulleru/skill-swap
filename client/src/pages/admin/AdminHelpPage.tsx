import React from 'react';
import { Link } from 'react-router-dom';
import {
  HelpCircle,
  ShieldAlert,
  Users,
  Settings,
  FileText,
  ArrowRight,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';

const helpGuides = [
  {
    title: 'Moderation & Reports Queue',
    description:
      'Review flagged messages, session no-shows, and user conduct reports. Always record clear resolution notes before resolving or dismissing.',
    to: '/admin/moderation',
    icon: ShieldAlert,
  },
  {
    title: 'User & Role Governance',
    description:
      'Search community accounts, inspect credit balances, adjust roles, or deactivate policy-violating profiles.',
    to: '/admin/users',
    icon: Users,
  },
  {
    title: 'Platform Economy & Maintenance',
    description:
      'Configure welcome credits, teaching rewards, review bonuses, default meeting modes, and maintenance mode banners.',
    to: '/admin/settings',
    icon: Settings,
  },
  {
    title: 'Immutable Audit Trail',
    description:
      'Inspect administrative changes, role updates, report resolutions, and settings mutations with actor and timestamp history.',
    to: '/admin/audit-logs',
    icon: FileText,
  },
];

export const AdminHelpPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-cream-100 flex flex-col">
      <AdminHeader
        title="Admin Help & Documentation"
        subtitle="Operational guidelines, moderation playbooks, and governance shortcuts"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Admin Help' },
          ]}
        />

        <Card className="p-6 bg-[#0F172A] text-white border-slate-800">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#D9822B] text-white flex items-center justify-center shrink-0">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-['Plus_Jakarta_Sans']">
                SkillSwap Governance Playbook
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
                Use these administrative modules to safeguard peer-to-peer exchanges, monitor
                credit economy health, and maintain community trust across SkillSwap.
              </p>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {helpGuides.map((guide) => {
            const Icon = guide.icon;
            return (
              <Link key={guide.to} to={guide.to} className="group block">
                <Card className="p-5 h-full hover:border-[#D9822B]/60 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-900 text-[#D9822B] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-[#D9822B] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h3 className="text-sm font-bold text-stone-900 mt-4">{guide.title}</h3>
                  <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                    {guide.description}
                  </p>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};
