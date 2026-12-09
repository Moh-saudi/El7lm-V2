'use client';

import React, { Suspense } from 'react';
import { WebsiteShell } from '@/components/website/WebsiteShell';
import { OpportunitiesExplorer } from '@/components/opportunities/OpportunitiesExplorer';

export default function PublicExploreOpportunitiesPage() {
  return (
    <WebsiteShell title="الفرص والبطولات الرياضية">
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 pt-28 px-4">
            <div className="max-w-6xl mx-auto h-80 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          </div>
        }
      >
        <OpportunitiesExplorer variant="public" />
      </Suspense>
    </WebsiteShell>
  );
}
