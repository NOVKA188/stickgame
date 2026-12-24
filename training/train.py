"""Teaches the fencer to fight, by letting him fight.

    python3 training/train.py 35         practise for 35 minutes, going on from what he can do now
    python3 training/train.py 35 --new   the same, but he forgets everything first
    python3 training/train.py --check    only measure how often he wins
    python3 training/train.py 35 --duels stickgame-duels.json
                                         he also practises on somebody who fights like the player in these recordings

It is "proximal policy optimization": he tries things, and does more often what turned out better than expected.
A second network, which the game never sees, learns what to expect.

He does not only fight himself and made-up players. A hunter plays the side of the player, with every noun, and learns
at the same time, but only one thing: to beat him. So whatever he does too often is punished soon.

From recorded duels come two more: a ghost, who does what the player did, and a twin, who begins like that and gets
better at beating him, but is not allowed to fight in another style.
"""

import argparse
import base64
import json
import os
import random
import re
import subprocess
import time
from pathlib import Path

# The browsers need the processor more than these small sums do.
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
BRAIN = ROOT / "src/brain.ts"
WORK = ROOT / "training/work"

HEAD = (ROOT / "src/Head.ts").read_text()
NOUNS = 14
SENSES = int(re.search(r"SENSES = (\d+) \+", HEAD)[1]) + NOUNS
CHOICES = json.loads(re.search(r"CHOICES = (\[.*?\])", HEAD)[1])
WIDTH = 96
SIZES = [SENSES, WIDTH, WIDTH, sum(CHOICES)]
JUDGE = [SENSES, WIDTH, WIDTH, 1]

BROWSERS = 4
DECISIONS = 12000  # for each browser, before he learns from them
BATCH = 4096
FUTURE = 0.99  # how much he cares about what comes later
SMOOTH = 0.95
# How often he fights whom. The rest are made-up players.
SHARES = {"self": 0.12, "old": 0.08, "hunter": 0.2, "oldHunter": 0.14, "ghost": 0, "twin": 0}
# The same when there are recorded duels.
SHARES_WITH_DUELS = {"self": 0.08, "old": 0.06, "hunter": 0.16, "oldHunter": 0.08, "ghost": 0.18, "twin": 0.2}
# How much the twin has to stay like the ghost.
LIKE_THE_GHOST = 0.05
# How much he likes to try something else, at the start and at the end. With less than this he does the same thing again and again.
CURIOUS = (0.014, 0.008)

rng = np.random.default_rng()


def fresh(sizes, last):
    layers = []
    for i, (n, m) in enumerate(zip(sizes, sizes[1:])):
        u, _, v = np.linalg.svd(rng.normal(size=(m, n)), full_matrices=False)
        layers += [((last if i == len(sizes) - 2 else 1.4) * (u @ v)).astype(np.float32), np.zeros(m, np.float32)]
    return layers


def forward(net, x):
    seen = [x]
    for i in range(0, len(net), 2):
        x = x @ net[i].T + net[i + 1]
        if i < len(net) - 2:
            x = np.tanh(x)
        seen.append(x)
    return x, seen


def backward(net, seen, slope):
    slopes = [None] * len(net)
    for i in range(len(net) - 2, -1, -2):
        layer = i // 2
        slopes[i], slopes[i + 1] = slope.T @ seen[layer], slope.sum(0)
        slope = slope @ net[i]
        if layer:
            slope *= 1 - seen[layer] ** 2
    return slopes


class Adam:
    def __init__(self, net):
        self.net, self.t = net, 0
        self.mean, self.square = [np.zeros_like(p) for p in net], [np.zeros_like(p) for p in net]

    def step(self, slopes, rate):
        self.t += 1
        size = np.sqrt(sum(float((g * g).sum()) for g in slopes))
        for p, g, m, v in zip(self.net, slopes, self.mean, self.square):
            g = g * min(1, 0.5 / (size + 1e-8))
            m += 0.1 * (g - m)
            v += 0.001 * (g * g - v)
            p -= (rate * m / (1 - 0.9**self.t) / (np.sqrt(v / (1 - 0.999**self.t)) + 1e-5)).astype(np.float32)


def flat(net):
    return np.concatenate([p.ravel() for p in net]).astype(np.float32)


def shaped(values, sizes):
    net, at = [], 0
    for n, m in zip(sizes, sizes[1:]):
        for shape in ((m, n), (m,)):
            count = int(np.prod(shape))
            net.append(values[at : at + count].reshape(shape).astype(np.float32).copy())
            at += count
    return net


