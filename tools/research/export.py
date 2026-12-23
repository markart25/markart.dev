# Export the Shannon checkpoint for the browser: float16 weights in one .bin,
# layout + vocabulary in one .json. Also prints reference per-character costs
# so the JavaScript forward pass can be checked against PyTorch.
#   python3 tools/research/export.py <the Shannon project> <output folder>
import sys, json, math, numpy as np, torch
sys.path.insert(0, sys.argv[1])
from loopback_demo import make_net, TorchModel
ck = torch.load(sys.argv[1] + '/model.pt', map_location='cpu')
chars, dims, state = ck['chars'], ck['dims'], ck['state']
out = sys.argv[2]
layout, blobs, off = [], [], 0
for k, v in state.items():
    if k.endswith('.mask'): continue
    a = v.numpy().astype(np.float16)
    layout.append([k, list(a.shape), off]); blobs.append(a.tobytes()); off += a.size
open(out + '/model.bin', 'wb').write(b''.join(blobs))
json.dump({'chars': chars, 'dims': dims, 'layout': layout}, open(out + '/model.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('floats', off, 'bytes', off * 2, 'keys', len(layout))
# reference: float32 original and float16-rounded weights
text = open(sys.argv[1] + '/book.txt', encoding='utf-8', errors='ignore').read()[5000:5200]
test = "The quick brown fox jumps over the lazy dog. " + text
stoi = {c: i for i, c in enumerate(chars)}
ids = [stoi.get(c, stoi['?']) for c in test]
def costs(st):
    net = make_net(len(chars), dims); net.load_state_dict(st); m = TorchModel(net, dims['block'])
    ctx = [ids[0]]; out = []
    for x in ids[1:]:
        p = m.next_dist(ctx); out.append(-math.log2(max(float(p[x]), 1e-12))); ctx.append(x)
    return out
c32 = costs(state)
st16 = {k: (v.half().float() if v.dtype == torch.float32 else v) for k, v in state.items()}
c16 = costs(st16)
print('chars', len(ids), 'bits f32', round(sum(c32), 3), 'bits f16', round(sum(c16), 3))
json.dump({'text': test, 'costs': c16}, open(out + '/ref.json', 'w'))
