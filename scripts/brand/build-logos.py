"""Odtwarza logo SpokojnyOgon z krzywych w brandbooku (PDF) i zapisuje je jako SVG oraz dane dla komponentu React.

Użycie: python3 scripts/brand/build-logos.py <brandbook.pdf>
Wymaga: pymupdf, fonttools, brotli. Napis jest zamieniony na krzywe, więc nie zależy od fontu na urządzeniu.
"""
import io, json, math, pathlib, sys, warnings
warnings.filterwarnings("ignore")
import pymupdf
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = pathlib.Path(__file__).resolve().parents[2]
BLUE, RUST, MILK, INK, WHITE = "#2F4356", "#E08A3C", "#FBFAF8", "#1D2731", "#FFFFFF"
doc = pymupdf.open(sys.argv[1])

def shapes(page):
    return [(("#" + "".join("%02X" % round(x * 255) for x in g["fill"])) if g.get("fill") else None, g) for g in doc[page].get_drawings()]

# --- dopasowanie krzywych Béziera do gęstej łamanej z PDF (algorytm Schneidera) ---
sub = lambda a, b: (a[0] - b[0], a[1] - b[1])
add = lambda a, b: (a[0] + b[0], a[1] + b[1])
mul = lambda a, s: (a[0] * s, a[1] * s)
dot = lambda a, b: a[0] * b[0] + a[1] * b[1]
norm = lambda a: mul(a, 1 / (math.hypot(*a) or 1))
bez = lambda c, t: tuple((1 - t) ** 3 * c[0][k] + 3 * (1 - t) ** 2 * t * c[1][k] + 3 * (1 - t) * t * t * c[2][k] + t ** 3 * c[3][k] for k in (0, 1))

def fit(pts, t1, t2, tol):
    if len(pts) == 2:
        d = math.dist(*pts) / 3
        return [[pts[0], add(pts[0], mul(t1, d)), add(pts[1], mul(t2, d)), pts[1]]]
    u = [0.0]
    for a, b in zip(pts, pts[1:]): u.append(u[-1] + math.dist(a, b))
    u = [x / u[-1] for x in u]
    for _ in range(6):
        c = solve(pts, u, t1, t2)
        errs = [math.dist(bez(c, t), p) for t, p in zip(u, pts)]
        k = max(range(len(pts)), key=errs.__getitem__)
        if errs[k] < tol: return [c]
        u = [newton(c, p, t) for p, t in zip(pts, u)]
    k = min(max(k, 1), len(pts) - 2)
    lo, hi = max(0, k - 3), min(len(pts) - 1, k + 3)
    m = norm(sub(pts[lo], pts[hi]))
    return fit(pts[: k + 1], t1, m, tol) + fit(pts[k:], mul(m, -1), t2, tol)

def solve(pts, u, t1, t2):
    C = [[0, 0], [0, 0]]; X = [0, 0]; p0, p3 = pts[0], pts[-1]
    for p, t in zip(pts, u):
        a = (mul(t1, 3 * (1 - t) ** 2 * t), mul(t2, 3 * (1 - t) * t * t))
        for i in (0, 1):
            for j in (0, 1): C[i][j] += dot(a[i], a[j])
        r = sub(p, bez([p0, p0, p3, p3], t))
        X[0] += dot(a[0], r); X[1] += dot(a[1], r)
    det = C[0][0] * C[1][1] - C[0][1] * C[1][0]; d = math.dist(p0, p3) / 3
    al, ar = ((X[0] * C[1][1] - X[1] * C[0][1]) / det, (C[0][0] * X[1] - C[1][0] * X[0]) / det) if abs(det) > 1e-12 else (d, d)
    if al < 1e-3 * d or ar < 1e-3 * d: al = ar = d
    return [p0, add(p0, mul(t1, al)), add(p3, mul(t2, ar)), p3]

def newton(c, p, t):
    d1 = [mul(sub(c[i + 1], c[i]), 3) for i in range(3)]; d2 = [mul(sub(d1[i + 1], d1[i]), 2) for i in range(2)]
    q = sub(bez(c, t), p)
    v = add(add(mul(d1[0], (1 - t) ** 2), mul(d1[1], 2 * (1 - t) * t)), mul(d1[2], t * t)); w = add(mul(d2[0], 1 - t), mul(d2[1], t))
    den = dot(v, v) + dot(q, w)
    return min(1, max(0, t - dot(q, v) / den)) if den else t

