// 처음 진입 안내(튜토리얼) + 프로그램 선택 · 게시판 선택 화면
// app.js 가 createOnboard(ctx) 로 생성. ctx = { h, icon, get, set, toast, go, selPatch, rebuild }
// 고른 프로그램·게시판은 메뉴에 자동으로 들어가고, 빼면 메뉴에서도 빠짐 (자료가 입력된 페이지는 보호)
window.createOnboard = function (ctx) {
  const { h, icon } = ctx;
  const CAT = window.CATALOG;
  const S = () => ctx.get();

  // 교회에서 자주 쓰는 것 — 처음부터 선택된 상태 (필요 없으면 빼고, 필요한 건 더함)
  const DEFAULT_PROGRAMS = ["people", "history", "vod", "schedule", "map", "business"];
  const BOARD_LIST = ["교회소식", "주보", "행사사진", "공지사항", "설교 말씀", "기도제목", "새가족 소개", "교회학교 소식", "선교 소식", "자유게시판", "자료실", "목회 칼럼"];
  const DEFAULT_BOARDS = ["교회소식", "주보", "행사사진", "공지사항"];
  const STEPS = [["필수정보", "도메인·고유번호증·결제·DB이전"], ["프로그램 선택", "교회에서 쓰실 프로그램"], ["게시판 선택", "교회에서 쓰실 게시판"]];

  const initialState = () => ({ onboarded: false, obStep: 0, programs: [...DEFAULT_PROGRAMS], boards: [...DEFAULT_BOARDS] });
  const findModule = (dir) => CAT.modules.find((m) => m.dir === dir);
  const allSubs = () => S().menus.flatMap((m) => m.subs.map((s) => ({ ...s, menu: m })));
  const pageOf = (id) => S().pages[id] || {};

  // 자료수집 중 바뀐 내용 반영: 페이지에서 쓰는 프로그램·게시판은 선택 목록에 자동으로 들어감
  const usedPrograms = () => { const u = {};
    allSubs().filter((x) => x.type === "module").forEach((x) => { const d = pageOf(x.id).program; if (d) (u[d] = u[d] || []).push(x.name); }); return u; };
  const usedBoards = () => { const u = {};
    allSubs().filter((x) => x.type === "board").forEach((x) => { (u[x.name] = u[x.name] || []).push(`${x.menu.name} › ${x.name}`); }); return u; };
  function syncPatch() {
    const st = S(), up = Object.keys(usedPrograms()).filter((d) => !st.programs.includes(d));
    const ub = Object.keys(usedBoards()).filter((n) => !st.boards.includes(n));
    return up.length || ub.length ? { programs: [...st.programs, ...up], boards: [...st.boards, ...ub] } : null;
  }

  // ---------- 프로그램 고르기 ----------
  function programPicker(ro) {
    const st = S(), used = usedPrograms();
    const paidN = st.programs.filter((d) => (findModule(d) || {}).paid).length;
    return h("div", { class: "pick-area" },
      h("p", { class: "pick-sum" }, h("b", {}, `${st.programs.length}개 선택`), " · 교회에서 자주 쓰는 프로그램이 미리 선택되어 있습니다. 필요한 것은 더하고, 쓰지 않을 것은 선택을 풀어 주세요.",
        paidN ? h("span", { class: "paid-note" }, ` 유료 프로그램 ${paidN}개는 별도 비용이 발생합니다.`) : ""),
      h("div", { class: "pick-grid" }, CAT.modules.map((m) => { const on = st.programs.includes(m.dir), u = used[m.dir];
        return h("button", { type: "button", class: "pick-card" + (on ? " on" : ""), "data-ob-prog": m.dir, "aria-pressed": String(on), disabled: ro,
          title: on && u ? "빼면 메뉴에서도 빠집니다" : "" },
          h("span", { class: "pc-check" }, on ? icon("check") : ""),
          h("span", { class: "pc-text" }, h("b", {}, m.name, m.paid ? h("em", { class: "paid" }, "유료") : "")));
      })));
  }
  // ---------- 게시판 고르기 ----------
  function boardPicker(ro) {
    const st = S(), used = usedBoards(), names = [...BOARD_LIST, ...st.boards.filter((n) => !BOARD_LIST.includes(n))];
    return h("div", { class: "pick-area" },
      h("p", { class: "pick-sum" }, h("b", {}, `${st.boards.length}개 선택`), " · 자주 쓰는 게시판이 미리 선택되어 있습니다. ",
        h("b", { class: "brand-t" }, "게시판은 개수 제한 없이 무제한으로 만들 수 있습니다.")),
      h("div", { class: "pick-grid boards" }, names.map((n) => { const on = st.boards.includes(n), u = used[n];
        return h("button", { type: "button", class: "pick-card" + (on ? " on" : ""), "data-ob-board": n, "aria-pressed": String(on), disabled: ro,
          title: on && u ? "빼면 메뉴에서도 빠집니다" : "" },
          h("span", { class: "pc-check" }, on ? icon("check") : ""),
          h("span", { class: "pc-text" }, h("b", {}, n)));
      })),
      ro ? "" : h("div", { class: "add-row board-add" },
        h("input", { id: "obBoardNew", placeholder: "게시판 이름 직접 추가 (예: 청년부 게시판)" }),
        h("button", { type: "button", class: "btn sm", "data-ob-board-add": "1" }, icon("plus"), "추가")));
  }

  // ---------- 처음 진입 안내 ----------
  // 왼쪽 세로 단계: 필수정보 4단계(도메인·고유번호증·결제정보·DB이전) → 프로그램 선택 → 게시판 선택
  const ESS = () => ctx.essList || [];
  function curEss() { const st = S(), list = ESS();
    return list.find((x) => x.key === st.essTab) || list.find((x) => !(st.done || []).includes(x.key)) || list[0] || {}; }
  const essIdx = () => Math.max(0, ESS().findIndex((x) => x.key === curEss().key));
  function stepItems() {
    const st = S(), i = st.obStep, e = essIdx(), done = st.done || [];
    const li = (n, title, sub, cls, attrs) => h("li", { class: cls, role: "button", tabindex: "0", ...attrs },
      h("span", { class: "sp-num" }, done.length && attrs["data-ob-ess"] && done.includes(attrs["data-ob-ess"]) ? icon("check") : String(n)),
      h("span", { class: "sp-text" }, h("b", {}, title), h("small", {}, sub)));
    return [
      h("li", { class: "ob-group" }, "필수정보"),
      ...ESS().map((x, k) => li(k + 1, x.title, done.includes(x.key) ? "입력 완료" : "미입력",
        "ob-sub" + (i === 0 && k === e ? " cur" : "") + (done.includes(x.key) ? " ok" : ""), { "data-ob-ess": x.key })),
      h("li", { class: "ob-group" }, "교회에서 쓰실 것"),
      li(ESS().length + 1, "프로그램 선택", `${st.programs.length}개 선택`, i === 1 ? "cur" : "", { "data-ob-to": "1" }),
      li(ESS().length + 2, "게시판 선택", `${st.boards.length}개 선택`, i === 2 ? "cur" : "", { "data-ob-to": "2" }),
    ];
  }
  // 고객이 처음 들어왔을 때만 (진행 방식을 아직 고르지 않음) 모달로 띄움
  const isOpen = () => { const st = S(); return st.role === "customer" && !st.onboarded && !st.mode; };
  function renderOnboard() {
    const host = document.getElementById("obBody"), modal = document.getElementById("onboard"); if (!host || !modal) return;
    const wasOpen = !modal.classList.contains("hide");
    modal.classList.toggle("hide", !isOpen());
    if (!isOpen()) return;
    if (!wasOpen) requestAnimationFrame(() => document.getElementById("obNext").focus());
    const st = S(), i = st.obStep, e = essIdx(), ess = curEss(), first = i === 0 && e === 0;
    // 첫 페이지 인사 (교회 이름은 왼쪽 위 표시, 담당자 이름은 담당자 정보에서)
    const hello = document.getElementById("obHello"), church = (document.querySelector(".sb-brand b") || {}).textContent || "교회";
    hello.classList.toggle("hide", !first);
    if (first) hello.replaceChildren(
      h("b", {}, `안녕하세요, ${(st.contact && st.contact.name) || "담당자"} 님! 반갑습니다.`),
      h("span", {}, `${church} 홈페이지를 애니라인이 정성껏 만들어 드리겠습니다. 시작 전에 몇 가지만 여쭤볼게요. 모르는 항목은 비워 두셔도 됩니다.`));
    document.getElementById("obSteps").replaceChildren();   // 단계 표시 없이 한 화면씩 (할 일이 많아 보이지 않게)
    document.getElementById("obTitle").textContent = i === 0 ? `${ess.title || ""}${/정보$/.test(ess.title || "") ? "를" : " 정보를"} 입력해 주세요` : ["", "교회에서 쓰실 프로그램을 골라 주세요", "교회에서 쓰실 게시판을 골라 주세요"][i];
    document.getElementById("obLead").textContent = [
      "잘 모르시거나 지금 준비가 어려운 항목은 비워 두고 [다음]을 누르세요. 나중에 왼쪽 메뉴에서 입력하실 수 있습니다.",
      "선택한 프로그램은 메뉴에 자동으로 들어갑니다. 진행 중에도 왼쪽 [프로그램 선택]에서 바꿀 수 있습니다.",
      "선택한 게시판은 메뉴에 자동으로 들어갑니다. 진행 중에도 왼쪽 [게시판 선택]에서 바꿀 수 있습니다."][i];
    document.getElementById("obLead").classList.toggle("hide", first);   // 첫 페이지는 인사가 대신
    const essHost = document.getElementById("obEss");
    essHost.classList.toggle("hide", i !== 0);
    host.replaceChildren(i === 1 ? programPicker(false) : i === 2 ? boardPicker(false) : "");
    host.classList.toggle("hide", i === 0);
    document.getElementById("obPrev").classList.toggle("hide", first);
    document.getElementById("obSkip").classList.add("hide");   // 건너뛰기 없이 [다음]으로만 (비워 두고 넘어가면 나중에 입력)
    document.getElementById("obSkip").textContent = e === ESS().length - 1 ? "건너뛰고 나중에 입력하기" : "필수정보 모두 나중에 입력하기";
    document.getElementById("obNext").textContent = i === 2 ? "선택 완료 · 진행 방식 고르기" : "다음";
  }
  function renderPickScreens(ro) {
    const p = document.getElementById("progBody"), b = document.getElementById("boardBody");
    if (p) p.replaceChildren(programPicker(ro));
    if (b) b.replaceChildren(boardPicker(ro));
  }

  // ---------- 동작 ----------
  const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  function addBoard() {
    const el = document.getElementById("obBoardNew"); if (!el) return;
    const n = el.value.trim(); if (!n) { el.focus(); return; }
    if (S().boards.includes(n)) { ctx.toast("이미 선택한 게시판입니다."); return; }
    const mp = ctx.selPatch("board", n, true) || {};
    ctx.set({ ...mp, boards: [...S().boards, n] });
  }
  // 안내 마침: 메뉴를 손대지 않았으면 고른 대로 다시 정리하고, 뒤에 있던 진행 방식 화면으로
  function finish(msg) { ctx.set({ ...ctx.rebuild(), onboarded: true }); ctx.go("choose"); ctx.toast(msg); }
  // 선택 토글 + 메뉴 반영 (뺄 수 없으면 선택도 그대로)
  function pick(kind, key, v) {
    const on = !S()[key].includes(v), mp = ctx.selPatch(kind, v, on);
    if (mp === null) return;
    ctx.set({ ...mp, [key]: toggle(S()[key], v) });
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-ob-prog],[data-ob-board],[data-ob-board-add],#obNext,#obPrev,#obSkip,#obClose,[data-ob-ess],[data-ob-to]");
    if (!t || t.disabled) return;
    if (t.dataset.obProg) return pick("program", "programs", t.dataset.obProg);
    if (t.dataset.obBoard) return pick("board", "boards", t.dataset.obBoard);
    if (t.dataset.obBoardAdd) return addBoard();
    const i = S().obStep;
    if (t.id === "obClose") return finish("기본 선택으로 시작합니다. 프로그램·게시판은 왼쪽 메뉴에서 언제든 바꿀 수 있습니다.");
    if (t.dataset.obEss) return ctx.set({ obStep: 0, essTab: t.dataset.obEss });
    if (t.dataset.obTo) return ctx.set({ obStep: Number(t.dataset.obTo) });
    const k = essIdx(), list = ESS();
    if (t.id === "obPrev") return i === 0 ? ctx.set({ essTab: list[Math.max(0, k - 1)].key })
      : i === 1 ? ctx.set({ obStep: 0, essTab: list[list.length - 1].key }) : ctx.set({ obStep: i - 1 });
    if (t.id === "obSkip") { ctx.toast("필수정보는 나중에 왼쪽 메뉴에서 입력하실 수 있습니다."); return ctx.set({ obStep: 1 }); }
    if (t.id === "obNext") {
      const saved = i === 0 && ctx.essCommit ? ctx.essCommit(curEss().key) : {};
      if (i === 0 && k < list.length - 1) return ctx.set({ ...saved, essTab: list[k + 1].key });   // 6화면 모두 [다음]으로 차례대로
      if (i < 2) return ctx.set({ ...saved, obStep: i + 1 });
      finish("준비가 끝났습니다. 진행 방식을 골라 주세요.");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "obBoardNew") { e.preventDefault(); addBoard(); }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("[data-ob-ess],[data-ob-to]")) { e.preventDefault(); e.target.click(); }
    if (e.key === "Escape" && isOpen() && !document.querySelector(".modal:not(.hide):not(#onboard)")) finish("기본 선택으로 시작합니다. 프로그램·게시판은 왼쪽 메뉴에서 언제든 바꿀 수 있습니다.");
  });

  return { initialState, renderOnboard, renderPickScreens, syncPatch, DEFAULT_PROGRAMS };
};
