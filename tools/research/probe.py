"""tools/research/probe.py — linear probes on the Shannon project's model.

Feeds text through the trained character model, keeps the activations after
the embedding and after each transformer block, and fits one linear probe per
question per layer. Prints JSON: accuracy (or R^2) on windows the probes never
saw, next to the score of always guessing the most common answer.

  python probe.py ~/coding/progwaa/shannon        # dir with loopback_demo.py, model.pt, book.txt
  python probe.py ~/coding/progwaa/shannon probe.json      # and save the probes: "letters into the word" for demos/probe.js, the others for the dust beside it
"""
import json, sys, importlib.util, os
import numpy as np, torch

src = os.path.expanduser(sys.argv[1])
spec = importlib.util.spec_from_file_location("demo", os.path.join(src, "loopback_demo.py"))
demo = importlib.util.module_from_spec(spec); spec.loader.exec_module(demo)

torch.manual_seed(0); np.random.seed(0)
ck = torch.load(os.path.join(src, "model.pt"), map_location="cpu")
chars, dims = ck["chars"], ck["dims"]
stoi = {c: i for i, c in enumerate(chars)}
net = demo.make_net(len(chars), dims); net.load_state_dict(ck["state"]); net.eval()
B = dims["block"]

raw = open(os.path.join(src, "book.txt"), encoding="utf-8", errors="ignore").read()
raw = "".join(c for c in raw if c in stoi)
N_WIN, SKIP = 1200, 32                       # windows of B chars; ignore the first SKIP (little context)
starts = np.random.choice(len(raw) - B - 2, N_WIN, replace=False)

# labels for every character of the corpus
arr = np.array(list(raw))
is_space = arr == " "
is_letter = np.char.isalpha(arr)
is_vowel = np.isin(np.char.lower(arr), list("aeiou"))
in_word = np.zeros(len(arr), int); in_sent = np.zeros(len(arr), int)
w = s = 0
for i, c in enumerate(raw):
    w = 0 if not c.isalpha() else w + 1
    in_word[i] = w
    in_sent[i] = s
    s = 0 if c in ".!?\n" else s + 1

acts = {k: [] for k in range(dims["layer"] + 1)}
idxs = []
with torch.no_grad():
    for st in starts:
        x = torch.tensor([[stoi[c] for c in raw[st:st + B]]])
        h = net.tok(x) + net.pos(torch.arange(B))
        acts[0].append(h[0, SKIP:].numpy())
        for k, blk in enumerate(net.blocks, 1):
            h = blk(h); acts[k].append(h[0, SKIP:].numpy())
        idxs.append(np.arange(st + SKIP, st + B))
idx = np.concatenate(idxs)
win = np.repeat(np.arange(N_WIN), B - SKIP)
train, test = win < int(N_WIN * 0.8), win >= int(N_WIN * 0.8)

kept = []  # every line fitted, as weights on the raw activations, then the constant
def keep(w, b, mu, sd, digits):
    kept.append([float(f"{v:.{digits}g}") for v in [*w / sd, b - (mu / sd) @ w]])

def fit_clf(X, y, mask):
    X = torch.tensor(X[mask]); y = torch.tensor(y[mask].astype(np.float32))
    tr, te = torch.tensor(train[mask]), torch.tensor(test[mask])
    mu, sd = X[tr].mean(0), X[tr].std(0) + 1e-6
    X = (X - mu) / sd
    lin = torch.nn.Linear(X.shape[1], 1)
    opt = torch.optim.LBFGS(lin.parameters(), max_iter=200, line_search_fn="strong_wolfe")
    def closure():
        opt.zero_grad()
        loss = torch.nn.functional.binary_cross_entropy_with_logits(lin(X[tr])[:, 0], y[tr]) + 1e-4 * (lin.weight ** 2).sum()
        loss.backward(); return loss
    opt.step(closure)
    with torch.no_grad():
        acc = ((lin(X[te])[:, 0] > 0).float() == y[te]).float().mean().item()
        keep(*[v.double().numpy() for v in (lin.weight[0], lin.bias[0], mu, sd)], 4)
    base = max(y[te].mean().item(), 1 - y[te].mean().item())
    return round(acc, 4), round(base, 4), int(te.sum())

def fit_reg(X, y, mask):
    X = X[mask].astype(np.float64); y = y[mask].astype(np.float64)
    tr, te = train[mask], test[mask]
    mu, sd = X[tr].mean(0), X[tr].std(0) + 1e-6
    X = np.c_[(X - mu) / sd, np.ones(len(X))]
    wgt = np.linalg.solve(X[tr].T @ X[tr] + 1.0 * np.eye(X.shape[1]), X[tr].T @ y[tr])
    pred = X[te] @ wgt
    keep(wgt[:-1], wgt[-1], mu, sd, 5)
    r2 = 1 - ((y[te] - pred) ** 2).sum() / ((y[te] - y[tr].mean()) ** 2).sum()
    return round(float(r2), 4), 0.0, int(te.sum())

every = np.ones(len(idx), bool)
QUESTIONS = [
    ("is this character a space?",            "accuracy", fit_clf, is_space[idx], every),
    ("is this letter a vowel?",               "accuracy", fit_clf, is_vowel[idx], is_letter[idx]),
    ("is the next character a space?",        "accuracy", fit_clf, is_space[idx + 1], is_letter[idx]),
    ("is the next letter a vowel?",           "accuracy", fit_clf, is_vowel[idx + 1], is_letter[idx] & is_letter[idx + 1]),
    ("how many letters into the word?",       "r2",       fit_reg, np.minimum(in_word[idx], 12), is_letter[idx]),
    ("how many characters into the sentence?", "r2",      fit_reg, np.minimum(in_sent[idx], 200), every),
]
out = {"model": {**dims, "params": sum(p.numel() for p in net.parameters()), "vocab": len(chars)},
       "windows": N_WIN, "positions": int(len(idx)), "layers": ["embedding"] + [f"block {k}" for k in range(1, dims["layer"] + 1)], "probes": []}
for name, metric, fit, y, mask in QUESTIONS:
    row = {"question": name, "metric": metric, "scores": []}
    for k in range(dims["layer"] + 1):
        score, base, n = fit(np.concatenate(acts[k]), y, mask)
        row["scores"].append(score); row["baseline"] = base; row["test_positions"] = n
    out["probes"].append(row); print(json.dumps(row), file=sys.stderr, flush=True)
if len(sys.argv) > 2:
    per = dims["layer"] + 1; lines = [kept[i:i + per] for i in range(0, len(kept), per)]  # for each question, one a layer
    json.dump({"skip": SKIP, "most": 12, "layers": lines[4], "others": [*lines[:4], None, lines[5]]}, open(sys.argv[2], "w"), separators=(",", ":"))
print(json.dumps(out, indent=1))
