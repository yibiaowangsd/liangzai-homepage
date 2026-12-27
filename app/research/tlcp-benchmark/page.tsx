import type { Metadata } from "next";
import Link from "next/link";
import PageIntro from "../../experience/PageIntro";
import Comparison from "./Comparison";
import "./tlcp.css";

export const metadata: Metadata = {
  title: "TLCP 握手时延对比 · 王一彪",
  description: "区分包含证书加载和 TCP 建连的首连耗时与纯握手耗时，按认证方式和密钥交换方式对比两组样本。",
  alternates: { canonical: "https://wangyibiao.com/research/tlcp-benchmark" },
};

export default function TLCPBenchmark() {
  return <main id="main-content" className="reading-page tlcp-study">
    <PageIntro title="TLCP 握手时延对比"
      back={<><Link href="/research">深度研究</Link><Link href="/knowledge#protocols">协议知识库</Link></>}
      actions={<Link href="/notebook">研究手记</Link>}>
      <p>用同一环境下的两组记录比较 P50、P95 和失败次数。首连全程包含证书加载与 TCP 建连，纯握手从第一次调用握手接口算起。</p>
    </PageIntro>
    <Comparison />
    <section className="tlcp-methods" id="method">
      <h2>复测方法</h2>
      <div>
        <h3>统一计时起点</h3>
        <p>使用单调时钟，按图中顺序串行执行。全程从本地证书加载前计到握手成功，纯握手从首次调用握手接口计到成功返回，包含中途等待。若复用证书上下文，请单独记录，避免混入首连样本。</p>
      </div>
      <div>
        <h3>每次只改变一个条件</h3>
        <p>按 ECC 或 ECDHE、单向或双向认证分开测试。核对两端实际协商结果，仅纳入实现支持的组合。分别记录基线与改造方案的版本、算法、证书链、硬件、并发和网络往返时间，禁用会话恢复，交替采样。</p>
      </div>
      <div>
        <h3>统计失败次数与分位数</h3>
        <p>超时或握手失败记为 X。成功耗时升序排列，P50 与 P95 分别取样本数乘以 50% 和 95% 后向上取整的位次。相对变化为两组分位数之差除以基线分位数。小样本的 P95 容易受极值影响，请同时检查失败次数。</p>
      </div>
    </section>
  </main>;
}
