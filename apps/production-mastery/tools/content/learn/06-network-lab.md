---
id: network-lab
title: Network and Infrastructure Lab
blurb: DNS, TCP, TLS, load balancers and firewalls: test each layer from where the failure happens.
icon: net
order: 6
---

Network problems feel random because the symptom ("timeout") is the same for a dozen causes. The method: **test each layer in order, from the place where the failure occurs**, and stop at the first layer that fails.

## The layer ladder

| Layer | Question | Tool |
|---|---|---|
| DNS | Does the name resolve, quickly, to the right IP? | `dig`, `nslookup` |
| Routing / reachability | Can packets reach the host? | `ping`, `mtr`, `traceroute` |
| TCP | Can I open a connection to the port? | `nc -zv`, `curl -v` |
| TLS | Does the handshake succeed with a valid chain? | `openssl s_client` |
| HTTP | Does the server answer correctly? | `curl -i` |
| Application | Is the response right and fast? | traces, logs |

> [!TIP] Always test from the failing pod or host, not from your laptop. Different network, DNS and policies give different answers.

## Timing a request with curl

```text
curl -s -o /dev/null -w \
 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code}\n' \
 https://api.example.com/health
```

| Large value | Meaning |
|---|---|
| `dns` | Resolver slow or failing, bad `ndots`, no cache |
| `connect` | Network path, SYN drops, overloaded listener |
| `tls` | Certificate chain, handshake CPU, TLS version |
| `ttfb` | Server processing time (application) |
| `total - ttfb` | Large response or slow download |

## DNS

```text
dig +stats api.example.com
dig @10.96.0.10 orders.default.svc.cluster.local     # query CoreDNS directly
kubectl exec <pod> -- cat /etc/resolv.conf
```

Common DNS problems:

- **`ndots:5`** makes a name like `api.example.com` try several search domains first, multiplying queries. Use a trailing dot or lower `ndots`.
- **Overloaded CoreDNS**: CPU limit hit, SERVFAIL spikes. Scale it and use NodeLocal DNSCache.
- **JVM DNS cache**: `networkaddress.cache.ttl` set too long keeps dead IPs. Use 30-60 seconds.
- **Negative caching** keeps NXDOMAIN after a record is created.

## TCP in practice

```text
ss -s                                      # socket summary
ss -tan state established | wc -l
ss -tan | awk '{print $1}' | sort | uniq -c
nc -zv -w 5 db.internal 5432
```

| Observation | Meaning |
|---|---|
| Connect times out | Dropped by firewall/security group, or host down |
| Connection refused | Host reachable, nothing listening (or REJECT rule) |
| Connection reset | Peer closed abruptly: crash, idle timeout, proxy |
| Many CLOSE_WAIT | The application is not closing sockets |
| Many TIME_WAIT | Usually normal; many short connections |
| SYN_RECV pile-up / accept queue full | Server overloaded or backlog too small |

### Idle timeouts across hops

Every hop has an idle timeout (client pool, load balancer, NAT, server). A connection idle longer than the **shortest** timeout is silently killed, and the next reuse fails with a reset. Rule: **client pool idle < load balancer idle < server idle**, plus connection validation or eviction.

## Packet loss and MTU

```text
mtr -rwc 100 <host>              # loss and latency per hop
ping -M do -s 1472 <host>        # test MTU 1500 path (DF set)
netstat -s | egrep -i 'retrans|segments'
ip -s link show eth0             # errors and drops
```

Small requests work but large ones hang: suspect MTU or PMTU discovery blocked by firewalls dropping ICMP. Latency in steps of 200ms, 1s, 3s points to TCP retransmission timeouts.

## TLS

```text
echo | openssl s_client -connect host:443 -servername host 2>/dev/null \
 | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
```

| Error | Usual cause |
|---|---|
| `PKIX path building failed` | Client truststore lacks the issuing CA, or server omits the intermediate |
| `certificate has expired` | Renewal failed: check `notAfter` |
| `hostname does not match` / SAN error | Wrong certificate or missing SNI |
| `handshake_failure` | Protocol or cipher mismatch, or missing client certificate (mTLS) |
| `unknown_ca` | Self-signed or private CA not trusted |

Alert on certificate expiry at 30, 14 and 7 days, for **every** endpoint, including internal mTLS and truststore certificates.

## Load balancers and proxies

- **502**: the proxy got an invalid response or the connection died (crash, reset, protocol mismatch).
- **503**: no healthy upstream or overloaded.
- **504**: upstream did not answer within the proxy timeout.
- Check: target health, health check path and timeouts, idle timeout, max body size, header size limits, HTTP/2 vs HTTP/1.1 upstream.

```text
# NGINX
proxy_connect_timeout 3s; proxy_read_timeout 30s; keepalive_timeout 55s;
```

## Firewalls, security groups and policies

1. From the source, `nc -zv -w 5 host port`. **Timeout = silently dropped**, **refused = reachable but closed**.
2. Check each layer: host firewall, security group, NACL (stateless: allow return ports), Kubernetes NetworkPolicy, egress proxy.
3. Use VPC flow logs and filter on `REJECT` for the destination.
4. Review the last change. Most connectivity incidents follow a rule edit.

## tcpdump safely

```text
sudo tcpdump -i any -nn -c 100 'host 10.0.5.20 and port 5432' -w /tmp/cap.pcap
```

- Always set `-c` (count) or a short `timeout`, and narrow with filters.
- Packet captures can contain secrets. Treat them as sensitive.
- Open in Wireshark: look for SYN without SYN-ACK (dropped), RST (who sent it), retransmissions and zero-window.

## Kubernetes networking quick test

```text
kubectl exec <pod> -- sh -c '
  curl -sm3 http://<pod-ip>:8080/health;       # pod to pod
  curl -sm3 http://orders.prod.svc:8080/health; # service
  nslookup orders.prod.svc'
```

First failing layer: pod IP fails = CNI/policy/node; Service fails but pod IP works = kube-proxy or endpoints; only DNS fails = CoreDNS.

## Docker networking notes

- Containers on a user-defined bridge resolve each other by name; the default bridge does not.
- `host.docker.internal` is not available everywhere.
- Published ports bind on all interfaces unless you specify `127.0.0.1:`.
- `docker exec <c> ss -tan` shows connections from the container's view.

## Checklist: "service A cannot reach service B"

1. DNS from A: right IP, fast?
2. TCP from A to B:port: open, refused or timeout?
3. TLS: valid chain, SAN, expiry, protocol?
4. HTTP: status and body from B directly (port-forward) vs through the LB.
5. Policies and rules: recent changes?
6. B itself: listening, ready, endpoints present, not overloaded?
