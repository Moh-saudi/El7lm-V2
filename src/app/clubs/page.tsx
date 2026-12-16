import type { Metadata } from 'next';
import TopicLandingView from '@/components/website/TopicLandingView';

export const metadata: Metadata = {
  title: 'بوابة الأندية الرياضية | اكتشاف مواهب كرة القدم وتنظيم الاختبارات',
  description:
    'منصة الحلم للأندية الرياضية: استكشف ملفات لاعبي كرة القدم الموثقين حسب المركز والعمر والدولة مع تقارير فيديو وتحليلات الذكاء الاصطناعي عبر Nisr AI.',
  alternates: { canonical: 'https://www.el7lm.com/clubs' },
};

export default function ClubsPage() {
  return (
    <TopicLandingView
      topic="clubs"
      seoHeadline="اكتشاف مواهب كرة القدم للأندية الرياضية — El7lm Clubs"
      highlights={[
        {
          title: 'فلترة دقيقة حسب المركز والعمر',
          detail: 'وصول سريع لملفات اللاعبين الموثّقين ومقاطع المباريات والمهارات في جميع الدوريات.',
        },
        {
          title: 'طرح اختبارات وتجارب أداء',
          detail: 'نشر فرص التعاقد والاختبارات المفتوحة واستقبال طلبات اللاعبين المؤهلين مباشرة.',
        },
        {
          title: 'تقييمات مدعومة بـ Nisr AI',
          detail: 'مؤشرات فنية واضحة تختصر وقت الكشافين والإدارات الرياضية.',
        },
      ]}
    />
  );
}
