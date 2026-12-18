"""Export an actual benchmark and selected NVIDIA session evidence from the local API."""
import argparse
import json
from pathlib import Path
from urllib.request import urlopen
from uuid import UUID


def fetch(url):
    with urlopen(url, timeout=25) as response:
        return response.read()


def json_file(data):
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


def number(value, digits=2):
    return "—" if value is None else f"{value:.{digits}f}"


def percent(value):
    return "—" if value is None else f"{value:.1%}"


def write_report(report, demonstrations, path):
    rows = report["comparison"]
    real = [trial for trial in report["trials"] if trial["result"]]
    execution_failures = sum(trial["result"]["status"] == "FAILED" for trial in real)
    lines = [
        "# CompressAI technical report", "",
        "## System design", "",
        "CompressAI is a standalone image optimization application using five agents, a direct message bus, "
        "revisioned shared state, SQLite persistence, and an event-driven React Flow Observatory. "
        "NVIDIA generates structured decision artifacts. Local Pillow, OpenCV, NumPy and scikit-image "
        "functions decode, encode, and measure each image. The Soft Ocean Glass workspace displays the same "
        "stored events used by live views and replay.", "",
        "The [architecture](ARCHITECTURE.md), [evaluation protocol](EVALUATION.md), "
        "and [requirement traceability](TRACEABILITY.md) describe the implementation and acceptance paths.", "",
        "## Comparative method and results", "",
        f"Benchmark `{report['id']}` used `{report['config']['model']}` with "
        f"prompt version `{report['config']['prompt_version']}`. "
        f"It recorded {report['finished']} of {report['total']} trial outcomes and has state "
        f"**{report['status'].lower()}**. The ledger recorded {execution_failures} execution failures.", "",
        "| Reasoning method | Runs | Correctness | Consistency | Mean runtime | Mean decision steps |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for row in rows:
        seconds = row["duration_ms"] / 1000 if row["duration_ms"] is not None else None
        lines.append(f"| {row['label']} | {row['runs']} | {percent(row['correctness'])} | "
                     f"{percent(row['consistency'])} | {number(seconds)} s | {number(row['reasoning_steps'], 1)} |")
    lines.extend([
        "", "| Reasoning method | Mean provider calls | Mean reported tokens | Mean tools | Mean attempts |",
        "|---|---:|---:|---:|---:|",
    ])
    for row in rows:
        lines.append(f"| {row['label']} | {number(row['llm_calls'], 1)} | {number(row['total_tokens'], 0)} | "
                     f"{number(row['tool_calls'], 1)} | {number(row['attempt_count'], 1)} |")
    values = {row["method"]: row for row in rows}
    lines.extend(["", "## Interpretation", ""])
    for left, right in (
        ("input_output", "cot"), ("cot", "few_shot"), ("cot", "self_consistency"),
        ("cot", "tree_of_thought"), ("input_output", "react"), ("react", "react_reflection"),
    ):
        before, after = values.get(left), values.get(right)
        if before and after and None not in {before["correctness"], after["correctness"], before["duration_ms"], after["duration_ms"]}:
            change = (after["correctness"] - before["correctness"]) * 100
            cost = (after["duration_ms"] - before["duration_ms"]) / 1000
            lines.append(f"- {after['label']} relative to {before['label']}: "
                         f"{change:+.1f} percentage points in observed correctness and {cost:+.2f} seconds mean runtime.")
    lines.extend(["", "Each case uses one shared frozen objective and scoring implementation. "
                  "Consistency measures repeated success or failure and therefore does not by itself imply correct behavior. "
                  "The dataset includes five cases and mostly uncompressed PNG inputs. Size reductions reflect those inputs. "
                  "Provider latency, output variability and schema failures are part of these observed workflows.", "",
                  "## Genuine demonstration records", "",
                  "| Session | Method | Outcome | Attempts | Evidence |", "|---|---|---|---:|---|"])
    for session in demonstrations:
        result = session["result"] or {}
        objective = session["objective"] or {}
        identifier = session["id"]
        lines.append(f"| `{identifier[:8]}` | {objective.get('method', 'unconfigured')} | {session['status']} | "
                     f"{result.get('attempt_count', '—')} | [Trace](evidence/{identifier}.json) · [PDF](evidence/{identifier}.pdf) |")
    lines.extend(["", "Reasoning summaries come from validated structured outputs. Compression metrics are produced from "
                  "decoded candidate files. The raw evidence preserves the model identifier, measurements, "
                  "failed trials and sequence of observed events.", "",
                  "- [Complete benchmark ledger](evidence/comparison.json)",
                  "- [Comparison table in CSV](evidence/comparison.csv)", ""])
    path.write_text("\n".join(lines), encoding="utf-8", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evaluation", type=UUID)
    parser.add_argument("sessions", type=UUID, nargs="*")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    base = f"http://127.0.0.1:{args.port}/api/v1"
    target = Path(__file__).resolve().parents[1] / "documentation"
    evidence = target / "evidence"
    evidence.mkdir(exist_ok=True)
    route = f"{base}/evaluation/runs/{args.evaluation}/export"
    report = json.loads(fetch(f"{route}?format=json"))
    (evidence / "comparison.json").write_text(json_file(report), encoding="utf-8", newline="\n")
    (evidence / "comparison.csv").write_bytes(fetch(f"{route}?format=csv"))
    sessions = []
    for identifier in args.sessions:
        location = f"{base}/sessions/{identifier}/report"
        trace = json.loads(fetch(f"{location}?format=json"))
        sessions.append(trace["session"])
        (evidence / f"{identifier}.json").write_text(json_file(trace), encoding="utf-8", newline="\n")
        (evidence / f"{identifier}.pdf").write_bytes(fetch(location))
    write_report(report, sessions, target / "TECHNICAL_REPORT.md")
    print(f"Exported {report['finished']}/{report['total']} trials and {len(sessions)} recorded sessions.")


if __name__ == "__main__":
    main()
