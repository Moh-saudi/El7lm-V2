import type { Metadata } from 'next';
import TopicLandingView from '@/components/website/TopicLandingView';

export const metadata: Metadata = {
  title: 'مدربو كرة القدم | أدوات التقييم الفني وإدارة اللاعبين',
  description:
    'مساحة مخصصة لمدربي كرة القدم والكوادر الفنية لمتابعة الأداء، تقييم المباريات، واكتشاف فرص العمل التدريبية عبر منصة الحلم.',
  alternates: { canonical: 'https://www.el7lm.com/coaches' },
};

export default function CoachesPage() {
  return (
    <TopicLandingView
      topic="coaches"
      seoHeadline="شبكة مدربي كرة القدم والكوادر الفنية — El7lm Coaches"
      highlights={[
        {
          title: 'تقارير تقييم الأداء',
          detail: 'بناء ملفات متابعة دقيقة للاعبين والمواهب في الفئات السنية والفريق الأول.',
        },
        {
          title: 'فرص تدريبية ومعسكرات',
          detail: 'الاطلاع على فرص العمل والتعاون مع الأكاديميات والأندية الإقليمية والدولية.',
        },
        {
          title: 'تكامل مع تقارير الفيديو',
          detail: 'مراجعة مقاطع اللاعبين وتوجيه خطط التطوير بمرونة وسهولة.',
        },
      ]}
    />
  );
}
