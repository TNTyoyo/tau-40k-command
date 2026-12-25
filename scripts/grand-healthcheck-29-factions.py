#!/usr/bin/env python3
"""
All-29-Factions Live Browser Grand Health Check (390x844 Mobile)
Plays through all 29 Warhammer 40,000 11E factions in tau-40k-command:
  - Builder (1,000-pt starter legality, unit card & weapons, detachment flavors)
  - Cross-alliance Setup Wizard (single-phone dual-player mode)
  - Guided View & Classic HUD (top dashboard height <= 38%, no overflow, no undefined/NaN)
  - Header faction badge sync with active viewing player
  - Faction army rule widget presence & interactive button click check
  - Scoreboard (45 VP cap consistency, 0 horizontal scroll)
  - Full R1 -> R5 playtest with alternating dual-player handoffs & scroll-to-top
  - Match Report archival
"""
import argparse
import json
import os
import re
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

PORT = 4183
URL = f"http://127.0.0.1:{PORT}/"
REPO_ROOT = "/home/antigravity/tau-40k-command"
DEFAULT_OUT = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/2b8fab07-42fd-44db-95ec-78a1e83301dd/scratch/grand-healthcheck-29"
REP_SCREENSHOTS = {"adeptus-custodes", "death-guard", "necrons"}

# Cross-alliance opponent rotation pool
CROSS_OPPONENTS = {
    "imperium": ["orks", "chaos-space-marines", "necrons", "tyranids", "death-guard", "tau"],
    "space-marines": ["orks", "death-guard", "tyranids", "chaos-space-marines", "aeldari", "necrons"],
    "chaos": ["ultramarines", "adeptus-custodes", "tau", "orks", "astra-militarum", "aeldari"],
    "xenos": ["ultramarines", "chaos-space-marines", "adepta-sororitas", "death-guard", "space-wolves", "world-eaters"],
}


def load_all_factions() -> list[dict]:
    cmd = [
        "node",
        "--experimental-strip-types",
        "-e",
        (
            "import { FACTION_CATALOG } from './src/core/faction-catalog.ts';"
            "console.log(JSON.stringify(FACTION_CATALOG.map(f => ({"
            "id: f.id, alliance: f.superFaction ?? f.category ?? f.group, nameZh: f.nameZh, nameEn: f.nameEn"
            "}))));"
        ),
    ]
    out = subprocess.check_output(cmd, cwd=REPO_ROOT, text=True)
    return json.loads(out)


def wait_for_server(url: str, timeout: float = 20.0) -> bool:
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=1) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.25)
    return False


def parse_round_number(text: str) -> int:
    m = re.search(r"R\s*([1-5])\s*/\s*5", text)
    return int(m.group(1)) if m else 1


def has_bad_tokens(text: str) -> list[str]:
    bad = []
    if re.search(r"\bundefined\b", text):
        bad.append("undefined")
    if re.search(r"\bNaN\b", text):
        bad.append("NaN")
    return bad


def select_faction_in_modal(page, name_en: str, name_zh: str) -> bool:
    page.get_by_test_id("header-faction-trigger").click()
    page.wait_for_timeout(180)
    search = page.get_by_test_id("faction-picker-search")
    search.fill(name_en)
    page.wait_for_timeout(180)
    clicked = page.evaluate(
        """(targetZh) => {
            const dlg = document.querySelector('[role="dialog"]');
            if (!dlg) return false;
            const cards = Array.from(dlg.querySelectorAll('button.faction-picker-card'));
            const match = cards.find(c => {
                const t = c.querySelector('.text-base');
                return t && t.textContent.trim() === targetZh;
            }) || cards[0];
            if (match) { match.click(); return true; }
            return false;
        }""",
        name_zh,
    )
    page.wait_for_timeout(320)
    return bool(clicked)


def try_click_army_widget(page) -> tuple[bool, bool, str]:
    res = page.evaluate(
        """() => {
            const shells = Array.from(document.querySelectorAll('.dataslate-army-widget-shell'));
            if (shells.length === 0) return { seen: false, clicked: false, label: '' };
            for (const s of shells) {
                const btns = Array.from(s.querySelectorAll('button'));
                const btn = btns.find(b => !b.disabled && b.offsetParent !== null && b.textContent.trim().length > 0);
                if (btn) {
                    const label = btn.textContent.replace(/\\s+/g, ' ').trim().slice(0, 40);
                    btn.click();
                    return { seen: true, clicked: true, label };
                }
            }
            return { seen: true, clicked: false, label: '' };
        }"""
    )
    return bool(res["seen"]), bool(res["clicked"]), str(res["label"])


