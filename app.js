// 자료수집 진입 개편 시안 작업본(layout_v0.2) — 통으로 보내기 제출·대기·강제중단·검증공개 흐름 (더미, 서버 연동 없음)
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === false || v == null) return;
      if (k === "class") el.className = v;
      else if (k.startsWith("data-") || k.startsWith("aria-") || k === "role" || k === "tabindex") el.setAttribute(k, v);
      else el[k] = v;
    });
    kids.flat().forEach((k) => el.append(k instanceof Node ? k : document.createTextNode(String(k))));
    return el;
  }

  // SVG 아이콘 (스프라이트 참조) — 아이콘은 모두 SVG, 이미지가 꼭 필요할 때만 나노바나나
  const SVG_NS = "http://www.w3.org/2000/svg";
  function icon(name, cls = "ic") {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", cls);
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", "#i-" + name);
    svg.append(use);
    return svg;
  }

  // ---------- 영업일 계산 (설정값: 실제 구현 시 서버 설정/공휴일 테이블로) ----------
  const CUTOFF_HOUR = 18;              // 18시 이후 접수는 다음 영업일 접수로 간주
  const HOLIDAYS = ["2026-12-25", "2027-01-01"]; // 예시
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const isBizDay = (d) => d.getDay() !== 0 && d.getDay() !== 6 && !HOLIDAYS.includes(ymd(d));
  const nextBizDay = (d) => { const n = new Date(d); do { n.setDate(n.getDate() + 1); } while (!isBizDay(n)); return n; };
  function dueDate(submit) {
    let base = new Date(submit);
    if (!isBizDay(base) || base.getHours() >= CUTOFF_HOUR) base = nextBizDay(base);
    const due = nextBizDay(base);                 // 영업일 기준 1일
    due.setHours(CUTOFF_HOUR, 0, 0, 0);
    return due;
  }
  const fmt = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일(${"일월화수목금토"[d.getDay()]}) ${d.getHours()}시`;
  const fmtTime = (d) => `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  // ---------- 상태 ----------
  // bulkStatus: draft → processing(접수 · 직원 정리 대기) → aiDone(변환 결과 반영 · 직원 검증) → published(정리된 결과 공개)
  //   직원: 기존 XML 다운로드로 고객 자료를 한 번에 받고 → LLM으로 변환 → 기존 XML 업로드로 반영 (AI 자동 정리 없음)
  const LOCKED = ["processing", "aiDone"];
  // 필수정보 — 기존 essential.html · essential_2026.inc.html 의 항목·입력칸과 동일 (교회 고객 기준)
  //   k: 저장 키(기존 컬럼명), t: text|password|tel|email|file|pick:보기1|보기2, show: 보일 조건, opt: 선택 입력
  const has = (v) => v.domainHas !== "대행";
  const ESSENTIAL = [
    { key: "domain", title: "도메인", fields: [
      { k: "domainHas", l: "도메인 보유 여부", t: "pick:보유|대행", labels: ["도메인을 보유하고 있습니다", "도메인 취득 대행을 요청합니다"], wide: 1 },
      { k: "domainName", l: "보유도메인", t: "text", ph: "예) example.org", help: "기본도메인은 영문 도메인으로 사용하셔야 합니다.", show: has, wide: 1 },
      { k: "domainConn", l: "도메인 연결", t: "pick:연결요청|직접연결", show: has, wide: 1,
        help: (v) => (v.domainConn === "직접연결" ? "직접 연결하실 경우 네임서버를 안내에 따라 변경해 주세요." : "") },
      { k: "domainAgency", l: "도메인 취득기관", t: "text", ph: "예) 가비아", show: has },
      { k: "domainID", l: "취득기관 아이디", t: "text", show: has },
      { k: "domainPW", l: "취득기관 비밀번호", t: "password", show: has },
      { k: "domainHope", l: "취득희망 도메인", t: "text", ph: "예) ourchurch.org", show: (v) => !has(v), wide: 1,
        help: "사용 가능 여부는 whois.co.kr 에서 확인하실 수 있습니다. 취득비용 27,500원/1년" } ] },
    { key: "biz", title: "고유번호증", fields: [
      { k: "comDataType", l: "입력 구분", t: "pick:고유번호증|대표자 주민등록번호|외국인등록번호", wide: 1 },
      { k: "comNum", l: "번호", t: "text", ph: "000-00-00000", help: "세금관련 소득신고의 용도로 쓰여집니다.",
        lab: (v) => ({ "대표자 주민등록번호": "대표자 주민등록번호", "외국인등록번호": "외국인등록번호" }[v.comDataType] || "고유번호") },
      { k: "comFile", l: "고유번호증 사본", t: "file", show: (v) => (v.comDataType || "고유번호증") === "고유번호증" },
      { k: "comName", l: "법인명(단체명)", t: "text" },
      { k: "comCeo", l: "대표자 성명", t: "text" },
      { k: "comAddr", l: "사업자 소재지", t: "text", wide: 1 },
      { k: "comType1", l: "업태", t: "text", ph: "기타", opt: 1 },
      { k: "comType2", l: "종목", t: "text", ph: "비영리", opt: 1 } ] },
    { key: "pay", title: "결제정보", fields: [
      { k: "accName", l: "결제담당자 이름", t: "text" },
      { k: "accPhone", l: "결제담당자 연락처", t: "tel", ph: "010-0000-0000" },
      { k: "accEmail", l: "결제담당자 이메일", t: "email" },
      { k: "accBName", l: "입금통장 예금주", t: "text", help: "입금자명이 교회명이 아닐 경우 입금확인이 지연될 수 있으므로 입금자명을 확인해 주세요." },
      // 기존: 연납(3) / 월납 CMS 자동이체(1). 월납이면 [CMS 신청서 작성하기] + 작성완료/미작성, 미작성이면 자료등록 완료 안 됨
      { k: "accType", l: "운영관리비 결제방식", t: "pick:연납|월납", labels: ["연납 신청", "월납 CMS 자동이체로 신청"], wide: 1, nodef: 1, opt: 1, noOptMark: 1,
        help: ["결제방식을 선택하시면 홈페이지 오픈 후에 청구를 진행합니다.", "월납의 경우 CMS 신청서 미작성 시 자료등록이 완료되지 않습니다."] },
      { k: "cmsDone", l: "CMS 신청서", t: "cms", wide: 1, show: (v) => v.accType === "월납" } ] },
    { key: "db", title: "DB이전 정보", note: "DB이전 옵션을 신청하신 경우", fields: [
      { k: "dbHomeID", l: "기존 홈페이지 관리자 아이디", t: "text", help: "로그인하여 모든 기능을 다 사용할 수 있는 아이디여야 합니다." },
      { k: "dbHomePW", l: "기존 홈페이지 관리자 비밀번호", t: "password" },
      { k: "dbHomeAdmin", l: "관리자페이지 주소", t: "text", ph: "https://", wide: 1 },
      { k: "dbFTPIP", l: "FTP 주소", t: "text", ph: "예) anyline.co.kr 또는 211.169.73.XXX" },
      { k: "dbFTPPort", l: "FTP 포트", t: "text", ph: "21", help: "보편적으로 기본 21번을 사용합니다." },
      { k: "dbFTPID", l: "FTP 아이디", t: "text" },
      { k: "dbFTPPW", l: "FTP 비밀번호", t: "password" },
      { k: "dbFile", l: "DB이전 문서", t: "file", wide: 1, help: "신규 제작은 ‘신규 DB이전 문서’, 리뉴얼은 ‘리뉴얼 DB이전 문서’를 받아 작성 후 첨부해 주세요." } ] },
  ];

  const STEP_KEYS = ["main", "sitemap", "sub"];
  const STEP_NAMES = { main: "메인", sitemap: "메뉴 구성", sub: "페이지별 자료" };

  // 단계별 화면 모듈 (step.js) — 상태는 이 파일의 state 하나로 관리
  const stepUI = window.createStepUI({
    h, icon, thumb: (...a) => thumb(...a), get: () => state, set: (p) => { setState(p); markSaving(); }, nav: (p) => setState(p), toast: (t) => toast(t) });
  // 자동 저장 상태 (시안: 시간차로 표현. 실제는 저장 요청 결과에 따라 저장 완료 / 저장 실패·다시 시도)
  let saveTimer;
  function markSaving() {
    const el = document.getElementById("saveText"); if (!el) return;
    el.textContent = "저장 중…"; document.getElementById("saveState").classList.add("saving");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { el.textContent = `저장 완료 ${fmtTime(new Date()).split(" ")[1]}`;
      document.getElementById("saveState").classList.remove("saving"); }, 600);
  }
  const onboard = window.createOnboard({ h, icon, get: () => state, set: (p) => setState(p), toast: (t) => toast(t), go: (sc) => go(sc),
    selPatch: (kind, v, on) => stepUI.selectionPatch(kind, v, on),
    essList: ESSENTIAL.map(({ key, title }) => ({ key, title })),   // 안내 모달의 필수정보 4화면
    // [다음]으로 넘어갈 때: 다 채운 항목은 저장(완료), 비어 있으면 그대로 넘어감 (나중에 입력)
    essCommit: (key) => (!essMissing(key).length && !state.done.includes(key) ? { done: [...state.done, key] } : {}),
    rebuild: () => (stepUI.menusEdited() || state.build === "renewal" ? {} : stepUI.menusPatch()) });   // 리뉴얼은 기존 메뉴 유지   // 메뉴를 손대지 않았으면 고른 대로 다시 정렬
  const initial = () => { const ob = onboard.initialState(); return { ...stepUI.initialState(ob.programs, ob.boards), ...ob,
    role: "customer", screen: "choose", prev: "choose", mode: "", bulkStatus: "draft", build: "new",   // build: 구축유형 신규 | 리뉴얼
    contact: { name: "김교회", phone: "010-0000-0000", email: "office@example.org" },   // 교회 측 담당자 (예시 값)
    staffInCharge: { name: "홍길동 과장", ext: "000" },                                  // 우리 자료수집 담당자 (예시 값)
    files: [], memo: "", preview: null, submitAt: null, dueAt: null, overdue: false,
    stopReason: "", returnedReason: "", done: [], essVals: {}, step: "main", log: [], checked: [], drawer: false,
    review: "editing", reviewComment: "", reviewRound: 0, reviewAt: null, reviewDue: null, // 최종 검수: editing → reviewing → (editing+코멘트 | completed)
  }; };
  let state = initial();
  const setState = (patch) => { state = { ...state, ...patch }; render(); };
  const addLog = (text) => [...state.log, `${fmtTime(new Date())} ${state.role === "staff" ? "[직원]" : "[고객]"} ${text}`];

  // ---------- 화면 접근 규칙 ----------
  function homeScreen() {
    if (state.review === "completed") return "done";
    if (state.review === "reviewing") return "review";
    if (state.bulkStatus === "published") return "step";
    if (state.mode === "bulk") return state.bulkStatus === "draft" ? "bulk" : "wait";
    if (state.mode === "step") return "step";
    return "choose";
  }
  function resolve(requested) {
    if (requested === "essential") return "essential";        // 필수정보는 언제나 허용
    if (requested === "programs" || requested === "boards") return requested;   // 프로그램·게시판 선택은 언제나 열람 (잠긴 상태엔 읽기 전용)
    if (requested === "onboard") return homeScreen();   // 처음 안내는 화면이 아니라 진행 방식 화면 위 모달 (onboard.js)
    // 최종 검수 중: 고객은 검수 대기 화면만, 직원은 검수 화면 + 기존 화면 열람
    if (state.review === "reviewing") return state.role === "staff" && requested === "step" ? "step" : "review";
    if (state.review === "completed") return requested === "step" ? "step" : "done"; // 완료 후엔 읽기 전용 열람만
    if (requested === "review") return homeScreen();
    const s = state.bulkStatus;
    if (state.role === "customer" && LOCKED.includes(s)) return "wait";
    if (state.role === "staff" && s === "processing") return "wait";
    if (state.role === "staff" && s === "aiDone") return requested === "step" ? "step" : "wait";
    // 한 번에 보내기 ↔ 단계별 왔다갔다 금지: 방식을 고른 뒤엔 진행 방식 화면·다른 방식 화면으로 가지 않음
    if (state.mode && requested === "choose") return homeScreen();
    if (state.mode === "step" && requested === "bulk") return homeScreen();
    if (state.mode === "bulk" && s === "draft" && requested === "step") return homeScreen();   // 한 번에 보내기는 정리된 결과로만 단계 화면에 들어감
    if (requested === "wait" && !LOCKED.includes(s)) return homeScreen();
    if (s === "published" && (requested === "choose" || requested === "bulk")) return "step"; // 공개 이후 재접수 화면 차단
    if (requested === "done") return homeScreen();
    return requested;
  }
  const go = (screen) => setState({ prev: state.screen === "essential" ? state.prev : state.screen, screen: resolve(screen) });

  // ---------- 렌더 ----------
  function render() {
    const sync = onboard.syncPatch(); if (sync) state = { ...state, ...sync };   // 페이지에서 쓰는 프로그램·게시판을 선택 목록에 반영
    const screen = resolve(state.screen);
    if (screen !== state.screen) state = { ...state, screen };
    $$(".screen").forEach((s) => s.classList.toggle("on", s.id === state.screen));
    $$(".proto-bar [data-role]").forEach((b) => b.classList.toggle("on", b.dataset.role === state.role));
    $("#staffTag").classList.toggle("hide", state.role !== "staff");

    const left = ESSENTIAL.length - state.done.length;
    $("#essBadgeText").textContent = left ? `남은 필수정보 ${left}개` : "필수정보 완료";
    $("#essBadge").className = "ess-badge " + (left ? "warn" : "ok");
    $("#essTipCount").textContent = `필수정보 ${left}개 미입력`;
    // 왼쪽 패널: 필수정보 항목별 상태 (누르면 그 항목을 펼쳐서 열기)
    $("#essSub").replaceChildren(...ESSENTIAL.map((it) => { const ok = state.done.includes(it.key);
      return h("li", {}, h("button", { type: "button", class: "ess-sub-item" + (ok ? " ok" : ""), "data-go": "essential", "data-ess-open": it.key },
        ok ? icon("check") : h("i", { class: "dot" }), h("span", {}, it.title), h("small", {}, ok ? "완료" : "미입력"))); }));
    // 첫 화면·작성 화면에서는 필수정보 압박을 주지 않음 → 단계별 화면에서만 상기 (대기·완료 화면은 자체 안내 박스 사용)
    const checking = state.bulkStatus === "published" && state.checked.length < STEP_KEYS.length;
    $("#essTip").classList.toggle("hide", !left || state.screen !== "step" || state.role === "staff" || checking || !!state.reviewComment); // 공개 결과 확인 중엔 한 가지 안내만
    $("#modeLabel").textContent = modeText();
    $("#modeLabel").classList.toggle("hide", !state.mode);   // 방식을 고르기 전에는 표시하지 않음

    const tip = $("#essTip");  // 안내 띠 높이만큼 고정 화면 높이를 줄여 페이지 스크롤 방지
    document.documentElement.style.setProperty("--tip-h", "0px");   // 알림은 단계별 화면 안 맨 윗줄로 이동 (높이 보정 불필요)
    void tip;
    $("#essDrawer").classList.toggle("open", state.drawer);
    $("#drawerDim").classList.toggle("hide", !state.drawer);
    renderContact();
    $("#sbProgN").textContent = `${state.programs.length}개 선택`;
    $("#sbBoardN").textContent = `${state.boards.length}개 선택`;
    $("#sbProg").classList.toggle("on", state.screen === "programs" && !state.drawer);
    $("#sbHome").classList.toggle("on", !["programs", "boards"].includes(state.screen) && !state.drawer);
    $("#essBadge").classList.toggle("on", !!state.drawer);
    $("#sbBoard").classList.toggle("on", state.screen === "boards" && !state.drawer);
    onboard.renderOnboard();
    onboard.renderPickScreens(state.review !== "editing" || (state.role === "customer" && LOCKED.includes(state.bulkStatus)));
    renderBulk(); renderWait(); renderStep(); renderReview(); renderDone(); renderEssential(); renderPreview();
  }

  function modeText() {
    if (state.review === "reviewing" || state.review === "completed")   // 최종 검수 단계가 진행 방식보다 우선
      return (state.mode === "bulk" ? "한 번에 보내기 · " : "단계별 · ") + (state.review === "reviewing" ? "검수 중" : "완료");
    if (state.mode === "step") return "단계별 · " + ({ reviewing: "검수 중", completed: "완료" }[state.review] || "작성 중");
    if (state.mode !== "bulk") return "선택 전";
    return "한 번에 보내기 · " + { draft: "작성 중", processing: "담당자 정리 중", aiDone: "검증 중", published: "정리 완료" }[state.bulkStatus];
  }

  // 파일 형식 → [타일 글자, 색 클래스, 미리보기 종류]
  const PREVIEW = { img: ["jpg","jpeg","png","gif","webp","svg","bmp","avif"], video: ["mp4","webm","m4v","mov"], pdf: ["pdf"], text: ["txt","md","csv"] };
  const extOf = (n) => (n.split(".").pop() || "").toLowerCase();
  const kindOf = (n) => Object.keys(PREVIEW).find((k) => PREVIEW[k].includes(extOf(n))) || "";
  // 교회 측 담당자 카드: 고객은 "우리 교회 담당자"(수정 가능), 직원은 "교회 측 담당자"(문자·메일 보내기)
  function renderContact() {
    const staff = state.role === "staff", c = state.contact;
    $("#ccTag").textContent = staff ? "교회 측 담당자" : "우리 교회 담당자";
    $("#ccName").textContent = c.name || "이름 미입력";
    $("#ccPhone").textContent = c.phone || "연락처 미입력";
    $("#ccMail").textContent = c.email || "이메일 미입력";
    $("#ccActs").classList.toggle("hide", !staff);
    $("#ccSms").disabled = !c.phone; $("#ccEmail").disabled = !c.email;
  }
  const fileType = (n) => { const e = extOf(n);
    return [...PREVIEW.img, "heic"].includes(e) ? ["사진", "img"] : PREVIEW.video.includes(e) ? ["영상", "vid"] : ["pdf"].includes(e) ? ["PDF", "pdf"]
      : ["hwp","hwpx","doc","docx","txt"].includes(e) ? ["문서", "doc"] : ["xls","xlsx","csv"].includes(e) ? ["표", "xls"]
      : ["zip"].includes(e) ? ["압축", "zip"] : ["파일", "etc"]; };
  function renderBulk() {
    $("#filesHead").classList.toggle("hide", !state.files.length);
    $("#filesCount").textContent = state.files.length;
    $("#dropzone").classList.toggle("compact", state.files.length > 0);
    $("#fileList").replaceChildren(...state.files.map((f, i) => thumb(f, i, true, "bulk")));
    stepUI.renderBulkMain($("#bulkMain"));
    $("#bulkSubmit").disabled = !bulkReady();
    $("#bulkSubmit").title = needMain() && !state.main.design ? "메인 디자인을 먼저 골라 주세요" : "";
    if ($("#bulkMemo").value !== state.memo) $("#bulkMemo").value = state.memo;
    $("#returnedNote").classList.toggle("hide", !state.returnedReason);
    $("#returnedNote").textContent = `자료를 추가하거나 고치실 수 있도록 다시 열어 드렸습니다. 기존에 보내신 자료는 그대로 있으니, 추가하신 뒤 [자료 보내기]를 다시 눌러 주세요.`;
  }

  // 썸네일: 사진·영상은 실제 미리보기, 그 외는 형식 타일
  function thumbMedia(f) {
    if (f.kind === "img") return h("img", { src: f.url, alt: "", loading: "lazy" });
    if (f.kind === "video") return h("span", { class: "tm-video" }, h("video", { src: f.url + "#t=0.5", muted: true, preload: "metadata" }), icon("play", "ic play"));
    const [label, cls] = fileType(f.name);
    return h("span", { class: "ftype t-" + cls }, icon("file-tile", "tile"), h("b", {}, label));
  }
  function thumb(f, i, removable, key = "bulk") {
    const ref = key + "|" + i;
    return h("li", { class: "thumb" + (f.kind ? " pv" : ""), "data-pv": ref, title: f.name },
      h("span", { class: "tm" }, thumbMedia(f)),
      h("span", { class: "tn" }, f.name),
      removable ? h("button", { type: "button", class: "tdel", "data-del": ref, "aria-label": f.name + " 삭제" }, icon("x")) : "");
  }
  // 파일 목록 위치: "bulk" | "main" | "page:<id>"
  const getList = (key) => key.startsWith("cat:") ? stepUI.catalogList(key)   // 샘플 카탈로그 크게 보기 (읽기 전용)
    : key === "bulk" ? state.files : key === "main" ? state.main.files : stepUI.pageOf(Number(key.slice(5))).files;
  const withList = (key, arr) => key === "bulk" ? { files: arr } : key === "main" ? { main: { ...state.main, files: arr } }
    : { pages: { ...state.pages, [key.slice(5)]: { ...stepUI.pageOf(Number(key.slice(5))), files: arr } } };
  const parseRef = (ref) => { const at = ref.lastIndexOf("|"); return { key: ref.slice(0, at), i: Number(ref.slice(at + 1)) }; };

  // 미리보기 창: 열린 파일이 바뀔 때만 다시 그림 (영상 재생 유지)
  let shownPreview = null;
  function renderPreview() {
    const pv = state.preview;
    $("#lightbox").classList.toggle("hide", pv == null);
    if (pv == null) { if (shownPreview) $("#lbStage").replaceChildren(); shownPreview = null; return; }
    const list = getList(pv.key), i = pv.i, f = list[i];
    if (!f || shownPreview === f.id) return;
    shownPreview = f.id;
    $("#lbName").textContent = f.name;
    $("#lbIdx").textContent = `${i + 1} / ${list.length}`;
    $("#lbPrev").disabled = i === 0; $("#lbNext").disabled = i === list.length - 1;
    const stage = $("#lbStage");
    if (f.kind === "img") stage.replaceChildren(h("img", { src: f.url, alt: f.name }));
    else if (f.kind === "video") stage.replaceChildren(h("video", { src: f.url, controls: true, autoplay: true }));
    else if (f.kind === "pdf") stage.replaceChildren(h("iframe", { src: f.url, title: f.name }));
    else if (f.kind === "text") { const pre = h("pre", { class: "lb-text" }, "불러오는 중…"); stage.replaceChildren(pre);
      fetch(f.url).then((r) => r.text()).then((t) => { pre.textContent = t; }).catch(() => { pre.textContent = "내용을 불러오지 못했습니다."; }); }
    else { const [label, cls] = fileType(f.name);
      stage.replaceChildren(h("div", { class: "lb-none" }, h("span", { class: "ftype big t-" + cls }, icon("file-tile", "tile"), h("b", {}, label)),
        h("p", {}, "미리보기를 지원하지 않는 형식입니다."))); }
  }

  const WAIT_TEXT = {
    customer: {
      processing: ["담당자가 보내주신 자료를 정리하고 있습니다", "정리가 끝나고 담당자 확인을 거치면 정리된 결과 화면이 열립니다."],
      aiDone: ["담당자가 정리 결과를 확인하고 있습니다", "확인이 끝나는 대로 정리된 결과 화면이 열립니다."],
    },
    staff: {
      processing: ["고객 자료가 접수되었습니다", "자료를 한 번에 내려받아 변환한 뒤, 변환 결과를 올려 주세요."],
      aiDone: ["변환 결과가 반영되었습니다", "결과를 확인하고 검증을 마치면 고객에게 공개됩니다."],
    },
  };
  const TRACK_ORDER = ["submitted", "processing", "aiDone", "published"];

  function renderWait() {
    const s = state.bulkStatus;
    if (!LOCKED.includes(s)) return;
    const [title, desc] = WAIT_TEXT[state.role][s];
    $("#waitTitle").textContent = title;
    $("#waitDesc").textContent = desc;
    $("#waitDesc").classList.toggle("hide", !desc);
    const waitIcon = s === "aiDone" && state.role === "staff" ? "check" : "clock";
    $$("#waitIcon svg").forEach((sv) => sv.classList.toggle("hide", sv.dataset.i !== waitIcon));

    $("#trackProc").textContent = "담당자 정리";
    const curIdx = s === "aiDone" ? 2 : 1;
    $$("#track li").forEach((li) => {
      const i = TRACK_ORDER.indexOf(li.dataset.k);
      li.className = i < curIdx ? "done" : i === curIdx ? "cur" : "";
      $(".ts", li).textContent = { stop: "멈춤", done: "완료", cur: "진행 중", "": "대기" }[li.className];
    });

    const late = s === "processing" && state.overdue;
    $(".info-card").classList.toggle("late", late);
    $("#infoTitle").textContent = late ? "예상보다 시간이 더 걸리고 있습니다" : "처리 기간";
    $("#dueBox").textContent = late
      ? `자료 정리에 예상(${fmt(state.dueAt)})보다 시간이 더 걸리고 있습니다. 정리가 끝나고 담당자 확인이 완료되면 결과를 확인하실 수 있습니다.`
      : `영업일 기준 1일 · 완료 예정 ${fmt(state.dueAt)} (접수 ${fmtTime(state.submitAt)})`;

    $("#sentList").replaceChildren(...state.files.map((f, i) => thumb(f, i, false)));
    $("#sentMemo").textContent = state.memo || "(설명 없음)";
    $("#essCta").classList.toggle("hide", state.done.length === ESSENTIAL.length || state.role === "staff");

    const staff = state.role === "staff";
    $("#staffPanel").classList.toggle("hide", !staff);
    $("#spProcessing").classList.toggle("hide", s !== "processing");
    $("#spAiDone").classList.toggle("hide", s !== "aiDone");
    $("#log").replaceChildren(...state.log.map((l) => h("li", {}, l)));
  }

  // 단계 진행 표시: 상태 = 보완 요청(주황) > 확인 필요(공개 직후) > 완료(✓) > 미완료(남은 일)
  function stepStatus(k, pr, needCheck) {
    if (pr.fix[k]) return ["fix", `보완 요청 ${pr.fix[k]}건`];
    if (needCheck && !state.checked.includes(k)) return ["need", "내용 확인 필요"];
    // 순서대로 하는 단계가 아니라 모두 채워야 하는 영역 → "완료/미완료" 대신 지금 상태를 보여 줌
    const st = pr[k] ? "ok" : "todo";
    if (k === "main") return [st, state.svc === "custom" ? (pr.main ? "문구·첨부 입력됨" : "문구 또는 첨부 필요")   // 메인 디자인을 고르지 않는 상품
      : state.main.design ? `${state.main.design} 선택됨` : "메인 디자인 선택 필요"];
    if (k === "sitemap") return !state.menus.length ? ["todo", "대메뉴 0개"]
      : stepUI.menusEdited() ? [st, `대메뉴 ${state.menus.length}개`] : ["todo", "수정 전"];   // 기본 메뉴 그대로면 아직 확인 전으로 표시
    return [st, `${pr.pagesDone} / ${pr.pagesTotal} 페이지 입력`];
  }
  function renderStepper(pr, needCheck) {
    // 단계 탭은 왼쪽 패널 [자료수집] 아래에 (단계별 화면일 때)
    const onStep = state.screen === "step";
    $("#stepNav").classList.toggle("hide", !onStep);
    $("#stepNav").replaceChildren(...STEP_KEYS.map((k, i) => { const [st, text] = stepStatus(k, pr, needCheck), cur = k === state.step;
      return h("li", {}, h("button", { type: "button", class: "sn-item " + st + (cur ? " cur" : ""), "data-s": k, "aria-current": cur ? "step" : "false" },
        h("span", { class: "sn-num" }, String(i + 1)),
        h("span", { class: "sn-text" }, h("b", {}, STEP_NAMES[k], k !== "sub" ? stepUI.statusTags(k) : ""), h("small", {}, text)))); }));
    $$("#stepTabs li").forEach((li, i) => {
      const k = li.dataset.s, [st, text] = stepStatus(k, pr, needCheck), cur = k === state.step;
      li.className = st + (cur ? " cur" : "");
      li.setAttribute("aria-current", cur ? "step" : "false");
      li.setAttribute("role", "button"); li.setAttribute("tabindex", "0");
      li.replaceChildren(
        h("span", { class: "sp-num" }, String(i + 1)),   // 체크 대신 항상 번호 (상태는 아래 문구·색으로)
        h("span", { class: "sp-text" }, h("b", {}, STEP_NAMES[k], k !== "sub" ? stepUI.statusTags(k) : ""), h("small", {}, text)));
    });
  }
  let lastSbUnit = null;
  function renderStaffBar(ro) {
    const show = state.role === "staff" && state.review !== "completed";
    $("#staffBar").classList.toggle("hide", !show);
    if (!show) return;
    const unit = stepUI.unitKey(), mark = state.marks[unit];
    if (unit !== lastSbUnit) { lastSbUnit = unit; $("#sbComment").value = ""; $("#sbFix").disabled = true; }   // 다른 단위로 옮기면 쓰던 의견 비움
    $("#sbUnit").textContent = stepUI.unitName();
    const us = stepUI.unitStatus(unit);
    $("#sbState").textContent = us ? us[1] : "검수 전";
    $("#sbState").className = "sb-state " + (mark ? mark.st : "");
  }
  function renderStep() {
    const customer = state.role === "customer";
    const editing = state.review === "editing";
    const needCheck = customer && editing && state.bulkStatus === "published" && state.reviewRound === 0; // 공개 직후 첫 제출 전만
    const checkLeft = STEP_KEYS.filter((k) => !state.checked.includes(k)).length;
    $("#checkLeft").textContent = checkLeft
      ? `확인할 곳이 ${checkLeft}개 남았습니다. 위 단계를 눌러 내용을 확인하고 필요한 부분을 수정해 주세요.`
      : "모두 확인했습니다. 아래 [자료 등록 마치기]를 눌러 주세요.";
    $("#finishRow").classList.toggle("hide", !(customer && editing));
    $("#reopenNote").classList.toggle("hide", !(customer && editing && state.reviewComment));
    $("#reopenText").textContent = state.reviewComment;
    $("#btnFinish").disabled = needCheck && checkLeft > 0;
    const pr = stepUI.progress();
    renderStepper(pr, needCheck);
    $("#finishHint").textContent = needCheck
      ? (checkLeft ? `확인할 곳 ${checkLeft}개를 모두 확인하면 마칠 수 있습니다.` : "확인을 마쳤습니다.")
      : "";   // 진행 상황은 위 단계 표시에 있으므로 하단에는 확인 안내만
    const nextKey = STEP_KEYS[STEP_KEYS.indexOf(state.step) + 1];
    // 버튼 위계: 작성 중에는 [다음]이 주 버튼, 페이지를 모두 입력하면 [자료 등록 마치기]가 주 버튼
    const todoLeft = state.step === "sub" && !pr.sub && pr.pagesTotal > 0;
    const showNext = !!nextKey || todoLeft;
    $("#btnNext").classList.toggle("hide", !showNext);
    $("#btnNext").textContent = nextKey ? `다음: ${STEP_NAMES[nextKey]}` : "다음 미입력 페이지 →";
    $("#btnNext").className = "btn " + (showNext ? "primary lg" : "hide");   // className 이 hide 를 지우지 않도록 함께 지정
    $("#btnFinish").className = "btn lg " + (showNext ? "" : "primary");
    // 최종 검수 중에는 직원도 자료를 고치지 않고 단위 검수만 (고칠 것은 보완 요청으로)
    const ro = state.review === "completed" || (customer && !editing) || (!customer && state.review === "reviewing");
    // 메인 디자인 고르는 단계: 샘플을 칸 안 스크롤 없이 쭉 나열 → 페이지가 스크롤, 오른쪽 패널·하단 버튼 줄은 화면에 고정
    $("#step .wrap").classList.remove("flow");   // 메인 샘플도 모달로 고르므로 페이지 스크롤 화면 없음
    stepUI.render(ro);
    renderStaffBar(ro);
    // 지금 할 일 한 줄 (고객이 작성할 수 있을 때만)
    const hint = customer && !ro ? {
      main: "마음에 드는 메인 디자인을 고르고, 홈페이지에 넣을 문구나 사진을 보내 주세요.",
      sitemap: state.menus.length ? "메뉴 이름을 눌러 고치고, 끌어서 순서를 바꿀 수 있습니다. 하위메뉴마다 페이지 유형을 정해 주세요."
        : "기본 메뉴로 시작한 뒤 우리 교회에 맞게 고치면 쉽습니다.",
      sub: "왼쪽에서 페이지를 고르고 자료를 입력해 주세요. 준비된 페이지부터 입력해도 됩니다." }[state.step] : "";
    $("#stepHint").textContent = hint; $("#stepHint").classList.toggle("hide", !hint);
    const finalReview = state.role === "staff" && state.review === "reviewing";
    const reviewing = finalReview || (state.role === "staff" && state.bulkStatus === "aiDone");
    const staffPublished = state.role === "staff" && state.bulkStatus === "published";
    const essLeft = ESSENTIAL.length - state.done.length;
    $("#reviewingNote").classList.toggle("hide", !reviewing && !staffPublished);
    // 검증(공개 전)일 때만 상단 상자에 [검증 완료 · 고객 공개] — 결과를 본 뒤에 공개
    $("#btnPublish").classList.toggle("hide", !(state.role === "staff" && state.bulkStatus === "aiDone" && state.review === "editing"));
    $("#reviewingText").textContent = finalReview ? `최종 검수 중 (${state.reviewRound}회차)`
      : state.review === "completed" ? "검수 완료 · 전체 완료"
      : staffPublished
      ? `공개 완료 · 고객 최종 제출 대기 · 필수정보 ${essLeft ? `${essLeft}개 미완료` : "완료"}`
      : "변환 결과 반영 · 직원 검증 중 · 고객 미공개";
    $("#publishedNote").classList.toggle("hide", !(needCheck));
    if (state.review === "completed") $("#reviewingNote").classList.remove("hide");
    $("#stepBack").classList.toggle("hide", !reviewing);
  }

  // 필수정보: 입력값은 상태에 보관, 글자 칸이 모두 채워져야 완료
  // 선택형 칸은 고르지 않았으면 첫 보기로 간주
  const essVals = (key) => { const it = ESSENTIAL.find((x) => x.key === key), v = { ...(state.essVals[key] || {}) };
    it.fields.forEach((f) => { if (f.t.startsWith("pick:") && !f.nodef && v[f.k] == null) v[f.k] = f.t.slice(5).split("|")[0]; }); return v; };
  const essShown = (it, v) => it.fields.filter((f) => !f.show || f.show(v));
  const fieldLabel = (f, v) => (f.lab ? f.lab(v) : f.l);
  const essMissing = (key) => { const it = ESSENTIAL.find((x) => x.key === key), v = essVals(key);
    return essShown(it, v).filter((f) => !f.opt && (f.t === "cms" ? v[f.k] !== "Y" : !String(v[f.k] || "").trim())).map((f) => fieldLabel(f, v)); };
  // 입력값이 바뀌면 완료 여부를 다시 판정 (완료한 항목을 지우면 미입력으로)
  const essRecheck = (key) => { if (!state.done.includes(key) || !essMissing(key).length) return;
    const ref = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.ess : null;
    setState({ done: state.done.filter((k) => k !== key) });
    const f = ref && $(`[data-ess="${ref}"]`); if (f) { f.focus(); if (f.setSelectionRange) f.setSelectionRange(f.value.length, f.value.length); } };
  const setEssVal = (key, k, val, rerender) => { const essV = { ...state.essVals, [key]: { ...(state.essVals[key] || {}), [k]: val } };
    if (rerender) setState({ essVals: essV }); else state = { ...state, essVals: essV }; };
  function saveEssential(key) {
    const missing = essMissing(key);
    if (missing.length) {
      const cmsOnly = missing.length === 1 && missing[0] === "CMS 신청서";
      setState({ done: state.done.filter((k) => k !== key), cmsWarn: cmsOnly });
      if (!cmsOnly) toast(`${missing.join(", ")} 항목을 입력해 주세요.`); return; }
    const done = state.done.includes(key) ? state.done : [...state.done, key];
    const next = ESSENTIAL.find((it) => !done.includes(it.key));   // 저장하면 남은 다음 탭으로
    setState({ done, essTab: next ? next.key : key }); toast("저장되었습니다.");
  }
  document.addEventListener("input", (e) => { const f = e.target.closest && e.target.closest("[data-ess]"); if (!f || f.type === "file" || f.type === "radio") return;
    const [key, k] = f.dataset.ess.split("|"); setEssVal(key, k, f.value, false); essRecheck(key); });
  document.addEventListener("change", (e) => { const f = e.target.closest && e.target.closest("input[type=file][data-ess]"); if (!f) return;
    const [key, k] = f.dataset.ess.split("|"); setEssVal(key, k, f.files[0] ? f.files[0].name : "", true); });   // 첨부는 파일 이름 보관
  document.addEventListener("change", (e) => { const f = e.target.closest && e.target.closest("input[type=radio][data-ess]"); if (!f) return;
    const [key, k] = f.dataset.ess.split("|"); setEssVal(key, k, f.value, true); essRecheck(key); });   // 선택에 따라 보이는 칸이 바뀜
  document.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("[data-ess-tab]"); if (t) setState({ essTab: t.dataset.essTab, cmsWarn: false }); });
  // CMS 신청서 작성하기 — 실서버는 기존 CMS 신청서 작성 화면(custFormMstr)으로 이동, 작성하면 작성완료
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-cms]"); if (!b) return;
    setEssVal("pay", "cmsDone", "Y", false); setState({ cmsWarn: false }); toast("CMS 신청서 작성이 완료되었습니다."); });
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-cms-warn-close]"); if (b) setState({ cmsWarn: false }); });
  function essField(it, f, v) {
    const ref = `${it.key}|${f.k}`, help = typeof f.help === "function" ? f.help(v) : f.help;
    let ctl;
    if (f.t.startsWith("pick:")) {
      const opts = f.t.slice(5).split("|");
      ctl = h("div", { class: "ess-pick", role: "radiogroup", "aria-label": f.l }, opts.map((o, i) => h("label", { class: "ep-opt" + (v[f.k] === o ? " on" : "") },
        h("input", { type: "radio", name: ref, value: o, checked: v[f.k] === o, "data-ess": ref }), (f.labels || [])[i] || o)));
    } else if (f.t === "cms") {
      const done = v[f.k] === "Y";
      ctl = h("div", { class: "cms-box" },
        h("p", { class: "cms-must" }, "* 월납 CMS 자동이체는 ", h("b", {}, "신청서를 꼭 작성"), "해 주셔야 합니다. (신청서가 작성되어도 운영관리비용은 홈페이지 오픈 후 부터 적용됩니다.)"),
        h("div", { class: "cms-row" }, h("button", { type: "button", class: "btn cms-btn", "data-cms": it.key }, "CMS 신청서 작성하기", icon("chev-r")),
          h("span", { class: "cms-st " + (done ? "ok" : "no") }, done ? "작성완료" : "미작성")));
    } else if (f.t === "file") {
      ctl = h("span", { class: "ess-file" }, h("input", { type: "file", "data-ess": ref }), v[f.k] ? h("small", {}, "첨부됨: " + v[f.k]) : "");
    } else ctl = h("input", { type: f.t, "data-ess": ref, value: v[f.k] || "", placeholder: f.ph || "", autocomplete: f.t === "password" ? "new-password" : "off" });
    return h("div", { class: "ess-fld" + (f.wide ? " wide" : "") }, h("label", {}, fieldLabel(f, v), f.opt && !f.noOptMark ? h("small", {}, " 선택") : ""), ctl,
      help ? [].concat(help).map((t) => h("p", { class: "ess-help", title: t }, t)) : "");   // title: 좁은 칸(안내 모달)에서 한 줄로 줄였을 때 전체 문구
  }
  function renderEssential() {
    const doneN = state.done.length;
    $("#drawerCount").textContent = `${doneN} / ${ESSENTIAL.length} 완료`;
    $("#drawerBar").style.width = `${(doneN / ESSENTIAL.length) * 100}%`;
    if (state.essFocus) state = { ...state, essTab: state.essFocus, essFocus: null };   // 왼쪽 패널에서 누른 항목
    const first = ESSENTIAL.find((it) => !state.done.includes(it.key)) || ESSENTIAL[0];
    const it = ESSENTIAL.find((x) => x.key === state.essTab) || first, v = essVals(it.key), ok = state.done.includes(it.key);
    const essTarget = state.role === "customer" && !state.onboarded && !state.mode && state.obStep === 0 ? $("#obEss") : $("#essList");   // 처음 안내 1단계에서는 그 화면 안에 표시
    ($("#obEss") === essTarget ? $("#essList") : $("#obEss")).replaceChildren();
    essTarget.replaceChildren(
      h("div", { class: "ess-tabs", role: "tablist" }, ESSENTIAL.map((x, i) => { const d = state.done.includes(x.key);
        return h("button", { type: "button", role: "tab", class: "ess-tab" + (x.key === it.key ? " on" : "") + (d ? " ok" : ""), "aria-selected": String(x.key === it.key), "data-ess-tab": x.key },
          h("span", { class: "et-no" }, d ? icon("check") : String(i + 1).padStart(2, "0")), h("span", {}, x.title)); })),
      h("div", { class: "ess-panel", role: "tabpanel" },
        h("div", { class: "ep-head" }, h("b", {}, it.title), it.note ? h("small", {}, it.note) : "", h("span", { class: "st " + (ok ? "ok" : "todo") }, ok ? "완료" : "미입력")),
        h("div", { class: "ess-grid" }, essShown(it, v).map((f) => essField(it, f, v))),
        it.key === "pay" && state.cmsWarn ? h("div", { class: "cms-warn", role: "alert" }, icon("alert"),
          h("div", {}, h("b", {}, "CMS 신청서 미작성"), h("p", {}, "운영관리비 결제방식을 월납으로 선택하신 경우 CMS 신청서 작성을 해주셔야 자료수집이 완료됩니다.")),
          h("span", { class: "cw-acts" }, h("button", { type: "button", class: "btn sm cms-btn", "data-cms": "pay" }, "작성하기"), h("button", { type: "button", class: "btn sm", "data-cms-warn-close": "1" }, "닫기"))) : "",
        h("div", { class: "act" }, h("button", { class: "btn primary", "data-save": it.key }, "이 항목 저장"))));
  }

  // ---------- 토스트 ----------
  let toastTimer;
  function toast(text) {
    $("#toastText").textContent = text;
    $("#toast").classList.remove("hide");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("#toast").classList.add("hide"), 2600);
  }

  // ---------- 이벤트: 공통 ----------
  document.addEventListener("click", (e) => {
    const t = e.target;
    const roleBtn = t.closest("[data-role]");
    if (roleBtn) { state = { ...state, role: roleBtn.dataset.role }; go(homeScreen()); return; }
    const goBtn = t.closest("[data-go]");
    if (goBtn) { const g = goBtn.dataset.go;
      if (g === "essential") setState({ drawer: true, essFocus: goBtn.dataset.essOpen || null });   // 필수정보: 페이지 안(오른쪽 내용 영역)에 펼침
      else { if (state.drawer) state = { ...state, drawer: false }; go(g === "home" ? homeScreen() : g); } return; }
    const modeBtn = t.closest("[data-mode]");
    if (modeBtn) { if (state.mode) return;   // 방식은 한 번만 고름 (왔다갔다 금지)
      state = { ...state, mode: modeBtn.dataset.mode, log: addLog(modeBtn.dataset.mode === "bulk" ? "진행 방식: 한 번에 보내기" : "진행 방식: 단계별") }; go(modeBtn.dataset.mode); return; }
    const del = t.closest("[data-del]");
    if (del) { const { key, i } = parseRef(del.dataset.del), list = getList(key);
      if (list[i] && list[i].url) URL.revokeObjectURL(list[i].url);
      setState(withList(key, list.filter((_, j) => j !== i))); if (key !== "bulk") markSaving(); return; }
    const pv = t.closest("[data-pv]");
    if (pv) { setState({ preview: parseRef(pv.dataset.pv) }); return; }
    if (stepUI.onClick(e)) return;
    const save = t.closest("[data-save]");
    if (save) { saveEssential(save.dataset.save); return; }
    const tab = t.closest("#stepTabs li, #stepNav [data-s]");
    if (tab) setState({ step: tab.dataset.s, screen: resolve("step"), drawer: false,
      checked: state.role === "customer" && state.bulkStatus === "published" && !state.checked.includes(tab.dataset.s) ? [...state.checked, tab.dataset.s] : state.checked });
  });
  const closeDrawer = () => setState({ drawer: false });
  $("#drawerClose").addEventListener("click", closeDrawer);
  $("#drawerDim").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (state.preview != null) {
      if (e.key === "Escape") setState({ preview: null });
      else if (e.key === "ArrowLeft") stepPreview(-1);
      else if (e.key === "ArrowRight") stepPreview(1);
      return;
    }
    if (e.key === "Escape" && state.drawer) closeDrawer();
  });
  $("#lbClose").addEventListener("click", () => setState({ preview: null }));
  function stepPreview(d) {
    const { key, i } = state.preview, j = i + d;
    if (j >= 0 && j < getList(key).length) setState({ preview: { key, i: j } });
  }
  $("#lbPrev").addEventListener("click", () => stepPreview(-1));
  $("#lbNext").addEventListener("click", () => stepPreview(1));
  $("#lightbox").addEventListener("click", (e) => { if (e.target.id === "lightbox" || e.target.classList.contains("lb-body")) setState({ preview: null }); });
  $("#stepBack").addEventListener("click", () => go(state.review === "reviewing" ? "review" : "wait"));

  // ---------- 이벤트: 통으로 작성 ----------
  // 파일은 브라우저 안에서만 미리보기 (object URL) — 실제 구현 시 업로드 후 서버 썸네일로 대체
  let fileSeq = 0;
  const toEntry = (file) => { const kind = kindOf(file.name);
    return { id: ++fileSeq, name: file.name, kind, url: kind ? URL.createObjectURL(file) : "" }; };
  const MAX_FILES = 100, MAX_SIZE = 1024 ** 3;
  const addFiles = (key, raw) => {
    const all = Array.from(raw), big = all.filter((f) => f.size > MAX_SIZE);
    const room = Math.max(0, MAX_FILES - getList(key).length), list = all.filter((f) => f.size <= MAX_SIZE).slice(0, room);
    const over = all.length - big.length - list.length;
    if (big.length || over) toast([big.length ? `1GB가 넘는 파일 ${big.length}개` : "", over ? `100개를 넘는 ${over}개` : ""].filter(Boolean).join(", ") + "는 올리지 않았습니다.");
    if (!list.length) return;
    setState(withList(key, [...getList(key), ...Array.from(list).map(toEntry)])); if (key !== "bulk") markSaving(); };
  // 업로드 영역 공통 처리: [data-drop=목록키] 에 끌어 놓기, input[data-pick=목록키] 로 선택
  ["dragenter", "dragover"].forEach((ev) => document.addEventListener(ev, (e) => {
    const zone = e.target.closest && e.target.closest("[data-drop]"); if (!zone) return;
    e.preventDefault(); zone.classList.add("over"); }));
  document.addEventListener("dragleave", (e) => { const zone = e.target.closest && e.target.closest("[data-drop]"); if (zone) zone.classList.remove("over"); });
  document.addEventListener("drop", (e) => {
    const zone = e.target.closest && e.target.closest("[data-drop]"); if (!zone) return;
    e.preventDefault(); zone.classList.remove("over"); addFiles(zone.dataset.drop, e.dataTransfer.files); });
  document.addEventListener("change", (e) => {
    const pick = e.target.closest && e.target.closest("[data-pick]"); if (!pick) return;
    addFiles(pick.dataset.pick, pick.files); pick.value = ""; });
  // 선택형은 메인 디자인을 반드시 골라야 보낼 수 있음 (주문제작형은 고르지 않음)
  const needMain = () => state.svc !== "custom";
  const bulkReady = () => (state.files.length > 0 || !!state.memo.trim()) && (!needMain() || !!state.main.design);
  $("#bulkMemo").addEventListener("input", (e) => { state = { ...state, memo: e.target.value }; $("#bulkSubmit").disabled = !bulkReady(); });

  // ---------- 이벤트: 제출 확인 모달 ----------
  const modal = (id, show) => $(id).classList.toggle("hide", !show);
  $("#bulkSubmit").addEventListener("click", () => {
    $("#confirmSum").textContent = (needMain() ? `메인 디자인 ${state.main.design} · ` : "") + `파일 ${state.files.length}개 · 설명 ${state.memo.trim() ? "있음" : "없음"}`;
    $("#confirmDue").textContent = fmt(dueDate(new Date()));
    $("#agreeChk").checked = false; $("#confirmOk").disabled = true;
    modal("#confirmModal", true);
  });
  $("#agreeChk").addEventListener("change", (e) => { $("#confirmOk").disabled = !e.target.checked; });
  $("#confirmCancel").addEventListener("click", () => modal("#confirmModal", false));
  $("#confirmOk").addEventListener("click", () => {
    const now = new Date();
    modal("#confirmModal", false);
    state = { ...state, bulkStatus: "processing", submitAt: now, dueAt: dueDate(now), overdue: false, returnedReason: "", log: addLog("자료 최종 제출") };
    go("wait");
    toast("자료가 접수되었습니다.");
  });

  // ---------- 이벤트: 직원 ----------
  // 기존 XML 다운로드: 고객 자료(data.xml + 첨부)를 {업체명}.zip 으로 한 번에 — 실서버는 xmlDownload.php
  $("#btnXmlDown").addEventListener("click", () => { state = { ...state, log: addLog("자료 한 번에 내려받기 (XML·zip)") }; render();
    toast(`${($(".sb-brand b") || {}).textContent || "고객"}.zip 을 내려받았습니다.`); });
  // 기존 XML 업로드: 직원이 LLM으로 변환한 zip 을 올리면 메뉴·페이지에 반영 — 실서버는 xmlUpload.php (작업 아이디 확인 후 반영)
  const xmlUpload = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
    if (!/\.(zip|xml)$/i.test(f.name)) { toast("zip 또는 xml 파일을 올려 주세요."); return; }
    setState({ bulkStatus: "aiDone", pages: stepUI.aiPages(), log: addLog(`변환 결과 올림 (${f.name}) · 결과 반영`) });
    toast("변환 결과를 반영했습니다. 결과를 확인하고 검증해 주세요."); };
  $("#xmlUpFile").addEventListener("change", xmlUpload);
  $("#xmlUpFile2").addEventListener("change", xmlUpload);
  // 자료 보완이 필요할 때: 고객 접수화면 다시 열기(올린 자료·설명·메인 디자인은 그대로)
  $("#btnReturn").addEventListener("click", () => setState({ bulkStatus: "draft", returnedReason: "reopened", log: addLog("고객 접수화면 다시 열어줌") }));
  // 공개 = 정리 결과를 고객에게 보여줌. 자료 완료 쪽지는 고객의 [자료 등록 마치기] 제출 시점에 발송(두 방식 공통)
  const publish = () => { state = { ...state, bulkStatus: "published", log: addLog("검증 완료 · 고객 공개") }; go("step"); toast("고객에게 공개했습니다."); };
  $("#btnPublish").addEventListener("click", publish);
  $("#btnReview").addEventListener("click", () => go("step"));

  // ---------- 완료 ----------
  function renderDone() {
    const left = ESSENTIAL.length - state.done.length;
    $("#doneEssStep").className = left ? "cur" : "done";
    $("#doneSchedStep").className = left ? "" : "cur";
    $("#doneMsg").className = "due" + (left ? " late" : "");
    $("#doneMsg").textContent = left
      ? `필수정보 ${left}개가 남아 있습니다. 모두 입력하시면 제작 일정이 배정됩니다.`
      : "필수정보까지 모두 완료되었습니다. 담당자가 제작 일정을 배정해 연락드립니다.";
    $("#doneEssBtn").classList.toggle("hide", !left);
    $("#doneStaffName").textContent = state.staffInCharge.name;
    $("#doneStaffExt").textContent = state.staffInCharge.ext;
  }
  // ---------- 최종 제출 · 검수 (두 방식 공통) ----------
  $("#btnFinish").addEventListener("click", () => {
    const left = ESSENTIAL.length - state.done.length;
    const pr = stepUI.progress(), fixN = pr.fix.main + pr.fix.sitemap + pr.fix.sub;
    $("#finishSum").replaceChildren(
      h("div", {}, `${state.reviewRound ? `${state.reviewRound + 1}회차 재제출 · ` : ""}진행 방식: ${state.mode === "bulk" ? "한 번에 보내기" : "단계별"}`),
      h("div", { class: pr.sub ? "" : "warn-t" }, `홈페이지 자료: 페이지 ${pr.pagesDone} / ${pr.pagesTotal} 입력${pr.untyped ? ` · 유형 미선택 ${pr.untyped}개` : ""}${pr.mainDesign ? "" : " · 메인 디자인 미선택"}${pr.mainDesign && !pr.main ? " · 메인 문구·첨부 없음" : ""}`),
      fixN ? h("div", { class: "warn-t" }, `담당자 보완 요청 ${fixN}건이 남아 있습니다`) : "",
      h("div", {}, `필수정보 ${left ? `${left}개 남음 (검수와 별개로 나중에 입력 가능)` : "완료"}`));
    $("#finishDue").textContent = fmt(dueDate(new Date()));
    // 메인 디자인은 제공 샘플 중 하나를 반드시 골라야 제출 가능 (단계별 진행. 한 번에 보내기는 직원 정리 결과에 포함)
    const blocked = state.mode === "step" && !pr.mainDesign;
    $("#finishBlock").classList.toggle("hide", !blocked);
    $("#finishAgree").checked = false; $("#finishAgree").disabled = blocked; $("#finishOk").disabled = true;
    modal("#finishModal", true);
  });
  $("#finishAgree").addEventListener("change", (e) => { $("#finishOk").disabled = !e.target.checked; });
  $("#finishCancel").addEventListener("click", () => modal("#finishModal", false));
  $("#finishOk").addEventListener("click", () => {
    const now = new Date(), round = state.reviewRound + 1;
    modal("#finishModal", false);
    state = { ...state, review: "reviewing", reviewRound: round, reviewAt: now, reviewDue: dueDate(now), reviewComment: "",
      log: [...addLog(`자료 등록 마치기 (${round}회차 제출)`),
        `${fmtTime(now)} [시스템] 자료 완료 쪽지 발송 → 자료수집 담당자 (${round}회차 · 필수정보 ${state.done.length}/${ESSENTIAL.length})`] };
    go("review");
    toast("제출되었습니다. 담당자가 검수를 시작합니다.");
  });
  function renderReview() {
    if (state.review !== "reviewing") return;
    const staff = state.role === "staff";
    $("#rvStaffPanel").classList.toggle("hide", !staff);
    $("#rvTitle").textContent = staff ? `최종 검수 대기 (${state.reviewRound}회차 제출)` : "담당자가 등록하신 자료를 검수하고 있습니다";
    $("#rvDue").textContent = `영업일 기준 1일 · 완료 예정 ${fmt(state.reviewDue)} (제출 ${fmtTime(state.reviewAt)})`;
    $("#rvRound").textContent = state.reviewRound > 1 ? `${state.reviewRound}회차 제출 (보완 후 재제출)` : "1회차 제출";
    $("#rvEssCta").classList.toggle("hide", staff || state.done.length === ESSENTIAL.length);
    if (completeArmed !== state.reviewRound) resetComplete();
    const marks = Object.values(stepUI.liveMarks()), fixN = marks.filter((m) => m.st === "fix").length;
    $("#rvMarks").textContent = `단위 검수: 검수완료 ${marks.filter((m) => m.st === "ok").length} · 보완요청 ${fixN}`
      + (fixN ? ` — 남은 보완요청은 [보완 요청 · 다시 열기]로 고객에게 전달하거나, 확인 후 검수 완료하세요.` : "");
    $("#rvMarks").classList.toggle("warn", fixN > 0);
    $("#rvLog").replaceChildren(...state.log.map((l) => h("li", {}, l)));
  }
  $("#btnRvView").addEventListener("click", () => go("step"));
  $("#btnReopen").addEventListener("click", () => { $("#reopenText2").value = ""; $("#reopenOk").disabled = true; modal("#reopenModal", true); });
  $("#reopenText2").addEventListener("input", (e) => { $("#reopenOk").disabled = !e.target.value.trim(); });
  $("#reopenCancel").addEventListener("click", () => modal("#reopenModal", false));
  $("#reopenOk").addEventListener("click", () => {
    const text = $("#reopenText2").value.trim();
    modal("#reopenModal", false);
    resetComplete();
    state = { ...state, review: "editing", reviewComment: text, log: addLog(`보완 요청 · 다시 열기 — ${text}`) };
    go("step");
    toast("고객에게 다시 열었습니다.");
  });
  let completeArmed = 0;   // 확인을 누른 회차 (회차가 바뀌거나 다시 열면 풀림)
  const resetComplete = () => { completeArmed = 0; $("#btnComplete").textContent = "검수 완료 · 전체 완료"; $("#btnComplete").classList.remove("danger"); };
  $("#btnComplete").addEventListener("click", () => {
    const fixN = Object.values(stepUI.liveMarks()).filter((m) => m.st === "fix").length;
    if (fixN && completeArmed !== state.reviewRound) {  // 남은 보완요청이 있으면 한 번 더 확인
      completeArmed = state.reviewRound; $("#btnComplete").textContent = `보완요청 ${fixN}건 남음 · 그래도 전체 완료`; $("#btnComplete").classList.add("danger"); return;
    }
    resetComplete();
    const left = ESSENTIAL.length - state.done.length;
    // 완료하면 남은 보완요청은 처리된 것으로 정리 (완료 화면에 옛 보완 문구가 남지 않게)
    const marks = Object.fromEntries(Object.entries(stepUI.liveMarks()).map(([k, m]) => [k, m.st === "fix" ? { st: "ok", text: "" } : m]));
    state = { ...state, marks, review: "completed", log: addLog(`검수 완료 · 전체 완료 처리${left ? ` (필수정보 ${left}개 미완료 → 일정 배정 대기)` : ""}`) };
    go("done");
  });
  $("#doneBack").addEventListener("click", () => go("step"));

  // ---------- 단계별: 다음 단계 · 직원 단위 검수 ----------
  $("#btnNext").addEventListener("click", () => {
    const nextKey = STEP_KEYS[STEP_KEYS.indexOf(state.step) + 1];
    if (!nextKey) { stepUI.nextTodo(); return; }
    if (nextKey) setState({ step: nextKey, checked: state.role === "customer" && state.bulkStatus === "published" && !state.checked.includes(nextKey) ? [...state.checked, nextKey] : state.checked });
  });
  // 단계 카드: 키보드(Enter·Space)로도 이동
  document.addEventListener("keydown", (e) => { const pv = e.target.closest && e.target.closest('[data-pv][role="button"]');
    if (pv && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pv.click(); } });
  $("#stepTabs").addEventListener("keydown", (e) => { const li = e.target.closest("li"); if (!li || (e.key !== "Enter" && e.key !== " ")) return; e.preventDefault(); li.click(); });
  $("#sbComment").addEventListener("input", (e) => { $("#sbFix").disabled = !e.target.value.trim(); });
  const markUnit = (st, text) => {
    const unit = stepUI.unitKey(); if (unit == null) return;
    state = { ...state, marks: { ...state.marks, [unit]: { st, text } }, log: addLog(`${stepUI.unitName()} ${st === "ok" ? "검수완료" : "보완요청 — " + text}`) };
    resetComplete();   // 검수 내용이 바뀌면 [그래도 전체 완료] 확인을 다시 받음
    $("#sbComment").value = ""; $("#sbFix").disabled = true; render();
    toast(st === "ok" ? "검수완료로 표시했습니다." : "보완요청을 남겼습니다.");
  };
  $("#sbOk").addEventListener("click", () => markUnit("ok", ""));
  $("#sbFix").addEventListener("click", () => markUnit("fix", $("#sbComment").value.trim()));

  // ---------- 교회 측 담당자: 정보 수정 · 직원 문자/메일 ----------
  $("#ccEdit").addEventListener("click", () => {
    $("#cmName").value = state.contact.name; $("#cmPhone").value = state.contact.phone; $("#cmMail").value = state.contact.email;
    modal("#contactModal", true); $("#cmName").focus();
  });
  $("#cmCancel").addEventListener("click", () => modal("#contactModal", false));
  $("#cmSave").addEventListener("click", () => {
    modal("#contactModal", false);
    setState({ contact: { name: $("#cmName").value.trim(), phone: $("#cmPhone").value.trim(), email: $("#cmMail").value.trim() } });
    toast("담당자 정보를 저장했습니다.");
  });
  let sendKind = "sms";
  const SMS_MAX = 90;   // 단문 기준 (장문 전환은 그룹웨어 문자 발송 규칙을 따름)
  const updateSendCount = () => {
    const n = $("#sdBody").value.length;
    $("#sdCount").textContent = sendKind === "sms" ? `${n}자${n > SMS_MAX ? " · 장문으로 보냅니다" : ""}` : "";
    $("#sdOk").disabled = !$("#sdBody").value.trim() || (sendKind === "mail" && !$("#sdSubject").value.trim());
  };
  function openSend(kind) {
    sendKind = kind; const c = state.contact;
    $("#sdTitle").textContent = kind === "sms" ? "문자 보내기" : "메일 보내기";
    $("#sdTo").textContent = `${c.name} · ${kind === "sms" ? c.phone : c.email}`;
    $("#sdSubject").classList.toggle("hide", kind === "sms");
    $("#sdSubject").value = kind === "mail" ? "[홈페이지 자료 안내] " : "";
    $("#sdBody").value = ""; updateSendCount();
    modal("#sendModal", true); $("#sdBody").focus();
  }
  $("#ccSms").addEventListener("click", () => openSend("sms"));
  $("#ccEmail").addEventListener("click", () => openSend("mail"));
  $("#sdBody").addEventListener("input", updateSendCount);
  $("#sdSubject").addEventListener("input", updateSendCount);
  $("#sdCancel").addEventListener("click", () => modal("#sendModal", false));
  $("#sdOk").addEventListener("click", () => {
    modal("#sendModal", false);
    const label = sendKind === "sms" ? "문자" : "메일";
    state = { ...state, log: addLog(`${label} 발송 → ${state.contact.name}`) }; render();
    toast(`${label}를 보냈습니다.`);
  });

  // ---------- 시뮬레이션 ----------
  $("#simOverdue").addEventListener("click", () => setState({ overdue: !state.overdue }));
  $("#resetDemo").addEventListener("click", () => { state = initial(); $("#svcPick").value = state.svc; $("#buildPick").value = state.build;
    clearTimeout(saveTimer); $("#saveText").textContent = "입력한 내용은 자동 저장됩니다"; $("#toast").classList.add("hide"); render(); });
  $("#svcPick").addEventListener("change", (e) => setState({ svc: e.target.value }));
  // 구축유형(신규/리뉴얼): 실서버는 구축신청 정보로 정해짐 → 시작 메뉴가 달라짐
  $("#buildPick").addEventListener("change", (e) => { const b = e.target.value;
    setState({ build: b, ...stepUI.menusPatch(null, null, b) });
    toast(b === "renewal" ? "리뉴얼: 기존 홈페이지 메뉴로 시작합니다." : "신규: 고른 프로그램·게시판으로 기본 메뉴를 만듭니다."); });

  render();
})();
