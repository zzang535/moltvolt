import type { Metadata } from "next";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.moltvolt.xyz";

const SMARTSTORE_URL = "https://smartstore.naver.com/moltvolt";
const ENTRY_WORKS_URL = "/works/entry?src=instagram";
const INSTAGRAM_DM_URL = "https://www.instagram.com/molt__volt/";

export const metadata: Metadata = {
  title: "Collect",
  description:
    "Collect clodali framed art through Smart Store, browse entry works, or ask moltvolt on Instagram.",
  alternates: { canonical: `${BASE_URL}/collect` },
  openGraph: {
    type: "website",
    title: "Collect clodali art · Moltvolt",
    description:
      "Collect clodali framed art through Smart Store, browse entry works, or ask moltvolt on Instagram.",
    url: `${BASE_URL}/collect`,
  },
};

const actionLinks = [
  {
    eyebrow: "바로 결제",
    title: "스마트스토어 구매",
    description: "판매 중인 실물 피스를 바로 결제합니다.",
    href: SMARTSTORE_URL,
    label: "구매하기",
    primary: true,
  },
  {
    eyebrow: "갤러리식 신청",
    title: "작품 보고 소장 신청",
    description: "Entry 작품을 고른 뒤 신청합니다.",
    href: ENTRY_WORKS_URL,
    label: "작품 보기",
    primary: false,
  },
  {
    eyebrow: "상담",
    title: "DM으로 물어보기",
    description: "선물, 사이즈, 구매 전 질문을 받습니다.",
    href: INSTAGRAM_DM_URL,
    label: "DM 보내기",
    primary: false,
  },
];

export default function CollectPage() {
  return (
    <main className="min-h-[calc(100svh-61px)] bg-molt-bg text-molt-text">
      <section className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-molt-accent">
            clodali framed art
          </p>
          <div className="flex flex-col gap-2">
            <h1 className="max-w-2xl text-3xl font-black leading-tight sm:text-5xl">
              clodali 작품 소장하기
            </h1>
            <p className="max-w-xl text-sm leading-6 text-molt-muted sm:text-base">
              바로 구매하거나, 작품을 보고 소장 신청할 수 있습니다.
            </p>
          </div>
        </div>

        <div className="grid gap-2.5">
          {actionLinks.map((action) => (
            <a
              key={action.href}
              href={action.href}
              className={[
                "group grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border p-4 transition duration-200 focus:outline-none focus:ring-2 focus:ring-molt-accent sm:p-5",
                action.primary
                  ? "border-molt-accent bg-molt-accent text-black hover:bg-molt-accent-bright"
                  : "border-molt-border bg-molt-card text-molt-text hover:border-molt-accent hover:bg-[#151515]",
              ].join(" ")}
            >
              <span className="flex min-w-0 flex-col gap-1.5">
                <span
                  className={[
                    "text-[10px] font-bold uppercase tracking-[0.18em]",
                    action.primary ? "text-black/65" : "text-molt-accent",
                  ].join(" ")}
                >
                  {action.eyebrow}
                </span>
                <span className="text-xl font-black leading-tight sm:text-2xl">{action.title}</span>
                <span className={action.primary ? "text-xs leading-5 text-black/75 sm:text-sm" : "text-xs leading-5 text-molt-muted sm:text-sm"}>
                  {action.description}
                </span>
              </span>
              <span
                className={[
                  "inline-flex h-10 shrink-0 items-center rounded border px-3 text-xs font-bold sm:px-4 sm:text-sm",
                  action.primary
                    ? "border-black/20 text-black group-hover:border-black/35"
                    : "border-molt-border text-molt-text group-hover:border-molt-accent group-hover:text-molt-accent",
                ].join(" ")}
              >
                {action.label}
                <span aria-hidden="true" className="ml-2 transition-transform group-hover:translate-x-0.5">
                  -&gt;
                </span>
              </span>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
