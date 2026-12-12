# Video walkthroughs

Each `@chapter-id` block is one video. The app draws the nodes, animates a packet for every step and narrates it.

```
@url-shortener
nodes: c client 1,0 Client; lb lb 1,1 Load balancer        ← id kind column(0-2),row label
# Create a short link                                      ← one flow per heading
c>lb | POST /urls | What the narrator says.                ← request
lb~>c | 201 | …                                            ← response
lb*>c | event | …                                          ← asynchronous
lb | encode | …                                            ← work inside one node
```
Kinds: client, lb, gw, svc, cache, db, queue, worker, store, cdn, dns, ext, search. Targets can be a list (`co>a,b,d`).
Run `node ../build.mjs` after editing. CI fails if a building-block or HLD chapter has no video.
