"""Capture CSS box overflow and screenshots for a targeted Web state."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright


probe = (Path(__file__).resolve().parents[1] / 'assets/web/local-clipping.js').read_text(encoding='utf-8')


def capture(browser, config, version, output):
    page = browser.new_page(viewport=config['viewport'])
    try:
        page.goto(version['url'])
        scope = version.get('scope', config['scope'])
        root = page.locator(scope)
        try:
            root.first.wait_for(state='visible', timeout=10000)
        except PlaywrightTimeout:
            return {'scope': scope, 'expected': 0, 'rows': [], 'affected': [], 'worstOverflow': None,
                    'issues': [{'reason': 'visible-scope-unavailable'}]}
        state = config.get('state', {})
        if root.count() == 1:
            root.scroll_into_view_if_needed()
            try:
                if state.get('hover'):
                    root.locator(state['hover']).hover(timeout=10000)
                if state.get('focus'):
                    control = root.locator(state['focus'])
                    control.focus(timeout=10000)
                    if not control.evaluate('element => element.contains(document.activeElement)'):
                        raise PlaywrightTimeout('Configured target did not receive focus')
            except PlaywrightTimeout:
                return {'scope': scope, 'expected': 0, 'rows': [], 'affected': [], 'worstOverflow': None,
                        'issues': [{'reason': 'configured-control-state-unavailable'}]}
        page.evaluate('document.fonts.ready')
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        selectors = {field: config[field] for field in ('row', 'key', 'target', 'boundary')}
        if 'keyNode' in config:
            selectors['keyNode'] = config['keyNode']
        selectors['scope'] = scope
        normal = output / f"{version['name']}-normal.png"
        guided = output / f"{version['name']}-guided.png"
        page.screenshot(path=normal)
        result = page.evaluate(probe, {**selectors, 'guides': True})
        page.screenshot(path=guided)
        result['state'] = state.get('label', 'default')
        result['scope'] = scope
        result['screenshots'] = {'normal': normal.name, 'guided': guided.name}
        result['affected'] = [
            {'id': item['id'], 'maxOverflow': item['maxOverflow']}
            for item in result['rows'] if item['maxOverflow'] > config['tolerance']
        ]
        result['worstOverflow'] = max((item['maxOverflow'] for item in result['rows']), default=None)
        return result
    finally:
        page.close()


def run(config, output, channel):
    tolerance = config.setdefault('tolerance', 0.5)
    if not isinstance(tolerance, (int, float)) or not 0 <= tolerance < float('inf'):
        raise ValueError('Expected a finite, non-negative tolerance')
    versions = [name for name in ('before', 'after') if name in config]
    if 'after' not in versions:
        raise ValueError('Supply at least an after state')
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=channel)
        reports = {name: capture(browser, config, {**config[name], 'name': name}, output) for name in versions}
        browser.close()
    after = reports['after']
    missing, added = [], []
    if 'before' in reports:
        before_ids = {row['id'] for row in reports['before']['rows']}
        after_ids = {row['id'] for row in after['rows']}
        missing, added = sorted(before_ids - after_ids), sorted(after_ids - before_ids)
    incomplete = missing or added or any(report['issues'] for report in reports.values())
    status = 'incomplete' if incomplete else 'overflow' if after['affected'] else 'pass'
    return {
        'status': status, 'tolerance': tolerance,
        'scope': 'configured rendered rows only',
        'rowChanges': {'missingAfter': missing, 'addedAfter': added},
        'versions': reports,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--channel', help='Installed Chromium channel such as msedge or chrome')
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    report = run(json.loads(args.config.read_text(encoding='utf-8-sig')), args.output, args.channel)
    (args.output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(report['status'], args.output / 'report.json')
    raise SystemExit({'pass': 0, 'overflow': 1, 'incomplete': 2}[report['status']])
