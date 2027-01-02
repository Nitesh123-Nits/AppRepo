#!/usr/bin/env python3
"""List lines that often turn out to be banking defects. Standard library only.

Usage: scan_banking_risks.py PATH [--json] [--fail-on high|medium]

A finding is a lead to read, not a verdict, and a clean run proves nothing.
Suppress a reviewed line with a trailing comment: banking-scan:ignore
"""
import argparse
import json
import re
import sys
from pathlib import Path

CODE = {".java", ".kt"}
SQL = {".sql"}
SKIP_DIRS = {".git", "target", "build", "out", "node_modules", ".gradle", ".idea"}
MONEY = r"(?:amount|balance|principal|interest|charge|fee|emi|debit|credit|payout|outstanding|overdraft)"
LEDGER = r"(?:\w+\.)?\"?\w*(?:ledger_entr|posting|journal)\w*\"?"

# (rule, severity, file suffixes, pattern, why it matters)
LINE_RULES = [
    ("float-money", "high", CODE,
     rf"\b(?:double|float|Double|Float)\s+\w*{MONEY}\w*|\b\w*{MONEY}\w*\s*:\s*(?:Double|Float)\b",
     "Binary floating point cannot hold most decimal amounts exactly"),
    ("float-money", "high", SQL,
     rf"\b\w*{MONEY}\w*\"?\s+(?:float\d*|real|double(?:\s+precision)?)\b",
     "Use an integer minor-unit or fixed-scale NUMERIC column"),
    ("bigdecimal-from-double", "high", CODE,
     r"\bnew\s+BigDecimal\s*\(\s*-?\d*\.\d+\s*\)|\.doubleValue\s*\(\s*\)",
     "Goes through a double; build from a String or from minor units"),
    ("divide-without-rounding", "medium", CODE,
     r"\.divide\s*\(\s*[^,()]+(?:\([^()]*\))?\s*\)",
     "Throws on a non-terminating result; state the scale and rounding mode"),
    ("bigdecimal-equals", "medium", CODE,
     r"\b\w*" + MONEY + r"\w*(?:\(\))?\.equals\s*\(\s*(?:BigDecimal|\w*" + MONEY + r")",
     "BigDecimal.equals treats 1.0 and 1.00 as different; use compareTo"),
    ("ledger-mutation", "high", CODE | SQL,
     rf"\b(?:update\s+{LEDGER}\s+set|delete\s+from\s+{LEDGER})\b",
     "Booked entries are immutable; correct them with a reversing journal"),
    ("balance-read-modify-write", "high", CODE,
     r"\.set\w*Balance\w*\s*\(.*\.get\w*Balance\w*\s*\(",
     "Loses updates unless the row is locked or versioned in this transaction"),
    ("sensitive-data-in-log", "high", CODE,
     r"\blog(?:ger)?\.\w+\s*\(.*\b(?:cvv|cvc|otp|pin|mpin|password|aadhaar|cardNumber|pan|accountNumber)\b",
     "Never log credentials or card security codes; mask account and card numbers"),
    ("system-date-as-business-date", "medium", CODE,
     r"\bLocalDate\.now\s*\(\s*\)",
     "Book on the bank's business date, and take time zones from an injected Clock"),
    ("blind-retry", "medium", CODE,
     r"@Retry(?:able)?\b",
     "Safe only if the call carries the same idempotency key and a timeout stays 'unknown'"),
]
COMPILED = [(r, s, t, re.compile(p, re.IGNORECASE if r in ("float-money", "ledger-mutation", "sensitive-data-in-log")
                                 or t == SQL else 0), w) for r, s, t, p, w in LINE_RULES]
REMOTE_CALL = re.compile(
    r"\b(?!jdbcClient\b)(?:restTemplate|\w+Gateway|\w+Client)\s*\.\s*\w+\s*\(")
TRANSACTIONAL = re.compile(r"@Transactional\b")


def strip_comment(line, suffix):
    marker = "--" if suffix in SQL else "//"
    if line.lstrip().startswith(("*", "/*", marker)):
        return ""
    return re.sub(rf"(?<!:){re.escape(marker)}.*$", "", line)


def remote_calls_in_transactions(lines):
    """Yield line numbers of remote calls inside a method (or class) annotated @Transactional."""
    index = 0
    while index < len(lines):
        if not TRANSACTIONAL.search(lines[index]):
            index += 1
            continue
        depth, opened = 0, False
        for position in range(index, len(lines)):
            # Ignore braces and call-like text inside string literals.
            code = re.sub(r'"(?:\\.|[^"\\])*"', '""', lines[position])
            if opened and REMOTE_CALL.search(code):
                yield position + 1
            for char in code:
                if char == "{":
                    depth, opened = depth + 1, True
                elif char == "}":
                    depth -= 1
            if (opened and depth <= 0) or (not opened and code.rstrip().endswith(";")
                                           and not code.lstrip().startswith("import")):
                break
        index = position + 1


def scan_file(path):
    suffix = path.suffix.lower()
    raw = path.read_text(encoding="utf-8", errors="replace").splitlines()
    lines = [strip_comment(line, suffix) for line in raw]
    findings = []

    def add(number, rule, severity, why):
        if "banking-scan:ignore" not in raw[number - 1]:
            findings.append({"file": str(path), "line": number, "rule": rule, "severity": severity,
                             "why": why, "code": raw[number - 1].strip()[:160]})

    for number, line in enumerate(lines, 1):
        for rule, severity, suffixes, pattern, why in COMPILED:
            if suffix in suffixes and pattern.search(line):
                add(number, rule, severity, why)
    if suffix in CODE:
        for number in remote_calls_in_transactions(lines):
            add(number, "remote-call-in-transaction", "high",
                "Holds row locks while waiting on a network, and cannot be rolled back")
    return findings


def scan(root):
    files = [root] if root.is_file() else sorted(
        p for p in root.rglob("*")
        if p.is_file() and not SKIP_DIRS.intersection(p.relative_to(root).parts[:-1]))
    findings = [f for p in files if p.suffix.lower() in CODE | SQL for f in scan_file(p)]
    return sorted(findings, key=lambda f: (f["severity"] != "high", f["file"], f["line"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("path", type=Path)
    parser.add_argument("--json", action="store_true", help="print findings as JSON")
    parser.add_argument("--fail-on", choices=("high", "medium"), help="exit 1 if a finding is this severe")
    args = parser.parse_args()
    if not args.path.exists():
        parser.error(f"no such path: {args.path}")
    findings = scan(args.path)
    if args.json:
        print(json.dumps(findings, indent=2))
    else:
        for f in findings:
            print(f"{f['severity'].upper():6} {f['file']}:{f['line']} [{f['rule']}] {f['why']}\n       {f['code']}")
        print(f"{len(findings)} finding(s). Read each in context before reporting it.")
    failing = {"high": {"high"}, "medium": {"high", "medium"}}.get(args.fail_on, set())
    return int(any(f["severity"] in failing for f in findings))


if __name__ == "__main__":
    sys.exit(main())
