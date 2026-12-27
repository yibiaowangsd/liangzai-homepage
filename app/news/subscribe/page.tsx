import type { Metadata } from "next";
import Link from "next/link";
import SubscriptionForm from "./SubscriptionForm";
import policy from "../../../news/edition-policy.json";
import "./subscriptions.css";

export const metadata: Metadata = {
  title: "日报订阅 · 王一彪",
  description: "通过邮箱或群机器人接收所选栏目的日报与周报，审核通过后启用。",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SubscribePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const value = (key: string) => typeof params[key] === "string" ? params[key] as string : "";
  const action = value("action");
  const isAction = ["confirm", "manage", "unsubscribe"].includes(action);
  return (
    <main id="main-content" className={`subscription-page ${isAction ? "subscription-action-page" : "subscription-apply-page"}`}>
      <Link className="subscription-back" href="/news">返回前沿新闻</Link>
      <div className="subscription-layout">
        <header className="subscription-intro">
          <h1>{isAction ? action === "confirm" ? "确认订阅邮箱" : "管理日报订阅" : "订阅日报与周报"}</h1>
          <p>{isAction ? action === "confirm" ? "核对收件邮箱和栏目后即可确认订阅。" : "请从订阅邮件里的专属链接进入此页。" : <>日报每天北京时间 {policy.schedule.daily} 开始更新，周五另发周报。可从 {Object.keys(policy.categories).length} 个栏目中任选，也可单独订阅快讯。</>}</p>
          {!isAction && <nav className="subscription-samples" aria-label="订阅样刊">
            <Link href="/news">阅读日报</Link>
            <Link href="/news/weekly">阅读周报</Link>
          </nav>}
        </header>
        {!isAction && <section className="subscription-preview" aria-label="订阅说明">
          <ul>
            <li><strong>何时开始接收</strong><span>管理员审核通过后，群机器人按时推送。邮箱订阅还需点击确认邮件中的链接。</span></li>
            <li><strong>修改与退订</strong><span>邮件底部有管理和退订链接。群推送的修改或停用请联系管理员。</span></li>
          </ul>
        </section>}
        <SubscriptionForm key={`${action}:${value("token")}`} action={action} token={value("token")} initialCategory={value("category")} />
      </div>
    </main>
  );
}
