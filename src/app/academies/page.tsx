import type { Metadata } from 'next';
import TopicLandingView from '@/components/website/TopicLandingView';

export const metadata: Metadata = {
  title: 'أكاديميات كرة القدم | تطوير المواهب وربط اللاعبين بالأندية والوكلاء',
  description:
    'إدارة رقمية متكاملة لأكاديميات كرة القدم لتوثيق تطور الناشئين، نشر المعسكرات والبطولات، وربط المواهب بالأندية والوكلاء المعتمدين.',
  alternates: { canonical: 'https://www.el7lm.com/academies' },
};

export default function AcademiesPage() {
  return (
    <TopicLandingView
      topic="academies"
      seoHeadline="منصة الأكاديميات الرياضية وتطوير المواهب الشابة — El7lm Academies"
      highlights={[
        {
          title: 'ملفات رقمية للاعبين',
          detail: 'أرشفة فيديوهات ومهارات وتطور كل لاعب داخل الأكاديمية بشكل احترافي.',
        },
        {
          title: 'التسويق للأندية الشريكة',
          detail: 'عرض خريجي الأكاديمية أمام شبكة واسعة من الأندية والوكلاء الدوليين.',
        },
        {
          title: 'إدارة البطولات والمعايشات',
          detail: 'المشاركة في البطولات والدورات الدولية المعتمدة وتنسيق مشاركة الفرق.',
        },
      ]}
    />
  );
}
