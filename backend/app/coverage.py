REQUIREMENTS = [
    ("01", "Agent communication", "Direct messages and revisioned shared state", "/observatory", ["MESSAGE_RECEIVED", "SHARED_STATE_READ"], "A"),
    ("02", "Observation", "Verified image metadata and measured quality", "/observatory", ["OBSERVATION", "QUALITY_MEASURED"], "A"),
    ("03", "Adaptation", "Measured feedback changes the strategy", "/observatory", ["STRATEGY_REVISED", "ADAPTATION_MEASURED"], "B"),
    ("04", "Reasoning and loops", "Budgets, repeated iterations and a terminal reason", "/observatory", ["ITERATION_COMPLETED", "REACT_OBSERVE"], "G"),
    ("05", "Input–Output", "One direct plan executed with one encoder", "/reasoning", ["DECISION_SUMMARY", "QUALITY_MEASURED"], "A"),
    ("06", "Chain of Thought", "Structured decision-stage summaries", "/reasoning", ["DECISION_SUMMARY", "QUALITY_MEASURED"], "A"),
    ("07", "Few-Shot", "Independent measured examples and zero-shot comparison", "/evaluation", ["FEW_SHOT_SELECTED", "QUALITY_MEASURED"], "J"),
    ("08", "Self-Consistency", "Independent requests followed by aggregation", "/reasoning", ["PROPOSAL_CREATED", "AGGREGATION"], "E"),
    ("09", "Tree of Thought", "Measured branches, pruning and selection", "/reasoning", ["BRANCH_EVALUATED", "BRANCH_SELECTED"], "F"),
    ("10", "ReAct", "Repeated actions and observations", "/reasoning", ["REACT_REASON", "REACT_OBSERVE"], "G"),
    ("11", "Memory", "Session memory and applied episodic experience", "/memory", ["MEMORY_APPLIED", "MEMORY_RETRIEVED"], "C and D"),
    ("12", "Reflection", "Independent diagnosis followed by measurable improvement", "/observatory", ["REFLECTION_CREATED", "ADAPTATION_MEASURED"], "B and H"),
    ("13", "Comparative evaluation", "Seven methods compared across five common cases", "/evaluation", [], "J"),
]


def supports_requirement(code, trace, session):
    kinds = [item["type"] for item in trace]
    method = session["objective"]["method"] if session["objective"] else None
    expected = {"05": "input_output", "06": "cot", "07": "few_shot", "08": "self_consistency",
                "09": "tree_of_thought", "10": "react", "12": "react_reflection"}
    if code in expected and method != expected[code]:
        return False
    if code in {"04", "10"}:
        return kinds.count("ITERATION_COMPLETED" if code == "04" else "REACT_OBSERVE") >= 2
    if code == "08":
        proposals = {event["payload"].get("request_id") for event in trace if event["type"] == "PROPOSAL_CREATED"}
        return len(proposals - {None}) >= 3
    if code == "09":
        return kinds.count("BRANCH_EVALUATED") >= 2 and "BRANCH_PRUNED" in kinds
    if code == "12":
        for event in trace:
            if event["type"] == "ADAPTATION_MEASURED":
                previous, current = event["payload"]["previous"], event["payload"]["current"]
                if len(current["failed_constraints"]) < len(previous["failed_constraints"]):
                    return True
        return False
    return True
