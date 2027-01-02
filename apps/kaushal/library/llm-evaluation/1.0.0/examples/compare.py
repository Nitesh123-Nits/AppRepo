"""Compare two versions on the same cases. Standard library only.

Input: one JSON object per line: {"id": "c1", "a": [1, 0, 1], "b": [1, 1, 1]}
where a and b hold pass (1) or fail (0) for repeated runs of each version.
"""
import json
import random
import sys


def mean(values):
    return sum(values) / len(values)


def compare(cases, samples=10_000, seed=7):
    """Returns the mean difference (b - a) and a 95% bootstrap interval. Resamples whole cases, not runs."""
    differences = [mean(c["b"]) - mean(c["a"]) for c in cases]
    rng = random.Random(seed)
    means = sorted(mean(rng.choices(differences, k=len(differences))) for _ in range(samples))
    return mean(differences), means[int(samples * 0.025)], means[int(samples * 0.975) - 1]


def main(path):
    with open(path, encoding="utf-8") as lines:
        cases = [json.loads(line) for line in lines if line.strip()]
    if len(cases) < 30:
        print(f"Only {len(cases)} cases: read them one by one instead of trusting a statistic.")
    difference, low, high = compare(cases)
    print(f"cases {len(cases)}   a {mean([mean(c['a']) for c in cases]):.1%}   b {mean([mean(c['b']) for c in cases]):.1%}")
    print(f"difference {difference:+.1%}   95% interval {low:+.1%} to {high:+.1%}")
    for case in cases:
        if mean(case["b"]) < mean(case["a"]):
            print("got worse:", case["id"])
    return 1 if high < 0 else 0  # fails the build only when b is clearly worse


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
