"""tools/research/scaling.py — one size of the Shannon model, trained and measured.

Same network (make_net) and training recipe as the Shannon project's
loopback_demo.py (AdamW, lr 3e-4, batch 32, block 128, 3 layers, 4 heads,
3000 steps); only the embedding width changes. The last 100,000 characters of
the corpus are held out and never trained on. Prints one JSON line: parameter
count and bits per character on the held-out text, which is what an arithmetic
coder driven by the model spends (the project's coder is ~0.01% over it).

  python scaling.py ~/coding/progwaa/shannon 64      # embedding width 64
"""
import json, sys, importlib.util, os, math, time
import torch, torch.nn.functional as F

src, embd = os.path.expanduser(sys.argv[1]), int(sys.argv[2])
iters = int(sys.argv[3]) if len(sys.argv) > 3 else 3000
spec = importlib.util.spec_from_file_location("demo", os.path.join(src, "loopback_demo.py"))
demo = importlib.util.module_from_spec(spec); spec.loader.exec_module(demo)

torch.manual_seed(0); torch.set_num_threads(int(os.environ.get("THREADS", "2")))
raw = open(os.path.join(src, "book.txt"), encoding="utf-8", errors="ignore").read()
chars = sorted(set([chr(c) for c in range(32, 127)] + ["\n", "\t"]) | set(raw))
stoi = {c: i for i, c in enumerate(chars)}
data = torch.tensor([stoi[c] for c in raw], dtype=torch.long)
HELD = 100_000
tr, te = data[:-HELD], data[-HELD:]
dims = {"embd": embd, "head": 4, "layer": 3, "block": 128}
net = demo.make_net(len(chars), dims); V, bs = len(chars), 128
opt = torch.optim.AdamW(net.parameters(), lr=3e-4); net.train(); t0 = time.time()
for step in range(iters):
    ix = torch.randint(0, len(tr) - bs - 1, (32,))
    x = torch.stack([tr[i:i + bs] for i in ix]); y = torch.stack([tr[i + 1:i + 1 + bs] for i in ix])
    loss = F.cross_entropy(net(x).view(-1, V), y.view(-1))
    opt.zero_grad(); loss.backward(); opt.step()
net.eval(); nll = 0.0; n = 0
with torch.no_grad():
    # every held-out character is predicted with at least 64 characters of context
    for i in range(0, len(te) - bs - 1, 64):
        x = te[i:i + bs][None]; y = te[i + 1:i + 1 + bs]
        lp = F.log_softmax(net(x)[0], -1)
        sl = slice(64, bs) if i else slice(0, bs)
        nll -= lp[sl].gather(1, y[sl, None]).sum().item(); n += y[sl].numel()
bpc = nll / n / math.log(2)
print(json.dumps({"embd": embd, "params": sum(p.numel() for p in net.parameters()), "iters": iters,
                  "bits_per_char": round(bpc, 4), "held_out_chars": n, "compressed_bytes": round(bpc * n / 8),
                  "train_seconds": round(time.time() - t0)}), flush=True)
