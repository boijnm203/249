(function () {
  var appEl = document.getElementById("app");
  var state = { screen: "home", session: null, modal: false, toast: "", heard: -1, fanfare: "", lastPhase: "", fbTick: -1, fbTitle: "", tipKey: "", tipText: "", homeTip: "" };
  var audioCtx = null;
  var C = UI.COPY;
  var icon = UI.icon;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function nums(s) {
    return esc(s).replace(/(\d+)/g, '<bdi dir="ltr">$1</bdi>');
  }

  function credit() {
    return '<p class="credit">' + esc(C.credit) + "</p>";
  }

  function marwanBubble(ctx) {
    var key = [ctx.phase, ctx.lessonId || "", ctx.atomId || "", ctx.ok === true ? "1" : ctx.ok === false ? "0" : "x", ctx.stable || ""].join("|");
    if (state.tipKey !== key) {
      state.tipKey = key;
      state.tipText = Marwan.tip(ctx);
    }
    var mood = Marwan.mood(ctx.phase, ctx.ok);
    return '<aside class="marwan mood-' + mood + '" aria-label="مروان">' +
      '<div class="marwan-avatar">' + Marwan.avatar + "</div>" +
      '<div class="marwan-bubble"><span class="marwan-name">مروان</span><p>' + esc(state.tipText) + "</p></div>" +
      "</aside>";
  }

  function tone(ok) {
    try {
      if (!Storage.load().sound) return;
      var ctx = audioCtx || (audioCtx = new (window.AudioContext || window.webkitAudioContext)());
      function beep(freq, at, dur) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = freq;
        g.gain.value = 0.04;
        o.connect(g);
        g.connect(ctx.destination);
        o.start(ctx.currentTime + at);
        o.stop(ctx.currentTime + at + dur);
      }
      if (ok) { beep(660, 0, 0.1); beep(880, 0.11, 0.12); }
      else beep(196, 0, 0.18);
    } catch (e) { /* الصوت اختياري */ }
  }

  function fanfare() {
    try {
      if (!Storage.load().sound) return;
      var ctx = audioCtx || (audioCtx = new (window.AudioContext || window.webkitAudioContext)());
      [523, 659, 784].forEach(function (freq, i) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.frequency.value = freq;
        g.gain.value = 0.04;
        o.connect(g);
        g.connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.12);
        o.stop(ctx.currentTime + i * 0.12 + 0.18);
      });
    } catch (e) { /* الصوت اختياري */ }
  }

  function toast(msg) {
    state.toast = msg;
    render();
    setTimeout(function () {
      state.toast = "";
      render();
    }, 2000);
  }

  function masteredCount(data) {
    return COURSE.lessons.filter(function (l) { return data.mastered[l.id]; }).length;
  }

  function lessonState(data, index) {
    var lesson = COURSE.lessons[index];
    var open = index === 0 || !!data.mastered[COURSE.lessons[index - 1].id];
    var done = !!data.mastered[lesson.id];
    var current = open && !done && COURSE.lessons.slice(0, index).every(function (l) { return data.mastered[l.id]; });
    return { open: open, done: done, current: current };
  }

  function nextOpenLesson(data) {
    for (var i = 0; i < COURSE.lessons.length; i++) {
      var st = lessonState(data, i);
      if (st.open && !st.done) return COURSE.lessons[i];
    }
    return null;
  }

  function cta(buttons) {
    if (!buttons || !buttons.length) return "";
    return '<div class="cta"><div class="cta-inner">' + buttons.join("") + "</div></div>";
  }

  function primaryBtn(act, label, extra) {
    return '<button class="primary' + (extra || "") + '" data-primary="1" data-act="' + act + '">' + esc(label) + "</button>";
  }

  function hearts(n) {
    var html = "";
    for (var i = 0; i < COURSE.hearts; i++) {
      html += '<span class="heart-wrap' + (i < n ? "" : " off") + '">' + icon("heart") + "</span>";
    }
    return html;
  }

  function orbInner(st, index) {
    if (st.done) return icon("check");
    if (!st.open) return icon("lock");
    if (st.current) return icon("play");
    return '<span class="orb-num">' + (index + 1) + "</span>";
  }

  function renderHome() {
    var data = Storage.load();
    var rank = Storage.rankOf(data);
    var goalPct = Math.min(100, Math.round((data.xpToday / COURSE.dailyGoal) * 100));
    var weak = Object.keys(data.weak).length;
    var done = masteredCount(data);
    var total = COURSE.lessons.length;
    var next = COURSE.ranks.filter(function (r) {
      return done < r.min || (r.exam && !data.examPassed && done >= r.min);
    })[0];
    var hint = next
      ? (next.exam ? C.homeHintExam + next.title : C.homeHintRank + next.min + C.homeHintRankTail + next.title)
      : C.homeHintDone;
    var examReady = COURSE.lessons.every(function (l) { return data.mastered[l.id]; });
    var current = nextOpenLesson(data);
    var cheer = current
      ? "يلا نكمّل المسار"
      : examReady && !data.examPassed
        ? "ورّينا مستواك في الاختبار"
        : "ما شاء الله، المسار ماشي";

    var items = COURSE.lessons.map(function (lesson, index) {
      var st = lessonState(data, index);
      var cls = "path-item" + (st.done ? " mastered" : st.open ? " open" : " locked") + (st.current ? " current" : "") + (data.needsReview[lesson.id] ? " flag" : "");
      var status = st.done ? C.statusDone : st.open ? (st.current ? C.statusNow : C.statusOpen) : C.statusLocked;
      if (data.needsReview[lesson.id]) status = C.statusFlag;
      return '<button class="' + cls + '" data-act="open-lesson" data-id="' + lesson.id + '"><span class="orb">' + orbInner(st, index) + '</span><span><strong>' + esc(lesson.title) + "</strong><small>" + esc(lesson.blurb) + " · " + status + "</small></span></button>";
    }).join("");

    var examCls = "path-item exam-node" + (data.examPassed ? " mastered" : examReady ? " open current" : " locked");
    var examOrb = data.examPassed ? icon("check") : icon("exam");
    var examSub = data.examPassed ? C.examDone : examReady ? C.examReady : C.examLocked + total + C.examLockedTail;

    var foot = [];
    if (current) foot.push(primaryBtn("open-lesson", C.startLesson + current.title));
    else if (examReady && !data.examPassed) foot.push(primaryBtn("exam", C.startExam));
    else if (weak) foot.push(primaryBtn("review", C.startReview));
    foot.push('<p class="credit-bar">' + esc(C.credit) + "</p>");

    var reviewBadge = weak ? '<span class="badge">' + weak + "</span>" : "";

    return '<div class="shell home">' +
      '<div class="app-bar"><div class="brand"><span class="brand-mark">' + icon("path") + "</span><span><strong>" + esc(COURSE.title) + "</strong><small>" + nums(done + " من " + total) + " · " + esc(rank.title) + "</small></span></div>" +
      '<button class="chip-btn" data-act="sound">' + (data.sound ? icon("sound") : icon("mute")) + "</button></div>" +
      '<p class="cheer-line">' + esc(cheer) + "</p>" +
      marwanBubble({ phase: "home", stable: "home-" + done + "-" + (current ? current.id : "end") }) +
      '<section class="stats">' +
      '<div class="meters"><div class="meter">' + icon("points") + "<span>" + C.points + "</span><b>" + nums(String(data.xp)) + "</b></div>" +
      '<div class="meter">' + icon("streak") + "<span>" + C.streak + "</span><b>" + nums(data.streak + C.day) + "</b></div></div>" +
      '<div class="goal"><div class="bar"><span style="width:' + goalPct + '%"></span></div>' +
      "<small>" + nums(data.xpToday + " من " + COURSE.dailyGoal + C.ofToday) + " · " + nums(hint) + "</small></div>" +
      "</section>" +
      '<div class="path">' +
      '<button class="path-item open review-node" data-act="review"><span class="orb">' + icon("review") + reviewBadge + '</span><span><strong>' + C.reviewTitle + "</strong><small>" + (weak ? C.reviewBusy : C.reviewEmpty) + "</small></span></button>" +
      items +
      '<button class="' + examCls + '" data-act="exam"><span class="orb">' + examOrb + '</span><span><strong>' + C.examTitle + "</strong><small>" + examSub + "</small></span></button></div>" +
      '<p class="about-line">' + esc(COURSE.university) + " · " + esc(COURSE.teacher) + "</p>" +
      cta(foot) +
      "</div>";
  }

  function renderQuestion(q) {
    if (!q) return "";
    var html = '<p class="prompt">' + esc(q.prompt) + "</p>";
    if (q.type === "bool") {
      html += '<div class="bools">';
      [["صح", "true"], ["خطأ", "false"]].forEach(function (pair) {
        var val = pair[1] === "true";
        var cls = "bool";
        if (q.locked) {
          if (q.reveal === val) cls += " good";
          else if (q.picked === val) cls += " bad";
        }
        html += '<button class="' + cls + '" data-act="submit-bool" data-val="' + pair[1] + '"' + (q.locked ? " disabled" : "") + ">" + pair[0] + "</button>";
      });
      html += "</div>";
    } else if (q.type === "choice" || q.type === "fill") {
      html += '<div class="options">';
      q.options.forEach(function (opt, i) {
        var cls = "option";
        if (!q.locked && q.draft.choice === i) cls += " selected";
        if (q.locked && opt === q.reveal) cls += " good";
        else if (q.locked && opt === q.picked) cls += " bad";
        html += '<button class="' + cls + '" data-act="quick-pick" data-i="' + i + '"' + (q.locked ? " disabled" : "") + ">" + esc(opt) + "</button>";
      });
      html += "</div>";
    } else if (q.type === "order") {
      html += '<p class="muted">' + C.orderHint + '</p><div class="slots">';
      q.draft.order.forEach(function (idx, pos) {
        html += '<button class="chip selected" data-act="remove-order" data-i="' + pos + '">' + (pos + 1) + ". " + esc(q.options[idx]) + "</button>";
      });
      html += '</div><div class="pool">';
      q.options.forEach(function (opt, i) {
        if (q.draft.order.indexOf(i) !== -1) return;
        html += '<button class="chip" data-act="add-order" data-i="' + i + '">' + esc(opt) + "</button>";
      });
      html += "</div>";
      if (q.locked && Array.isArray(q.reveal)) html += '<p class="muted">' + C.orderReveal + esc(q.reveal.join(" ← ")) + "</p>";
    } else if (q.type === "match") {
      html += '<p class="muted">' + C.matchHint + '</p><div class="pair-row">';
      q.lefts.forEach(function (left, i) {
        var cls = "pair" + (q.draft.pending === i ? " selected" : "");
        var got = q.draft.match[left] ? '<span class="assigned">' + esc(q.draft.match[left]) + "</span>" : "";
        html += '<button class="' + cls + '" data-act="pick-left" data-i="' + i + '"' + (q.locked ? " disabled" : "") + ">" + esc(left) + got + "</button>";
      });
      html += '</div><div class="rights">';
      q.rights.forEach(function (right, i) {
        html += '<button class="option" data-act="pick-right" data-i="' + i + '"' + (q.locked ? " disabled" : "") + ">" + esc(right) + "</button>";
      });
      html += "</div>";
      if (q.locked && q.pairs) {
        html += '<p class="muted">' + q.pairs.map(function (p) { return esc(p[0]) + " ← " + esc(p[1]); }).join("<br>") + "</p>";
      }
    }
    return html;
  }

  function renderSession() {
    var s = state.session;
    var v = s.view();
    if (v.phase === "feedback" && v.tick !== state.heard) {
      state.heard = v.tick;
      tone(v.feedback && v.feedback.ok);
      state.fbTick = v.tick;
      state.fbTitle = v.feedback && v.feedback.ok ? UI.okLine() : UI.badLine();
    }
    if (v.phase === "result" && v.result && v.result.passed && state.fanfare !== v.mode + v.tick) {
      state.fanfare = v.mode + v.tick;
      fanfare();
    }

    var head =
      '<div class="session-top"><div class="top">' +
      '<button class="ghost icon-btn" data-act="ask-exit">' + icon("exit") + " " + C.exit + "</button>" +
      '<div class="top-mid"><strong>' + esc(v.title) + '</strong><div class="muted">' + nums(v.step) +
      (v.combo > 1 ? ' · <span class="combo">×<bdi dir="ltr">' + v.combo + "</bdi></span>" : "") +
      "</div></div>" +
      (v.hearts === null ? "<span></span>" : '<div class="hearts" dir="ltr">' + hearts(v.hearts) + "</div>") +
      '</div><div class="progress" style="margin-top:8px"><span style="width:' + Math.round(v.progress * 100) + '%"></span></div></div>';

    var body = '<p class="eyebrow">' + esc(v.banner || "") + "</p>";
    var tipPhase = v.phase;
    var tipOk = v.feedback ? v.feedback.ok : (v.result ? v.result.passed : undefined);
    if (v.phase === "feedback") tipPhase = "feedback";
    else if (v.phase === "result") tipPhase = "result";
    else if (v.phase === "replay-teach") tipPhase = "teach";
    else if (v.phase === "replay-ask" || v.phase === "repair" || v.phase === "check") tipPhase = "ask";
    else if (v.mode === "review" && (v.phase === "teach" || v.phase === "ask")) tipPhase = v.phase === "teach" ? "review" : "ask";
    else if (v.mode === "exam" && v.phase === "ask") tipPhase = "exam";

    if (v.empty) {
      body += marwanBubble({ phase: "review" });
      body += '<div class="card"><h2>' + icon("check", "inline") + " " + C.reviewEmptyCard + "</h2><p>" + C.reviewEmptyBody + "</p></div>";
    }

    if (v.teach || v.question || v.recovery || v.bridge || v.result) {
      body += marwanBubble({
        phase: tipPhase,
        lessonId: v.lessonId,
        atomId: v.phase === "teach" || v.phase === "replay-teach" ? v.atomId : (v.phase === "ask" || v.phase === "repair" ? v.atomId : null),
        ok: tipOk
      });
    }

    if (v.teach) body += '<div class="card"><h2>' + (v.part ? nums(C.partWord + v.part) : C.reviewWord) + "</h2><p>" + esc(v.teach) + "</p></div>";
    if (v.question) body += '<div class="card' + (v.feedback && !v.feedback.ok ? " shake" : "") + '">' + renderQuestion(v.question) + "</div>";
    if (v.feedback) {
      var title = state.fbTick === v.tick ? state.fbTitle : (v.feedback.ok ? C.feedbackOkTitle : C.feedbackBadTitle);
      body +=
        '<div class="feedback' + (v.feedback.ok ? "" : " bad") + '"><strong>' +
        (v.feedback.ok ? icon("check", "inline") : icon("wrong", "inline")) + " " + esc(title) +
        "</strong><p>" + esc(v.feedback.explain) + "</p>" +
        (v.feedback.gain ? "<p>+" + v.feedback.gain + " نقطة</p>" : "") +
        "</div>";
    }
    if (v.recovery) {
      body +=
        '<div class="card"><h2>' + nums(C.recoveryTitle + v.recovery.index + C.ofWord + v.recovery.total) +
        "</h2><p>" + esc(v.recovery.text) +
        '</p><p class="muted">' + C.recoveryHint + "</p></div>";
    }
    if (v.bridge) body += '<div class="card"><h2>' + C.bridgeTitle + "</h2><p>" + esc(v.bridge) + "</p></div>";

    var foot = [];
    if (v.result) {
      var r = v.result;
      var bits = "";
      if (r.passed) {
        bits = '<div class="confetti">' + [0, 1, 2, 3, 4, 5].map(function (n) {
          return '<i style="right:' + (10 + n * 14) + "%;background:" + (n % 2 ? "#b8893d" : "#1f7a4d") + ";animation-delay:" + n * 40 + 'ms"></i>';
        }).join("") + "</div>";
      }
      var headline = r.review ? C.resultReview : r.passed ? UI.passLine() : UI.failLine();
      body +=
        '<div class="card">' + bits +
        '<div class="result-mark' + (r.passed ? "" : " fail") + '">' + (r.passed ? icon("celebrate") : icon("review")) + "</div>" +
        "<h2>" + esc(headline) + "</h2>" +
        "<p>" + (r.review ? nums(C.fixedCards + r.fixed + C.fixedCardsTail) : nums(C.masteryLine + r.pct + "٪ · +" + r.xp + C.pointsRound)) + "</p>";
      if (r.mainPct !== undefined && r.mainPct !== r.pct) body += '<p class="muted">' + nums(C.firstRound + r.mainPct + "٪.") + "</p>";
      if (r.notes && r.notes.length && !r.passed) body += '<ul class="notes">' + r.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
      if (r.missed && r.missed.length) {
        body += "<p>" + C.missLessons + '</p><div class="options">';
        r.missed.forEach(function (id) {
          var lesson = COURSE.lessons.filter(function (l) { return l.id === id; })[0];
          body += '<button class="option" data-act="open-lesson" data-id="' + id + '">' + esc(lesson ? lesson.title : id) + "</button>";
        });
        body += "</div>";
      }
      body += credit() + "</div>";
      if (r.canRetry) foot.push(primaryBtn("retry-replay", C.retryWeak));
      if (r.passed && !r.review) {
        var nxt = nextOpenLesson(Storage.load());
        if (nxt) foot.push(primaryBtn("open-lesson", C.continueNext + nxt.title));
        else if (COURSE.lessons.every(function (l) { return Storage.load().mastered[l.id]; }) && !Storage.load().examPassed) {
          foot.push(primaryBtn("exam", C.goExam));
        }
      }
      foot.push('<button class="primary gold" data-act="home">' + C.home + "</button>");
    }

    if (v.empty || v.phase === "done") {
      body += credit();
      foot.push('<button class="primary gold" data-act="home">' + C.home + "</button>");
    }

    if (v.primary && v.phase !== "result") {
      var disabled = v.primary.disabled ? " disabled" : "";
      foot.push('<button class="primary" data-primary="1" data-act="' + v.primary.act + '"' + disabled + ">" + esc(v.primary.label) + "</button>");
    }

    return '<div class="shell sheet">' + head + body + cta(foot) + "</div>";
  }

  function render() {
    var html = state.screen === "home" ? renderHome() : renderSession();
    if (state.modal) {
      html +=
        '<div class="modal-back"><div class="modal"><h2>' + C.modalTitle + "</h2><p>" + C.modalBody + "</p>" +
        '<div class="row"><button class="option" data-act="exit-yes">' + C.modalYes + '</button><button class="option selected" data-act="exit-no">' + C.modalNo + "</button></div></div></div>";
    }
    if (state.toast) html += '<div class="toast">' + esc(state.toast) + "</div>";
    appEl.innerHTML = html;
  }

  function goHome() {
    state.screen = "home";
    state.session = null;
    state.modal = false;
    render();
  }

  function openLesson(id) {
    var index = COURSE.lessons.findIndex(function (l) { return l.id === id; });
    if (index < 0) return;
    var info = lessonState(Storage.load(), index);
    if (!info.open) { toast(C.toastLocked); return; }
    state.session = Engine.startLesson(id);
    state.screen = "session";
    state.heard = -1;
    state.modal = false;
    render();
    window.scrollTo(0, 0);
  }

  appEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var act = btn.getAttribute("data-act");
    var id = btn.getAttribute("data-id");

    if (act === "exit-no") { state.modal = false; render(); return; }
    if (act === "exit-yes" || act === "home") { goHome(); return; }
    if (act === "ask-exit") {
      if (!state.session || state.session.view().phase === "result" || state.session.view().empty || state.session.view().phase === "done") goHome();
      else { state.modal = true; render(); }
      return;
    }
    if (state.modal) return;

    if (act === "sound") { Storage.toggleSound(); render(); return; }

    if (act === "review") {
      state.session = Engine.startReview();
      state.screen = "session";
      state.heard = -1;
      render();
      window.scrollTo(0, 0);
      return;
    }

    if (act === "exam") {
      var data = Storage.load();
      var ready = COURSE.lessons.every(function (l) { return data.mastered[l.id]; });
      if (!ready) {
        toast(C.toastExam + COURSE.lessons.length + C.toastExamTail);
        return;
      }
      state.session = Engine.startExam();
      state.screen = "session";
      state.heard = -1;
      render();
      window.scrollTo(0, 0);
      return;
    }

    if (act === "open-lesson") {
      var lessonId = id;
      if (!lessonId) {
        var cur = nextOpenLesson(Storage.load());
        if (!cur) return;
        lessonId = cur.id;
      }
      openLesson(lessonId);
      return;
    }

    if (!state.session) return;

    if (act === "quick-pick" && state.session.view().phase !== "feedback") {
      state.session.tap("pick", btn.getAttribute("data-i"));
      state.session.tap("submit");
    } else {
      state.session.tap(act, btn.getAttribute("data-val") || btn.getAttribute("data-i"));
    }

    if (act === "add-order" && state.session.ready()) state.session.tap("submit");
    if (act === "pick-right" && state.session.ready()) state.session.tap("submit");

    var phase = state.session.view().phase;
    if (state.lastPhase !== phase) {
      state.lastPhase = phase;
      window.scrollTo(0, 0);
    }
    render();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || state.modal) return;
    var primary = appEl.querySelector("[data-primary]:not([disabled])");
    if (primary) primary.click();
  });

  render();
})();
