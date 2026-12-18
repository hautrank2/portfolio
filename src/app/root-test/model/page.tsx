import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Portrait reference",
  robots: { index: false, follow: false },
};

const ModelPreviewPage = () => (
  <section className="mx-auto max-w-6xl px-5 py-10">
    <Link href="/root-test" className="text-sm text-primary hover:underline">← Về root-test</Link>
    <h1 className="mt-6 text-3xl font-semibold tracking-tight">Dựng lại phần đầu</h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
      Bản GLB TripoSR đã bị loại vì làm sai khuôn mặt và hình dáng đầu.
      Ảnh v4 được giữ làm tham chiếu về tóc và trang phục; ảnh gốc là tham chiếu cho khuôn mặt.
    </p>
    <figure className="mt-6 rounded-2xl border border-border bg-card p-4">
      <Image
        src="/img/root-test/hau-hero-v4.png"
        alt="Ảnh tham chiếu của Hậu với tóc rẽ ngôi, kính gọng mảnh và áo thun đen tay dài."
        width={1024}
        height={1536}
        sizes="(max-width: 600px) 90vw, 480px"
        priority
        style={{ width: "100%", height: "min(70svh,720px)", objectFit: "contain" }}
      />
      <figcaption className="mt-4 text-center text-sm text-muted-foreground">Ảnh 2D tham chiếu · Chưa có model 3D đạt yêu cầu</figcaption>
    </figure>
  </section>
);

export default ModelPreviewPage;
