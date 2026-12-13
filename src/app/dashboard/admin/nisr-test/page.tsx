'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { authenticatedFetch } from '@/lib/api/authenticated-fetch';

const endpoint = '/api/admin/nisr-test';
const example = 'أنا ظهير أيمن وعندي مباراة بعد يومين. كيف أتمرّن؟';

type ComparisonResult = {
  provider: string;
  model?: string;
  durationMs?: number;
  answer?: string;
  error?: string;
  detail?: string;
};

export default function NisrTestPage() {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [message, setMessage] = useState(example);
  const [results, setResults] = useState<ComparisonResult[]>([]);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function checkAccess() {
      try {
        const response = await authenticatedFetch(endpoint, { signal: controller.signal });
        const data = await response.json();
        if (response.ok) setAuthorized(true);
        else setError(data.error || 'تعذر التحقق من الصلاحية.');
      } catch {
        if (!controller.signal.aborted) setError('تعذر التحقق من الصلاحية.');
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }
    void checkAccess();
    return () => controller.abort();
  }, []);

  async function compare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running || !message.trim()) return;

    setRunning(true);
    setError('');
    setResults([]);
    try {
      const response = await authenticatedFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = await response.json();
      if (response.ok) setResults(data.results);
      else setError(data.error || 'تعذر إكمال المقارنة.');
    } catch {
      setError('تعذر الاتصال بخادم الاختبار.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <main dir="rtl" className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <Link href="/dashboard/admin" className="text-sm text-muted-foreground hover:underline">العودة إلى لوحة الإدارة</Link>
      <h1 className="text-2xl font-bold">اختبار ردود الكابتن نسر</h1>
      {checking && <p role="status">جارٍ التحقق من الصلاحية…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {authorized && (
        <>
          <form onSubmit={compare} className="space-y-3">
            <label htmlFor="nisr-question" className="block text-sm font-medium">سؤال الاختبار</label>
            <p id="nisr-hint" className="text-sm text-muted-foreground">
              يُرسل السؤال نفسه إلى النموذجين مع ملف لاعب افتراضي. استخدم أسئلة بدون بيانات شخصية.
            </p>
            <textarea
              id="nisr-question"
              aria-describedby="nisr-hint"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={800}
              required
              rows={4}
              className="w-full rounded-md border bg-background p-3 text-base"
            />
            <Button type="submit" disabled={running || !message.trim()}>
              {running ? 'جارٍ اختبار النموذجين…' : 'قارن الردود'}
            </Button>
          </form>

          <section aria-label="نتائج المقارنة" aria-live="polite" aria-busy={running} className="grid gap-4 md:grid-cols-2">
            {results.map((result) => (
              <Card key={result.provider}>
                <CardHeader>
                  <CardTitle className="text-lg">{result.provider}</CardTitle>
                  {result.model && <p dir="ltr" className="break-all text-start text-xs text-muted-foreground">{result.model}</p>}
                </CardHeader>
                <CardContent className="space-y-3">
                  {result.durationMs !== undefined && (
                    <p className="text-sm text-muted-foreground">
                      {result.error ? 'زمن ظهور الخطأ' : 'زمن اكتمال الرد'} {result.durationMs.toLocaleString('ar')} مللي ثانية
                    </p>
                  )}
                  {result.error && <p className="text-sm text-destructive">{result.error}</p>}
                  {result.detail && <p dir="auto" className="break-words text-sm text-muted-foreground">{result.detail}</p>}
                  {result.answer && <p dir="auto" className="whitespace-pre-wrap break-words leading-relaxed">{result.answer}</p>}
                </CardContent>
              </Card>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
