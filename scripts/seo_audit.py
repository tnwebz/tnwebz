"""Audit TNWebz's published HTML using Python 3.10+ and its standard library."""

import argparse
import json
import re
import sys
import time
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from xml.etree import ElementTree

PUBLIC = "https://tnwebz.com"
SITEMAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
BOTS = ("Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot")


def normalize(text):
    return " ".join(text.split())


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = defaultdict(list)
        self.meta = defaultdict(list)
        self.ids = set()
        self.canonicals = []
        self.titles = []
        self.headings = []
        self.schemas = []
        self.body_text = []
        self.in_head = self.in_body = False
        self.capture = None
        self.ignored = None
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attributes):
        attrs = {name: value or "" for name, value in attributes}
        self.tags[tag].append(attrs)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        if tag == "head":
            self.in_head = True
        elif tag == "body":
            self.in_body = True
        elif tag == "meta":
            key = attrs.get("name") or attrs.get("property", "")
            self.meta[key.lower()].append(attrs.get("content", ""))
        elif tag == "link" and self.in_head and "canonical" in attrs.get("rel", "").lower().split():
            self.canonicals.append(attrs.get("href", ""))
        elif tag == "title" and self.in_head:
            self.titles.append([])
            self.capture = self.titles[-1]
        elif tag == "h1":
            self.headings.append([])
            self.capture = self.headings[-1]
        elif tag in ("script", "style"):
            self.ignored = tag
            if tag == "script" and attrs.get("type") == "application/ld+json":
                self.schemas.append([])
                self.capture = self.schemas[-1]

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        elif tag == "body":
            self.in_body = False
        if tag == self.ignored:
            self.ignored = None
        if tag in ("title", "h1", "script"):
            self.capture = None

    def handle_data(self, data):
        if self.capture is not None:
            self.capture.append(data)
        if self.in_body and not self.ignored:
            self.body_text.append(data)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Robots:
    """Apply agent-specific groups and longest-match precedence to this site's paths."""
    def __init__(self, text):
        self.groups = []
        self.sitemaps = []
        agents, rules = [], []
        for line in text.splitlines():
            key, _, value = line.partition("#")[0].partition(":")
            key, value = key.strip().lower(), value.strip()
            if key == "sitemap":
                self.sitemaps.append(value)
            elif key == "user-agent":
                if rules:
                    self.groups.append((agents, rules))
                    agents, rules = [], []
                agents.append(value.lower())
            elif key in ("allow", "disallow") and agents:
                rules.append((key, value))
        self.groups.append((agents, rules))

    def allowed(self, bot, path):
        specific = [r for agents, r in self.groups if bot.lower() in agents]
        groups = specific or [r for agents, r in self.groups if "*" in agents]
        matches = [(0, True)]
        for rules in groups:
            for key, pattern in rules:
                if not pattern:
                    continue
                literal = pattern.removesuffix("$")
                regex = re.escape(literal).replace(r"\*", ".*")
                if pattern.endswith("$"):
                    regex += "$"
                if re.match(regex, path):
                    matches.append((len(literal.replace("*", "")), key == "allow"))
        return max(matches)[1]


def schema_nodes(data):
    for node in data if isinstance(data, list) else [data]:
        if not isinstance(node, dict):
            raise ValueError("expected JSON-LD object")
        if "@graph" in node:
            yield from schema_nodes(node["@graph"])
        else:
            yield node


def public_path(address):
    url = urlsplit(address)
    if url.scheme == "https" and url.netloc == urlsplit(PUBLIC).netloc and not url.query and not url.fragment:
        return url.path or "/"
    return None


