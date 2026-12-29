"""Small CPU examples for the local Transformer research notes. Run with Python and PyTorch 2.4+."""
import torch
import torch.nn.functional as F


def mha(u, wq, wk, wv, wo,
        heads, causal=True):
    b, t, d = u.shape

    def split(w):
        z = u @ w
        z = z.view(b, t, heads, d // heads)
        return z.transpose(1, 2)

    q, k, v = map(split, (wq, wk, wv))
    z = F.scaled_dot_product_attention(
        q, k, v, is_causal=causal
    )
    z = z.transpose(1, 2).reshape(b, t, d)
    return z @ wo


def mha_explicit(u, wq, wk, wv, wo,
                 heads, causal=True):
    b, t, d = u.shape
    size = d // heads

    def split(w):
        x = (u @ w).view(b, t, heads, size)
        return x.transpose(1, 2)

    q, k, v = map(split, (wq, wk, wv))
    scores = q @ k.transpose(-2, -1)
    scores = scores / size**0.5
    if causal:
        mask = torch.ones(
            t, t, device=u.device,
            dtype=torch.bool
        ).triu(1)
        scores = scores.masked_fill(
            mask, -torch.inf
        )
    z = scores.softmax(dim=-1) @ v
    z = z.transpose(1, 2).reshape(b, t, d)
    return z @ wo


def swiglu(u, gate, up, down):
    g = F.silu(u @ gate)
    return (g * (u @ up)) @ down


def next_token_loss(logits, tokens):
    # tokens includes the final target.
    target = tokens[:, 1:]
    return F.cross_entropy(
        logits.flatten(0, 1),
        target.flatten()
    )


def sparse_read(q, k, v, iq, ik, count):
    # One query. k, v and ik only contain visible positions.
    ids = (ik @ iq).topk(count).indices
    scores = k[ids] @ q / q.numel()**0.5
    return scores.softmax(dim=0) @ v[ids]


def delta_step(state, q, k, v,
               decay, beta):
    prior = decay * state
    error = v - prior @ k
    delta = torch.outer(error, k)
    state = prior + beta * delta
    return state, state @ q


def route_one(x, scores, experts,
              shared, count):
    # One token. Nonnegative scores, normalized after selection.
    weights, ids = scores.topk(count)
    weights = weights / weights.sum()
    out = shared(x)
    for w, i in zip(weights, ids.tolist()):
        out = out + w * experts[i](x)
    return out


def hc_update(x, mix, write, y):
    # x: [R, D], mix: [R, R], write: [R], y: [D]
    return mix @ x + write[:, None] * y


def check():
    torch.manual_seed(7)
    # Tiny shapes avoid allocating a 48-layer model or a long KV cache.
    b, t, d, heads = 2, 4, 16, 4
    vocab, inner = 100, 24
    def mat(m, n):
        return (torch.randn(m, n) / m**0.5).requires_grad_()

    tokens = torch.randint(vocab, (b, t + 1))
    x = mat(vocab, d)[tokens[:, :-1]]
    norm = torch.nn.RMSNorm(d)
    u = norm(x)
    wq, wk, wv, wo = [mat(d, d) for _ in range(4)]
    for causal in (True, False):
        a = mha(u, wq, wk, wv, wo, heads, causal)
        ref = mha_explicit(u, wq, wk, wv, wo, heads, causal)
        torch.testing.assert_close(a, ref)
    h = x + mha(u, wq, wk, wv, wo, heads)
    y = h + swiglu(norm(h), mat(d, inner), mat(d, inner), mat(inner, d))
    logits = norm(y) @ mat(d, vocab)
    assert logits.shape == (b, t, vocab)
    loss = next_token_loss(logits, tokens)
    loss.backward()
    assert torch.isfinite(loss) and torch.isfinite(wq.grad).all()
    # Query 8 selects positions 2, 5 and 8 (one-based labels in the figure).
    k, v, q = torch.randn(8, 4), torch.randn(8, 4), torch.randn(4)
    ik = torch.tensor([0., 9., 0., 0., 7., 0., 0., 8.])[:, None]
    o = sparse_read(q, k, v, torch.ones(1), ik, 3)
    ids = [1, 4, 7]
    torch.testing.assert_close(o, ((k[ids] @ q) / 2).softmax(0) @ v[ids])
    one = torch.ones(1)
    state, result = delta_step(torch.tensor([[3.]]), one, one, 7 * one, 1., .5)
    torch.testing.assert_close(result, 5 * one)
    called = []
    def expert(i):
        def forward(z):
            called.append(i)
            return i * z
        return forward
    experts = [expert(i) for i in range(1, 5)]
    out = route_one(one, torch.tensor([.1, .6, .2, .4]), experts, lambda z: z, 2)
    assert called == [2, 4]
    torch.testing.assert_close(out, 3.8 * one)
    x, y = torch.randn(4, d), torch.randn(d)
    mix = torch.eye(4)
    mix[:2, :2] = torch.tensor([[.8, .2], [.2, .8]])
    mix[2:, 2:] = torch.tensor([[.6, .4], [.4, .6]])
    write = torch.rand(4)
    torch.testing.assert_close(hc_update(x, mix, write, y)[0], .8*x[0]+.2*x[1]+write[0]*y)
    print("Passed: attention, SwiGLU, next-token loss, backward, sparse read, GDN, MoE, HC")


if __name__ == "__main__":
    check()
