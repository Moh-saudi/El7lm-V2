import type { Metadata } from 'next';
import TopicLandingView from '@/components/website/TopicLandingView';

export const metadata: Metadata = {
  title: 'مكاتب منصة الحلم العالمية | قطر، مصر، السعودية، المغرب، إسبانيا، البرتغال والسنغال',
  description:
    'تواصل مع مكاتب وشركاء منصة الحلم (El7lm) في مركز قطر للمال بالدوحة، القاهرة، الرياض، الرباط، مدريد، لشبونة، وداكار.',
  alternates: { canonical: 'https://www.el7lm.com/offices' },
};

export default function OfficesPage() {
  return (
    <TopicLandingView
      topic="offices"
      seoHeadline="شبكة مكاتب منصة الحلم الإقليمية والدولية"
    />
  );
}
