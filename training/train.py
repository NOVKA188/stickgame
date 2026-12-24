"""Teaches the fencer to fight, by letting him fight.

    python3 training/train.py 35         practise for 35 minutes, going on from what he can do now
    python3 training/train.py 35 --new   the same, but he forgets everything first
    python3 training/train.py --check    only measure how often he wins

It is "proximal policy optimization": he tries things, and does more often what turned out better than expected.
A second network, which the game never sees, learns what to expect.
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
SIZES = [SENSES, 64, 64, sum(CHOICES)]
JUDGE = [SENSES, 64, 64, 1]

BROWSERS = 4
DECISIONS = 12000  # for each browser, before he learns from them
BATCH = 4096
FUTURE = 0.99  # how much he cares about what comes later
SMOOTH = 0.95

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


def read_brain():
    text = BRAIN.read_text()
    whole = np.frombuffer(base64.b64decode(re.search(r"weights: '(.*?)'", text)[1]), np.int16)
    return whole.astype(np.float32) * float(re.search(r"scale: ([\d.e-]+)", text)[1])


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


def train(minutes, head, judge):
    WORK.mkdir(exist_ok=True)
    for file in WORK.glob("*.bin"):
        file.unlink()
    gyms = [Gym() for _ in range(BROWSERS)]
    for gym in gyms:
        gym.ready()
    improve_head, improve_judge = Adam(head), Adam(judge)
    older, results, rounds, start = [], {}, 0, time.time()
    now = WORK / "now.bin"
    while (done := (time.time() - start) / 60 / minutes) < 1:
        flat(head).tofile(now)
        if rounds % 12 == 0:
            older.append(WORK / f"older{len(older):04}.bin")
            flat(head).tofile(older[-1])
        for i, gym in enumerate(gyms):
            old = random.choices(older[-15:], k=3) + random.choices(older, k=3)
            gym.ask(what="practise", now=str(now), old=[str(file) for file in old], out=str(WORK / f"rows{i}.bin"), count=DECISIONS, shares={"self": 0.2, "old": 0.1})
        parts = []
        for i, gym in enumerate(gyms):
            for name, values in gym.answer().items():
                results[name] = [a + b for a, b in zip(results.get(name, [0] * 5), values)]
            rows = np.fromfile(WORK / f"rows{i}.bin", np.float32).reshape(-1, SENSES + 6)
            senses, choices, good, last = rows[:, :SENSES], rows[:, SENSES:-2].astype(int), rows[:, -2], rows[:, -1]
            expected = forward(judge, senses)[0][:, 0]
            better, carry = np.zeros_like(good), 0.0
            for t in range(len(good) - 1, -1, -1):
                goes_on = 1 - last[t]
                after = expected[t + 1] if goes_on else 0.0
                carry = good[t] + FUTURE * after - expected[t] + FUTURE * SMOOTH * goes_on * carry
                better[t] = carry
            parts.append((senses, choices, better, better + expected))
        senses, choices, better, worth = (np.concatenate(part) for part in zip(*parts))
        learn(head, judge, improve_head, improve_judge, senses, choices, better, worth.astype(np.float32), done)
        rounds += 1
        if rounds % 10 == 0:
            line = ", ".join(f"{name} {v[1] / v[0]:.0%} ({v[3] / v[0]:.0f} s, {v[4] / v[0]:.1f} parries)" for name, v in sorted(results.items()))
            print(f"{(time.time() - start) / 60:.0f} min, wins against: {line}", flush=True)
            results = {}
            write_brain(head)
            flat(judge).tofile(WORK / "judge.bin")
    write_brain(head)
    flat(judge).tofile(WORK / "judge.bin")
    for gym in gyms:
        gym.close()


def learn(head, judge, improve_head, improve_judge, senses, choices, better, worth, done):
    before = picked(log_shares(forward(head, senses)[0]), choices)
    rate = 3e-4 * (1 - done) + 5e-5 * done
    curious = 0.012 * (1 - done) + 0.004 * done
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
                slopes.append(pull * (chosen - share) + curious * share * (table + surprise) / len(some))
            improve_head.step(backward(head, seen, np.concatenate(slopes, 1).astype(np.float32)), rate)
            guess, seen = forward(judge, senses[some])
            improve_judge.step(backward(judge, seen, (guess - worth[some, None]) / len(some)), rate * 2)
            moved.append(float((before[some] - after).mean()))
        if np.mean(moved) > 0.03:
            break


def check(head, loose, rounds):
    """Every browser plays all pairs, so together they are `BROWSERS * rounds` duels for each number."""
    WORK.mkdir(exist_ok=True)
    now = WORK / "check.bin"
    flat(head).tofile(now)
    gyms = [Gym() for _ in range(BROWSERS)]
    for gym in gyms:
        gym.ready()
        gym.ask(what="measure", now=str(now), loose=loose, rounds=rounds)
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


if __name__ == "__main__":
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options.add_argument("minutes", type=float, nargs="?", default=35)
    options.add_argument("--new", action="store_true")
    options.add_argument("--check", action="store_true")
    options.add_argument("--loose", type=float, default=1)
    options.add_argument("--rounds", type=int, default=15)
    given = options.parse_args()
    if given.check:
        check(shaped(read_brain(), SIZES), given.loose, given.rounds)
    else:
        known = WORK / "judge.bin"
        judge = fresh(JUDGE, 1) if given.new or not known.exists() else shaped(np.fromfile(known, np.float32), JUDGE)
        train(given.minutes, fresh(SIZES, 0.01) if given.new else shaped(read_brain(), SIZES), judge)
