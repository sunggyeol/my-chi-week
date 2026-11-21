"""Research-area classifier: model selection, test, and area files for the data job.

Labels: the 26 meta-themes of CHI-30 (Oh, Katz, McCrickard, "Visualizing 30 Years of CHI Research with Generative AI",
CHI EA '26, https://doi.org/10.1145/3772363.3798338). Input text: a paper's title (counted twice) and abstract.
Needs Python with numpy, scipy and scikit-learn, and the CHI-30 database (not in this repo).

  python3 scripts/train-areas.py path/to/chi_30.db [edition ...]

1. Picks the model on 2024 papers (trained on 1996-2023), then tests it once on 2025 papers (trained on 1996-2024).
2. Trains on everything and writes, per edition in data/raw/, data/themes/areas-<edition>.json:
   content id -> top three areas with weights. Only items with an abstract are classified.
3. Writes scripts/lib/areas-model.json: the linear part alone, which areas.ts applies to items missing from the file
   (e.g. a paper added during the conference). That keeps the data job free of Python and of the CHI-30 abstracts.
"""
import base64, collections, html, json, pathlib, re, sqlite3, sys
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC

ROOT = pathlib.Path(__file__).resolve().parent.parent
IDS = {
    'Accessibility and Inclusive Design': 'access', 'Augmented and Mixed Reality': 'ar', 'Cognitive Psychology in HCI': 'cognition',
    'Computer-Supported Cooperative Work': 'cscw', 'Creative Computing Tools': 'creative', 'Data Visualization and Visual Analytics': 'vis',
    'Design Methods and Practice': 'design', 'Digital Health and Wellbeing': 'health', 'Embodied Interaction Systems': 'embodied',
    'Gaze and Targeting Systems': 'gaze', 'Haptic and Multimodal Interaction': 'haptic', 'Human-AI Interaction': 'ai',
    'Human-Centered Computing': 'hcc', 'Input Methods and Interaction': 'input', 'Intelligent Systems and Human-Data Interaction': 'intelligent',
    'Interactive Learning and Gaming': 'learning', 'Multimodal Interaction Design': 'multimodal', 'Physical Interaction Design': 'physical',
    'Privacy and Security HCI': 'privacy', 'Research Methods and Methodologies': 'methods', 'Social Computing': 'social',
    'Spatial Navigation Systems': 'spatial', 'Technology Adoption and Equity': 'equity', 'Ubiquitous Sensing Systems': 'sensing',
    'User-Centered Design Research': 'ucd', 'Virtual Reality Interaction': 'vr',
}
STOP = ("the a an of and to in for on with we our is are that this by as from be it can how their these which at or have has was were "
        "not but also they between more than its into such using use used based through paper study").split()
_stop = set(STOP)
# (k neighbours, SVM C, weight of the SVM in the blend; 0 = kNN alone, None = SVM alone)
GRID = [(k, C, w) for k in (30, 60, 100) for C in (0.1, 0.3) for w in (0, 0.5, 1, 2)] + [(None, C, None) for C in (0.1, 0.3, 1)]


def tokens(title, abstract):  # keep in step with tokens() in areas.ts
    def words(s):
        w = [x for x in re.findall(r'[a-z][a-z0-9]+', s.lower()) if x not in _stop]
        return w + [f'{a} {b}' for a, b in zip(w, w[1:])]
    t = words(title)
    return t + t + words(abstract)


def zs(S):
    S = np.asarray(S, float)
    return (S - S.mean(1, keepdims=True)) / (S.std(1, keepdims=True) + 1e-9)


class Model:
    def __init__(self, k, C, w):
        self.k, self.C, self.w = k, C, w

    def fit(self, docs, T):
        self.vec = TfidfVectorizer(analyzer=lambda d: d, min_df=2, max_df=0.5, sublinear_tf=True)
        self.X, self.T = self.vec.fit_transform(docs), T
        if self.w != 0:  # soft labels as weighted copies of each paper
            i, c = np.nonzero(T > 0)
            self.svm = LinearSVC(C=self.C).fit(self.X[i], c, sample_weight=T[i, c])
        return self

    def scores(self, docs, knn=True):
        X = self.vec.transform(docs)
        lin = zs(self.svm.decision_function(X)) if self.w != 0 else 0
        if self.k is None or not knn:
            return lin
        sim = (X @ self.X.T).toarray()
        top = np.argpartition(-sim, self.k, 1)[:, :self.k]
        near = np.stack([(sim[r, top[r]][:, None] ** 2 * self.T[top[r]]).sum(0) for r in range(len(docs))])
        return zs(near) + (self.w or 0) * lin