def grown(net, sizes):
    """The same network with more senses, a bigger middle or more choices. At first it does what it did before."""
    new = fresh(sizes, 0.01)
    for i in range(0, len(net), 2):
        (m, n), last = net[i].shape, i == len(net) - 2
        # What is new listens to everything, but nobody listens to it yet.
        new[i][:m, n:] = 0
        if i:
            new[i][:, n:] = 0
        if last:
            new[i][m:], new[i + 1][m:] = 0, -2
        new[i][:m, :n], new[i + 1][:m] = net[i], net[i + 1]
    return new


def read_brain():
    text = BRAIN.read_text()
    sizes = json.loads(re.search(r"sizes: (\[.*?\])", text)[1])
    whole = np.frombuffer(base64.b64decode(re.search(r"weights: '(.*?)'", text)[1]), np.int16)
    net = shaped(whole.astype(np.float32) * float(re.search(r"scale: ([\d.e-]+)", text)[1]), sizes)
    return net if sizes == SIZES else grown(net, SIZES)


def read_net(file, sizes):
    """A network from the last practice, or nothing if there is none that fits."""
    if not file.exists():
        return None
    values = np.fromfile(file, np.float32)
    return shaped(values, sizes) if len(values) == sum((n + 1) * m for n, m in zip(sizes, sizes[1:])) else None


def write_brain(net):
    values = flat(net)
    scale = float(f"{np.abs(values).max() / 32767:.6g}") * 1.0001
    text = base64.b64encode(np.round(values / scale).astype(np.int16).tobytes()).decode()
    BRAIN.write_text(
        f"""/** What the fencer has learned. Written by training/train.py, please do not edit. */
export const LEARNED = {{
  sizes: {SIZES},
  scale: {scale!r},
  weights: '{text}',
}};
"""
    )


