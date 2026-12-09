'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/supabase/auth-provider';
import { OpportunityEditor } from '@/components/opportunities/OpportunityEditor';

export default function AdminCreateOpportunityPage() {
  const router = useRouter();
  const { user, userData } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <OpportunityEditor
        role="admin"
        mode="page"
        defaultOrganizer={{
          id: user?.id || 'admin',
          name: (userData as any)?.full_name || 'إدارة منصة الحلم',
          type: 'admin',
        }}
        onCancel={() => router.push('/dashboard/admin/opportunities')}
        onSaved={() => router.push('/dashboard/admin/opportunities')}
      />
    </div>
  );
}
