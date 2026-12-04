# TLS 1.3 async capacity and event ownership

Local synthetic experiment: Debian 13, Linux 6.18.64 x86-64, GCC 14.2.0, OpenSSL 3.5.9. Linux-specific eventfd/epoll. Run with a C compiler, pkg-config, the OpenSSL CLI and matching OpenSSL headers and libraries:

```sh
bash research/experiments/2026-12-04/run.sh
```

The script generates and deletes a temporary self-signed test credential for async.test and a temporary executable. It opens no sockets and contacts no service. The peers use memory BIO pairs, TLS 1.3, TLS_AES_128_GCM_SHA256, shared test certificate configuration, no session tickets, and only the named key exchange group. The client verifies the server chain/name; there is no client certificate.

A certificate callback stands in for an asynchronous operation but performs no offloaded crypto. One nonblocking eventfd belongs to each admitted callback. The process pauses the callback with OpenSSL ASYNC, signals it explicitly, consumes and drains that signal on resume, and unregisters before close. The event loop keeps registration identity in the epoll payload. The intentionally redelivered stale event is an application-side copy of A's real earlier epoll event. It does not demonstrate that Linux sends events for retired registrations or that a third party can induce this condition.

The harness asserts admission, fd queries, actual fd reuse in the one-slot case, duplicate and stale notification rejection, negotiated group at both endpoints, verified handshake, and one application byte per connection. A clean two-slot control admits both callbacks without waiting for capacity. Ten independent invocations had matching output. A differing Linux fd allocation or unsupported OpenSSL ASYNC configuration can cause an assertion; that is not evidence of a protocol failure.

Not a test of asynchronous ML-KEM, openHiTLS/TLCP, HSMs, concurrent workers or cancellation. No performance, security proof, or production claims.
