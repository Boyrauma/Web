import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { applySeo } from "../utils/seo";

export default function NotFoundPage() {
  const { pathname } = useLocation();

  useEffect(() => {
    applySeo({
      title: "Không tìm thấy trang | Nhà xe Định Dung",
      description: "Trang này có thể đã được chuyển hoặc đường dẫn không chính xác.",
      canonicalPath: pathname,
      siteName: "Nhà xe Định Dung",
      robots: "noindex,follow"
    });
  }, [pathname]);

  return (
    <main id="main-content" tabIndex={-1} className="grid min-h-screen place-items-center p-4">
      <section className="w-full max-w-xl rounded-[2rem] border border-[#e4d5bb] bg-white p-8 text-center shadow-premium sm:p-12">
        <p className="text-sm font-extrabold uppercase tracking-[0.2em] text-brand-amber">
          Nhà xe Định Dung
        </p>
        <h1 className="mt-3 text-3xl font-extrabold text-brand-navy sm:text-4xl">
          Không tìm thấy trang
        </h1>
        <p className="mt-4 text-base leading-7 text-brand-slate">
          Trang này có thể đã được chuyển hoặc đường dẫn không chính xác.
        </p>
        <Link
          to="/#doi-xe"
          className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-brand-navy px-6 py-3 font-bold text-white transition-colors hover:bg-brand-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-amber"
        >
          Xem đội xe
        </Link>
      </section>
    </main>
  );
}
