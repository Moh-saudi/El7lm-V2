import type { Metadata } from 'next';
import TopicLandingView from '@/components/website/TopicLandingView';

export const metadata: Metadata = {
  title: 'المدرب الشخصي الذكي نسر (Nisr AI) | تحليل أداء اللاعبين وخطط التدريب',
  description:
    'تعرف على نسر (Nisr AI)، المدرب الذكي في منصة الحلم للاعبي كرة القدم: خطط تدريب مخصصة حسب المركز، برامج تغذية رياضية، وتطوير المهارات بخمس لغات على تطبيق El7lm.',
  keywords: [
    'المدرب الذكي نسر',
    'Nisr AI',
    'ذكاء اصطناعي كرة القدم',
    'تطوير مهارات لاعبي كرة القدم',
    'AI football coach',
    'El7lm Nisr',
  ],
  alternates: {
    canonical: 'https://www.el7lm.com/nisr',
  },
  openGraph: {
    title: 'Nisr AI | المدرب الشخصي الذكي للاعبي كرة القدم - El7lm',
    description:
      'مساعد تدريب وتغذية وتحليل مهارات بالذكاء الاصطناعي للاعبي كرة القدم بخمس لغات.',
    url: 'https://www.el7lm.com/nisr',
    images: [{ url: '/assets/img/nisr-app-screen.jpg', alt: 'Nisr AI Smart Football Coach' }],
  },
};

export default function NisrPage() {
  return (
    <TopicLandingView
      topic="nisr"
      seoHeadline="المدرب الشخصي الذكي نسر (Nisr AI) — رفيقك نحو الاحتراف"
      highlights={[
        {
          title: 'خطط تدريب حسب مركزك',
          detail: 'تمارين يومية مخصصة للمهاجمين ولاعبي الوسط والمدافعين وحراس المرمى بناءً على مستواك.',
        },
        {
          title: 'تغذية واستشفاء رياضي',
          detail: 'إرشادات عملية للتغذية قبل وبعد المباريات والحصص التدريبية لرفع الجاهزية البدنية.',
        },
        {
          title: 'يدعم 5 لغات عالمية',
          detail: 'تواصل مع نسر بالعربية والإنجليزية والفرنسية والإسبانية والبرتغالية على الجوال والويب.',
        },
      ]}
    />
  );
}
