// 단계별 진행 화면 (메인 · 메뉴 구성 · 페이지별 자료) — 기존 main.html / sitemap.html / sub.html+data.html 항목을 그대로 옮김
// app.js 가 createStepUI(ctx) 로 생성. ctx = { h, icon, thumb, get, set, toast }
window.createStepUI = function (ctx) {
  "use strict";
  const { h, icon, thumb } = ctx;

  // ---------- 카탈로그: 원본 자료수집이 실시간으로 읽는 샘플사이트 XML의 스냅숏 (catalog.js, tools/build_catalog.py) ----------
  const CAT = window.CATALOG || { main: [], pageCats: [], pageSamples: [], board: [], modules: [], url: {} };
  const U = CAT.url;
  const mainThumb = (c) => `${U.main}/P/thumbnail/${c}_thumbnail.jpg`;   // mainSelect.html
  const mainBig = (c) => `${U.main}/P/thumbnail/${c}.jpg`;              // mainSelectOpen.html (크게 보기)
  const pageThumb = (c) => `${U.page}/P/thumbnail/${c}_thumbnail.jpg`;   // inc.html.html
  const pageBig = (c) => `${U.page}/P/thumbnail/${c}.jpg`;
  const boardThumb = (d) => `${U.board}/skinImages/thumbnail/${d}_C01.jpg`;            // inc.board.html
  const modThumb = (m, d) => `${U.module}/${m}/skinImages/thumbnail/${d}_C01.jpg`;     // inc.module.html
  const findModule = (dir) => CAT.modules.find((m) => m.dir === dir);
  // 공용 미리보기 창에 넘길 목록 — 키: cat:main | cat:page | cat:board | cat:mod:<dir>
  function catalogList(key) {
    if (key === "cat:main") return CAT.main.map((d, i) => ({ id: "m" + i, name: `메인 디자인 ${d.code} (${d.design})`, kind: "img", url: mainBig(d.code) }));
    if (key === "cat:page") return CAT.pageSamples.map((d, i) => ({ id: "p" + i, name: `페이지 샘플 ${d.code}`, kind: "img", url: pageBig(d.code) }));
    if (key === "cat:board") return CAT.board.map((d, i) => ({ id: "b" + i, name: `게시판 · ${d.name || d.dir}`, kind: "img", url: boardThumb(d.dir) }));
    if (key.startsWith("cat:mod:")) { const m = findModule(key.slice(8));
      return m ? m.skins.map((k, i) => ({ id: "s" + i, name: `${m.name} · ${k.name || k.dir}`, kind: k.thumb ? "img" : "", url: k.thumb ? modThumb(m.dir, k.dir) : "" })) : []; }
    return [];
  }
  const TYPES = [["design", "디자인 페이지"], ["board", "게시판"], ["module", "프로그램"], ["link", "링크"]];
  const TYPE_SHORT = { "": "미선택", design: "디자인", board: "게시판", module: "프로그램", link: "링크" };
  const TYPE_CODE = { design: "D", board: "B", module: "M", link: "L" };
  const MAX_MENU = 9;
  // 상품(svcType)별 메인 디자인 규칙 — 원본 main.html / data.html 분기
  const SVC = {
    select: { pickMain: true, mix: false, samples: true, mainHint: "샘플 중 하나를 골라 주세요" },
    // 반응형: 메인 디자인 샘플·페이지(콘텐츠) 디자인 샘플을 고르지 않음, 나머지는 같음
    // 주문제작형: 메인 디자인·페이지(콘텐츠) 디자인 샘플을 고르지 않고 그 칸 자체가 없음, 나머지는 같음
    custom: { pickMain: false, mix: false, samples: false },
  };
  const svc = () => SVC[S().svc] || SVC.select;
  const PAGE_DEFAULT = { sample: "", pickSample: false, pickSkin: false, pickBoard: false, skin: "", program: "", pskin: "", pskinPicked: false, link: "", target: "_self", content: "", note: "", files: [] };

  let seq = 100;
  const nid = () => ++seq;
  const sub = (name, type, depth = 0) => ({ id: nid(), name, type, depth });
  // 기본 메뉴에서 바뀐 것이 있는지 (이름·유형·단계·순서) — 단계 카드의 "수정 전" 표시용
  const menuShape = (menus) => JSON.stringify(menus.map((m) => [m.name, m.subs.map((x) => [x.name, x.type, x.depth || 0])]));
  const menusEdited = () => menuShape(S().menus) !== (S().menuBase || "");

  // 기본 메뉴 = 디자인 페이지 뼈대 + 교회에서 고른 프로그램·게시판 (자동으로 들어감)
  const BASE_MENUS = [["교회소개", [["인사말"]]], ["예배안내", [["예배시간"]]], ["교회소식", []], ["다음세대", [["교회학교"], ["유치부", 1], ["청년부"]]]];
  const PROG_PLACE = { history: ["교회소개", "교회연혁"], people: ["교회소개", "섬기는 사람들"], business: ["교회소개", "사역 소개"], map: ["교회소개", "오시는 길"],
    vod: ["예배안내", "인터넷방송"], live: ["예배안내", "인터넷생방송"], worship: ["예배안내", "예배신청"], mcCheyne: ["예배안내", "성경읽기"],
    schedule: ["교회소식", "교회 일정"], carte: ["다음세대", "식단표"], kidAdmission: ["다음세대", "입학 신청"] };
  const PROG_ORDER = Object.keys(PROG_PLACE);
  const BOARD_PLACE = { "주보": "예배안내", "설교 말씀": "예배안내", "교회학교 소식": "다음세대" };
  const progPlace = (dir) => { const m = findModule(dir); return PROG_PLACE[dir] || ["교회소식", m ? m.name : dir]; };
  const boardPlace = (name) => BOARD_PLACE[name] || "교회소식";
  const progPage = (dir) => { const m = findModule(dir); return { program: dir, pskin: m && m.skins[0] ? m.skins[0].dir : "" }; };
  function buildMenus(programs, boards) {
    const menus = BASE_MENUS.map(([name, subs]) => ({ id: nid(), name, subs: subs.map(([n, d]) => sub(n, "design", d || 0)) }));
    const pages = {}, put = (menuName, s) => { menus.find((m) => m.name === menuName).subs.push(s); return s; };
    const progs = [...PROG_ORDER.filter((d) => programs.includes(d)), ...programs.filter((d) => !PROG_ORDER.includes(d))];
    progs.forEach((d) => { const [mn, name] = progPlace(d); pages[put(mn, sub(name, "module")).id] = progPage(d); });
    boards.forEach((b) => put(boardPlace(b), sub(b, "board")));
    return { menus, pages };
  }
  // 고른 프로그램·게시판으로 메뉴를 새로 만듦 (수정 전 기준선도 함께)
  // 리뉴얼 고객: 기존 운영 홈페이지 메뉴를 복제해 시작 (기존 sitemapSet.php — 직원이 고객 입력 전에 세팅하던 것을 진입 시 자동으로)
  //   시안용 예시 메뉴. 실서버는 고객 운영 사이트 DB(setMstrMenu/setSubMenu/setSubModule/setSubLink)에서 읽음
  const RENEWAL_MENUS = [["교회소개", [["인사말", "design"], ["교회연혁", "module", "history"], ["섬기는 사람들", "module", "people"], ["오시는 길", "module", "map"]]],
    ["예배와 말씀", [["예배안내", "design"], ["주일설교", "module", "vod"], ["주보", "board"]]],
    ["교회소식", [["교회소식", "board"], ["교회앨범", "board"], ["교회일정", "module", "schedule"]]],
    ["양육과 훈련", [["새가족 안내", "design"], ["제자훈련", "design"]]]];
  function renewalMenus() {
    const pages = {}, programs = [], boards = [];
    const menus = RENEWAL_MENUS.map(([name, subs]) => ({ id: nid(), name, subs: subs.map(([n, t, prog]) => {
      const x = sub(n, t);
      if (prog) { pages[x.id] = progPage(prog); if (!programs.includes(prog)) programs.push(prog); }
      if (t === "board" && !boards.includes(n)) boards.push(n);
      return x; }) }));
    return { menus, pages, programs, boards };
  }
  // 시작 메뉴: 신규 = 고른 프로그램·게시판으로 기본 메뉴 / 리뉴얼 = 기존 홈페이지 메뉴 (선택 목록도 기존 메뉴 기준)
  function menusPatch(programs, boards, build) {
    const st = S() || {}, b = build || st.build || "new";
    const r = b === "renewal" ? renewalMenus() : { ...buildMenus(programs || st.programs || [], boards || st.boards || []) };
    const extra = b === "renewal" ? { programs: r.programs, boards: r.boards } : {};
    return { menus: r.menus, pages: r.pages, menuBase: menuShape(r.menus), ...extra, ui: { ...(st.ui || {}), menu: r.menus[0].id, page: r.menus[0].subs[0].id } };
  }

  // 자료수집 중 프로그램·게시판 선택을 바꾸면 메뉴에도 반영 (넣기/빼기). 뺄 수 없으면 null
  const pageHasData = (id) => { const p = pageOf(id); return !!(p.content.trim() || p.note.trim() || p.files.length || p.link.trim()); };
  const subsFor = (kind, v) => allSubs().filter((x) => (kind === "board" ? x.type === "board" && x.name === v : x.type === "module" && pageOf(x.id).program === v));
  function selectionPatch(kind, v, on) {
    const st = S(), edited = menusEdited(), keepBase = (menus) => (edited ? {} : { menuBase: menuShape(menus) });
    if (on) {
      if (subsFor(kind, v).length) return {};
      const [mn, name] = kind === "board" ? [boardPlace(v), v] : progPlace(v);
      const s = sub(name, kind === "board" ? "board" : "module");
      const has = st.menus.some((m) => m.name === mn);
      const menus = has ? st.menus.map((m) => (m.name === mn ? { ...m, subs: [...m.subs, s] } : m)) : [...st.menus, { id: nid(), name: mn, subs: [s] }];
      const pages = kind === "board" ? st.pages : { ...st.pages, [s.id]: progPage(v) };
      ctx.toast(`'${mn} › ${name}' 메뉴에 자동으로 넣었습니다.`);
      return { menus, pages, ...keepBase(menus) };
    }
    const hit = subsFor(kind, v);
    if (!hit.length) return {};
    if (hit.some((x) => pageHasData(x.id))) { ctx.toast("자료가 입력된 페이지에서 쓰고 있어 뺄 수 없습니다. 메뉴 구성에서 먼저 정리해 주세요."); return null; }
    const ids = new Set(hit.map((x) => x.id));
    const menus = st.menus.map((m) => ({ ...m, subs: m.subs.filter((x) => !ids.has(x.id)) }));
    const pages = Object.fromEntries(Object.entries(st.pages).filter(([k]) => !ids.has(Number(k))));
    const ui = ids.has(st.ui.page) ? { ...st.ui, page: (allSubs(menus)[0] || {}).id || null } : st.ui;
    ctx.toast(`메뉴에서 '${hit.map((x) => x.name).join(", ")}' 페이지를 뺐습니다.`);
    return { menus, pages, ui, ...keepBase(menus) };
  }

  function initialState(programs = [], boards = []) {
    const { menus, pages } = buildMenus(programs, boards);
    return { svc: "select", main: { design: "", mix: "", text: "", files: [] }, menus, pages, menuBase: menuShape(menus),
      ui: { menu: menus[0].id, page: menus[0].subs[0].id }, marks: {} };
  }

  // ---------- 상태 조회 ----------
  const S = () => ctx.get();
  const pageOf = (id) => ({ ...PAGE_DEFAULT, ...(S().pages[id] || {}) });
  const allSubs = (menus = S().menus) => menus.flatMap((m) => m.subs.map((s) => ({ ...s, menu: m })));
  const findSub = (id) => allSubs().find((s) => s.id === id);
  // 경로: 대메뉴 › (3단이면 바로 위 2단 메뉴)
  function crumbOf(s) {
    if (!s.depth) return s.menu.name;
    const i = s.menu.subs.findIndex((x) => x.id === s.id);
    const parent = s.menu.subs.slice(0, i).reverse().find((x) => !x.depth);
    return parent ? `${s.menu.name} › ${parent.name}` : s.menu.name;
  }
  const curPageId = () => { const s = findSub(S().ui.page) || allSubs()[0]; return s ? s.id : null; };
  function pageDone(s) {
    const p = pageOf(s.id);
    if (s.type === "design") return !!(p.content.trim() || p.files.length);
    if (s.type === "board") return true;   // 게시판은 기본 스킨이 항상 선택된 상태
    if (s.type === "module") return !!p.program;
    if (s.type === "link") return !!p.link.trim();
    return false;
  }
  function progress() {
    const st = S(), subs = allSubs();
    const pagesDone = subs.filter(pageDone).length;
    const fixes = (keys) => keys.filter((k) => st.marks[k] && st.marks[k].st === "fix").length;
    return {
      main: (!svc().pickMain || !!st.main.design) && !!(st.main.text.trim() || st.main.files.length),
      mainDesign: !svc().pickMain || !!st.main.design,
      fix: { main: fixes(["main"]), sitemap: fixes(["sitemap"]), sub: fixes(subs.map((x) => x.id)) },
      untyped: subs.filter((x) => !x.type).length,
      sitemap: st.menus.length > 0 && st.menus.every((m) => m.subs.length) && subs.every((s) => s.type),
      sub: subs.length > 0 && pagesDone === subs.length,
      pagesDone, pagesTotal: subs.length,
    };
  }

  // ---------- 불변 갱신 도우미 ----------
  const setMain = (patch) => ctx.set({ main: { ...S().main, ...patch } });
  const setPage = (id, patch) => ctx.set({ pages: { ...S().pages, [id]: { ...pageOf(id), ...patch } } });
  const closeModals = () => { if (S().ui.mainPick) { setUi({ mainPick: false }); return; }   // 메인 디자인 모달 · 페이지 샘플/프로그램 디자인 모달
    setPage(curPageId(), { pickSample: false, pickSkin: false, pickBoard: false }); };
  const setUi = (patch) => ctx.nav({ ui: { ...S().ui, ...patch } });  // 화면 이동만 (저장 표시 없음)
  const mapMenus = (fn) => ctx.set({ menus: S().menus.map(fn) });
  const normDepth = (subs) => subs.map((s, i) => (i === 0 && s.depth ? { ...s, depth: 0 } : s));  // 맨 위 3단은 부모가 없으므로 2단으로
  const mapSubs = (menuId, fn) => mapMenus((m) => (m.id === menuId ? { ...m, subs: normDepth(fn(m.subs)) } : m));
  // 하위메뉴 이동: 2단은 딸린 3단과 함께 묶어서, 3단은 같은 부모 안에서만
  function moveSub(subs, id, d) {
    const i = subs.findIndex((s) => s.id === id);
    if (subs[i].depth) { const j = i + d; return j >= 0 && j < subs.length && subs[j].depth ? move(subs, i, d) : subs; }
    const blocks = subs.reduce((acc, x) => { if (!x.depth || !acc.length) acc.push([x]); else acc[acc.length - 1].push(x); return acc; }, []);
    return move(blocks, blocks.findIndex((b) => b[0].id === id), d).flat();
  }
  const move = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const c = [...arr]; [c[i], c[j]] = [c[j], c[i]]; return c; };

  // ---------- 이미지 선택 카드 (썸네일 + 이름, 오른쪽 위 크게 보기) ----------
  function imgCard({ act, v, on, img, name, sub, paid, zoom, find, cats }) {
    return h("div", { class: "opt-card img" + (on ? " on" : ""), "data-find": (find || name).toLowerCase(), "data-cats": cats || "" },
      h("button", { type: "button", class: "oc-pick", "data-act": act, "data-v": v, "aria-pressed": String(on) },
        h("span", { class: "oc-img" + (img ? "" : " none") }, img ? h("img", { src: img, alt: "", loading: "lazy" }) : icon("file")),
        h("span", { class: "oc-name" }, h("b", {}, name), sub ? h("small", {}, sub) : "", paid ? h("em", { class: "paid" }, "유료") : "", on ? icon("check", "ic oc-check") : "")),
      zoom ? h("span", { role: "button", tabindex: "0", class: "oc-zoom", "data-pv": zoom, "aria-label": name + " 크게 보기", title: "크게 보기" }, icon("search")) : "");
  }
  // 높이가 다른 썸네일을 n개 단에 번갈아 담기 → 왼쪽에서 오른쪽으로 최신순이 읽힘 (자르지 않음)
  // 썸네일은 자르지 않고, 4개씩 한 줄(row)로 묶어 줄마다 구분선 — 줄 높이는 그 줄의 가장 긴 썸네일 기준
  const ROW_N = 9;   // 모달 안 한 줄 개수 (rev.36: 썸네일 작게)
  function rowsOf(cards) {
    const rows = [];
    for (let i = 0; i < cards.length; i += ROW_N) rows.push(h("div", { class: "m-row" }, cards.slice(i, i + ROW_N)));
    return rows;
  }
  const masonryRows = (cards) => { cards.forEach((c, i) => c.setAttribute("data-order", i)); return [...rowsOf(cards), h("div", { class: "m-hidden hide" })]; };
  // 검색·분류 필터 (다시 그리지 않고 카드만 숨김 — 원본의 키워드 검색과 같은 방식)
  const filters = {};
  function applyFilter(gridId) {
    const grid = document.getElementById(gridId); if (!grid) return;
    const f = filters[gridId] || {}, q = (f.q || "").trim().toLowerCase();
    let shown = 0;
    grid.querySelectorAll(".opt-card").forEach((c) => {
      const ok = (!q || c.dataset.find.includes(q)) && (!f.cat || c.dataset.cats.includes("-" + f.cat + "-"));
      c.classList.toggle("hide", !ok); if (ok) shown += 1;
    });
    const inner = grid.querySelector(".masonry-in");
    if (inner) {   // 줄 단위 배치: 보이는 카드만 다시 4개씩 묶음 (원래 순서 유지)
      const all = [...grid.querySelectorAll(".opt-card")].sort((x, y) => x.dataset.order - y.dataset.order);
      const holder = h("div", { class: "m-hidden hide" }, all.filter((c) => c.classList.contains("hide")));
      inner.replaceChildren(...rowsOf(all.filter((c) => !c.classList.contains("hide"))), holder);
    }
    const cnt = document.querySelector(`[data-count="${gridId}"]`); if (cnt) cnt.textContent = `${shown}개`;
  }
  const pickerBar = (gridId, placeholder, total, extra) => h("div", { class: "picker-bar" }, extra || "",
    h("input", { type: "search", class: "pk-search", "data-filter": gridId, placeholder, value: (filters[gridId] || {}).q || "", "aria-label": placeholder }),
    h("span", { class: "pk-count", "data-count": gridId }, `${total}개`));

  // ---------- 공통 조각 ----------
  const panel = (cls, ...kids) => h("section", { class: "panel " + (cls || "") }, ...kids);
  let RO = false;  // 현재 렌더의 읽기 전용 여부
  const epanel = (cls, ...kids) => h("fieldset", { class: "panel " + (cls || ""), disabled: RO }, ...kids);
  const head = (title, aside) => h("div", { class: "panel-head" }, h("b", {}, title), aside ? h("span", {}, aside) : "");
  const fld = (label, control, cls) => h("div", { class: "fld " + (cls || "") }, h("label", {}, label), control);
  const area = (path, value, placeholder, cls) => h("textarea", { "data-f": path, value, placeholder, class: cls || "" });
  function attach(key, files, ro) {
    return h("div", { class: "attach" },
      ro ? "" : h("label", { class: "mini-drop", "data-drop": key }, icon("upload"),
        h("span", {}, "파일을 끌어다 놓거나 ", h("u", {}, "선택"), "하세요"), h("small", {}, "최대 100개 · 파일당 1GB"),
        h("input", { type: "file", multiple: true, hidden: true, "data-pick": key })),
      files.length ? h("ul", { class: "thumbs sm" }, files.map((f, i) => thumb(f, i, !ro, key))) : "");
  }
  function markNote(unit) {
    const m = S().marks[unit];
    if (!m || m.st !== "fix") return "";
    return h("div", { class: "fix-note" }, icon("alert"), h("div", {}, h("b", {}, "담당자 보완 요청"), h("p", {}, m.text)));
  }

  // ---------- ① 메인 ----------
  function viewMain(ro) {
    const m = S().main, rule = svc();
    const textFld = fld("메인 문구 · 디자이너 전달사항",
      area("main.text", m.text, "홈페이지 문구) 홈페이지에 오신 것을 환영합니다.\n디자이너 요청) 따뜻한 색감으로, 사진을 크게 써 주세요."), "grow");
    const files = fld("첨부 파일 (메인 이미지 · 로고 등)", attach("main", m.files, ro));
    if (!rule.pickMain) {  // 주문제작형: 메인 디자인 칸 없이 첨부 → 문구
      return h("div", { class: "step-grid g-main one-col" },
        epanel("editor", markNote("main"), h("div", { class: "ed-grid one design" }, h("div", { class: "ed-col" }, files, textFld))));
    }
    const picking = S().ui.mainPick && !ro && S().screen === "step";
    const preview = mainPreview(ro), modal = picking ? mainModal() : "";
    return h("div", { class: "step-grid g-main one-col" },
      epanel("editor", markNote("main"),
        h("div", { class: "ed-grid one design" }, h("div", { class: "ed-col" }, preview,
          rule.mix ? fld("가져올 다른 디자인과 부분", h("input", { "data-f": "main.mix", value: m.mix, placeholder: "예) 0412-00 디자인의 사진 영역을 아래쪽에 넣어 주세요" })) : "",
          files, textFld))), modal);
  }

  // 고른 메인 디자인 칸 / 메인 디자인 고르기 모달 — 단계별 ① 메인과 [자료 한 번에 보내기]에서 함께 사용
  function mainPreview(ro) {
    const m = S().main, sel = CAT.main.find((d) => d.code === m.design), selIdx = CAT.main.indexOf(sel);
    return sel
      ? h("div", { class: "picked big page main-hero on" },
          h("span", { role: "button", tabindex: "0", class: "pk-thumb wide", "data-pv": `cat:main|${selIdx}`, "aria-label": "선택한 디자인 크게 보기" }, h("img", { src: mainThumb(sel.code), alt: "" }), h("span", { class: "pk-zoom" }, icon("search"))),
          h("div", {}, h("small", { class: "pk-label" }, "선택한 메인 디자인"), h("b", {}, sel.code), h("small", {}, sel.design),
            ro ? "" : h("span", { class: "picked-acts" }, h("button", { type: "button", class: "btn outline sm", "data-act": "mainPick" }, "다른 디자인 고르기"))))
      : h("div", { class: "picked big page none-ok main-hero" },   // 고르기 전: 가장 먼저 할 일로 강조 (빈 썸네일 박스 없음)
          h("div", {}, h("small", { class: "pk-label" }, "메인 디자인 · 필수"), h("b", {}, "메인 디자인을 골라 주세요"),
            h("small", {}, `샘플 ${CAT.main.length}개 중 하나를 고르시면 홈페이지 첫 화면이 그 디자인으로 만들어집니다.`)),
          ro ? "" : h("button", { type: "button", class: "btn primary", "data-act": "mainPick" }, icon("search"), "메인 디자인 고르기"));
  }
  function mainModal() {
    const m = S().main, rule = svc(), sel = CAT.main.find((d) => d.code === m.design);
    return h("div", { class: "modal sample-modal", "data-act": "sampleBackdrop", role: "region", "aria-label": "메인 디자인 고르기" },
      h("div", { class: "modal-box sample-box open main-modal" },
        h("div", { class: "sb-head" }, h("div", {}, h("h3", {}, "메인 디자인 고르기"), h("small", { class: "muted" }, rule.mainHint)),
          h("button", { type: "button", class: "ibtn", "data-act": "sampleClose", "aria-label": "닫기" }, icon("x"))),
        pickerBar("mainGrid", "디자인 코드로 찾기 (예: 0489, GQ-640)", CAT.main.length),
        h("div", { class: "opts img-grid masonry" + (sel ? " has-pick" : ""), id: "mainGrid" }, h("div", { class: "masonry-in" }, masonryRows(CAT.main.map((d, i) => imgCard({
          act: "design", v: d.code, on: m.design === d.code, img: mainThumb(d.code), name: d.code, sub: d.design,
          zoom: `cat:main|${i}`, find: `${d.code} ${d.design}` }))))),
        h("div", { class: "modal-act" },
          h("span", { class: "sm-sel" }, sel ? h("span", {}, "선택: ", h("b", {}, sel.code)) : "하나를 골라 주세요"),
          h("button", { type: "button", class: "btn" + (sel ? " primary" : ""), "data-act": "sampleClose" }, sel ? "선택 완료" : "닫기"))));
  }
  // [자료 한 번에 보내기] 화면의 메인 디자인 칸 (선택형은 필수) — 구조가 바뀔 때만 다시 그림
  let bulkKey = "";
  function renderBulkMain(host) {
    if (!host) return;
    const need = svc().pickMain, st = S();
    host.classList.toggle("hide", !need);
    const key = JSON.stringify([need, st.main.design, st.ui.mainPick, st.screen]);
    if (key === bulkKey) return; bulkKey = key;
    if (!need) { host.replaceChildren(); return; }
    const keep = host.querySelector("#mainGrid") ? host.querySelector("#mainGrid").scrollTop : 0;
    const hadModal = !!host.querySelector(".sample-modal");
    const picking = st.ui.mainPick && st.screen === "bulk";
    host.replaceChildren(mainPreview(false), picking ? mainModal() : "");
    if (picking) { applyFilter("mainGrid"); const g = host.querySelector("#mainGrid"); if (g) g.scrollTop = keep;
      if (!hadModal) host.querySelector(".picker-bar input").focus(); }
    else if (hadModal) { const o = host.querySelector('[data-act="mainPick"]'); if (o) o.focus(); }
  }

  // ---------- ② 메뉴 구성 ----------
  function typeCounts() {
    const c = { D: 0, B: 0, M: 0, L: 0 };
    const subs = allSubs(); subs.forEach((s) => { if (TYPE_CODE[s.type]) c[TYPE_CODE[s.type]] += 1; });
    const total = subs.length, none = total - (c.D + c.B + c.M + c.L);
    return h("div", { class: "type-counts", title: "전체 메뉴 기준" }, h("span", { class: "tc-total" }, "전체 ", h("b", {}, total), "페이지"),
      [["D", "디자인"], ["B", "게시판"], ["M", "프로그램"], ["L", "링크"]].map(([k, t]) => h("span", {}, t + " ", h("b", {}, c[k]))),
      none ? h("span", { class: "tc-none" }, "미선택 ", h("b", {}, none)) : "");
  }
  const grip = () => h("span", { class: "grip", title: "끌어서 순서 바꾸기", "aria-hidden": "true" }, icon("grip"));
  function menuItem(m, i, n, curId, ro) {
    return h("li", { class: "menu-item" + (m.id === curId ? " on" : ""), "data-dnd": "menu", "data-id": m.id },
      ro ? "" : grip(),
      h("button", { type: "button", class: "mi-name", "data-act": "menu", "data-id": m.id }, m.name, h("small", {}, `${m.subs.length}`)),
      ro ? "" : h("span", { class: "mi-acts" },
        h("button", { type: "button", class: "ibtn", "data-act": "menuUp", "data-id": m.id, disabled: i === 0, "aria-label": "위로" }, icon("chev-u")),
        h("button", { type: "button", class: "ibtn", "data-act": "menuDown", "data-id": m.id, disabled: i === n - 1, "aria-label": "아래로" }, icon("chev-d")),
        S().ui.pendingDel === m.id
          ? h("button", { type: "button", class: "chip danger", "data-act": "menuDel", "data-id": m.id }, `하위 ${m.subs.length}개와 삭제`)
          : h("button", { type: "button", class: "ibtn del", "data-act": "menuDel", "data-id": m.id, "aria-label": "삭제" }, icon("x"))));
  }
  function subRow(menuId, s, i, n, ro) {
    const sel = h("select", { "data-f": "sub.type", "data-id": s.id, "data-commit": "1" },
      [["", "페이지 유형"], ...TYPES].map(([v, t]) => h("option", { value: v, selected: s.type === v }, t)));
    return h("li", { class: "sub-row" + (s.depth ? " d1" : "") + (s.type ? "" : " untyped"), "data-dnd": "sub", "data-id": s.id, "data-menu": menuId },
      ro ? h("span") : grip(),
      h("input", { "data-f": "sub.name", "data-id": s.id, "data-commit": "1", value: s.name, "aria-label": "메뉴명" }), sel,
      ro ? "" : h("span", { class: "mi-acts" },
        h("button", { type: "button", class: "chip" + (s.depth ? " on" : ""), "data-act": "subDepth", "data-menu": menuId, "data-id": s.id, disabled: i === 0 && !s.depth,
          title: s.depth ? "위 메뉴 밖으로 빼기" : "바로 위 메뉴의 하위로 넣기" }, s.depth ? "상위로" : "하위로"),
        h("button", { type: "button", class: "ibtn", "data-act": "subUp", "data-menu": menuId, "data-id": s.id, disabled: i === 0, "aria-label": "위로" }, icon("chev-u")),
        h("button", { type: "button", class: "ibtn", "data-act": "subDown", "data-menu": menuId, "data-id": s.id, disabled: i === n - 1, "aria-label": "아래로" }, icon("chev-d")),
        h("button", { type: "button", class: "ibtn del", "data-act": "subDel", "data-menu": menuId, "data-id": s.id, "aria-label": "삭제" }, icon("x"))));
  }
  function viewSitemap(ro) {
    const st = S(), menus = st.menus, cur = menus.find((m) => m.id === st.ui.menu) || menus[0];
    const staff = st.role === "staff";
    const left = panel("",
      head("대메뉴", `${menus.length} / ${MAX_MENU}`),
      // 시작 메뉴가 어디서 왔는지 (구축유형으로 진입 때 정해짐 — 기존: 리뉴얼은 직원이 고객 입력 전에 사이트맵 세팅)
      h("div", { class: "map-origin" + (st.build === "renewal" ? " renewal" : "") }, icon("check-circle"),
        h("span", {}, h("b", {}, st.build === "renewal" ? "리뉴얼" : "신규 제작"), " · ",
          st.build === "renewal" ? "기존 홈페이지 메뉴를 가져와 시작했습니다" : "고르신 프로그램·게시판으로 만든 기본 메뉴입니다")),
      h("ul", { class: "menu-list" }, menus.map((m, i) => menuItem(m, i, menus.length, cur && cur.id, ro))),
      ro ? "" : h("div", { class: "add-row" },
        h("input", { id: "newMenu", placeholder: menus.length >= MAX_MENU ? "대메뉴는 최대 9개입니다" : "새 대메뉴 이름", disabled: menus.length >= MAX_MENU }),
        h("button", { type: "button", class: "btn sm", "data-act": "addMenu", disabled: menus.length >= MAX_MENU }, icon("plus"), "추가")),
      ro || !staff ? "" : h("div", { class: "map-tools" },
        // 직원 도구: 시작 메뉴 다시 불러오기(리뉴얼=기존 sitemapSet.php 리뉴얼 사이트맵 세팅) · 메뉴 초기화(sitemapReset.php) — 둘 다 두 번 눌러 확인
        st.ui.pendingReload
          ? h("button", { type: "button", class: "chip danger", "data-act": "menuReload" }, "지금 메뉴·페이지 자료를 지우고 다시 불러오기")
          : h("button", { type: "button", class: "link sm", "data-act": "menuReload" }, st.build === "renewal" ? "리뉴얼 사이트맵 세팅" : "기본 메뉴 다시 만들기"),
        staff ? (st.ui.pendingReset
          ? h("button", { type: "button", class: "chip danger", "data-act": "menuReset" }, "메뉴·페이지 자료 모두 삭제")
          : h("button", { type: "button", class: "link sm danger-t", "data-act": "menuReset" }, "메뉴 초기화")) : ""));
    const right = cur ? epanel("",
      markNote("sitemap"),
      h("div", { class: "panel-head" }, h("label", { class: "title-edit" },
        h("input", { class: "menu-title", "data-f": "menu.name", "data-id": cur.id, "data-commit": "1", value: cur.name, "aria-label": "대메뉴 이름 (눌러서 수정)" }), icon("pen")), typeCounts()),
      h("ul", { class: "sub-list" }, cur.subs.map((s, i) => subRow(cur.id, s, i, cur.subs.length, ro))),
      ro ? "" : h("div", { class: "add-row" },
        h("input", { id: "newSub", placeholder: "하위메뉴 이름" }),
        h("select", { id: "newSubType" }, [["", "페이지 유형"], ...TYPES].map(([v, t]) => h("option", { value: v }, t))),
        h("button", { type: "button", class: "btn sm", "data-act": "addSub", "data-menu": cur.id }, icon("plus"), "하위메뉴 추가")))
      : panel("", ro ? h("p", { class: "empty-hint" }, "등록된 메뉴가 없습니다.") : h("div", { class: "map-empty" },
          h("b", {}, "메뉴를 어떻게 시작할까요?"),
          h("div", { class: "me-acts" },
            h("button", { type: "button", class: "btn primary", "data-act": "menuDefault" }, st.build === "renewal" ? "기존 홈페이지 메뉴 다시 불러오기" : "기본 메뉴로 시작하기"),
            h("button", { type: "button", class: "btn outline", "data-act": "menuSelf" }, "직접 구성하기")),
          h("small", {}, st.build === "renewal" ? "지금 운영 중인 홈페이지의 메뉴를 그대로 가져옵니다." : "고르신 프로그램·게시판이 들어간 기본 메뉴입니다.")));
    return h("div", { class: "step-grid g-map" }, left, right);
  }

  // ---------- ③ 페이지별 자료 ----------
  // 단위별 처리 상태 (기존 사이트의 검수AI·검수중·보완요청·검수완료 표시와 같은 뜻)
  // 정리 주체 라벨(직원정리)은 표시하지 않음 — 검수 상태만
  const originOf = () => null;
  function reviewOf(key) {
    const st = S(), m = st.marks[key];
    if (m && m.st === "fix") return ["fix", "보완요청"];
    if (m && m.st === "ok") return ["ok", "검수완료"];
    if (st.review === "reviewing") return ["ing", "검수중"];
    return null;
  }
  const unitStatus = (key) => reviewOf(key) || originOf();   // 한 개만 보여 줄 곳(직원 검수줄)용
  const statusTags = (key) => [originOf(), reviewOf(key)].filter(Boolean).map((u) => h("em", { class: "st-tag " + u[0] }, u[1]));
  const statusTag = (key) => { const t = statusTags(key); return t.length ? h("span", { class: "st-tags" }, t) : ""; };
  function tree(curId) {
    const marks = S().marks;
    // 대메뉴는 머리글(아이콘·굵게·하위 개수), 하위메뉴는 그 아래 들여쓰기
    return S().menus.map((m) => h("div", { class: "tree-g" }, h("b", { class: "tree-menu" }, icon("folder"), h("span", {}, m.name), h("small", {}, `${m.subs.length}`)),
      h("ul", {}, m.subs.map((s) => h("li", {}, h("button", { type: "button", class: "tree-item" + (s.id === curId ? " on" : "") + (s.depth ? " d1" : ""), "data-act": "page", "data-id": s.id },
        h("i", { class: "dot " + (marks[s.id] && marks[s.id].st === "fix" ? "fix" : pageDone(s) ? "ok" : "") }), h("span", { class: "ti-name" }, s.name), statusTag(s.id), h("small", {}, TYPE_SHORT[s.type])))))));
  }
  // 페이지 이름과 가장 가까운 샘플 분류 (예: 인사말 → 인사말)
  function guessCat(name) {
    const n = name.replace(/\s/g, "");
    const c = CAT.pageCats.find((x) => x.name.replace(/\s/g, "") === n) || CAT.pageCats.find((x) => n.includes(x.name.replace(/\s/g, "")) || x.name.replace(/\s/g, "").includes(n));
    return c ? c.code : "";
  }
  // 고른 샘플 결과 — 오른쪽 칸 맨 위 (메인 디자인과 같은 방식)
  function sampleResult(p, ro, browsing) {
    if (!svc().samples) return "";   // 주문제작형: 페이지 디자인 칸 없음
    const sel = CAT.pageSamples.find((x) => x.code === p.sample), selIdx = CAT.pageSamples.indexOf(sel);
    if (sel) return h("div", { class: "picked big page main-hero content-hero on" },
      h("span", { role: "button", tabindex: "0", class: "pk-thumb wide", "data-pv": `cat:page|${selIdx}`, "aria-label": "선택한 샘플 크게 보기" }, h("img", { src: pageThumb(sel.code), alt: "" }), h("span", { class: "pk-zoom" }, icon("search"))),
      h("div", {}, h("small", { class: "pk-label" }, "선택한 페이지 샘플"), h("b", {}, sel.code),
        h("small", {}, "이 샘플을 참고해 제작합니다."),
        ro ? "" : h("span", { class: "picked-acts" },
          h("button", { type: "button", class: "text-link", "data-act": "samplePick" }, "샘플 변경"),
          h("button", { type: "button", class: "text-link muted-t", "data-act": "sampleClear" }, "선택 해제하고 디자이너에게 맡기기"))));
    return designRow("메인 디자인에 맞춰 디자이너가 제작합니다", ro ? "" : h("button", { type: "button", class: "text-link", "data-act": "samplePick" }, "샘플 직접 고르기"));
  }
  // 샘플 목록 — 고르는 동안만 왼쪽 칸에 나열
  function sampleList(s, p) {
    const gridId = "pageGrid";
    if (!filters[gridId] || filters[gridId].page !== s.id) filters[gridId] = { q: "", cat: guessCat(s.name), page: s.id };
    const cat = filters[gridId].cat;
    const catSel = h("select", { class: "pk-cat", "data-filter-cat": gridId, "aria-label": "샘플 분류" },
      h("option", { value: "" }, "분류 전체"),
      CAT.pageCats.map((c) => h("option", { value: c.code, selected: c.code === cat }, (c.parent ? "　└ " : "") + c.name)));
    return h("div", { class: "modal sample-modal", "data-act": "sampleBackdrop", role: "region", "aria-label": "페이지 샘플 고르기" },
      h("div", { class: "modal-box sample-box open" },
        h("div", { class: "sb-head" }, h("div", {}, h("h3", {}, "페이지 샘플 고르기"), h("small", { class: "muted" }, `${crumbOf(s)} › ${s.name}`)),
          h("button", { type: "button", class: "ibtn", "data-act": "sampleClose", "aria-label": "닫기" }, icon("x"))),
        pickerBar(gridId, "샘플 코드", CAT.pageSamples.length, catSel),
        // 메인 디자인과 같은 방식: 자르지 않고 전체 비율, 줄(row)마다 구분
        h("div", { class: "opts img-grid masonry" + (p.sample ? " has-pick" : ""), id: gridId }, h("div", { class: "masonry-in" }, masonryRows(CAT.pageSamples.map((x, i) => imgCard({
          act: "sample", v: x.code, on: p.sample === x.code, img: pageThumb(x.code), name: x.code, zoom: `cat:page|${i}`,
          find: x.code, cats: "-" + x.cats.join("-") + "-" }))))),
        h("div", { class: "modal-act" },
          h("span", { class: "sm-sel" }, p.sample ? h("span", {}, "선택: ", h("b", {}, p.sample)) : "고르지 않으면 디자이너가 제작합니다"),
          h("button", { type: "button", class: "btn" + (p.sample ? " primary" : ""), "data-act": "sampleClose" }, p.sample ? "선택 완료" : "닫기"))));
  }
  // 페이지 유형 — 페이지 이름 옆 라벨 + 편집 아이콘, 누르면 아래에 바꿀 유형
  function typeChip(s, ro) {
    const cur = TYPES.find(([v]) => v === s.type);
    return [h("span", { class: "type-chip" + (cur ? "" : " need") }, cur ? cur[1] : "유형 선택 필요"),
      ro || !cur ? "" : h("button", { type: "button", class: "type-edit", "data-act": "typeEdit", "aria-label": "페이지 유형 변경", title: "페이지 유형 변경" }, icon("pen"))];
  }
  function typeLine(s, ro) {
    const open = !ro && (!s.type || S().ui.typeEdit === s.id);
    const cur = TYPES.find(([v]) => v === s.type);
    if (!open) return "";
    return h("div", { class: "type-line open" },
      h("span", { class: "tl-opts" }, h("small", {}, cur ? "바꿀 유형" : "페이지 유형"),
        TYPES.filter(([v]) => v !== s.type).map(([v, t]) => h("button", { type: "button", class: "tl-opt", "data-act": "ptype", "data-v": v }, t)),
        cur ? h("button", { type: "button", class: "text-link muted-t", "data-act": "typeEditClose" }, "취소") : ""));
  }
  // 프로그램 화면 디자인: 기본 디자인이 선택된 상태로 표시, 바꿀 때만 모달
  // 한 줄 카드: 왼쪽 안내 · 오른쪽 글자 링크 (썸네일 없이)
  const designRow = (text, ...acts) => h("div", { class: "picked big page none-ok main-hero content-hero one-row" },
    h("div", {}, h("b", {}, text), h("span", { class: "picked-acts" }, ...acts)));
  // 프로그램 화면 디자인: 기본은 디자이너가 알아서 고름, 원하면 직접 고르기
  function skinResult(mod, p, ro) {
    const k = mod.skins.find((x) => x.dir === p.pskin) || mod.skins[0];
    if (p.pskinPicked) return designRow(`선택한 화면 디자인: ${k.name || k.dir}`, ro ? "" : h("button", { type: "button", class: "text-link", "data-act": "skinPick" }, "변경"),
      ro ? "" : h("button", { type: "button", class: "text-link muted-t", "data-act": "pskinClear" }, "해제하고 디자이너에게 맡기기"));
    return designRow("화면 디자인은 디자이너가 알아서 고릅니다",
      ro || mod.skins.length < 2 ? "" : h("button", { type: "button", class: "text-link", "data-act": "skinPick" }, "디자인 직접 고르기"));
  }
  function skinModal(mod, p) {
    return h("div", { class: "modal sample-modal", "data-act": "sampleBackdrop", role: "region", "aria-label": "프로그램 화면 디자인 고르기" },
      h("div", { class: "modal-box sample-box open fit" },
        h("div", { class: "sb-head" }, h("div", {}, h("h3", {}, "프로그램 화면 디자인 고르기"), h("small", { class: "muted" }, mod.name)),
          h("button", { type: "button", class: "ibtn", "data-act": "sampleClose", "aria-label": "닫기" }, icon("x"))),
        h("div", { class: "opts img-grid tall has-pick" }, mod.skins.map((k, i) => imgCard({
          act: "pskin", v: k.dir, on: (p.pskin || mod.skins[0].dir) === k.dir, img: k.thumb ? modThumb(mod.dir, k.dir) : "", name: k.name || k.dir, zoom: k.thumb ? `cat:mod:${mod.dir}|${i}` : "" }))),
        h("div", { class: "modal-act" }, h("span", { class: "sm-sel" }, "선택: ", h("b", {}, ((k) => k.name || k.dir)(mod.skins.find((k) => k.dir === p.pskin) || mod.skins[0]))),
          h("button", { type: "button", class: "btn primary", "data-act": "sampleClose" }, "선택 완료"))));
  }
  function typeDetail(s, p, ro) {
    if (s.type === "board") {   // 프로그램과 같이: 기본 스킨이 선택된 상태로 표시, 바꿀 때만 모달
      const i = Math.max(0, CAT.board.findIndex((x) => x.dir === p.skin)), b = CAT.board[i], changed = !!p.skin && i > 0;
      // 게시판 디자인도 기본은 디자이너가 알아서, 원하면 직접 고르기 (썸네일 없이 한 줄)
      const card = p.skin
        ? designRow(`선택한 게시판 디자인: ${b.name || b.dir}`, ro ? "" : h("button", { type: "button", class: "text-link", "data-act": "boardPick" }, "변경"),
            ro ? "" : h("button", { type: "button", class: "text-link muted-t", "data-act": "skinClear" }, "해제하고 디자이너에게 맡기기"))
        : designRow("게시판 디자인은 디자이너가 알아서 고릅니다", ro ? "" : h("button", { type: "button", class: "text-link", "data-act": "boardPick" }, "디자인 직접 고르기"));
      const modal = p.pickBoard && !ro ? h("div", { class: "modal sample-modal", "data-act": "sampleBackdrop", role: "region", "aria-label": "게시판 디자인 고르기" },
        h("div", { class: "modal-box sample-box open fit" },
          h("div", { class: "sb-head" }, h("div", {}, h("h3", {}, "게시판 디자인 고르기"), h("small", { class: "muted" }, s.name)),
            h("button", { type: "button", class: "ibtn", "data-act": "sampleClose", "aria-label": "닫기" }, icon("x"))),
          h("div", { class: "opts img-grid tall has-pick" }, CAT.board.map((x, j) => imgCard({
            act: "skin", v: x.dir, on: b.dir === x.dir, img: boardThumb(x.dir), name: x.name || x.dir, zoom: `cat:board|${j}` }))),
          h("div", { class: "modal-act" }, h("span", { class: "sm-sel" }, "선택: ", h("b", {}, b.name || b.dir)),
            h("button", { type: "button", class: "btn primary", "data-act": "sampleClose" }, "선택 완료")))) : "";
      return [card, modal];
    }
    if (s.type === "module") {
      const mod = findModule(p.program);
      // 한 줄: 왼쪽 프로그램 고르기 · 오른쪽 선택 결과(프로그램 + 화면 디자인)
      // [프로그램 선택]에서 고른 프로그램을 먼저, 나머지는 아래 (다른 프로그램을 고르면 선택 목록에 자동 추가)
      const chosen = S().programs || [], chip = (m) => h("button", { type: "button", class: "chip lg" + (p.program === m.dir ? " on" : ""), "data-act": "program", "data-v": m.dir, "aria-pressed": String(p.program === m.dir) },
        p.program === m.dir ? icon("check") : "", m.name, m.paid ? h("em", { class: "paid" }, "유료") : "");
      const mine = CAT.modules.filter((m) => chosen.includes(m.dir)), rest = CAT.modules.filter((m) => !chosen.includes(m.dir));
      const pick = fld("프로그램", h("div", { class: "prog-groups" },
        h("small", { class: "pg-label" }, "교회에서 선택한 프로그램"), h("div", { class: "chips" }, mine.map(chip)),
        // 다른 프로그램은 접어 두고 [보기]를 눌렀을 때만 (지금 고른 게 다른 프로그램이면 펼친 채로)
        !rest.length ? "" : S().ui.moreProg || rest.some((m) => m.dir === p.program)
          ? [h("button", { type: "button", class: "pg-toggle", "data-act": "moreProg", "aria-expanded": "true" }, "다른 프로그램 접기", icon("chev-u")),
             h("div", { class: "chips muted-chips" }, rest.map(chip))]
          : h("button", { type: "button", class: "pg-toggle", "data-act": "moreProg", "aria-expanded": "false" }, `다른 프로그램 보기 (${rest.length})`, icon("chev-d"))));
      // 선택한 프로그램: 맨 위 한 줄 — 왼쪽 "✓ 연혁 · 화면 디자인 안내", 오른쪽 글자 링크
      const skinTxt = !mod ? "" : !mod.skins.length ? "화면 디자인을 따로 고르지 않습니다"
        : p.pskinPicked ? `선택한 화면 디자인: ${((k) => k.name || k.dir)(mod.skins.find((k) => k.dir === p.pskin) || mod.skins[0])}` : "화면 디자인은 디자이너가 알아서 고릅니다";
      const acts = !mod || ro || mod.skins.length < 2 ? [] : p.pskinPicked
        ? [h("button", { type: "button", class: "text-link", "data-act": "skinPick" }, "변경"), h("button", { type: "button", class: "text-link muted-t", "data-act": "pskinClear" }, "해제하고 디자이너에게 맡기기")]
        : [h("button", { type: "button", class: "text-link", "data-act": "skinPick" }, "디자인 직접 고르기")];
      const sel = mod
        ? h("div", { class: "picked big page none-ok main-hero content-hero one-row prog-line" },
            h("div", {}, h("span", { class: "pl-main" }, icon("check-circle"), h("b", {}, mod.name), mod.paid ? h("em", { class: "paid" }, "유료 · 별도 비용") : "",
              h("span", { class: "pl-sep" }, "·"), h("span", { class: "pl-skin" }, skinTxt)),
              h("span", { class: "picked-acts" }, ...acts)))
        : h("div", { class: "picked big page none main-hero content-hero one-row prog-line" }, h("div", {}, h("span", { class: "pl-main" }, icon("alert"), h("b", {}, "이 페이지에 넣을 프로그램을 골라 주세요"))));
      return [h("div", { class: "prog-row one-col" }, sel, pick), mod && mod.skins.length && p.pickSkin && !ro ? skinModal(mod, p) : ""];
    }
    if (s.type === "link") return [
      fld("링크 주소", h("input", { "data-f": "page.link", value: p.link, placeholder: "https://" })),
      fld("열기 방식", h("div", { class: "seg sm" }, [["_self", "현재창"], ["_blank", "새창"]].map(([v, t]) => h("button", { type: "button", class: p.target === v ? "on" : "", "data-act": "target", "data-v": v }, t))))];
    return [h("p", { class: "empty-hint" }, "페이지 유형을 먼저 골라 주세요.")];
  }
  function viewSub(ro) {
    const st = S(), subs = allSubs();
    if (!subs.length) return h("div", { class: "step-grid" }, panel("", h("p", { class: "empty-hint" }, "메뉴 구성에서 하위메뉴를 먼저 등록해 주세요.")));
    const s = subs.find((x) => x.id === st.ui.page) || subs[0], p = pageOf(s.id), pr = progress();
    const isDesign = s.type === "design";
    const browsing = isDesign && svc().samples && p.pickSample && !ro;   // 샘플 고르는 중에만 왼쪽에 목록
    const body = isDesign
      ? h("div", { class: "ed-grid one design" },
          h("div", { class: "ed-col" }, sampleResult(p, ro, browsing),
            fld("첨부 파일 (사진 · 내용 · 문서)", attach("page:" + s.id, p.files, ro)),
            fld("페이지 내용", area("page.content", p.content, "이 페이지에 들어갈 글을 적어 주세요."), "grow"),
            fld("디자이너에게 요청할 사항 (비고)", area("page.note", p.note, "예) 사진은 크게 보여 주세요."), "note")),
          browsing ? sampleList(s, p) : "")
      : h("div", { class: "ed-grid one" }, h("div", { class: "ed-col" }, ...typeDetail(s, p, ro)));
    const editor = epanel("editor",
      h("div", { class: "ed-head" }, h("div", { class: "ed-title" }, h("span", { class: "crumb" }, crumbOf(s), " › "), h("b", {}, s.name), ...typeChip(s, ro)), typeLine(s, ro)),
      markNote(s.id), body);
    return h("div", { class: "step-grid g-sub" },
      panel("tree-panel", head("페이지", `${pr.pagesDone} / ${pr.pagesTotal} 완료`),
        h("div", { class: "legend" }, h("span", {}, h("i", { class: "dot ok" }), "입력 완료"), h("span", {}, h("i", { class: "dot" }), "미입력"), h("span", {}, h("i", { class: "dot fix" }), "보완 요청")),
        h("div", { class: "tree" }, tree(s.id))), editor);
  }

  // ---------- 렌더 (구조가 바뀔 때만 다시 그려 입력 포커스 유지) ----------
  let lastKey = "";
  function structureKey(ro) {
    const st = S(), p = pageOf(curPageId());
    return JSON.stringify([st.step, ro, st.role, st.svc, st.review, st.bulkStatus, st.mode, st.programs, st.ui, st.menus, st.marks, st.main.design, st.main.files.map((f) => f.id),
      { ...p, content: "", note: "", link: "", files: p.files.map((f) => f.id) }]);
  }
  function render(ro) {
    const body = document.getElementById("stepBody");
    const key = structureKey(ro);
    if (key !== lastKey) {
      lastKey = key;
      RO = ro;
      const keep = {}; body.querySelectorAll("[id]").forEach((el) => { if (el.scrollTop) keep[el.id] = el.scrollTop; });
      const pageY = window.scrollY;   // 페이지 스크롤 화면(메인 디자인)에서 다시 그려도 위치 유지
      const hadModal = !!body.querySelector(".sample-modal");
      body.replaceChildren({ main: viewMain, sitemap: viewSitemap, sub: viewSub }[S().step](ro));
      Object.keys(filters).forEach(applyFilter);
      Object.entries(keep).forEach(([id, top]) => { const el = document.getElementById(id); if (el) el.scrollTop = top; });
      if (pageY) window.scrollTo(0, pageY);
      // 모달이 열리면 검색칸(없으면 닫기)으로, 닫히면 연 버튼으로 키보드 포커스 이동
      const modal = body.querySelector(".sample-modal");
      if (modal && !hadModal) (modal.querySelector(".picker-bar input") || modal.querySelector("[data-act=sampleClose]")).focus();
      if (!modal && hadModal) { const opener = body.querySelector('[data-act="mainPick"],[data-act="samplePick"],[data-act="skinPick"]'); if (opener) opener.focus(); }
    } else syncStatus();
  }
  function syncStatus() {  // 글자 입력 시에는 상태 점·개수만 갱신
    document.querySelectorAll("#stepBody .tree-item").forEach((b) => {
      const s = findSub(Number(b.dataset.id));
      const dot = b.querySelector(".dot");
      if (s && dot && !dot.classList.contains("fix")) dot.classList.toggle("ok", pageDone(s));
    });
    const pr = progress(), cnt = document.querySelector("#stepBody .tree-panel .panel-head span");
    if (cnt) cnt.textContent = `${pr.pagesDone} / ${pr.pagesTotal} 완료`;
  }

  // ---------- 이벤트 ----------
  const ACTIONS = {
    design: (v) => setMain({ design: S().main.design === v ? "" : v }),
    menu: (v, d) => setUi({ menu: Number(d.id), pendingDel: null }),
    menuUp: (v, d) => { const i = S().menus.findIndex((m) => m.id === Number(d.id)); ctx.set({ menus: move(S().menus, i, -1) }); },
    menuDown: (v, d) => { const i = S().menus.findIndex((m) => m.id === Number(d.id)); ctx.set({ menus: move(S().menus, i, 1) }); },
    menuDel: (v, d) => { const id = Number(d.id), target = S().menus.find((m) => m.id === id);
      if (target && target.subs.length && S().ui.pendingDel !== id) return setUi({ pendingDel: id }); // 하위메뉴가 있으면 한 번 더 확인
      const rest = S().menus.filter((m) => m.id !== id);
      ctx.set({ menus: rest, ui: { ...S().ui, pendingDel: null, menu: rest[0] ? rest[0].id : null } }); ctx.toast("대메뉴를 삭제했습니다."); },
    addMenu: () => { const inp = document.getElementById("newMenu"); const name = inp.value.trim();
      if (!name || S().menus.length >= MAX_MENU) return;
      const m = { id: nid(), name, subs: [] }; ctx.set({ menus: [...S().menus, m], ui: { ...S().ui, menu: m.id } }); },
    addSub: (v, d) => { const name = document.getElementById("newSub").value.trim(); const type = document.getElementById("newSubType").value;
      if (!name) return; mapSubs(Number(d.menu), (subs) => [...subs, sub(name, type)]);
      const again = document.getElementById("newSub"); if (again) again.focus(); },
    subUp: (v, d) => mapSubs(Number(d.menu), (subs) => moveSub(subs, Number(d.id), -1)),
    subDown: (v, d) => mapSubs(Number(d.menu), (subs) => moveSub(subs, Number(d.id), 1)),
    subDel: (v, d) => mapSubs(Number(d.menu), (subs) => subs.filter((s) => s.id !== Number(d.id))),
    subDepth: (v, d) => mapSubs(Number(d.menu), (subs) => subs.map((s) => (s.id === Number(d.id) ? { ...s, depth: s.depth ? 0 : 1 } : s))),
    menuSelf: () => { const el = document.getElementById("newMenu"); if (el) el.focus(); },
    menuDefault: () => { ctx.set(menusPatch()); ctx.toast(S().build === "renewal" ? "기존 홈페이지 메뉴를 불러왔습니다." : "기본 메뉴를 불러왔습니다."); },
    menuReload: () => { if (!S().ui.pendingReload) return setUi({ pendingReload: true, pendingReset: false });
      const pt = menusPatch(); ctx.set({ ...pt, ui: { ...pt.ui, pendingReload: false } });
      ctx.toast(S().build === "renewal" ? "기존 홈페이지 메뉴를 다시 가져왔습니다." : "기본 메뉴를 다시 만들었습니다."); },
    menuReset: () => { if (!S().ui.pendingReset) return setUi({ pendingReset: true, pendingReload: false });
      ctx.set({ menus: [], pages: {}, ui: { ...S().ui, pendingReset: false, menu: null, page: null } }); ctx.toast("메뉴를 초기화했습니다."); },
    page: (v, d) => setUi({ page: Number(d.id) }),
    ptype: (v) => { const s = findSub(curPageId()); if (!s) return;
      mapSubs(s.menu.id, (subs) => subs.map((x) => (x.id === s.id ? { ...x, type: v } : x)));
      if (S().ui.typeEdit) setUi({ typeEdit: null }); },
    typeEdit: () => setUi({ typeEdit: curPageId() }),
    typeEditClose: () => setUi({ typeEdit: null }),
    sample: (v) => setPage(curPageId(), { sample: pageOf(curPageId()).sample === v ? "" : v }),   // 다시 누르면 해제 · 목록은 열린 채 (선택 완료로 닫기)
    sampleBackdrop: () => closeModals(),
    sampleClose: () => closeModals(),
    mainPick: () => setUi({ mainPick: true }),
    samplePick: () => setPage(curPageId(), { pickSample: true }),
    sampleClear: () => setPage(curPageId(), { sample: "", pickSample: false }),
    skin: (v) => setPage(curPageId(), { skin: v }),   // 게시판 디자인은 항상 하나가 선택된 상태
    program: (v) => { const m = findModule(v); setPage(curPageId(), { program: v, pskin: m && m.skins[0] ? m.skins[0].dir : "", pskinPicked: false }); },
    pskin: (v) => setPage(curPageId(), { pskin: v, pskinPicked: true }),
    moreProg: () => setUi({ moreProg: !S().ui.moreProg }),
    pskinClear: () => { const m = findModule(pageOf(curPageId()).program); setPage(curPageId(), { pskin: m && m.skins[0] ? m.skins[0].dir : "", pskinPicked: false }); },
    skinClear: () => setPage(curPageId(), { skin: "" }),   // 프로그램 디자인은 항상 하나가 선택된 상태
    skinPick: () => setPage(curPageId(), { pickSkin: true }),
    boardPick: () => setPage(curPageId(), { pickBoard: true }),
    target: (v) => setPage(curPageId(), { target: v }),
  };
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || S().preview != null || !document.querySelector(".sample-modal")) return;
    closeModals();
  });
  function onClick(e) {
    const el = e.target.closest("#stepBody [data-act], #bulkMain [data-act]");
    if (!el || el.disabled) return false;
    if (el.dataset.act === "sampleBackdrop" && e.target !== el) return true;   // 모달 안쪽 빈 곳 클릭은 무시
    const fn = ACTIONS[el.dataset.act];
    if (fn) fn(el.dataset.v, el.dataset);
    return !!fn;
  }
  function writeField(el) {
    const f = el.dataset.f, v = el.value, id = Number(el.dataset.id), pid = curPageId();
    if (f === "main.mix" || f === "main.text") return setMain({ [f.slice(5)]: v });
    if (f === "page.content" || f === "page.note" || f === "page.link") return setPage(pid, { [f.slice(5)]: v });
    if (f === "menu.name") return v.trim() && mapMenus((m) => (m.id === id ? { ...m, name: v.trim() } : m));
    if (f === "sub.name" || f === "sub.type") {
      const key = f === "sub.name" ? "name" : "type";
      if (key === "name" && !v.trim()) return;
      return mapMenus((m) => ({ ...m, subs: m.subs.map((s) => (s.id === id ? { ...s, [key]: key === "name" ? v.trim() : v } : s)) }));
    }
  }
  const body = document.getElementById("stepBody");
  [body, document.getElementById("bulkMain")].filter(Boolean).forEach((el) => el.addEventListener("input", (e) => {
    const flt = e.target.dataset.filter;
    if (flt && el.id === "bulkMain") { filters[flt] = { ...(filters[flt] || {}), q: e.target.value }; applyFilter(flt); } }));
  body.addEventListener("input", (e) => {
    const flt = e.target.dataset.filter;
    if (flt) { filters[flt] = { ...(filters[flt] || {}), q: e.target.value }; applyFilter(flt); return; }
    const el = e.target.closest("[data-f]"); if (el && !el.dataset.commit) writeField(el); });
  body.addEventListener("change", (e) => {
    const g = e.target.dataset.filterCat; if (!g) return;
    filters[g] = { ...(filters[g] || {}), cat: e.target.value }; applyFilter(g); });
  body.addEventListener("change", (e) => { const el = e.target.closest("[data-f]"); if (el && el.dataset.commit) writeField(el); });
  // ---------- 끌어서 순서 바꾸기 (대메뉴 · 하위메뉴) — 손잡이를 잡았을 때만 끌림 ----------
  let drag = null;   // { kind, id, menu }
  const clearMarks = () => body.querySelectorAll(".drop-before,.drop-after,.dragging").forEach((el) => el.classList.remove("drop-before", "drop-after", "dragging"));
  body.addEventListener("mousedown", (e) => {
    const g = e.target.closest(".grip"); if (!g) return;
    const li = g.closest("[data-dnd]"); if (li) li.draggable = true;
  });
  body.addEventListener("dragstart", (e) => {
    const li = e.target.closest && e.target.closest("[data-dnd]"); if (!li || !li.draggable) return;
    drag = { kind: li.dataset.dnd, id: Number(li.dataset.id), menu: Number(li.dataset.menu) };
    e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(drag.id));
    requestAnimationFrame(() => li.classList.add("dragging"));
  });
  const dropTarget = (e) => {
    if (!drag) return null;
    const li = e.target.closest && e.target.closest(`[data-dnd="${drag.kind}"]`);
    if (!li || Number(li.dataset.id) === drag.id) return null;
    const r = li.getBoundingClientRect();
    return { li, id: Number(li.dataset.id), after: e.clientY > r.top + r.height / 2 };
  };
  body.addEventListener("dragover", (e) => {
    const t = dropTarget(e); if (!t) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    body.querySelectorAll(".drop-before,.drop-after").forEach((el) => el.classList.remove("drop-before", "drop-after"));
    t.li.classList.add(t.after ? "drop-after" : "drop-before");
  });
  body.addEventListener("drop", (e) => {
    const t = dropTarget(e); if (!t) return;
    e.preventDefault(); clearMarks();
    if (drag.kind === "menu") ctx.set({ menus: reorderMenus(S().menus, drag.id, t.id, t.after) });
    else mapSubs(drag.menu, (subs) => reorderSubs(subs, drag.id, t.id, t.after));
    drag = null;
  });
  body.addEventListener("dragend", (e) => {
    clearMarks(); drag = null;
    const li = e.target.closest && e.target.closest("[data-dnd]"); if (li) li.draggable = false;
  });
  function reorderMenus(menus, id, targetId, after) {
    const moving = menus.find((m) => m.id === id), rest = menus.filter((m) => m.id !== id);
    const at = rest.findIndex((m) => m.id === targetId) + (after ? 1 : 0);
    return [...rest.slice(0, at), moving, ...rest.slice(at)];
  }
  // 2단은 딸린 3단과 함께 옮기고, 2단을 다른 2단 '아래'에 놓으면 그 묶음 뒤로 들어감
  function reorderSubs(subs, id, targetId, after) {
    const i = subs.findIndex((s) => s.id === id);
    let end = i + 1;
    if (!subs[i].depth) while (end < subs.length && subs[end].depth) end += 1;
    const block = subs.slice(i, end), rest = [...subs.slice(0, i), ...subs.slice(end)];
    let at = rest.findIndex((s) => s.id === targetId);
    if (at < 0) return subs;   // 자기 묶음 안에 놓은 경우
    if (after) at += 1;
    if (!block[0].depth) while (at < rest.length && rest[at].depth) at += 1;   // 2단 묶음은 다른 묶음 사이에만
    return [...rest.slice(0, at), ...block, ...rest.slice(at)];
  }

  body.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    if (e.target.id === "newMenu") ACTIONS.addMenu();
    else if (e.target.id === "newSub") { const btn = body.querySelector('[data-act="addSub"]'); if (btn) ACTIONS.addSub(null, btn.dataset); }
  });

  // 직원 검수 표시: 단위 = "main" | "sitemap" | 페이지 id
  // AI 정리: 프로그램 페이지의 프로그램을 페이지 이름으로 골라 두고, 화면 디자인은 기본(첫 번째)으로 — 이미 고른 곳은 그대로
  const AI_PROGRAM = [["생방송", "live"], ["방송", "vod"], ["설교", "vod"], ["영상", "vod"], ["섬기는", "people"], ["교역자", "people"], ["연혁", "history"],
    ["오시는", "map"], ["약도", "map"], ["찾아오", "map"], ["예배신청", "worship"], ["일정", "schedule"], ["행사", "schedule"], ["달력", "schedule"],
    ["사역", "business"], ["식단", "carte"], ["블로그", "blog"], ["방명록", "visitor"], ["웹진", "webzine"], ["FAQ", "faq"], ["자주", "faq"],
    ["추천", "linkSite"], ["성경", "mcCheyne"], ["예약", "mediReservation"], ["입학", "kidAdmission"], ["회원", "membership"]];
  function aiPages() {
    const st = S(), pages = { ...st.pages };
    allSubs().filter((x) => x.type === "module").forEach((x) => {
      const p = pageOf(x.id); if (p.program) return;
      const hit = AI_PROGRAM.find(([k]) => x.name.replace(/\s/g, "").includes(k)), mod = hit && findModule(hit[1]);
      if (mod) pages[x.id] = { ...p, program: mod.dir, pskin: mod.skins[0] ? mod.skins[0].dir : "" };
    });
    return pages;
  }
  // 지금 있는 단위의 검수 표시만 (삭제된 페이지의 표시는 셈에서 제외)
  const liveMarks = () => { const st = S(), ids = new Set(allSubs().map((x) => String(x.id)));
    return Object.fromEntries(Object.entries(st.marks).filter(([k]) => k === "main" || k === "sitemap" || ids.has(String(k)))); };
  const unitKey = () => (S().step === "sub" ? curPageId() : S().step);
  const unitName = () => { if (S().step !== "sub") return S().step === "main" ? "메인" : "메뉴 구성";
    const s = findSub(curPageId()); return s ? `${crumbOf(s)} › ${s.name}` : "페이지"; };
  // 다음 미입력 페이지 (현재 페이지 다음부터 한 바퀴)
  function nextTodo() {
    const subs = allSubs(), at = subs.findIndex((x) => x.id === curPageId());
    const order = [...subs.slice(at + 1), ...subs.slice(0, at + 1)];
    const t = order.find((x) => !pageDone(x));
    if (t) setUi({ page: t.id });
    return !!t;
  }

  return { initialState, menusPatch, selectionPatch, pageOf, progress, render, aiPages, renderBulkMain, unitStatus, statusTags, onClick, liveMarks, menusEdited, unitKey, unitName, nextTodo, catalogList, PAGE_DEFAULT };
};
