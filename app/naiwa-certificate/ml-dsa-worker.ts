// Use the same PQMagic module and operations as the site's browser laboratory.
export class MlDsaWorker {
  private worker?: Worker;
  private nextId = 0;
  private lifetime = new AbortController();

  private call<T>(type: string, fields: Record<string, Uint8Array> = {}): Promise<T> {
    const { signal } = this.lifetime;
    signal.throwIfAborted();
    const worker = this.worker ??= new Worker("/pqc-practice/worker.js", { type: "module" });
    const requestId = ++this.nextId;
    return new Promise((resolve, reject) => {
      const listeners = new AbortController();
      const finish = () => {
        clearTimeout(timer);
        listeners.abort();
        signal.removeEventListener("abort", cancel);
      };
      const cancel = () => { finish(); reject(new Error("签发已取消")); };
      const fail = () => {
        finish();
        worker.terminate();
        this.worker = undefined;
        reject(new Error("ML-DSA 模块未能完成运算，请重试。"));
      };
      const timer = setTimeout(fail, 30000);
      signal.addEventListener("abort", cancel, { once: true });
      worker.addEventListener("error", fail, { signal: listeners.signal });
      worker.addEventListener("message", ({ data }) => {
        if (requestId !== data.requestId) return;
        if (data.type === "result") { finish(); resolve(data.result); }
        else fail();
      }, { signal: listeners.signal });
      try {
        worker.postMessage({ requestId, library: "nist", family: "mldsa", variant: "65", hash: "shake", type, ...fields });
      } catch { fail(); }
    });
  }
  generate() { return this.call<{ publicKey: Uint8Array<ArrayBuffer>; privateKey: Uint8Array<ArrayBuffer> }>("generate"); }
  async verify(publicKey: Uint8Array, message: Uint8Array, signature: Uint8Array) {
    const { valid } = await this.call<{ valid: boolean }>("verify", { publicKey, message, signature });
    return valid;
  }
  async signVerified(privateKey: Uint8Array, publicKey: Uint8Array, message: Uint8Array) {
    const { signature } = await this.call<{ signature: Uint8Array<ArrayBuffer> }>("sign", { privateKey, message });
    if (!await this.verify(publicKey, message, signature)) throw new Error("ML-DSA 签名校验失败");
    return signature.buffer;
  }
  close() { this.lifetime.abort(); this.worker?.terminate(); }
}