class Gym:
    def __init__(self):
        self.process = subprocess.Popen(["node", ROOT / "training/gym.mjs"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def ready(self):
        assert self.process.stdout.readline().strip() == "ready", "The game did not start"

    def ask(self, **request):
        self.process.stdin.write(json.dumps({"sizes": SIZES, **request}) + "\n")
        self.process.stdin.flush()

    def answer(self):
        return json.loads(self.process.stdout.readline())

    def close(self):
        self.process.stdin.close()
        self.process.wait()


def log_shares(values):
    """How likely each choice is, as logarithms: one table for every kind of choice."""
    tables, at = [], 0
    for count in CHOICES:
        part = values[:, at : at + count]
        part = part - part.max(1, keepdims=True)
        tables.append(part - np.log(np.exp(part).sum(1, keepdims=True)))
        at += count
    return tables


def picked(tables, choices):
    rows = np.arange(len(choices))
    return sum(table[rows, choices[:, k]] for k, table in enumerate(tables))


class Learner:
    """Somebody who gets better: his head, and the judge who tells him what to expect."""

    def __init__(self, name, head, judge, style=None):
        self.name, self.head, self.judge = name, head, judge
        # The network that he has to stay close to.
        self.style = style
        self.improve_head, self.improve_judge = Adam(head), Adam(judge)
        self.older, self.parts = [], []

    def write(self):
        flat(self.head).tofile(WORK / f"{self.name}.bin")
        flat(self.judge).tofile(WORK / f"{self.name}_judge.bin")

    def remember(self):
        self.older.append(WORK / f"{self.name}{len(self.older):04}.bin")
        flat(self.head).tofile(self.older[-1])

    def take(self, file):
        """What happened in some duels: how much better was every choice than expected?"""
        rows = np.fromfile(file, np.float32).reshape(-1, SENSES + 6)
        if not len(rows):
            return
        senses, choices, good, last = rows[:, :SENSES], rows[:, SENSES:-2].astype(int), rows[:, -2], rows[:, -1]
        expected = forward(self.judge, senses)[0][:, 0]
        better, carry = np.zeros_like(good), 0.0
        for t in range(len(good) - 1, -1, -1):
            goes_on = 1 - last[t]
            after = expected[t + 1] if goes_on else 0.0
            carry = good[t] + FUTURE * after - expected[t] + FUTURE * SMOOTH * goes_on * carry
            better[t] = carry
        self.parts.append((senses, choices, better, better + expected))

    def learn(self, done, enough=1):
        if sum(len(part[0]) for part in self.parts) < enough:
            return
        senses, choices, better, worth = (np.concatenate(part) for part in zip(*self.parts))
        self.parts = []
        learn(self.head, self.judge, self.improve_head, self.improve_judge, senses, choices, better, worth.astype(np.float32), done, self.style)


def train(minutes, fencer, hunter, twin=None, ghosts=(), nouns=()):
    WORK.mkdir(exist_ok=True)
    for file in WORK.glob("*[0-9].bin"):
        file.unlink()
    gyms = [Gym() for _ in range(BROWSERS)]
    for gym in gyms:
        gym.ready()
    results, rounds, start = {}, 0, time.time()
    shares = SHARES_WITH_DUELS if twin else SHARES
    others = [hunter, twin] if twin else [hunter]
    while (done := (time.time() - start) / 60 / minutes) < 1:
        for one in [fencer, *others]:
            one.write()
            if rounds % 12 == 0:
                one.remember()
        some = lambda older: [str(file) for file in random.choices(older[-15:], k=3) + random.choices(older, k=3)]
        for i, gym in enumerate(gyms):
            hunters = [str(WORK / "hunter.bin"), *some(hunter.older)]
            gym.ask(what="practise", now=str(WORK / "fencer.bin"), old=some(fencer.older), hunters=hunters, ghosts=[str(file) for file in ghosts] + (some(twin.older)[:2] if twin else []), twins=[str(WORK / "twin.bin")] if twin else [], nouns=nouns, out=str(WORK / f"rows{i}.bin"), count=DECISIONS, shares=shares)
        for i, gym in enumerate(gyms):
            try:
                answer = gym.answer()
            except ValueError:
                # The browser is gone, perhaps for lack of memory. Without it this round is a bit shorter.
                print("A browser had to be started again", flush=True)
                gyms[i] = Gym()
                gyms[i].ready()
                continue
            for name, values in answer.items():
                results[name] = [a + b for a, b in zip(results.get(name, [0] * 5), values)]
            fencer.take(WORK / f"rows{i}.bin")
            hunter.take(WORK / f"rows{i}.bin.hunted")
            if twin:
                twin.take(WORK / f"rows{i}.bin.twinned")
        fencer.learn(done)
        for one in others:
            one.learn(done, enough=2 * BATCH)
        rounds += 1
        if rounds % 10 == 0:
            line = ", ".join(f"{name} {v[1] / v[0]:.0%} ({v[3] / v[0]:.0f} s, {v[4] / v[0]:.1f} parries)" for name, v in sorted(results.items()))
            print(f"{(time.time() - start) / 60:.0f} min, wins against: {line}", flush=True)
            results = {}
            write_brain(fencer.head)
    write_brain(fencer.head)
    for one in [fencer, *others]:
        one.write()
    for gym in gyms:
        gym.close()


def learn(head, judge, improve_head, improve_judge, senses, choices, better, worth, done, style=None):
    liked = log_shares(forward(style, senses)[0]) if style else None
    before = picked(log_shares(forward(head, senses)[0]), choices)
    rate = 3e-4 * (1 - done) + 5e-5 * done
    curious = CURIOUS[0] * (1 - done) + CURIOUS[1] * done
    for _ in range(4):
        order = rng.permutation(len(senses))
        moved = []
        for at in range(0, len(order) - BATCH // 2, BATCH):
            some = order[at : at + BATCH]
            values, seen = forward(head, senses[some])
            tables = log_shares(values)
            after = picked(tables, choices[some])
            gain = better[some]
            gain = (gain - gain.mean()) / (gain.std() + 1e-6)
            ratio = np.exp(after - before[some])
            # Small steps only: what has already changed a lot stays as it is.
            free = ~(((ratio > 1.2) & (gain > 0)) | ((ratio < 0.8) & (gain < 0)))
            pull = (-gain * ratio * free / len(some))[:, None]
            slopes = []
            for k, table in enumerate(tables):
                share = np.exp(table)
                chosen = np.eye(CHOICES[k], dtype=np.float32)[choices[some, k]]
                surprise = -(share * table).sum(1, keepdims=True)
                slope = pull * (chosen - share) + curious * share * (table + surprise) / len(some)
                if liked:
                    other = table - liked[k][some]
                    slope += LIKE_THE_GHOST * share * (other - (share * other).sum(1, keepdims=True)) / len(some)
                slopes.append(slope)
            improve_head.step(backward(head, seen, np.concatenate(slopes, 1).astype(np.float32)), rate)
            guess, seen = forward(judge, senses[some])
            improve_judge.step(backward(judge, seen, (guess - worth[some, None]) / len(some)), rate * 2)
            moved.append(float((before[some] - after).mean()))
        if np.mean(moved) > 0.03:
            break


def ghost_of(files, head):
    """Somebody who does in every moment what the player in the recordings did, and the nouns of all duels. `head` is who he is before he has seen them."""
    WORK.mkdir(exist_ok=True)
    duels = [duel for file in files for duel in json.loads(Path(file).read_text())["duels"] if duel["steps"] >= 120]
    gym = Gym()
    gym.ready()
    gym.ask(what="watch", duels=duels, out=str(WORK / "watched.bin"))
    seen = gym.answer()
    gym.close()
    print(f"Watched {seen['duels']} duels, {seen['seconds'] / 60:.1f} minutes. In {seen['moved']} moments the game of today did not agree with the recording.")
    rows = np.fromfile(WORK / "watched.bin", np.float32).reshape(-1, SENSES + 6)
    senses, choices = rows[:, :SENSES], rows[:, SENSES:-2].astype(int)
    # Whole stretches are kept aside, to see whether he learns how the player fights, or only these moments by heart.
    aside = np.arange(len(rows)) // 60 % 5 == 4
    learned, tested = np.flatnonzero(~aside), np.flatnonzero(aside)
    surprise = lambda net: -picked(log_shares(forward(net, senses[tested])[0]), choices[tested]).mean()
    improve = Adam(head)
    first = least = surprise(head)
    best, patience = [part.copy() for part in head], 0
    while patience < 8:
        order = rng.permutation(learned)
        for at in range(0, len(order), 256):
            some = order[at : at + 256]
            values, layers = forward(head, senses[some])
            slopes = [np.exp(table) - np.eye(CHOICES[k], dtype=np.float32)[choices[some, k]] for k, table in enumerate(log_shares(values))]
            improve.step(backward(head, layers, (np.concatenate(slopes, 1) / len(some)).astype(np.float32)), 5e-4)
        now = surprise(head)
        patience += 1
        if now < least:
            least, best, patience = now, [part.copy() for part in head], 0
    same = [float((np.argmax(table, 1) == choices[tested, k]).mean()) for k, table in enumerate(log_shares(forward(best, senses[tested])[0]))]
    print(f"The ghost: surprise {first:.2f} -> {least:.2f}, does the same as the player: " + ", ".join(f"{name} {share:.0%}" for name, share in zip(["run", "jump", "aim", "buttons"], same)))
    flat(best).tofile(WORK / "ghost.bin")
    return best, [duel["noun"] for duel in duels]


def check(head, loose, fury, rounds, hunters):
    """Every browser plays all pairs, so together they are `BROWSERS * rounds` duels for each number."""
    WORK.mkdir(exist_ok=True)
    now = WORK / "check.bin"
    flat(head).tofile(now)
    gyms = [Gym() for _ in range(BROWSERS)]
    for gym in gyms:
        gym.ready()
        gym.ask(what="measure", now=str(now), loose=loose, fury=fury, rounds=rounds, hunters=hunters)
    tables = [gym.answer() for gym in gyms]
    for gym in gyms:
        gym.close()
    print("He wins, in %".ljust(14) + "".join(noun[:8].rjust(9) for noun in tables[0]["good"]))
    for skill in tables[0]:
        mean = lambda noun, key: np.mean([table[skill][noun][key] for table in tables])
        nouns = tables[0][skill]
        every = {key: np.mean([mean(noun, key) for noun in nouns]) for key in nouns["sword"]}
        print(skill.ljust(14) + "".join(f"{mean(noun, 'wins') * 100:9.0f}" for noun in nouns))
        print(f"   all {every['wins']:.0%}, {every['seconds']:.1f} s, he parries {every['parries']:.1f} times, they {every['parried']:.1f} times, {every['letters']:.1f} letters left")
        print(f"   he attacks {every['attacks']:.1f} times: {every['feints'] / every['attacks']:.0%} feints, {every['held'] / every['attacks']:.0%} held back, {every['same'] / every['attacks']:.0%} just like the one before")


if __name__ == "__main__":
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options.add_argument("minutes", type=float, nargs="?", default=35)
    options.add_argument("--new", action="store_true")
    options.add_argument("--check", action="store_true")
    options.add_argument("--loose", type=float, default=1)
    options.add_argument("--fury", type=float, default=0)
    options.add_argument("--rounds", type=int, default=15)
    options.add_argument("--hunters", nargs="*", default=[], help="with --check: networks from training/work that fight him too")
    options.add_argument("--duels", nargs="*", default=[], help="files from the page Recorded duels")
    given = options.parse_args()
    if given.check:
        check(read_brain(), given.loose, given.fury, given.rounds, given.hunters)
    else:
        brain = fresh(SIZES, 0.01) if given.new else read_brain()
        known = lambda name, sizes: None if given.new else read_net(WORK / f"{name}.bin", sizes)
        fencer = Learner("fencer", brain, known("fencer_judge", JUDGE) or fresh(JUDGE, 1))
        # The first hunter fights like the fencer himself.
        hunter = Learner("hunter", known("hunter", SIZES) or [part.copy() for part in brain], known("hunter_judge", JUDGE) or fresh(JUDGE, 1))
        if given.duels:
            ghost, nouns = ghost_of(given.duels, [part.copy() for part in hunter.head])
            twin = Learner("twin", [part.copy() for part in ghost], [part.copy() for part in hunter.judge], ghost)
            if given.minutes:
                train(given.minutes, fencer, hunter, twin, [WORK / "ghost.bin"], nouns)
        else:
            train(given.minutes, fencer, hunter)
