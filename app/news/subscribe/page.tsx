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
          <p>{isAction ? action === "confirm" ? "请核对收件邮箱与订阅板块，确认后开始接收日报。" : "通过邮件中的专属链接管理订阅。" : <>从 {Object.keys(policy.categories).length} 个栏目中选择感兴趣的方向，也可单独订阅快讯。日报每天北京时间 08:10 开始更新，周五另发周报。</>}</p>
          {!isAction && <section className="subscription-preview" aria-label="订阅说明">
            <ul>
              <li><strong>审核与确认</strong><span>提交后由管理员审核。邮箱订阅还需点击邮件中的确认链接。</span></li>
              <li><strong>修改与退订</strong><span>邮箱订阅可通过邮件中的链接管理。群机器人订阅请联系管理员调整或停用。</span></li>
            </ul>
          </section>}
        </header>
        <SubscriptionForm key={`${action}:${value("token")}`} action={action} token={value("token")} initialCategory={value("category")} />
      </div>
    </main>
  );
}
