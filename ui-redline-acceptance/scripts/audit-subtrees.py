"""Check an independent rendered markup subtree against path-keyed geometry receipts."""
from collections import Counter
from html.parser import HTMLParser
import json
import math
import sys


class TreeInventory(HTMLParser):
    def __init__(self, rules):
        super().__init__()
        self.rules = rules
        self.stack = []
        self.paths = []
        self.errors = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get("class", "").split()
        aliases = self.rules.get("aliases", {})
        kind = next((aliases[c] for c in classes if c in aliases), classes[0] if classes else tag)
        key = kind
        instance = self.rules.get("instances", {}).get(kind)
        parent = self.stack[-1][1] if self.stack else ()
        masked = bool(self.stack and self.stack[-1][2])
        masked |= "hidden" in attrs or "display:none" in attrs.get("style", "").replace(" ", "").lower()
        if instance and not masked:
            value = attrs.get(instance)
            if not value:
                self.errors.append({"reason":"missing-instance-id","path":[*parent, kind]})
            key = f"{kind}[{value}]"
        path = (*parent, key)
        if not masked:
            self.paths.append(path)
        if tag not in {"area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"}:
            self.stack.append((tag, path, masked or kind in self.rules.get("leaves", [])))

    def handle_endtag(self, tag):
        if self.stack and self.stack[-1][0] == tag:
            self.stack.pop()

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)


def audit(sample):
    tree = TreeInventory(sample["rules"])
    tree.feed(sample["markup"])
    tree.close()
    expected = Counter(tree.paths)
    measured = Counter()
    issues = list(tree.errors)
    for row in sample["receipts"]:
        path = tuple(row["path"])
        if not all(isinstance(row.get(k), (int,float)) and math.isfinite(row[k]) and row[k] > 0
                   for k in ("width","height")):
            issues.append({"reason":"unmeasured","path":path})
        else:
            measured[path] += 1
    if tree.stack or sum(n for p,n in expected.items() if len(p)==1) != 1:
        issues.append({"reason":"unresolved-root"})
    for path,count in expected.items():
        if count != 1 or measured[path] > 1:
            issues.append({"reason":"ambiguous-path","path":path})
        elif not measured[path] and (len(path)==1 or measured[path[:-1]]):
            descendants = [p for p in expected if len(p)>len(path) and p[:len(path)]==path]
            issues.append({"reason":"unvisited-subtree","path":path,"depth":len(path)-1,
                           "parentVisited":bool(measured[path[:-1]]),"descendants":len(descendants)})
    for path in measured.keys()-expected.keys():
        issues.append({"reason":"unexpected-visit","path":path})
    return {"passed":not issues,"expectedPaths":list(expected),"visitedPaths":list(measured),"issues":issues}


if __name__ == "__main__":
    result = audit(json.load(sys.stdin))
    print(json.dumps(result,ensure_ascii=True))
    sys.exit(0 if result["passed"] else 1)
