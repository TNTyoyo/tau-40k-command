#!/usr/bin/env python3
"""
3-Persona Full-Game Warhammer 40,000 11E Playtest Simulator
Simulates:
  - Persona A: 新手玩家 A「阿豪」（鈦帝國 T'au Empire · 390x844 手機 · 新手精簡模式）
  - Persona B: 新手玩家 B「小美」（歐克蠻人 Orks · 390x844 單機雙人對戰 · 先手打完 R1～R5）
  - Persona C: 觀賽老手 C「阿凱」（資深 40K 玩家 · 1280x800 桌機 · 完整進階模式規則與細節審核）
"""
import argparse
import json
import os
import re
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

PORT = 4181
URL = f"http://127.0.0.1:{PORT}/"
REPO_ROOT = "/home/antigravity/tau-40k-command"
DEFAULT_OUT = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/2b8fab07-42fd-44db-95ec-78a1e83301dd/scratch/3persona-playtest"


def wait_for_server(url: str, timeout: float = 15.0) -> bool:
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=1) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.25)
    return False


def check_bottom_dock_obscured(page) -> int:
    return page.evaluate("""() => {
        const dock = document.querySelector('nav[aria-label="行動版底部導覽列"]');
        if (!dock || dock.offsetParent === null) return 0;
        const dRect = dock.getBoundingClientRect();
        const btns = Array.from(document.querySelectorAll('main button, footer button'));
        let obscured = 0;
        for (const b of btns) {
            const r = b.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
            const overlapsY = r.bottom > dRect.top + 2 && r.top < dRect.bottom - 2;
            const overlapsX = r.right > dRect.left + 2 && r.left < dRect.right - 2;
            if (overlapsY && overlapsX) obscured++;
        }
        return obscured;
    }""")


def parse_round_number(body_text: str) -> int:
    m = re.search(r"R\s*([1-5])\s*/\s*5", body_text)
    return int(m.group(1)) if m else 1