def run_grand_healthcheck(out_dir: str, only_ids: list[str] | None = None) -> dict:
    os.makedirs(out_dir, exist_ok=True)
    if not os.path.isdir(os.path.join(REPO_ROOT, "dist")):
        subprocess.run(["npm", "run", "build"], cwd=REPO_ROOT, check=True)

    all_factions = load_all_factions()
    name_by_id = {f["id"]: f["nameZh"] for f in all_factions}
    if only_ids:
        target_factions = [f for f in all_factions if f["id"] in only_ids]
    else:
        target_factions = all_factions

    proc = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=REPO_ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    results = []
    global_console_errors = []
    global_page_errors = []

    try:
        assert wait_for_server(URL), "vite preview server failed to start on port 4183"
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
            page = ctx.new_page()

            cur_fid_holder = {"fid": "init"}
            f_console_errors: dict[str, list[str]] = {}
            f_page_errors: dict[str, list[str]] = {}

            def on_console(msg):
                if msg.type == "error":
                    entry = f"[{cur_fid_holder['fid']}] {msg.text}"
                    global_console_errors.append(entry)
                    f_console_errors.setdefault(cur_fid_holder["fid"], []).append(msg.text)

            def on_pageerror(err):
                entry = f"[{cur_fid_holder['fid']}] {err}"
                global_page_errors.append(entry)
                f_page_errors.setdefault(cur_fid_holder["fid"], []).append(str(err))

            page.on("console", on_console)
            page.on("pageerror", on_pageerror)

            # Initial load to prime app bundle
            page.goto(URL, wait_until="networkidle")

            for idx, fac in enumerate(target_factions):
                fid = fac["id"]
                name_zh = fac["nameZh"]
                name_en = fac["nameEn"]
                alliance = fac["alliance"]
                cur_fid_holder["fid"] = fid

                pool = CROSS_OPPONENTS.get(alliance, ["orks", "ultramarines"])
                opp_fid = pool[idx % len(pool)]
                if opp_fid == fid:
                    opp_fid = pool[(idx + 1) % len(pool)]
                opp_name_zh = name_by_id[opp_fid]
                player_b_first = (idx % 2 == 0)

                rec = {
                    "index": idx + 1,
                    "factionId": fid,
                    "nameZh": name_zh,
                    "nameEn": name_en,
                    "alliance": alliance,
                    "opponentId": opp_fid,
                    "opponentZh": opp_name_zh,
                    "firstTurn": "B" if player_b_first else "A",
                    "checks": {},
                    "armyWidget": {"seen": False, "clicked": False, "label": ""},
                    "badTokens": [],
                    "consoleErrors": [],
                    "pageErrors": [],
                    "passed": False,
                    "issues": [],
                }
                c = rec["checks"]

                try:
                    # 1. Clean state & reload
                    page.evaluate("localStorage.clear()")
                    page.reload(wait_until="networkidle")
                    page.wait_for_timeout(200)
                    if page.get_by_test_id("onboarding-skip-veteran").count() > 0:
                        page.get_by_test_id("onboarding-skip-veteran").click()
                        page.wait_for_timeout(220)

                    # 2. Switch faction (unless already default tau)
                    if fid != "tau":
                        picked = select_faction_in_modal(page, name_en, name_zh)
                        c["factionPicked"] = picked
                        if not picked:
                            rec["issues"].append("failed to pick faction in modal")
                    else:
                        c["factionPicked"] = True

                    data_fac = page.evaluate("document.documentElement.getAttribute('data-faction')")
                    c["builderDataFactionOk"] = (data_fac == fid)
                    if data_fac != fid:
                        rec["issues"].append(f"builder data-faction={data_fac} != {fid}")

                    # Switch to classic builder if checklist builder shown
                    sw_classic = page.get_by_test_id("switch-builder-classic")
                    if sw_classic.count() > 0 and sw_classic.is_visible():
                        sw_classic.click()
                        page.wait_for_timeout(260)

                    # 3. Verify 1,000-pt starter legality, overflow, bad tokens
                    b_text = page.inner_text("main")
                    c["starterLegal"] = ("11 版合法" in b_text)
                    if not c["starterLegal"]:
                        rec["issues"].append("starter 1k not showing 11 版合法")
                    c["builderNoOverflow"] = not page.evaluate(
                        "document.documentElement.scrollWidth > window.innerWidth + 1"
                    )
                    if not c["builderNoOverflow"]:
                        rec["issues"].append("builder horizontal overflow")
                    bt = has_bad_tokens(b_text)
                    if bt:
                        rec["badTokens"].extend([f"builder:{t}" for t in bt])

                    # 4. Expand first unit card -> check weapons & no overflow
                    expanded = page.evaluate(
                        """() => {
                            const b = Array.from(document.querySelectorAll('button')).find(el => {
                                const t = (el.textContent || '').trim();
                                return t === '裝備' || t === '詳情';
                            });
                            if (b) { b.click(); return true; }
                            return false;
                        }"""
                    )
                    page.wait_for_timeout(200)
                    c["unitCardExpanded"] = bool(expanded)
                    w_hscroll = page.evaluate(
                        """() => {
                            const els = Array.from(document.querySelectorAll('main div, main table'));
                            let cnt = 0;
                            for (const el of els) {
                                const cs = window.getComputedStyle(el);
                                if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) {
                                    if (el.innerText.includes('已裝備武器清單')) cnt++;
                                }
                            }
                            return cnt;
                        }"""
                    )
                    c["weaponNoHscroll"] = (w_hscroll == 0)
                    if not c["weaponNoHscroll"]:
                        rec["issues"].append(f"weapon hscroll count={w_hscroll}")
                    ut = has_bad_tokens(page.inner_text("main"))
                    if ut:
                        rec["badTokens"].extend([f"unitCard:{t}" for t in ut])

                    # 5. Detachment picker plain impact check
                    page.evaluate("window.scrollTo(0, 0)")
                    page.wait_for_timeout(100)
                    det_opened = page.evaluate(
                        """() => {
                            const b = Array.from(document.querySelectorAll('button')).find(el =>
                                el.textContent && el.textContent.includes('分遣隊 ')
                            );
                            if (b) { b.click(); return true; }
                            return false;
                        }"""
                    )
                    page.wait_for_timeout(200)
                    det_flavor_cnt = page.evaluate(
                        'document.querySelectorAll(\'[data-testid^="det-plain-impact-"]\').length'
                    )
                    c["detachmentFlavorOk"] = bool(det_opened and det_flavor_cnt > 0)
                    if not c["detachmentFlavorOk"]:
                        rec["issues"].append(f"detachment opened={det_opened}, flavors={det_flavor_cnt}")
                    page.evaluate(
                        """() => {
                            const b = Array.from(document.querySelectorAll('button')).find(el =>
                                el.textContent && el.textContent.trim() === '收合'
                            );
                            if (b) b.click();
                        }"""
                    )
                    page.wait_for_timeout(120)

                    # 6. Setup Wizard cross-alliance opponent
                    page.get_by_test_id("novice-step-3-wizard").click()
                    page.wait_for_timeout(260)
                    page.get_by_test_id("opp-template-faction-select").select_option(opp_fid)
                    page.wait_for_timeout(150)
                    page.get_by_test_id("opp-load-1000-btn").click()
                    page.wait_for_timeout(260)

                    for _ in range(4):
                        page.evaluate(
                            """() => {
                                const b = Array.from(document.querySelectorAll('button')).find(el =>
                                    el.textContent && el.textContent.startsWith('下一步') && el.offsetParent !== null && !el.disabled
                                );
                                if (b) b.click();
                            }"""
                        )
                        page.wait_for_timeout(150)

                    single_phone = page.get_by_role("button", name="單手機雙人帶打")
                    single_phone.scroll_into_view_if_needed()
                    single_phone.click()
                    page.wait_for_timeout(120)

                    first_target_player = "玩家 B" if player_b_first else "玩家 A"
                    first_clicked = page.evaluate(
                        """(targetPlayer) => {
                            const btns = Array.from(document.querySelectorAll('button'));
                            const b = btns.find(el => el.textContent && el.textContent.includes(targetPlayer) && el.textContent.includes('擔任先手'));
                            if (b) { b.scrollIntoView({ block: 'center' }); b.click(); return true; }
                            return false;
                        }""",
                        first_target_player,
                    )
                    c["firstTurnSelected"] = bool(first_clicked)
                    if not first_clicked:
                        rec["issues"].append(f"could not select first turn for {first_target_player}")

                    enter_btn = page.get_by_role("button", name="正式進入 Round 1")
                    enter_btn.scroll_into_view_if_needed()
                    enter_btn.click()
                    page.wait_for_timeout(320)
                    enter_sy = page.evaluate("window.scrollY")
                    c["enterRound1ScrollOk"] = (enter_sy <= 20)
                    if not c["enterRound1ScrollOk"]:
                        rec["issues"].append(f"enter R1 scrollY={enter_sy}")

                    # 7. Guided View check -> switch to Classic HUD
                    g_ok = (
                        page.get_by_test_id("guided-battle-view").count() > 0
                        and page.get_by_test_id("guided-dual-switcher").count() > 0
                    )
                    c["guidedViewOk"] = bool(g_ok)
                    if not g_ok:
                        rec["issues"].append("guided view or dual switcher missing")
                    if page.get_by_test_id("switch-hud-classic").count() > 0:
                        page.get_by_test_id("switch-hud-classic").click()
                        page.wait_for_timeout(280)

                    # 8. Classic HUD height & overflow check
                    hud_box = page.get_by_test_id("battle-hud-top-dashboard").bounding_box()
                    hud_pct = round((hud_box["height"] / 844.0) * 100.0, 1) if hud_box else 999.0
                    rec["hudTopHeightPct"] = hud_pct
                    c["hudHeightOk"] = (hud_pct <= 38.0)
                    if not c["hudHeightOk"]:
                        rec["issues"].append(f"HUD top height {hud_pct}% > 38%")
                    c["hudNoOverflow"] = not page.evaluate(
                        "document.documentElement.scrollWidth > window.innerWidth + 1"
                    )
                    if not c["hudNoOverflow"]:
                        rec["issues"].append("HUD horizontal overflow")
                    if fid in REP_SCREENSHOTS:
                        page.screenshot(path=os.path.join(out_dir, f"rep_{fid}_hud.png"))

                    # 9. Scoreboard 45 VP cap & 0 hscroll
                    page.get_by_test_id("toggle-scoreboard-btn").click()
                    page.wait_for_timeout(180)
                    sb = page.evaluate(
                        """() => {
                            const t = document.body.innerText;
                            const has45 = t.includes('總上限 45 VP');
                            const has40 = t.includes('總上限 40 VP');
                            const tbl = document.querySelector('table');
                            const hscroll = tbl && tbl.scrollWidth > tbl.clientWidth + 2 ? 1 : 0;
                            return { has45, mismatch: has45 && has40, hscroll };
                        }"""
                    )
                    c["scoreboard45Ok"] = bool(sb["has45"] and not sb["mismatch"])
                    c["scoreboardNoHscroll"] = (sb["hscroll"] == 0)
                    if not c["scoreboard45Ok"]:
                        rec["issues"].append("scoreboard cap not cleanly 45 VP")
                    if not c["scoreboardNoHscroll"]:
                        rec["issues"].append("scoreboard table hscroll")
                    page.get_by_test_id("toggle-scoreboard-btn").click()
                    page.wait_for_timeout(120)

                    # 10. Full R1 -> R5 playtest (10 alternating turns)
                    handoff_ok = True
                    header_sync_ok = True
                    max_handoff_sy = 0
                    rounds_seen = set()
                    expected_order = [opp_fid, fid] if player_b_first else [fid, opp_fid]

                    for turn_idx in range(10):
                        exp_fid = expected_order[turn_idx % 2]
                        exp_zh = name_by_id[exp_fid]
                        act_fid = page.evaluate("document.documentElement.getAttribute('data-faction')")
                        hdr_txt = page.get_by_test_id("header-faction-trigger").inner_text()
                        cur_round = parse_round_number(page.inner_text("main"))
                        rounds_seen.add(cur_round)

                        if act_fid != exp_fid:
                            handoff_ok = False
                            rec["issues"].append(f"T{turn_idx+1}: data-faction={act_fid} != {exp_fid}")
                        if exp_zh not in hdr_txt:
                            header_sync_ok = False
                            rec["issues"].append(f"T{turn_idx+1}: header='{hdr_txt.strip()}' missing {exp_zh}")

                        bt_turn = has_bad_tokens(page.inner_text("main"))
                        if bt_turn:
                            rec["badTokens"].extend([f"T{turn_idx+1}:{t}" for t in bt_turn])

                        for phase_step in range(5):
                            if act_fid == fid and not rec["armyWidget"]["clicked"]:
                                seen, clicked, lbl = try_click_army_widget(page)
                                if seen:
                                    rec["armyWidget"]["seen"] = True
                                if clicked:
                                    rec["armyWidget"]["clicked"] = True
                                    rec["armyWidget"]["label"] = lbl
                                    page.wait_for_timeout(120)

                            cta = page.get_by_test_id("next-phase-cta")
                            if cta.count() == 0:
                                break
                            if phase_step == 4:
                                cta_txt = cta.inner_text().strip()
                                if "交棒給玩家" not in cta_txt:
                                    handoff_ok = False
                                    rec["issues"].append(f"T{turn_idx+1}: end-fight CTA missing handoff label ({cta_txt})")
                                cta.click()
                                page.wait_for_timeout(130)
                                sy = page.evaluate("window.scrollY")
                                if sy > max_handoff_sy:
                                    max_handoff_sy = sy
                            else:
                                cta.click()
                                page.wait_for_timeout(60)

                    c["alternatingHandoffOk"] = bool(handoff_ok)
                    c["headerSyncOk"] = bool(header_sync_ok)
                    c["handoffScrollOk"] = (max_handoff_sy <= 20)
                    c["reachedR5"] = (5 in rounds_seen)
                    rec["roundsSeen"] = sorted(rounds_seen)
                    rec["maxHandoffScrollY"] = max_handoff_sy
                    if not c["handoffScrollOk"]:
                        rec["issues"].append(f"max handoff scrollY={max_handoff_sy}")
                    if not c["reachedR5"]:
                        rec["issues"].append(f"did not reach R5 (seen={sorted(rounds_seen)})")

                    # 11. Archive Match Report
                    page.get_by_test_id("mobile-hud-tools-toggle").click()
                    page.wait_for_timeout(140)
                    page.get_by_role("button", name="結算戰報").click()
                    page.wait_for_timeout(160)
                    archived = page.evaluate(
                        """() => {
                            const btns = Array.from(document.querySelectorAll('[role="dialog"] button'));
                            const b = btns.find(el => el.textContent && el.textContent.includes('確認結算並產戰報'));
                            if (b) { b.click(); return true; }
                            return false;
                        }"""
                    )
                    page.wait_for_timeout(280)
                    rep_sy = page.evaluate("window.scrollY")
                    c["reportArchived"] = bool(archived)
                    c["reportScrollOk"] = (rep_sy <= 20)
                    if not archived:
                        rec["issues"].append("failed to archive match report")
                    if not c["reportScrollOk"]:
                        rec["issues"].append(f"report scrollY={rep_sy}")

                except Exception as exc:
                    rec["issues"].append(f"EXCEPTION: {exc}")
                    try:
                        page.screenshot(path=os.path.join(out_dir, f"fail_{fid}.png"))
                    except Exception:
                        pass

                rec["consoleErrors"] = f_console_errors.get(fid, [])
                rec["pageErrors"] = f_page_errors.get(fid, [])
                rec["passed"] = (
                    len(rec["issues"]) == 0
                    and len(rec["badTokens"]) == 0
                    and len(rec["consoleErrors"]) == 0
                    and len(rec["pageErrors"]) == 0
                    and all(bool(v) for v in rec["checks"].values())
                )
                if not rec["passed"]:
                    try:
                        page.screenshot(path=os.path.join(out_dir, f"fail_{fid}.png"))
                    except Exception:
                        pass
                results.append(rec)
                status = "PASS" if rec["passed"] else f"FAIL ({'; '.join(rec['issues'] + rec['badTokens'])})"
                print(
                    f"[{idx+1:2d}/{len(target_factions)}] {fid:22s} vs {opp_fid:20s} | "
                    f"HUD {rec.get('hudTopHeightPct','-')}% | "
                    f"Widget:{'click' if rec['armyWidget']['clicked'] else ('seen' if rec['armyWidget']['seen'] else 'none'):5s} | "
                    f"{status}",
                    flush=True,
                )

            ctx.close()
            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    passed_count = sum(1 for r in results if r["passed"])
    summary = {
        "totalFactions": len(results),
        "passedCount": passed_count,
        "failedCount": len(results) - passed_count,
        "globalConsoleErrorCount": len(global_console_errors),
        "globalPageErrorCount": len(global_page_errors),
        "globalConsoleErrors": global_console_errors,
        "globalPageErrors": global_page_errors,
        "results": results,
    }
    out_json = os.path.join(out_dir, "grand-healthcheck-29.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f"\nDONE: {passed_count}/{len(results)} passed | consoleErr={len(global_console_errors)} | pageErr={len(global_page_errors)}")
    print(f"Saved: {out_json}", flush=True)
    return summary


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--only", help="Comma-separated faction IDs to test")
    args = ap.parse_args()
    only = [x.strip() for x in args.only.split(",") if x.strip()] if args.only else None
    run_grand_healthcheck(args.out, only)
