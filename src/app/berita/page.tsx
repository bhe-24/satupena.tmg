"use client";

import * as React from "react";
import { Newspaper } from "lucide-react";
import { getPublishedNews } from "@/lib/firebase/queries";
import { NEWS_CATEGORY_LABELS, type NewsDoc } from "@/types/database";
import { formatDateID } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";

export default function BeritaPage() {
  const [news, setNews] = React.useState<NewsDoc[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    getPublishedNews()
      .then((res) => {
        if (active) setNews(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
          Kabar &amp; Pengumuman
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
          Berita &amp; Informasi
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Pembaruan resmi organisasi, liputan kegiatan literasi, pengumuman, dan
          kolaborasi Satupena Temanggung.
        </p>
      </header>

      {loading ? (
        <LoadingState label="Memuat berita terbaru..." />
      ) : news.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title="Belum ada berita yang diterbitkan"
          description="Berita organisasi dan pengumuman resmi akan ditampilkan setelah dipublikasikan oleh pengelola konten."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {news.map((item) => (
            <Card key={item.newsId}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="navy">
                    {NEWS_CATEGORY_LABELS[item.category]}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {formatDateID(item.publishedAt)}
                  </span>
                </div>
                <h2 className="mt-3 font-serif text-xl font-semibold text-navy-900">
                  {item.title}
                </h2>
                {item.excerpt ? (
                  <p className="mt-2 text-sm text-ink-muted line-clamp-3">
                    {item.excerpt}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