def hits(S, H):
    o, r = (-S).argsort(1), np.arange(len(S))
    return {f'top{k}': round(float(np.any(H[r[:, None], o[:, :k]], 1).mean()), 4) for k in (1, 2, 3)}


def weights(S):  # top three areas, weights summing to 1
    o = (-S).argsort(1)[:, :3]
    out = []
    for r, idx in enumerate(o):
        e = np.exp(S[r, idx] - S[r, idx].max())
        out.append([[k, round(float(v), 3)] for k, v in zip(idx, e / e.sum())])
    return out


TAUS = [round(0.05 * i, 2) for i in range(0, 21)]


def tagsets(S, tau):  # one to three areas: always the top one, plus the 2nd and 3rd while their weight is at least tau x the top weight
    return [[row[0][0]] + [k for k, w in row[1:] if w >= tau * row[0][1]] for row in weights(S)]


def tagstats(S, H, tau):
    P = R = F = n = xh = xn = 0
    for row, h in zip(tagsets(S, tau), H):
        hit = int(h[row].sum()); p, rc = hit / len(row), hit / max(1, h.sum())
        P += p; R += rc; F += 2 * p * rc / (p + rc) if hit else 0; n += len(row)
        xh += int(h[row[1:]].sum()); xn += len(row) - 1
    m = len(H)
    return {'precision': round(float(P) / m, 4), 'recall': round(float(R) / m, 4), 'f1': round(float(F) / m, 4), 'tags': round(n / m, 2),
            'extraPrecision': round(xh / xn, 4) if xn else None}