def run_simulation(out_dir: str) -> dict:
    os.makedirs(out_dir, exist_ok=True)
    if not os.path.isdir(os.path.join(REPO_ROOT, "dist")):
        subprocess.run(["npm", "run", "build"], cwd=REPO_ROOT, check=True)

    proc = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=REPO_ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    console_errors = []
    page_errors = []
    summary = {
        "outDir": out_dir,
        "personaA": {},
        "personaB": {},
        "personaC": {},
        "consoleErrorCount": 0,
        "pageErrorCount": 0,
        "consoleErrors": [],
        "pageErrors": [],
    }

    try:
        assert wait_for_server(URL), "vite preview server failed to start"

        with sync_playwright() as p:
            browser = p.chromium.launch()

            # ================================================================
            # Shared Mobile Context (390x844) for Persona A & Persona B
            # ================================================================
            m_ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
            page = m_ctx.new_page()
            page.on(
                "console",
                lambda m: console_errors.append(f"[mobile] {m.text}") if m.type == "error" else None,
            )
            page.on("pageerror", lambda e: page_errors.append(f"[mobile] {e}"))

            # ---------- Persona A: 新手玩家 A「阿豪」（鈦帝國） ----------
            pA = summary["personaA"]
            page.goto(URL, wait_until="networkidle")
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(400)

            pA["onboardingGateVisible"] = page.get_by_test_id("onboarding-gate").is_visible()
            page.get_by_test_id("onboarding-skip-veteran").click()
            page.wait_for_timeout(450)

            # Verify fresh default loads 1,000-pt starter (950/1000, 9 units) in checklist builder
            checklist_text = page.inner_text("body")
            pA["checklistVisible"] = page.get_by_test_id("model-checklist-builder").is_visible()
            pA["freshDefaultIs950of1000"] = ("950" in checklist_text and "1000" in checklist_text)
            pA["freshDefaultHas9Units"] = ("已選 9 隊" in checklist_text or "已選 (9)" in checklist_text)
            pA["checklistOverflow"] = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            page.screenshot(path=os.path.join(out_dir, "p1_01_checklist_1k.png"))

            # Tap ① 選陣營 -> FactionPickerModal -> Escape closes
            page.get_by_test_id("checklist-step-1-faction").click()
            page.wait_for_timeout(300)
            fp_open = page.locator('[role="dialog"][aria-label="選擇戰鎚 40K 陣營"]').is_visible()
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            fp_closed = page.locator('[role="dialog"][aria-label="選擇戰鎚 40K 陣營"]').count() == 0
            pA["factionPickerEscapeCloses"] = bool(fp_open and fp_closed)

            # Switch to classic builder
            page.get_by_test_id("switch-builder-classic").click()
            page.wait_for_timeout(450)

            # Verify novice subtraction
            pA["skipWizardHiddenInNovice"] = (
                page.get_by_role("button", name="跳過精靈直接開打").count() == 0
            )
            page.get_by_role("button", name="匯入對手／匯出").click()
            page.wait_for_timeout(250)
            io_text = page.inner_text("body")
            pA["noviceIoHidesRoszTtsPoker"] = (
                "匯入 .rosz" not in io_text and "撲克卡" not in io_text and "TTS" not in io_text
            )
            # Close IO drawer
            page.get_by_role("button", name="匯入對手／匯出").click()
            page.wait_for_timeout(200)

            # Verify catalog repetitionTax hidden in novice mode
            page.evaluate("""() => {
                const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.includes('單位庫 ('));
                if (b) b.click();
            }""")
            page.wait_for_timeout(300)
            pA["noviceCatalogHidesRepTax"] = "下次累進稅" not in page.inner_text("body")
            # Switch back to 我的軍隊
            page.evaluate("""() => {
                const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.includes('我的軍隊 ('));
                if (b) b.click();
            }""")
            page.wait_for_timeout(300)

            # Open Detachment picker -> verify plain impact cards -> close
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(150)
            page.evaluate("""() => {
                const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.includes('分遣隊 2/2 DP'));
                if (b) b.click();
            }""")
            page.wait_for_timeout(300)
            pA["detachmentPlainImpactCount"] = page.evaluate(
                'document.querySelectorAll(\'[data-testid^="det-plain-impact-"]\').length'
            )
            page.evaluate("""() => {
                const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.trim() === '收合');
                if (b) b.click();
            }""")
            page.wait_for_timeout(200)

            # Tap InSv 特保 -> verify 4++ explanation
            insv_btn = page.locator("button[aria-label*='InSv 特保']").first
            insv_btn.scroll_into_view_if_needed()
            insv_btn.click()
            page.wait_for_timeout(250)
            explain_el = page.get_by_test_id("stat-explain-InSv")
            pA["insvExplainVisible"] = explain_el.is_visible()
            pA["insvExplainMentions4pp"] = (
                "4++" in explain_el.inner_text() if explain_el.count() > 0 else False
            )

            # Expand first unit card (裝備) -> verify 2-line weapon cards & Chinese sub-labels
            page.evaluate("""() => {
                const b = Array.from(document.querySelectorAll('button')).find(el => {
                    const t = el.textContent?.trim() || '';
                    return t === '裝備' || t === '詳情';
                });
                if (b) b.click();
            }""")
            page.wait_for_timeout(300)
            card_text = page.inner_text("main")
            pA["weaponSubLabelsVisible"] = all(
                lbl in card_text for lbl in ["A攻擊", "S力量", "AP破甲", "D傷害"]
            ) and ("BS命中" in card_text or "WS命中" in card_text)
            pA["weaponHorizontalScrollCount"] = page.evaluate("""() => {
                const els = Array.from(document.querySelectorAll('main div, main table'));
                let cnt = 0;
                for (const el of els) {
                    const cs = window.getComputedStyle(el);
                    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) {
                        if (el.innerText.includes('已裝備武器清單')) cnt++;
                    }
                }
                return cnt;
            }""")
            page.screenshot(path=os.path.join(out_dir, "p1_02_unit_novice_card.png"))

            # Scroll down to weapon 試算 and click it -> verify scrollY <= 20 & hasDD6 === false
            calc_btn = page.evaluate("""() => {
                const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.includes('試算') && el.offsetParent !== null);
                if (b) { b.scrollIntoView({ block: 'center' }); return true; }
                return false;
            }""")
            page.wait_for_timeout(200)
            pA["scrollBeforeCalc"] = page.evaluate("window.scrollY")
            if calc_btn:
                page.evaluate("""() => {
                    const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.includes('試算') && el.offsetParent !== null);
                    if (b) b.click();
                }""")
            page.wait_for_timeout(400)
            pA["calcJumpScrollY"] = page.evaluate("window.scrollY")
            pA["toolsHasDD6"] = page.evaluate(
                "document.body.innerText.includes('/ DD6') || document.body.innerText.includes('/ DD3')"
            )

            # Return to 軍表建構 -> test clear roster confirm + Escape + undo
            page.locator('nav[aria-label="行動版底部導覽列"] button').filter(has_text="軍表建構").click()
            page.wait_for_timeout(350)
            clear_btn = page.get_by_test_id("clear-roster-trigger")
            clear_btn.scroll_into_view_if_needed()
            clear_btn.click()
            page.wait_for_timeout(250)
            clear_modal_open = page.get_by_test_id("confirm-clear-roster-modal").is_visible()
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            clear_modal_esc_closed = page.get_by_test_id("confirm-clear-roster-modal").count() == 0
            clear_btn.click()
            page.wait_for_timeout(200)
            page.get_by_test_id("confirm-clear-proceed").click()
            page.wait_for_timeout(300)
            undo_banner_shown = page.get_by_test_id("undo-clear-banner").is_visible()
            page.get_by_test_id("undo-clear-btn").click()
            page.wait_for_timeout(300)
            undo_restored = page.get_by_test_id("clear-roster-trigger").is_visible()
            pA["clearConfirmEscapeUndoOk"] = bool(
                clear_modal_open and clear_modal_esc_closed and undo_banner_shown and undo_restored
            )

            # Check bottom dock obscured buttons at bottom of page
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            page.wait_for_timeout(250)
            pA["bottomDockObscuredButtons"] = check_bottom_dock_obscured(page)

            # ---------- Persona B: 新手玩家 B「小美」（歐克蠻人 · 單機雙人對戰 · R1～R5） ----------
            pB = summary["personaB"]
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(200)
            page.get_by_test_id("novice-step-3-wizard").click()
            page.wait_for_timeout(450)

            pB["wizardMobileTabs"] = page.evaluate(
                """() => Array.from(document.querySelectorAll('[role="tab"]')).map(el => el.innerText.replace(/\\s+/g, ' ').trim())"""
            )

            # Select Orks 1,000-pt opponent roster
            page.get_by_test_id("opp-template-faction-select").select_option("orks")
            page.wait_for_timeout(200)
            page.get_by_test_id("opp-load-1000-btn").click()
            page.wait_for_timeout(450)
            pB["orksLoadedInStep1"] = "歐克蠻人" in page.inner_text("main")
            page.screenshot(path=os.path.join(out_dir, "p2_01_wizard_step1.png"))

            # Advance Steps 1 -> 2 -> 3 -> 4 -> 5
            for _ in range(4):
                page.evaluate("""() => {
                    const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.startsWith('下一步') && el.offsetParent !== null && !el.disabled);
                    if (b) b.click();
                }""")
                page.wait_for_timeout(250)

            # Step 5: choose single-phone dual mode & Player B first turn
            single_phone_btn = page.get_by_role("button", name="單手機雙人帶打")
            single_phone_btn.scroll_into_view_if_needed()
            single_phone_btn.click()
            page.wait_for_timeout(200)

            # Click Player B first turn button
            pB_first_clicked = page.evaluate("""() => {
                const btns = Array.from(document.querySelectorAll('button'));
                const b = btns.find(el => el.textContent && el.textContent.includes('歐克蠻人') && el.textContent.includes('擔任先手'));
                if (b) { b.scrollIntoView({ block: 'center' }); b.click(); return true; }
                return false;
            }""")
            pB["playerBFirstTurnSelected"] = pB_first_clicked
            page.wait_for_timeout(200)

            # Launch Round 1
            enter_btn = page.get_by_role("button", name="正式進入 Round 1")
            enter_btn.scroll_into_view_if_needed()
            page.wait_for_timeout(150)
            enter_btn.click()
            page.wait_for_timeout(500)

            pB["enterRound1ScrollY"] = page.evaluate("window.scrollY")

            # Brief check of Guided View before switching to Classic HUD
            guided_visible = page.get_by_test_id("switch-hud-classic").count() > 0 and page.get_by_test_id("switch-hud-classic").is_visible()
            pB["guidedViewShownInitially"] = guided_visible
            if guided_visible:
                g_text = page.inner_text("main")
                pB["guidedViewShowsOrks"] = "歐克" in g_text or "Orks" in g_text or "WAAAGH" in g_text
                pB["guidedViewHasDualSwitcher"] = (
                    page.get_by_test_id("guided-dual-switcher").count() > 0
                    and page.get_by_test_id("guided-dual-switcher").is_visible()
                )
                page.screenshot(path=os.path.join(out_dir, "p2_02_guided_view.png"))
                page.get_by_test_id("switch-hud-classic").click()
                page.wait_for_timeout(450)
            else:
                page.screenshot(path=os.path.join(out_dir, "p2_02_guided_view.png"))

            # Verify Classic HUD auto-oriented to Player B (Orks) attacking
            b_btn = page.get_by_test_id("dual-view-player-B")
            b_pressed_style = b_btn.get_attribute("class") or "" if b_btn.count() > 0 else ""
            hud_text = page.inner_text("main")
            pB["classicInitialViewIsPlayerB"] = "bg-[var(--faction-primary)]" in b_pressed_style
            pB["classicInitialViewIsAttacking"] = "我方回合" in hud_text and "防禦中" not in hud_text
            pB["classicInitialFactionIsOrks"] = (
                page.evaluate("document.documentElement.getAttribute('data-faction')") == "orks"
            )
            pB["headerTriggerShowsOrks"] = "歐克蠻人" in (
                page.get_by_test_id("header-faction-trigger").inner_text()
            )

            hud_box = page.get_by_test_id("battle-hud-top-dashboard").bounding_box()
            pB["hudTopHeightPx"] = round(hud_box["height"], 1) if hud_box else None
            pB["hudTopViewportPct"] = round((hud_box["height"] / 844.0) * 100.0, 1) if hud_box else None
            page.screenshot(path=os.path.join(out_dir, "p2_03_orks_r1_hud.png"))

            # Test MissionMapModal Escape
            page.get_by_role("button", name="地圖", exact=True).click()
            page.wait_for_timeout(250)
            mm_open = page.locator('[role="dialog"][aria-label="本場任務與地圖速查"]').is_visible()
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            pB["missionMapEscapeCloses"] = bool(
                mm_open and page.locator('[role="dialog"][aria-label="本場任務與地圖速查"]').count() == 0
            )

            # Test OpponentUnitsDrawer wound adjustment + Escape
            page.evaluate("""() => {
                const btns = Array.from(document.querySelectorAll('button'));
                const b = btns.find(el => el.textContent && el.textContent.includes('對手') && el.offsetParent !== null);
                if (b) b.click();
            }""")
            page.wait_for_timeout(300)
            opp_dlg = page.locator('[role="dialog"]').first
            opp_open = opp_dlg.is_visible()
            opp_wound_clicked = page.evaluate("""() => {
                const dlg = document.querySelector('[role="dialog"]');
                if (!dlg) return false;
                const minus = Array.from(dlg.querySelectorAll('button')).find(b => {
                    const al = b.getAttribute('aria-label') || '';
                    return al.includes('傷') || al.includes('減') || al.includes('-1') || b.textContent?.trim() === '-1';
                });
                if (minus) { minus.click(); return true; }
                return false;
            }""")
            page.wait_for_timeout(200)
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            pB["opponentDrawerWoundAdjusted"] = opp_wound_clicked
            pB["opponentDrawerEscapeCloses"] = bool(
                opp_open and page.locator('[role="dialog"]').count() == 0
            )

            # Check Scoreboard VP cap consistency & horizontal scroll
            page.get_by_test_id("toggle-scoreboard-btn").click()
            page.wait_for_timeout(300)
            sb_check = page.evaluate("""() => {
                const t = document.body.innerText;
                const has45 = t.includes('總上限 45 VP');
                const has40 = t.includes('總上限 40 VP');
                const mismatch = (has45 && has40) || (has45 && t.includes('0 / 40 VP')) || (has40 && t.includes('0 / 45 VP'));
                const tbl = document.querySelector('table');
                const hscroll = tbl && tbl.scrollWidth > tbl.clientWidth + 2 ? 1 : 0;
                return { has45, has40, mismatch, hscroll };
            }""")
            pB["vpCapMismatch40vs45"] = sb_check["mismatch"]
            pB["scoreboardHasCap45"] = sb_check["has45"]
            pB["scoreboardHorizontalScrollCount"] = sb_check["hscroll"]
            page.get_by_test_id("toggle-scoreboard-btn").click()
            page.wait_for_timeout(200)

            # Play complete R1 through R5 (10 turns: B R1, A R1, ..., B R5, A R5)
            turn_trace = []
            handoff_scroll_max = 0
            handoff_labels_seen = []
            waaagh_triggered = False
            waaagh_did_not_expand_scoreboard = None
            waaagh_did_not_scroll = None

            for turn_idx in range(10):
                cur_faction = page.evaluate("document.documentElement.getAttribute('data-faction')")
                cur_round = parse_round_number(page.inner_text("main"))
                cur_player = "B" if cur_faction == "orks" else "A"

                # Claim +1 core CP in Command Phase if button exists
                page.evaluate("""() => {
                    const b = Array.from(document.querySelectorAll('button')).find(el =>
                        el.textContent && (el.textContent.includes('+1 核心 CP') || el.textContent.includes('領取指揮點')) && !el.disabled && el.offsetParent !== null
                    );
                    if (b) b.click();
                }""")
                page.wait_for_timeout(120)

                # Orks R2 Command Phase: trigger WAAAGH! (two-step confirm: 宣告 Waaagh! -> 確認宣告 WAAAGH!)
                if cur_faction == "orks" and cur_round == 2 and not waaagh_triggered:
                    y_before = page.evaluate("window.scrollY")
                    w_clicked = page.evaluate("""() => {
                        const b = Array.from(document.querySelectorAll('button')).find(el =>
                            el.textContent && el.textContent.toLowerCase().includes('宣告 waaagh') && !el.disabled && el.offsetParent !== null
                        );
                        if (b) { b.click(); return true; }
                        return false;
                    }""")
                    if w_clicked:
                        page.wait_for_timeout(150)
                        w_confirmed = page.evaluate("""() => {
                            const b = Array.from(document.querySelectorAll('button')).find(el =>
                                el.textContent && el.textContent.toLowerCase().includes('確認宣告 waaagh') && !el.disabled && el.offsetParent !== null
                            );
                            if (b) { b.click(); return true; }
                            return false;
                        }""")
                        page.wait_for_timeout(300)
                        if w_confirmed:
                            waaagh_triggered = True
                            waaagh_did_not_expand_scoreboard = (
                                page.get_by_test_id("toggle-scoreboard-btn").get_attribute("aria-expanded") == "false"
                            )
                            waaagh_did_not_scroll = abs(page.evaluate("window.scrollY") - y_before) <= 10

                # Score quick VP +5 in R2-R5 so report has realistic scores
                if cur_round >= 2:
                    vp_btn = page.locator('button[aria-label="我方 VP 加 5"]')
                    if vp_btn.count() > 0:
                        vp_btn.click()
                        page.wait_for_timeout(100)
                        if cur_round >= 3 and cur_player == "A":
                            vp_btn.click()
                            page.wait_for_timeout(80)

                # Read current tile scores
                tile_nums = page.evaluate("""() => {
                    const dash = document.querySelector('[data-testid="battle-hud-top-dashboard"]');
                    if (!dash) return { myVp: null, oppVp: null, myCp: null };
                    const txt = dash.innerText;
                    return { snippet: txt.replace(/\\s+/g, ' ').slice(0, 140) };
                }""")
                turn_trace.append({
                    "turnOrder": turn_idx + 1,
                    "round": cur_round,
                    "player": cur_player,
                    "faction": cur_faction,
                    "hudSnippet": tile_nums["snippet"],
                })

                # Step through Command -> Movement -> Shooting -> Charge -> Fight
                for phase_step in range(5):
                    cta = page.get_by_test_id("next-phase-cta")
                    if cta.count() == 0:
                        break
                    label = cta.inner_text().strip()
                    if phase_step == 4:
                        handoff_labels_seen.append(label)
                        cta.click()
                        page.wait_for_timeout(200)
                        sy = page.evaluate("window.scrollY")
                        if sy > handoff_scroll_max:
                            handoff_scroll_max = sy
                    else:
                        cta.click()
                        page.wait_for_timeout(100)

            pB["turnTrace"] = turn_trace
            pB["handoffLabelsCount"] = len(handoff_labels_seen)
            pB["handoffLabelsHavePlayerName"] = all("交棒給玩家" in l for l in handoff_labels_seen)
            pB["handoffScrollYMax"] = handoff_scroll_max
            pB["waaaghTriggered"] = waaagh_triggered
            pB["waaaghDidNotExpandScoreboard"] = waaagh_did_not_expand_scoreboard
            pB["waaaghDidNotScroll"] = waaagh_did_not_scroll
            pB["finalRoundsCovered"] = sorted(list({t["round"] for t in turn_trace}))

            # End match & archive report
            page.get_by_test_id("mobile-hud-tools-toggle").click()
            page.wait_for_timeout(200)
            page.get_by_role("button", name="結算戰報").click()
            page.wait_for_timeout(250)
            archived = page.evaluate("""() => {
                const btns = Array.from(document.querySelectorAll('[role="dialog"] button'));
                const b = btns.find(el => el.textContent && el.textContent.includes('確認結算並產戰報'));
                if (b) { b.click(); return true; }
                return false;
            }""")
            page.wait_for_timeout(500)
            pB["matchReportArchived"] = archived
            pB["reportPageScrollY"] = page.evaluate("window.scrollY")
            toast_el = page.get_by_test_id("global-toast")
            toast_box = toast_el.bounding_box() if toast_el.count() > 0 else None
            pB["toastTopSafeArea"] = bool(toast_box and toast_box["y"] < 120)
            pB["reportSnippet"] = page.inner_text("main").replace("\n", " ")[:220]
            page.screenshot(path=os.path.join(out_dir, "p2_04_final_report_390px.png"))

            m_ctx.close()

            # ================================================================
            # Desktop Context (1280x800) for Persona C: 觀賽老手「阿凱」
            # ================================================================
            d_ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            dpage = d_ctx.new_page()
            dpage.on(
                "console",
                lambda m: console_errors.append(f"[desktop] {m.text}") if m.type == "error" else None,
            )
            dpage.on("pageerror", lambda e: page_errors.append(f"[desktop] {e}"))

            pC = summary["personaC"]
            dpage.goto(URL, wait_until="networkidle")
            dpage.evaluate("localStorage.clear()")
            dpage.reload(wait_until="networkidle")
            dpage.wait_for_timeout(350)
            dpage.get_by_test_id("onboarding-skip-veteran").click()
            dpage.wait_for_timeout(350)
            dpage.get_by_test_id("switch-builder-classic").click()
            dpage.wait_for_timeout(350)

            # Switch to 完整進階 mode via Settings popover
            dpage.get_by_test_id("settings-menu-btn").click()
            dpage.wait_for_timeout(200)
            dpage.get_by_role("button", name="完整進階").click()
            dpage.wait_for_timeout(250)
            dpage.keyboard.press("Escape")
            dpage.wait_for_timeout(200)

            pC["skipWizardRestoredInAdvanced"] = (
                dpage.get_by_role("button", name="跳過精靈直接開打").is_visible()
            )
            sel_box = dpage.locator("select[aria-label='戰鬥規模']").bounding_box()
            pC["battleSizeSelectWidth"] = round(sel_box["width"], 1) if sel_box else None

            # Verify advanced IO drawer restores .rosz, TTS, poker card
            dpage.get_by_role("button", name="匯入對手／匯出").click()
            page_io_adv = dpage.inner_text("main")
            pC["advancedIoShowsAllTools"] = (
                "匯入 .rosz" in page_io_adv and "TTS" in page_io_adv and "撲克卡" in page_io_adv
            )
            dpage.get_by_role("button", name="匯入對手／匯出").click()
            dpage.wait_for_timeout(150)

            # Faction picker 29/29 & dark-scrollbar check
            dpage.get_by_test_id("header-faction-trigger").click()
            dpage.wait_for_timeout(250)
            fp_adv_text = dpage.locator('[role="dialog"]').inner_text()
            pC["factionPickerShows29of29"] = "29 / 29" in fp_adv_text
            pC["factionPickerHasDarkScrollbar"] = dpage.evaluate(
                "document.querySelector('[role=\"dialog\"] .dark-scrollbar') !== null"
            )
            dpage.get_by_test_id("faction-picker-search").fill("太空死靈")
            dpage.wait_for_timeout(200)
            pC["factionSearchFindsNecrons"] = "太空死靈" in dpage.locator('[role="dialog"]').inner_text()
            dpage.keyboard.press("Escape")
            dpage.wait_for_timeout(200)

            # Glossary check: BLAST bracket integrity & Stealth 24.18 v1.7
            dpage.locator('nav[aria-label="主導覽列"] button').filter(has_text="規則詞典").click()
            dpage.wait_for_timeout(350)
            g_search = dpage.locator('input[type="search"], input[placeholder*="搜尋"]').first
            g_search.fill("BLAST")
            dpage.wait_for_timeout(250)
            g_blast_text = dpage.inner_text("main")
            pC["glossaryBlastNoBrokenBracket"] = "[BLAST " not in g_blast_text
            g_search.fill("隱匿")
            dpage.wait_for_timeout(250)
            g_stealth_text = dpage.inner_text("main")
            pC["glossaryStealthMentionsIgnoresCover"] = (
                "無視掩體" in g_stealth_text and "24.18" in g_stealth_text
            )
            dpage.screenshot(path=os.path.join(out_dir, "p3_01_glossary_1280px.png"))

            # Meta / Reference Lists check: zero dev wording & RosterCompareModal Escape
            dpage.locator('nav[aria-label="主導覽列"] button').filter(has_text="參考軍表").click()
            dpage.wait_for_timeout(350)
            meta_text = dpage.inner_text("main")
            pC["metaHasZeroDevWording"] = all(
                w not in meta_text
                for w in ["手動整理", "手動維護單一 JSON", "待確認：", "Wahapedia 核對"]
            )
            cmp_btn = dpage.evaluate("""() => {
                const b = Array.from(document.querySelectorAll('button')).find(el => el.textContent && el.textContent.includes('與我的軍表比較'));
                if (b) { b.click(); return true; }
                return false;
            }""")
            dpage.wait_for_timeout(300)
            if cmp_btn:
                cmp_open = dpage.locator('[role="dialog"][aria-label="與我的軍表比較"]').is_visible()
                dpage.screenshot(path=os.path.join(out_dir, "p3_02_meta_1280px.png"))
                dpage.keyboard.press("Escape")
                dpage.wait_for_timeout(200)
                cmp_closed = dpage.locator('[role="dialog"][aria-label="與我的軍表比較"]').count() == 0
                pC["compareModalEscapeCloses"] = bool(cmp_open and cmp_closed)
            else:
                dpage.screenshot(path=os.path.join(out_dir, "p3_02_meta_1280px.png"))
                pC["compareModalEscapeCloses"] = None

            # Quick Battle in Advanced Mode -> inspect Strategic Commander CP & VP cap baseline
            dpage.locator('nav[aria-label="主導覽列"] button').filter(has_text="軍表建構").click()
            dpage.wait_for_timeout(300)
            dpage.get_by_role("button", name="跳過精靈直接開打").click()
            dpage.wait_for_timeout(400)
            gc = dpage.get_by_test_id("switch-hud-classic")
            if gc.count() > 0 and gc.is_visible():
                gc.click()
                dpage.wait_for_timeout(350)
            hud_adv_text = dpage.inner_text("main")
            pC["quickBattleShowsStrategicCommander"] = "戰略指揮官" in hud_adv_text
            dpage.get_by_test_id("toggle-scoreboard-btn").click()
            dpage.wait_for_timeout(250)
            sb_adv = dpage.inner_text("main")
            pC["quickBattleScoreboardCap"] = (
                "45 VP" if "總上限 45 VP" in sb_adv else "40 VP" if "總上限 40 VP" in sb_adv else "unknown"
            )
            pC["quickBattleConsistentCaps"] = not (
                "總上限 45 VP" in sb_adv and "總上限 40 VP" in sb_adv
            )
            dpage.screenshot(path=os.path.join(out_dir, "p3_03_veteran_hud_1280px.png"))

            d_ctx.close()
            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    summary["consoleErrorCount"] = len(console_errors)
    summary["pageErrorCount"] = len(page_errors)
    summary["consoleErrors"] = console_errors
    summary["pageErrors"] = page_errors

    with open(os.path.join(out_dir, "summary.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return summary


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=DEFAULT_OUT)
    args = ap.parse_args()
    run_simulation(args.out)
