import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'تجارب أداء كرة القدم وفرص الاحتراف المفتوحة والبطولات الدولية',
  description:
    'تصفح أحدث اختبارات الأندية وتجارب الأداء والمعسكرات وبطولات كرة القدم للشباب في أوروبا والخليج وأفريقيا وقدّم مباشرة عبر منصة الحلم.',
  keywords: [
    'تجارب أداء كرة القدم',
    'اختبارات الأندية',
    'فرص الاحتراف',
    'بطولات كرة القدم للشباب',
    'football trials',
    'pro soccer tryouts',
  ],
  alternates: {
    canonical: 'https://www.el7lm.com/explore',
  },
};

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