def main():
    db = sqlite3.connect(f'file:{pathlib.Path(sys.argv[1]).resolve()}?mode=ro', uri=True)
    names = sorted(IDS)
    assert names == [r[0] for r in db.execute('SELECT name FROM meta_themes ORDER BY name')]
    Y = collections.defaultdict(lambda: np.zeros(len(names)))
    for p, m in db.execute('SELECT paper_id, meta_theme_name FROM paper_theme_assignments a JOIN themes t ON t.id = a.theme_id'):
        Y[p][names.index(m)] += 1
    rows = [r for r in db.execute('SELECT id, year, title, abstract FROM papers ORDER BY id') if r[0] in Y]
    # Extra training text: the 921 themes' names and definitions, labelled with their meta-theme. Year 0: never a test item.
    for k, (n, c, m) in enumerate(db.execute('SELECT name, concept, meta_theme_name FROM themes ORDER BY id')):
        Y[f'theme{k}'][names.index(m)] = 1
        rows.append((f'theme{k}', 0, n or '', c or ''))
    docs = [tokens(r[2] or '', r[3] or '') for r in rows]
    T = np.array([Y[r[0]] / Y[r[0]].sum() for r in rows])
    H, year = T > 0, np.array([r[1] for r in rows])
    at = lambda cond: np.where(cond)[0]

    def evaluate(train, test, cfg):
        m = Model(*cfg).fit([docs[i] for i in train], T[train])
        return hits(m.scores([docs[i] for i in test]), H[test])

    tr, va = at(year < 2024), at(year == 2024)
    val = {cfg: evaluate(tr, va, cfg) for cfg in GRID}
    for cfg, v in sorted(val.items(), key=lambda x: -x[1]['top1'] - x[1]['top3']):
        print('validation 2024', cfg, v)
    best = max(val, key=lambda c: val[c]['top1'] + val[c]['top3'])
    Sva = Model(*best).fit([docs[i] for i in tr], T[tr]).scores([docs[i] for i in va])
    tau_val = {t: tagstats(Sva, H[va], t) for t in TAUS}
    tau = min((t for t in TAUS if (tau_val[t]['extraPrecision'] or 1) >= 0.5), default=1.0)  # an extra tag must be right at least half the time
    print('tag rule, validation 2024', {t: tau_val[t] for t in TAUS})
    tr, te = at(year < 2025), at(year == 2025)
    final_test = Model(*best).fit([docs[i] for i in tr], T[tr])
    Ste = final_test.scores([docs[i] for i in te])
    test = hits(Ste, H[te])
    tags_test = {'tau': tau, 'chosen': tagstats(Ste, H[te], tau), 'top1Only': tagstats(Ste, H[te], 2), 'alwaysThree': tagstats(Ste, H[te], 0), 'validation': tau_val[tau]}
    print('tags test 2025', tags_test)
    test_linear = hits(final_test.scores([docs[i] for i in te], knn=False), H[te]) if best[2] != 0 else None
    base = float(H[te][:, T[tr].sum(0).argmax()].mean())
    report = {'trainedOn': 'CHI papers 1996-2024 + 921 theme definitions', 'testedOn': f'{len(te)} CHI 2025 papers',
              'model': {'neighbours': best[0], 'svmC': best[1], 'svmWeight': best[2]}, 'test': test, 'testLinearOnly': test_linear,
              'baselineTop1': round(base, 4), 'tags': tags_test, 'labelsPerPaper': round(float(H[te].sum(1).mean()), 2), 'validation': {str(c): v for c, v in val.items()}}
    print('chosen', best, 'test 2025', test, 'linear only', test_linear)

    m = Model(*best if best[2] != 0 else (best[0], 0.3, 1)).fit(docs, T)  # the fallback always needs a linear part
    if best[2] == 0:
        m.w = 0  # kNN alone for the area files; the SVM is kept only as fallback
    for ed in (sys.argv[2:] or sorted(p.name for p in (ROOT / 'data' / 'raw').iterdir() if p.is_dir())):
        revs = sorted((ROOT / 'data' / 'raw' / ed).glob('rev-*.json'), key=lambda p: int(p.stem[4:]))
        if not revs:
            continue
        feed = json.loads(revs[-1].read_text())
        items = [(str(c['id']), html.unescape(c.get('title') or ''), html.unescape(c.get('abstract') or '')) for c in feed.get('contents', [])]
        items = [x for x in items if x[2].strip()]
        W = weights(m.scores([tokens(t, a) for _, t, a in items])) if items else []
        out = {'licence': 'Programme data © ACM CHI 2027, licensed under CC BY-NC-SA 4.0. Derived research areas: same licence.', 'source': 'scripts/train-areas.py', 'edition': ed, 'feedRevision': int(revs[-1].stem[4:]),
               'areas': {i: [[IDS[names[k]], w] for k, w in row if w >= tau * row[0][1]] for (i, _, _), row in zip(items, W)}}
        (ROOT / 'data' / 'themes' / f'areas-{ed}.json').write_text(json.dumps(out, separators=(',', ':')) + '\n')
        print(ed, len(items), 'items with an abstract')

    svm, vocab = m.svm, m.vec.get_feature_names_out()
    scale = float(np.abs(svm.coef_).max() / 127)
    Q = np.round(svm.coef_.T / scale).astype(np.int8)  # vocab × areas
    ex = [('Screen reader access to charts for blind users', 'We interviewed blind people about data visualizations.'),
          ('Passwords and phishing', 'A field study of security warnings.'), ('Redirected walking in virtual reality', 'Users walk in VR.')]
    Xe = m.vec.transform([tokens(*e) for e in ex])
    Se = Xe @ (Q.astype(float) * scale) + svm.intercept_
    model = {'source': 'CHI-30, https://doi.org/10.1145/3772363.3798338', 'report': report,
             'areas': [{'id': IDS[n], 'label': n} for n in names], 'stop': STOP, 'vocab': [str(v) for v in vocab],
             'idf': [round(float(x), 4) for x in m.vec.idf_], 'bias': [round(float(x), 5) for x in svm.intercept_], 'scale': scale,
             'weights': base64.b64encode(Q.tobytes()).decode(),
             'examples': [{'title': t, 'abstract': a, 's': [round(float(x), 4) for x in s]} for (t, a), s in zip(ex, np.asarray(Se))]}
    dest = ROOT / 'scripts' / 'lib' / 'areas-model.json'
    dest.write_text(json.dumps(model, separators=(',', ':')))
    print(dest, dest.stat().st_size // 1024, 'KB')


main()