def smooth(points, tol):
    """Zamknięty kontur: narożniki to miejsca, gdzie kierunek zmienia się o ponad 45 stopni."""
    pts = [p for i, p in enumerate(points) if i == 0 or math.dist(p, points[i - 1]) > 1e-6]
    if math.dist(pts[0], pts[-1]) < 1e-6: pts.pop()
    n, w = len(pts), 4
    turn = lambda i: math.degrees(math.acos(max(-1, min(1, dot(norm(sub(pts[i], pts[i - w])), norm(sub(pts[(i + w) % n], pts[i])))))))
    angles = [turn(i) for i in range(n)]
    corners = [i for i in range(n) if angles[i] > 45 and angles[i] == max(angles[(i + k) % n] for k in range(-w, w + 1))]
    if not corners: corners = [0]
    out = []
    for a, b in zip(corners, corners[1:] + [corners[0] + n]):
        seg = [pts[i % n] for i in range(a, b + 1)]
        out += fit(seg, norm(sub(seg[min(3, len(seg) - 1)], seg[0])), norm(sub(seg[max(-4, -len(seg))], seg[-1])), tol)
    return out

f = lambda v: ("%.2f" % v).rstrip("0").rstrip(".").replace("-0", "0") if abs(v) < 0.005 else ("%.2f" % v).rstrip("0").rstrip(".")

def path(g, T):
    P = lambda q: T((q.x, q.y))
    xy = lambda p: f"{f(p[0])} {f(p[1])}"
    items = g["items"]
    if len(items) > 100:
        cs = smooth([P(items[0][1])] + [P(i[2]) for i in items], 0.12)
        return "M" + xy(cs[0][0]) + "".join(f"C{xy(c[1])} {xy(c[2])} {xy(c[3])}" for c in cs) + "Z"
    d, last = "", None
    for it in items:
        s = P(it[1])
        if last is None or math.dist(s, last) > 0.02: d += "M" + xy(s)
        last = P(it[-1])
        d += "L" + xy(last) if it[0] == "l" else "C" + " ".join(xy(P(q)) for q in it[2:])
    return d + "Z"

# --- znak: największy rysunek bez plakietki (strona 5), wysokość ogona = 100 jednostek ---
big = [(c, g) for c, g in shapes(4) if c in (RUST, BLUE) and 130 < g["rect"].x0 < 200 and 266 < g["rect"].y0 < 320]
tail = next(g for c, g in big if len(g["items"]) > 100)
ears = next(g for _, g in big if g["type"] == "fs")  # uszy mają obrys z zaokrąglonym łączeniem
x0, y0 = min(g["rect"].x0 for _, g in big), ears["rect"].y0 - ears["width"] / 2
K = 100 / tail["rect"].height
TM = lambda p: ((p[0] - x0) * K, (p[1] - y0) * K)
# Osobne ścieżki: nakładające się kontury o różnych kierunkach zrobiłyby dziury.
mark = {"tail": [path(g, TM) for c, g in big if c == RUST], "cat": [path(g, TM) for c, g in big if c == BLUE and g is not ears],
        "ears": path(ears, TM), "earStroke": round(ears["width"] * K, 2)}
mw, mh = (max(g["rect"].x1 for _, g in big) - x0) * K, (max(g["rect"].y1 for _, g in big) - y0) * K

# --- plakietka 96 px (strona 5) ---
bx, by, bs = 642.75, 41.25, 72.0
badge_tail = next(g for c, g in shapes(4) if c == RUST and abs(g["rect"].x0 - 674.36) < 0.1)
bk = badge_tail["rect"].height / 100 / bs * 512
badge_t = ((badge_tail["rect"].x0 - bx) / bs * 512 - (tail["rect"].x0 - x0) * K * bk, (badge_tail["rect"].y0 - by) / bs * 512 - (tail["rect"].y0 - y0) * K * bk)
BADGE_R = 23 / 96 * 512

# --- napis: Plus Jakarta Sans 500 i 800 zamieniony na krzywe ---
files = ROOT / "node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2"
def word(text, wght, xs, y, size):
    """Każda litera stoi dokładnie tam, gdzie w brandbooku (kerning i światło są już w pozycjach)."""
    font = instantiateVariableFont(TTFont(io.BytesIO(files.read_bytes())), {"wght": wght})
    gs, cmap, s = font.getGlyphSet(), font.getBestCmap(), size / font["head"].unitsPerEm
    pen = SVGPathPen(gs, ntos=f)
    for c, x in zip(text, xs, strict=True):
        gs[cmap[ord(c)]].draw(TransformPen(pen, (s, 0, 0, -s, x, y)))
    return pen.getCommands(), xs[-1] + gs[cmap[ord(text[-1])]].width * s

def letters(page, text, near):
    """Pozycje liter napisu najbliższego podanemu punktowi."""
    spans = [s for b in doc[page].get_text("rawdict")["blocks"] for l in b.get("lines", []) for s in l["spans"]]
    hits = [s for s in spans if "".join(c["c"] for c in s["chars"]) == text]
    return min(hits, key=lambda s: math.dist(s["chars"][0]["origin"], near))

