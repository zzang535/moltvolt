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
    title: "스마트스토어에서 바로 구매",
    description: "현재 판매 중인 clodali 실물 피스를 네이버 스마트스토어에서 결제합니다.",
    href: SMARTSTORE_URL,
    label: "구매하기",
    primary: true,
  },
  {
    eyebrow: "갤러리식 신청",
    title: "작품 고르고 소장 신청",
    description: "moltvolt에서 Entry 작품을 보고, 작품 상세의 소장 신청으로 접수합니다.",
    href: ENTRY_WORKS_URL,
    label: "작품 보기",
    primary: false,
  },
  {
    eyebrow: "상담",
    title: "DM으로 물어보기",
    description: "선물용 추천, 사이즈 고민, 구매 전 질문은 인스타그램 DM으로 받습니다.",
    href: INSTAGRAM_DM_URL,
    label: "DM 보내기",
    primary: false,
  },
];

export default function CollectPage() {
  return (
    <main className="min-h-screen bg-molt-bg text-molt-text">
      <section className="mx-auto flex w-full max-w-[920px] flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-5">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-molt-accent">
            clodali framed art
          </p>
          <div className="flex flex-col gap-4">
            <h1 className="max-w-3xl text-4xl font-black leading-tight sm:text-5xl">
              clodali 작품을 실물 피스로 만듭니다.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-molt-muted sm:text-lg">
              스마트스토어에서 바로 구매하거나, moltvolt에서 작품을 고른 뒤 소장 신청할 수
              있습니다. 선물/사이즈 상담은 DM으로 주세요.
            </p>
          </div>
        </div>

        <div className="grid gap-3">
          {actionLinks.map((action) => (
            <a
              key={action.href}
              href={action.href}
              className={[
                "group flex min-h-[132px] flex-col justify-between rounded-lg border p-5 transition duration-200 focus:outline-none focus:ring-2 focus:ring-molt-accent sm:min-h-[148px] sm:p-6",
                action.primary
                  ? "border-molt-accent bg-molt-accent text-black hover:bg-molt-accent-bright"
                  : "border-molt-border bg-molt-card text-molt-text hover:border-molt-accent hover:bg-[#151515]",
              ].join(" ")}
            >
              <span
                className={[
                  "text-[11px] font-bold uppercase tracking-[0.22em]",
                  action.primary ? "text-black/65" : "text-molt-accent",
                ].join(" ")}
              >
                {action.eyebrow}
              </span>
              <span className="mt-3 flex flex-col gap-2">
                <span className="text-2xl font-black leading-tight">{action.title}</span>
                <span className={action.primary ? "text-sm leading-6 text-black/75" : "text-sm leading-6 text-molt-muted"}>
                  {action.description}
                </span>
              </span>
              <span
                className={[
                  "mt-5 inline-flex items-center self-start rounded border px-4 py-2 text-sm font-bold",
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

        <div className="border-t border-molt-border pt-6 text-sm leading-6 text-molt-muted">
          <p>
            스마트스토어는 바로 결제하는 공식 판매 채널입니다. moltvolt 소장 신청은 작품을
            먼저 보고 접수하는 갤러리식 채널입니다.
          </p>
        </div>
      </section>
    </main>
  );
}
