"""Tests for skills/app-feel/scripts/feel_check.py.

Run from the repository root:
    python3 -m unittest discover -s tests/app-feel -v

Bad fixtures carry `expect: FEELxxx` markers on the exact line a finding must
be reported on. Good fixtures must produce nothing. The negative controls
break the checker on purpose and assert that these same comparisons fail.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import subprocess
import sys
import unittest
from typing import List, Set, Tuple

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SCRIPT = os.path.join(ROOT, "skills", "app-feel", "scripts", "feel_check.py")
FIXTURES = os.path.join(HERE, "fixtures")
BAD = os.path.join(FIXTURES, "bad")
GOOD = os.path.join(FIXTURES, "good")
DEMO = os.path.join(ROOT, "examples", "app-feel-demo")
ASSETS = os.path.join(ROOT, "skills", "app-feel", "assets")

sys.dont_write_bytecode = True  # keep __pycache__ out of the skill folder
spec = importlib.util.spec_from_file_location("feel_check", SCRIPT)
feel_check = importlib.util.module_from_spec(spec)
sys.modules["feel_check"] = feel_check
spec.loader.exec_module(feel_check)

Pair = Tuple[str, int]


def options(**overrides):
    ns = argparse.Namespace(
        min_target=44, durations=None, tokens_file=None, motion_hook=None, touchable=None, rules=None,
    )
    for key, value in overrides.items():
        setattr(ns, key, value)
    return feel_check.Options(ns, feel_check.load_durations(ns))


def source_files(folder: str) -> List[str]:
    return list(feel_check.iter_files([folder], include_tests=False))


def expected_pairs(path: str) -> Set[Pair]:
    pairs: Set[Pair] = set()
    with open(path, encoding="utf-8") as fh:
        for number, line in enumerate(fh, start=1):
            for rule in re.findall(r"expect:\s*(FEEL\d{3})", line):
                pairs.add((rule, number))
    return pairs


def found_pairs(path: str, opt=None) -> Set[Pair]:
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    return {(f.rule, f.line) for f in feel_check.check_text(path, text, opt or options())}


def bad_fixture_problems() -> List[str]:
    """Empty when every bad fixture yields exactly its expected findings."""
    problems = []
    for path in source_files(BAD):
        expected, found = expected_pairs(path), found_pairs(path)
        name = os.path.relpath(path, FIXTURES)
        if not expected:
            problems.append(f"{name}: fixture has no expect markers")
        for pair in sorted(expected - found):
            problems.append(f"{name}: missed {pair}")
        for pair in sorted(found - expected):
            problems.append(f"{name}: unexpected {pair}")
    return problems


def good_fixture_problems() -> List[str]:
    """Empty when no good fixture yields a finding."""
    problems = []
    for path in source_files(GOOD):
        for pair in sorted(found_pairs(path)):
            problems.append(f"{os.path.relpath(path, FIXTURES)}: unexpected {pair}")
    return problems


def run_cli(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, SCRIPT, *args], capture_output=True, text=True)


class Fixtures(unittest.TestCase):
    def test_fixture_sets_exist(self):
        self.assertGreaterEqual(len(source_files(BAD)), 8)
        self.assertGreaterEqual(len(source_files(GOOD)), 8)

    def test_every_rule_has_a_planted_fault(self):
        planted = {rule for path in source_files(BAD) for rule, _ in expected_pairs(path)}
        self.assertEqual(planted, set(feel_check.RULES))

    def test_bad_fixtures_report_exactly_the_planted_faults(self):
        self.assertEqual(bad_fixture_problems(), [])

    def test_good_fixtures_report_nothing(self):
        self.assertEqual(good_fixture_problems(), [])


class NegativeControls(unittest.TestCase):
    """If the checker is broken, the fixture comparisons above must fail."""

    def test_silent_rule_is_caught_for_every_rule(self):
        for rule in feel_check.RULES:
            original = feel_check.RULE_FUNCS[rule]
            feel_check.RULE_FUNCS[rule] = lambda s, opt: iter(())
            try:
                problems = bad_fixture_problems()
            finally:
                feel_check.RULE_FUNCS[rule] = original
            self.assertTrue(
                any("missed ('%s'" % rule in p for p in problems),
                f"a {rule} that finds nothing was not caught by the bad fixtures",
            )

    def test_noisy_rule_is_caught_for_every_rule(self):
        def noisy(rule):
            def run(s, opt):
                for number, line in enumerate(s.text.split("\n"), start=1):
                    if line.strip():
                        yield feel_check.Finding(s.path, number, 1, rule, "warn", "noise")
            return run

        for rule in feel_check.RULES:
            original = feel_check.RULE_FUNCS[rule]
            feel_check.RULE_FUNCS[rule] = noisy(rule)
            try:
                good, bad = good_fixture_problems(), bad_fixture_problems()
            finally:
                feel_check.RULE_FUNCS[rule] = original
            self.assertTrue(good, f"a {rule} that flags every line was not caught by the good fixtures")
            self.assertTrue(any("unexpected" in p for p in bad))

    def test_wrong_line_is_caught(self):
        original = feel_check.Source.pos
        feel_check.Source.pos = lambda self, offset: (original(self, offset)[0] + 1, 1)
        try:
            problems = bad_fixture_problems()
        finally:
            feel_check.Source.pos = original
        self.assertTrue(problems, "findings reported one line off were not caught")

    def test_controls_restore_the_checker(self):
        self.assertEqual(bad_fixture_problems(), [])
        self.assertEqual(good_fixture_problems(), [])


class Cli(unittest.TestCase):
    def test_exit_1_and_file_line_output_on_bad(self):
        result = run_cli(BAD)
        self.assertEqual(result.returncode, 1, result.stderr)
        lines = [l for l in result.stdout.splitlines() if "FEEL" in l and ".tsx:" in l]
        self.assertGreaterEqual(len(lines), 20)
        for line in lines:
            self.assertRegex(line, r"^.+\.tsx:\d+:\d+ (warn|info) FEEL00[1-6] .+")

    def test_exit_0_on_good(self):
        result = run_cli(GOOD)
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn("0 findings", result.stdout)
        self.assertIn("does not prove", result.stdout)

    def test_exit_2_on_usage_errors(self):
        self.assertEqual(run_cli().returncode, 2)
        self.assertEqual(run_cli(os.path.join(FIXTURES, "no-such-folder")).returncode, 2)
        self.assertEqual(run_cli(BAD, "--rules", "FEEL999").returncode, 2)

    def test_empty_scan_says_it_proves_nothing(self):
        result = run_cli(os.path.join(ROOT, "skills", "app-feel", "references"))
        self.assertEqual(result.returncode, 0)
        self.assertIn("proves nothing", result.stdout)

    def test_fail_on_levels(self):
        durations = os.path.join(BAD, "durations.tsx")
        self.assertEqual(run_cli(durations).returncode, 0)  # info only
        self.assertEqual(run_cli(durations, "--fail-on", "info").returncode, 1)
        self.assertEqual(run_cli(BAD, "--fail-on", "never").returncode, 0)

    def test_json_output(self):
        result = run_cli(BAD, "--json")
        data = json.loads(result.stdout)
        self.assertEqual(data["files_scanned"], len(source_files(BAD)))
        self.assertEqual({f["rule"] for f in data["findings"]}, set(feel_check.RULES))
        self.assertTrue(all(f["line"] >= 1 for f in data["findings"]))

    def test_rules_filter(self):
        data = json.loads(run_cli(BAD, "--json", "--rules", "FEEL003").stdout)
        self.assertEqual({f["rule"] for f in data["findings"]}, {"FEEL003"})

    def test_explain_lists_blind_spots_for_every_rule(self):
        out = run_cli("--explain").stdout
        for rule in feel_check.RULES:
            self.assertIn(rule, out)
        self.assertGreaterEqual(out.count("false positives:"), len(feel_check.RULES))


class Behaviour(unittest.TestCase):
    def check(self, text: str, path: str = "x/Thing.tsx", **overrides) -> Set[Pair]:
        return {(f.rule, f.line) for f in feel_check.check_text(path, text, options(**overrides))}

    def test_ignore_comment_silences_only_the_named_rule(self):
        tag = "<Pressable onPress={go} style={{ width: 20, height: 20 }} />\n"
        self.assertEqual(self.check(tag), {("FEEL003", 1)})
        self.assertEqual(self.check("// feel-ignore FEEL003: inside a 48pt row\n" + tag), set())
        self.assertEqual(self.check("// feel-ignore FEEL001: wrong rule\n" + tag), {("FEEL003", 2)})
        self.assertEqual(self.check("// feel-ignore FEEL003: two lines up is too far\n\n" + tag), {("FEEL003", 3)})
        self.assertEqual(self.check("// feel-ignore-file FEEL003\nconst a = 1;\n\n\n" + tag), set())

    def test_min_target_option(self):
        tag = "<Pressable onPress={go} style={{ width: 44, height: 44 }} />\n"
        self.assertEqual(self.check(tag), set())
        self.assertEqual(self.check(tag, min_target=48), {("FEEL003", 1)})

    def test_durations_option_and_tokens_file(self):
        text = "const a = withTiming(1, { duration: 240 });\n"
        self.assertEqual(self.check(text), {("FEEL005", 1)})
        self.assertEqual(self.check(text, durations="90,240"), set())
        tokens = os.path.join(GOOD, "tokens.ts")
        self.assertEqual(self.check(text, tokens_file=[tokens]), set())
        self.assertEqual(self.check("x = { duration: 250 };\n", tokens_file=[tokens]), {("FEEL005", 1)})

    def test_motion_hook_option(self):
        text = (
            "import { Animated } from 'react-native';\n"
            "const calm = useCalmMode();\n"
            "Animated.timing(v, { toValue: 1, useNativeDriver: true }).start();\n"
        )
        self.assertEqual(self.check(text), {("FEEL001", 3)})
        self.assertEqual(self.check(text, motion_hook=["useCalmMode"]), set())

    def test_reanimated_animated_is_not_core_animated(self):
        text = (
            "import Animated, { withTiming } from 'react-native-reanimated';\n"
            "x.value = withTiming(1, { duration: 200 });\n"
            "const v = <Animated.View />;\n"
        )
        self.assertEqual(self.check(text), set())

    def test_never_does_not_count_as_a_reduced_motion_check(self):
        text = (
            "import { Animated } from 'react-native';\n"
            "const cfg = { reduceMotion: ReduceMotion.Never }; // feel-ignore FEEL001: test\n"
            "\n"
            "Animated.timing(v, { toValue: 1, useNativeDriver: true }).start();\n"
        )
        self.assertEqual(self.check(text), {("FEEL001", 4)})

    def test_touchable_option_and_custom_component(self):
        tag = "<IconButton onPress={go} style={{ width: 24, height: 24 }} />\n"
        self.assertEqual(self.check(tag), set())
        self.assertEqual(self.check(tag, touchable=["IconButton"]), {("FEEL003", 1)})

    def test_code_in_comments_and_strings_positions(self):
        text = (
            "/* <Pressable style={{ width: 10, height: 10 }} /> */\n"
            "// Gesture.Pan()\n"
            "const url = 'http://example.invalid/a'; const b = <Pressable style={{ width: 10 }} onPress={f} />;\n"
        )
        self.assertEqual(self.check(text), {("FEEL003", 3)})

    def test_screen_detection(self):
        body = "export default function A() { const q = useQuery({}); return null; }\n"
        self.assertEqual(self.check(body, path="src/app/home.tsx"), {("FEEL006", 1)})
        self.assertEqual(self.check(body, path="src/components/home.tsx"), set())
        self.assertEqual(self.check(body, path="src/app/_layout.tsx"), set())
        self.assertEqual(self.check(body, path="src/app/home+api.tsx"), set())


class Repository(unittest.TestCase):
    @unittest.skipUnless(os.path.isdir(DEMO), "demo app not present")
    def test_demo_app_passes_its_own_checker(self):
        tokens = os.path.join(DEMO, "src", "motion", "tokens.ts")
        result = run_cli(os.path.join(DEMO, "app"), os.path.join(DEMO, "src"),
                         "--tokens-file", tokens, "--min-target", "48", "--fail-on", "info", "--json")
        data = json.loads(result.stdout)
        self.assertGreaterEqual(data["files_scanned"], 15)
        self.assertEqual(data["findings"], [])
        self.assertEqual(result.returncode, 0)

    @unittest.skipUnless(os.path.isdir(DEMO), "demo app not present")
    def test_assets_match_the_compiled_demo_sources(self):
        """Copy-ready code in assets/ must be the code the demo compiles."""
        checked = 0
        for folder in ("motion", "ui", "recipes"):
            for name in sorted(os.listdir(os.path.join(ASSETS, folder))):
                if not name.endswith((".ts", ".tsx")):
                    continue
                with open(os.path.join(ASSETS, folder, name), encoding="utf-8") as a, \
                        open(os.path.join(DEMO, "src", folder, name), encoding="utf-8") as d:
                    self.assertEqual(a.read(), d.read(), f"assets/{folder}/{name} differs from the demo source")
                checked += 1
        self.assertGreaterEqual(checked, 15)


if __name__ == "__main__":
    unittest.main()