def wordmark(page, tail_rect):
    """Współrzędne z PDF przeliczone na układ, w którym ogon ma wysokość 100."""
    k = 100 / tail_rect.height; near = (tail_rect.x1, tail_rect.y1)
    a, b = letters(page, "pokojny", near), letters(page, "Ogon", (near[0] + 80, near[1]))
    xs = lambda s: [(c["origin"][0] - tail_rect.x0) * k for c in s["chars"]]
    base, size = (a["origin"][1] - tail_rect.y0) * k, a["size"] * k
    light, _ = word("pokojny", 500, xs(a), base, size)
    bold, right = word("Ogon", 800, xs(b), base, size)
    return light, bold, right, base + size * DESC

DESC = 0.235  # wydłużenia dolne liter p, j, y, g względem wielkości pisma
main_tail = next(g for c, g in shapes(4) if c == RUST and abs(g["rect"].x0 - 91.19) < 0.1)
w1, w2, right, bottom = wordmark(4, main_tail["rect"])
dx, dy = (tail["rect"].x0 - x0) * K, (tail["rect"].y0 - y0) * K

s_tail = next(g for c, g in shapes(3) if c == RUST and abs(g["rect"].x0 - 339.52) < 0.1)
r = s_tail["rect"]; KS = 100 / r.height
s_parts = [g for c, g in shapes(3) if c == RUST and 339 < g["rect"].x0 and g["rect"].x1 < 360 and 215 < g["rect"].y0 and g["rect"].y1 < 250]
s_path = [path(g, lambda p: ((p[0] - r.x0) * KS, (p[1] - r.y0) * KS)) for g in s_parts]
s1, s2, sright, sbottom = wordmark(3, r)

h_main, h_s = max(mh, dy + bottom), max(100, sbottom)
data = {
    "mark": {"width": round(mw, 2), "height": round(mh, 2), **mark},
    "horizontal": {"width": round(dx + right, 2), "height": round(h_main, 2), "dx": round(dx, 2), "dy": round(dy, 2), "light": w1, "bold": w2},
    "wordmark": {"width": round(sright, 2), "height": round(h_s, 2), "tail": s_path, "light": s1, "bold": s2},
    "badge": {"size": 512, "radius": round(BADGE_R, 2), "scale": round(bk, 4), "x": round(badge_t[0], 2), "y": round(badge_t[1], 2)},
}
(ROOT / "src/components/brand/logo-data.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")

out = ROOT / "public/brand"; out.mkdir(parents=True, exist_ok=True)
H, M, W, B = data["horizontal"], data["mark"], data["wordmark"], data["badge"]
svg = lambda w, h, body: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="SpokojnyOgon">{body}</svg>\n'
P = lambda d, c: f'<path fill="{c}" d="{d}"/>'
many = lambda ds, c: "".join(P(d, c) for d in ds)
cat = lambda c, t: many(mark["tail"], t) + many(mark["cat"], c) + f'<path fill="{c}" stroke="{c}" stroke-width="{mark["earStroke"]}" stroke-linejoin="round" d="{mark["ears"]}"/>'
horiz = lambda c, t: svg(H["width"], H["height"], cat(c, t) + f'<g transform="translate({H["dx"]} {H["dy"]})">' + P(w1, c) + P(w2, c) + "</g>")
badge = lambda rad: svg(512, 512, f'<rect width="512" height="512" rx="{rad}" fill="{BLUE}"/><g transform="translate({B["x"]} {B["y"]}) scale({B["scale"]})">{cat(MILK, RUST)}</g>')
for name, c, t in (("logo-poziome", BLUE, RUST), ("logo-negatyw", WHITE, RUST), ("logo-mono-czarne", INK, INK), ("logo-mono-biale", WHITE, WHITE)):
    (out / f"{name}.svg").write_text(horiz(c, t))
(out / "znak.svg").write_text(svg(M["width"], M["height"], cat(BLUE, RUST)))
(out / "znak-plakietka.svg").write_text(badge(B["radius"]))
for name, c in (("napis", BLUE), ("napis-negatyw", WHITE)):
    (out / f"{name}.svg").write_text(svg(W["width"], W["height"], many(s_path, RUST) + P(s1, c) + P(s2, c)))
(ROOT / "src/app/icon.svg").write_text(badge(B["radius"]))
# Ikona iOS: pełny kwadrat, system sam zaokrągla rogi.
(ROOT / "scripts/brand/apple-icon.svg").write_text(badge(0))
print({k: {a: b for a, b in v.items() if not isinstance(b, (str, list))} for k, v in data.items()}, "segmenty ogona:", mark["tail"][0].count("C"))
