"""Compare direct children in independently captured runtime markup with actual traversal receipts."""
import json
import sys
from collections import Counter
from html.parser import HTMLParser


class Inventory(HTMLParser):
    def __init__(self, parent_class):
        super().__init__()
        self.parent_class = parent_class
        self.stack = []
        self.regions = []
        self.parents = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get("class", "").split()
        hidden = ("hidden" in attrs or "display:none" in attrs.get("style", "").replace(" ", "").lower()
                  or (bool(self.stack) and self.stack[-1][2]))
        parent = self.parent_class in classes and not hidden
        if parent:
            self.parents += 1
        if self.stack and self.stack[-1][1] and not hidden:
            key = attrs.get("data-scope-key") or attrs.get("id") or next(iter(classes), tag)
            self.regions.append({"key": key, "labels": []})
            region = self.regions[-1]
        else:
            region = self.stack[-1][3] if self.stack else None
        role = attrs.get("role") or attrs.get("aria-role")
        if not hidden and region is not None and role == "tab":
            region["labels"].append("")
        if tag not in {"img", "input", "br", "hr", "meta", "link", "wbr", "source", "area", "base", "embed", "track", "param", "col"}:
            self.stack.append((tag, parent, hidden, region, role))

    def handle_data(self, data):
        if self.stack and not self.stack[-1][2] and any(row[4] == "tab" for row in self.stack):
            region = self.stack[-1][3]
            if region and region["labels"]:
                region["labels"][-1] += data.strip()

    def handle_endtag(self, tag):
        if self.stack and self.stack[-1][0] == tag:
            self.stack.pop()

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)


def compare(sample):
    tree = Inventory(sample["parentClass"])
    tree.feed(sample["markup"])
    tree.close()
    expected = Counter(r["key"] for r in tree.regions)
    visited = Counter(sample["visited"])
    issues = []
    if tree.parents != 1 or not expected or tree.stack:
        issues.append({"reason": "unresolved-parent-or-tree", "parent": sample["parentClass"]})
    for key in sorted(expected.keys() | visited.keys()):
        if expected[key] != 1 or visited[key] != 1:
            issues.append({"reason": "unvisited-container" if expected[key] == 1 and visited[key] == 0
                           else "ambiguous-or-unmatched-container", "key": key,
                           "visible": expected[key], "visited": visited[key]})
    return {"passed": not issues, "regions": tree.regions, "visited": sample["visited"], "issues": issues}


if __name__ == "__main__":
    result = compare(json.load(sys.stdin))
    print(json.dumps(result, ensure_ascii=True))
    sys.exit(0 if result["passed"] else 1)