class Audit:
    def __init__(self, base):
        self.base = base.rstrip("/")
        self.http = build_opener(NoRedirect())
        self.issues = set()
        self.pages = {}
        self.assets = set()
        self.links = defaultdict(set)
        self.titles = {}
        self.descriptions = {}
        self.timings = {}
        self.schemas = 0
        self.bytes = 0

    def fetch(self, path, method="GET", expected=200):
        # Resolve only relative-to-root paths on the explicitly selected site.
        if not path.startswith("/") or path.startswith("//"):
            raise ValueError(f"unexpected request path {path!r}")
        request = Request(self.base + path, method=method, headers={"User-Agent": "TNWebz-SEO-Audit/1.0"})
        try:
            response = self.http.open(request, timeout=12)
        except HTTPError as exc:
            response = exc
        with response:
            if response.status != expected:
                self.issues.add(f"{path}: HTTP {response.status}, expected {expected}")
            data = response.read(4_000_001) if method == "GET" else b""
            if len(data) > 4_000_000:
                raise ValueError(f"{path} exceeded HTML/XML/text size limit")
            return data.decode("utf-8"), response.headers

    def unique(self, value, seen, path, label):
        key = normalize(value).casefold()
        if not key:
            self.issues.add(f"{path}: empty {label}")
        elif key in seen:
            self.issues.add(f"{path}: {label} duplicates {seen[key]}")
        else:
            seen[key] = path

    def check_schema(self, page, path):
        text = normalize(" ".join(page.body_text))
        types = set()
        for raw in page.schemas:
            try:
                for node in schema_nodes(json.loads("".join(raw))):
                    kind = node.get("@type")
                    if not kind:
                        raise ValueError("missing @type")
                    types.update(kind if isinstance(kind, list) else [kind])
                    self.schemas += 1
                    if kind == "FAQPage":
                        for question in node["mainEntity"]:
                            for answer in (question["name"], question["acceptedAnswer"]["text"]):
                                if not answer or normalize(answer) not in text:
                                    self.issues.add(f"{path}: FAQ content missing from server HTML: {answer[:65]}")
            except (ValueError, KeyError, TypeError) as exc:
                self.issues.add(f"{path}: invalid JSON-LD ({exc})")
        if path.startswith("/services/") and "Service" not in types:
            self.issues.add(f"{path}: service schema missing")
        if path.startswith("/work/") and "CreativeWork" not in types:
            self.issues.add(f"{path}: project schema missing")

    def read_page(self, path):
        start = time.perf_counter()
        html, headers = self.fetch(path)
        self.timings[path] = round(1000 * (time.perf_counter() - start))
        self.bytes += len(html.encode())
        if headers.get_content_type() != "text/html":
            self.issues.add(f"{path}: expected HTML")
        page = Page(html)
        self.pages[path] = page
        if len(page.titles) != 1 or len(page.meta["description"]) != 1:
            self.issues.add(f"{path}: expected one title and one meta description")
        else:
            self.unique("".join(page.titles[0]), self.titles, path, "title")
            self.unique(page.meta["description"][0], self.descriptions, path, "description")
        if len(page.headings) != 1 or not normalize("".join(page.headings[0])):
            self.issues.add(f"{path}: expected one nonempty H1")
        if not any("width=device-width" in v for v in page.meta["viewport"]):
            self.issues.add(f"{path}: mobile viewport missing")
        directives = page.meta["robots"] + page.meta["googlebot"] + page.meta["bingbot"] + headers.get_all("X-Robots-Tag", [])
        if any(re.search(r"\b(noindex|none|nofollow)\b", v, re.I) for v in directives):
            self.issues.add(f"{path}: restrictive robots directive {directives}")
        canonicals = page.canonicals
        if len(canonicals) != 1 or public_path(canonicals[0]) != path:
            self.issues.add(f"{path}: incorrect canonical {canonicals}")
        og = page.meta["og:url"]
        if len(og) != 1 or public_path(og[0]) != path:
            self.issues.add(f"{path}: incorrect Open Graph URL {og}")
        for key in ("og:title", "og:description", "twitter:card"):
            if not any(value.strip() for value in page.meta[key]):
                self.issues.add(f"{path}: missing {key}")
        for image in page.meta["og:image"]:
            address = urlsplit(image)
            if address.netloc == urlsplit(PUBLIC).netloc:
                self.assets.add(address.path + ("?" + address.query if address.query else ""))
        self.check_schema(page, path)
        for anchor in page.tags["a"]:
            address = urlsplit(urljoin(PUBLIC + path, anchor.get("href", "")))
            if address.scheme not in ("http", "https") or address.netloc != urlsplit(PUBLIC).netloc:
                continue
            self.links[path].add((address.path or "/", unquote(address.fragment)))
        for tag, attr in [("img", "src"), ("script", "src"), ("link", "href")]:
            for element in page.tags[tag]:
                if tag == "img" and "alt" not in element:
                    self.issues.add(f"{path}: image missing alt attribute")
                if tag == "link" and element.get("rel") != "stylesheet":
                    continue
                if attr in element:
                    asset = urlsplit(urljoin(PUBLIC + path, element[attr]))
                    if asset.netloc == urlsplit(PUBLIC).netloc:
                        self.assets.add(asset.path + ("?" + asset.query if asset.query else ""))

    def check_links(self, paths):
        reached, queue = {"/"}, ["/"]
        while queue:
            for target, _ in self.links[queue.pop()]:
                if target in paths and target not in reached:
                    reached.add(target)
                    queue.append(target)
        for orphan in paths - reached:
            self.issues.add(f"{orphan}: unreachable via HTML links from home")
        for source, links in list(self.links.items()):
            for target, fragment in links:
                if target not in paths:
                    self.issues.add(f"{source}: internal target {target} absent from sitemap")
                elif fragment and fragment not in self.pages[target].ids:
                    self.issues.add(f"{source}: missing fragment {target}#{fragment}")

    def run(self, build_manifest=None):
        raw, _ = self.fetch("/robots.txt")
        robots = Robots(raw)
        if PUBLIC + "/sitemap.xml" not in robots.sitemaps:
            self.issues.add("robots.txt: canonical sitemap directive missing")
        xml, _ = self.fetch("/sitemap.xml")
        root = ElementTree.fromstring(xml)
        if root.tag != SITEMAP_NS + "urlset":
            raise ValueError("expected a sitemap urlset with the sitemaps.org namespace")
        paths = set()
        for item in root:
            loc = item.findall(SITEMAP_NS + "loc")
            path = public_path((loc[0].text or "").strip()) if len(loc) == 1 else None
            if item.tag != SITEMAP_NS + "url" or path is None or path.startswith("//"):
                raise ValueError("invalid sitemap entry or noncanonical URL")
            if path in paths:
                self.issues.add(f"sitemap: duplicate {path}")
            paths.add(path)
        if "/" not in paths or len(paths) > 200:
            raise ValueError("expected homepage and at most 200 URLs")
        if build_manifest is not None:
            manifest = json.loads(build_manifest.read_text(encoding="utf-8"))
            public_pages = {route for route, entry in manifest["routes"].items()
                            if not route.startswith("/_") and entry.get("dataRoute", "")
                            and entry.get("initialStatus", 200) == 200}
            for omitted in public_pages - paths:
                self.issues.add(f"{omitted}: prerendered page absent from sitemap")
        for path in sorted(paths):
            self.read_page(path)
        self.check_links(paths)
        if len(self.assets) > 300:
            raise ValueError("asset count exceeds bounded audit limit (300)")
        for path in sorted(paths | self.assets):
            for bot in BOTS:
                if not robots.allowed(bot, path):
                    self.issues.add(f"{path}: robots.txt excludes {bot}")
        for asset in sorted(self.assets):
            _, headers = self.fetch(asset, method="HEAD")
            if headers.get_content_type() == "text/html":
                self.issues.add(f"{asset}: asset returned HTML")
        for missing in ("/missing-tnwebz-audit-page", "/services/missing-tnwebz-audit-service", "/locations/missing-tnwebz-audit-area"):
            self.fetch(missing, expected=404)

    def report(self):
        links = sum(map(len, self.links.values()))
        print(f"Audited {len(self.pages)} pages, {links} distinct internal links per source, "
              f"{len(self.assets)} same-origin assets, {self.schemas} JSON-LD nodes.")
        if self.timings:
            slowest = max(self.timings, key=self.timings.get)
            print(f"HTML bytes {self.bytes:,}; slowest HTML GET {slowest} ({self.timings[slowest]} ms).")
        for issue in sorted(self.issues):
            print("FAIL", issue)
        print(f"{len(self.issues)} issue(s).")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", nargs="?", default="http://127.0.0.1:3000",
                        help="origin to fetch; production canonicals always use https://tnwebz.com")
    parser.add_argument("--build-manifest", type=Path,
                        help="also check sitemap coverage against this build's Next prerender manifest")
    args = parser.parse_args()
    url = urlsplit(args.base)
    if url.scheme not in ("http", "https") or not url.netloc or url.path.strip("/") or url.query or url.fragment:
        parser.error("base must be an HTTP(S) origin without a path, query or fragment")
    audit = Audit(args.base)
    try:
        audit.run(args.build_manifest)
    except (OSError, URLError, ValueError, ElementTree.ParseError) as exc:
        audit.issues.add(f"audit interrupted: {exc}")
    audit.report()
    return 1 if audit.issues else 0


if __name__ == "__main__":
    sys.exit(main())

