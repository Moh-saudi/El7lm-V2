import type { Metadata } from 'next';
import TopicLandingView from '@/components/website/TopicLandingView';

export const metadata: Metadata = {
  title: 'وكلاء اللاعبين المعتمدون | استقطاب المواهب وإدارة تجارب الأداء',
  description:
    'منصة الحلم لوكلاء اللاعبين المعتمدين (FIFA): اكتشف المواهب الكروية الموثّقة في الشرق الأوسط وأفريقيا وأوروبا وتابع الفيديوهات وفرص الاحتراف.',
  alternates: { canonical: 'https://www.el7lm.com/agents' },
};

export default function AgentsPage() {
  return (
    <TopicLandingView
      topic="agents"
      seoHeadline="بوابة وكلاء اللاعبين المعتمدين واكتشاف المواهب الدولية — El7lm Agents"
      highlights={[
        {
          title: 'مواهب من الشرق الأوسط وأفريقيا وأوروبا',
          detail: 'قاعدة بيانات متنامية للاعبين مع فيديوهات مباريات وتفاصيل الأعمار والمراكز.',
        },
        {
          title: 'إدارة المعايشات والانتقالات',
          detail: 'تنسيق اختبارات الأندية والتواصل المباشر مع اللاعبين والأكاديميات.',
        },
        {
          title: 'تغطية بـ 5 لغات',
          detail: 'تجربة استخدام سلسة باللغات العربية والإنجليزية والفرنسية والإسبانية والبرتغالية.',
        },
      ]}
    />
  );
}
