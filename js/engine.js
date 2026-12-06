(function (root) {
  var COURSE = root.COURSE;
  var Storage = root.Storage;

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function isCorrect(q, payload) {
    if (!q) return false;
    if (q.type === "choice" || q.type === "fill") return payload === q.answer;
    if (q.type === "bool") return payload === q.answer;
    if (q.type === "order") {
      return Array.isArray(payload) && payload.join("\u0001") === q.answer.join("\u0001");
    }
    if (q.type === "match") {
      if (!payload) return false;
      return q.pairs.every(function (p) { return payload[p[0]] === p[1]; });
    }
    return false;
  }

  function prepare(q) {
    var shown = { type: q.type, prompt: q.prompt, explain: q.explain };
    if (q.type === "choice" || q.type === "fill" || q.type === "order") shown.options = shuffle(q.options);
    if (q.type === "match") {
      shown.lefts = q.pairs.map(function (p) { return p[0]; });
      shown.rights = shuffle(q.pairs.map(function (p) { return p[1]; }));
    }
    return shown;
  }

  function gainFor(kind, combo) {
    var base = kind === "ask" || kind === "check" ? 10 : 5;
    return base + Math.min(Math.max(combo - 1, 0), 5) * 2;
  }

  function freshDraft() {
    return { choice: null, order: [], match: {}, pending: null };
  }

  function LessonSession(lesson) {
    this.mode = "lesson";
    this.lesson = lesson;
    this.atoms = lesson.atoms;
    this.i = 0;
    this.atom = lesson.atoms[0];
    this.phase = "teach";
    this.kind = "ask";
    this.question = null;
    this.shown = null;
    this.draft = freshDraft();
    this.combo = 0;
    this.hearts = COURSE.hearts;
    this.xp = 0;
    this.graded = [];
    this.weakIds = {};
    this.checkpoint = [];
    this.ci = 0;
    this.replay = [];
    this.ri = 0;
    this.replayGraded = [];
    this.replayWeak = {};
    this.misses = [];
    this.missKeys = {};
    this.resumeToken = null;
    this.recoveryIndex = 0;
    this.after = null;
    this.feedback = null;
    this.lastPayload = null;
    this.passed = false;
    this.mainPct = 0;
    this.replayPct = null;
    this.tick = 0;
  }

  LessonSession.prototype.bump = function () { this.tick += 1; };

  LessonSession.prototype.remember = function (atom, question) {
    var explain = question.explain || atom.explain;
    var key = atom.id + "|" + explain;
    if (this.missKeys[key]) return;
    this.missKeys[key] = true;
    this.misses.push({ explain: explain });
  };

  LessonSession.prototype.loadQuestion = function (atom, question, kind, phase) {
    this.atom = atom;
    this.question = question;
    this.kind = kind;
    this.shown = prepare(question);
    this.draft = freshDraft();
    this.feedback = null;
    this.lastPayload = null;
    this.phase = phase;
  };

  LessonSession.prototype.grade = function (payload) {
    if (this.phase !== "ask" && this.phase !== "repair" && this.phase !== "check" && this.phase !== "replay-ask") return;
    var ok = isCorrect(this.question, payload);
    var atom = this.atom;
    var gain = 0;
    this.lastPayload = payload;
    if (ok) {
      this.combo += 1;
      gain = gainFor(this.kind, this.combo);
      this.xp += gain;
      Storage.addXp(gain);
      if (this.kind === "ask" || this.kind === "check") this.graded.push({ id: atom.id, ok: true });
      if (this.kind === "replay") this.replayGraded.push({ id: atom.id, ok: true });
      if (this.kind !== "repair") Storage.hitWeak(atom.id);
      this.after = this.kind === "ask" || this.kind === "repair" ? "after-atom" : this.kind === "check" ? "after-check" : "after-replay";
    } else {
      this.combo = 0;
      this.hearts = Math.max(0, this.hearts - 1);
      this.weakIds[atom.id] = true;
      Storage.miss({
        atomId: atom.id,
        lessonId: this.lesson.id,
        teach: atom.teach,
        explain: this.question.explain || atom.explain,
        question: atom.ask
      });
      this.remember(atom, this.question);
      if (this.kind === "ask" || this.kind === "check") this.graded.push({ id: atom.id, ok: false });
      if (this.kind === "replay") {
        this.replayGraded.push({ id: atom.id, ok: false });
        this.replayWeak[atom.id] = true;
      }
      if (this.kind === "ask") this.after = "repair";
      else if (this.kind === "repair") this.after = "after-atom";
      else if (this.kind === "check") this.after = "after-check";
      else this.after = "after-replay";
      if (this.hearts === 0) this.after = { recovery: true, then: this.after };
    }
    this.feedback = { ok: ok, explain: this.question.explain || atom.explain, gain: gain };
    this.phase = "feedback";
    this.bump();
  };

  LessonSession.prototype.apply = function (token) {
    if (token === "repair") {
      this.loadQuestion(this.atom, this.atom.repair, "repair", "repair");
      return;
    }
    if (token === "after-atom") {
      var idx = this.i;
      if ((idx + 1) % 3 === 0) {
        this.checkpoint = this.atoms.slice(idx - 2, idx + 1);
        this.ci = 0;
        this.loadQuestion(this.checkpoint[0], this.checkpoint[0].check, "check", "check");
        return;
      }
      if (idx + 1 >= this.atoms.length) {
        this.finishMain();
        return;
      }
      this.i = idx + 1;
      this.atom = this.atoms[this.i];
      this.phase = "teach";
      this.kind = "ask";
      this.question = null;
      this.shown = null;
      this.feedback = null;
      return;
    }
    if (token === "after-check") {
      this.ci += 1;
      if (this.ci < this.checkpoint.length) {
        var atom = this.checkpoint[this.ci];
        this.loadQuestion(atom, atom.check, "check", "check");
        return;
      }
      if (this.i + 1 >= this.atoms.length) {
        this.finishMain();
        return;
      }
      this.i += 1;
      this.atom = this.atoms[this.i];
      this.phase = "teach";
      this.kind = "ask";
      this.question = null;
      this.shown = null;
      this.feedback = null;
      return;
    }
    if (token === "after-replay") {
      this.ri += 1;
      if (this.ri >= this.replay.length) {
        this.finishReplay();
        return;
      }
      this.atom = this.replay[this.ri];
      this.phase = "replay-teach";
      this.question = null;
      this.shown = null;
      this.feedback = null;
    }
  };

  LessonSession.prototype.finishMain = function () {
    var ok = this.graded.filter(function (g) { return g.ok; }).length;
    this.mainPct = this.graded.length ? ok / this.graded.length : 0;
    if (this.mainPct >= COURSE.pass) {
      this.complete();
      return;
    }
    this.replay = this.atoms.filter(function (a) { return this.weakIds[a.id]; }, this);
    this.ri = 0;
    this.replayGraded = [];
    this.replayWeak = {};
    if (!this.replay.length) {
      this.complete();
      return;
    }
    this.phase = "bridge";
    this.feedback = null;
    this.bump();
  };

  LessonSession.prototype.finishReplay = function () {
    var ok = this.replayGraded.filter(function (g) { return g.ok; }).length;
    this.replayPct = this.replayGraded.length ? ok / this.replayGraded.length : 0;
    if (this.replayPct >= COURSE.pass) this.complete();
    else {
      this.passed = false;
      this.phase = "result";
      this.feedback = null;
      this.bump();
    }
  };

  LessonSession.prototype.complete = function () {
    this.passed = true;
    if (Storage.giveBonus("lesson:" + this.lesson.id, COURSE.lessonBonus)) this.xp += COURSE.lessonBonus;
    Storage.master(this.lesson.id);
    this.phase = "result";
    this.feedback = null;
    this.bump();
  };

  LessonSession.prototype.continue = function () {
    if (this.phase !== "feedback") return;
    var next = this.after;
    this.after = null;
    if (next && next.recovery) {
      this.resumeToken = next.then;
      this.recoveryIndex = 0;
      this.phase = "recovery";
      if (!this.misses.length) {
        this.hearts = COURSE.hearts;
        this.apply(this.resumeToken);
      }
      return;
    }
    this.apply(next);
  };

  LessonSession.prototype.tap = function (act, data) {
    if (act === "next-teach") {
      if (this.phase === "teach") this.loadQuestion(this.atoms[this.i], this.atoms[this.i].ask, "ask", "ask");
      else if (this.phase === "replay-teach") this.loadQuestion(this.replay[this.ri], this.replay[this.ri].repair, "replay", "replay-ask");
      return;
    }
    if (act === "pick" && this.question && this.phase !== "feedback") {
      this.draft.choice = Number(data);
      return;
    }
    if (act === "add-order" && this.phase !== "feedback") {
      var idx = Number(data);
      if (this.draft.order.indexOf(idx) === -1) this.draft.order.push(idx);
      return;
    }
    if (act === "remove-order" && this.phase !== "feedback") {
      this.draft.order.splice(Number(data), 1);
      return;
    }
    if (act === "pick-left" && this.phase !== "feedback") {
      this.draft.pending = Number(data);
      return;
    }
    if (act === "pick-right" && this.phase !== "feedback" && this.draft.pending !== null) {
      var left = this.shown.lefts[this.draft.pending];
      var right = this.shown.rights[Number(data)];
      Object.keys(this.draft.match).forEach(function (k) {
        if (this.draft.match[k] === right) delete this.draft.match[k];
      }, this);
      this.draft.match[left] = right;
      this.draft.pending = null;
      return;
    }
    if (act === "submit-bool" && this.phase !== "feedback") {
      this.grade(data === "true");
      return;
    }
    if (act === "submit" && this.phase !== "feedback") {
      if (!this.ready()) return;
      if (this.question.type === "choice" || this.question.type === "fill") {
        this.grade(this.shown.options[this.draft.choice]);
      } else if (this.question.type === "order") {
        this.grade(this.draft.order.map(function (i) { return this.shown.options[i]; }, this));
      } else if (this.question.type === "match") {
        this.grade(this.draft.match);
      }
      return;
    }
    if (act === "continue") this.continue();
    if (act === "recovery-next") {
      this.recoveryIndex += 1;
      if (this.recoveryIndex >= this.misses.length) {
        this.hearts = COURSE.hearts;
        this.misses = [];
        this.missKeys = {};
        var token = this.resumeToken;
        this.resumeToken = null;
        this.phase = "teach";
        this.apply(token);
      }
      return;
    }
    if (act === "start-replay" || act === "retry-replay") {
      if (act === "retry-replay") {
        this.replay = this.replay.filter(function (a) { return this.replayWeak[a.id]; }, this);
        if (!this.replay.length) {
          this.complete();
          return;
        }
      }
      this.hearts = COURSE.hearts;
      this.combo = 0;
      this.ri = 0;
      this.replayGraded = [];
      this.replayWeak = {};
      this.atom = this.replay[0];
      this.phase = "replay-teach";
      this.feedback = null;
    }
  };

  LessonSession.prototype.ready = function () {
    if (!this.question) return false;
    if (this.question.type === "choice" || this.question.type === "fill") return this.draft.choice !== null;
    if (this.question.type === "order") return this.draft.order.length === this.shown.options.length;
    if (this.question.type === "match") {
      return this.shown.lefts.every(function (left) { return !!this.draft.match[left]; }, this);
    }
    return false;
  };

  LessonSession.prototype.view = function () {
    var total = this.atoms.length * 2;
    var progress = this.graded.length / total;
    var C = (root.UI && root.UI.COPY) || {};
    var asked = this.graded.length + (this.phase === "feedback" ? 0 : 1);
    var step = (C.stepQ || "سؤال ") + Math.max(1, Math.min(asked, total)) + (C.ofWord || " من ") + total;
    if (this.phase === "teach" || this.phase === "bridge" || this.phase === "recovery") {
      step = (C.stepPart || "جزء ") + (this.i + 1) + (C.ofWord || " من ") + this.atoms.length;
    }
    if (this.phase === "replay-teach" || this.phase === "replay-ask" || (this.phase === "feedback" && this.kind === "replay")) {
      progress = this.replay.length ? this.ri / this.replay.length : 1;
      step = (C.stepFix || "تثبيت ") + (this.ri + 1) + (C.ofWord || " من ") + this.replay.length;
    }
    if (this.phase === "result" || this.phase === "bridge") progress = 1;
    var banner = C.fromLecture || "من المحاضرة";
    if (this.phase === "repair" || (this.phase === "feedback" && this.kind === "repair")) banner = C.fixInfo || "نثبّت المعلومة";
    if (this.phase === "check" || (this.phase === "feedback" && this.kind === "check")) banner = C.partReview || "مراجعة الجزء ده";
    if (this.phase.indexOf("replay") === 0 || (this.phase === "feedback" && this.kind === "replay")) banner = C.weakPart || "الجزء الضعيف";
    if (this.phase === "recovery") banner = C.heartsOut || "القلوب خلصت";
    var primary = null;
    if (this.phase === "teach" || this.phase === "replay-teach") primary = { act: "next-teach", label: C.understood || "تمام، اختبرني" };
    if (this.phase === "ask" || this.phase === "repair" || this.phase === "check" || this.phase === "replay-ask") {
      if (this.question && this.question.type !== "bool" && this.question.type !== "choice" && this.question.type !== "fill") {
        primary = { act: "submit", label: C.check || "ثبّت", disabled: !this.ready() };
      }
    }
    if (this.phase === "feedback") {
      var label = C.next || "يلا التالي";
      if (this.after === "repair") label = C.again || "أعد السؤال";
      if (this.after && this.after.recovery) label = C.reviewLines || "راجع الجمل";
      primary = { act: "continue", label: label };
    }
    if (this.phase === "bridge") primary = { act: "start-replay", label: C.fixWeak || "ثبّت الجزء الضعيف" };
    if (this.phase === "recovery") {
      primary = {
        act: "recovery-next",
        label: this.recoveryIndex + 1 >= this.misses.length ? (C.restoreHearts || "رجّع القلوب") : (C.next || "يلا التالي")
      };
    }
    var deciding = this.replayPct === null ? this.mainPct : this.replayPct;
    return {
      mode: "lesson",
      phase: this.phase,
      title: this.lesson.title,
      lessonId: this.lesson.id,
      atomId: this.atom ? this.atom.id : null,
      banner: banner,
      progress: progress,
      step: step,
      hearts: this.hearts,
      combo: this.combo,
      xp: this.xp,
      part: this.phase.indexOf("replay") === 0 ? null : (this.i + 1) + " من " + this.atoms.length,
      teach: (this.phase === "teach" || this.phase === "replay-teach") ? this.atom.teach : null,
      question: this.questionView(),
      feedback: this.phase === "feedback" ? this.feedback : null,
      recovery: this.phase === "recovery" ? {
        text: this.misses[this.recoveryIndex] ? this.misses[this.recoveryIndex].explain : "",
        index: this.recoveryIndex + 1,
        total: this.misses.length
      } : null,
      bridge: this.phase === "bridge" ? (C.bridge || "ما وصلت 80٪ بعد. بنرجع للجزء الضعيف بس، مش الدرس كله.") : null,
      result: this.phase === "result" ? {
        passed: this.passed,
        pct: Math.round(deciding * 100),
        mainPct: Math.round(this.mainPct * 100),
        xp: this.xp,
        canRetry: !this.passed,
        notes: this.atoms.filter(function (a) { return this.weakIds[a.id]; }, this).map(function (a) { return a.explain; })
      } : null,
      primary: primary,
      tick: this.tick
    };
  };

  LessonSession.prototype.questionView = function () {
    if (!this.shown || (this.phase !== "ask" && this.phase !== "repair" && this.phase !== "check" && this.phase !== "replay-ask" && this.phase !== "feedback")) return null;
    return {
      type: this.shown.type,
      prompt: this.shown.prompt,
      options: this.shown.options || null,
      lefts: this.shown.lefts || null,
      rights: this.shown.rights || null,
      draft: this.draft,
      locked: this.phase === "feedback",
      reveal: this.phase === "feedback" ? this.question.answer : null,
      pairs: this.phase === "feedback" && this.question.type === "match" ? this.question.pairs : null,
      picked: this.lastPayload
    };
  };

  function ExamSession() {
    this.mode = "exam";
    this.questions = COURSE.exam;
    this.i = 0;
    this.phase = "ask";
    this.question = COURSE.exam[0];
    this.shown = prepare(COURSE.exam[0]);
    this.draft = freshDraft();
    this.correct = 0;
    this.answered = 0;
    this.missed = {};
    this.xp = 0;
    this.combo = 0;
    this.feedback = null;
    this.lastPayload = null;
    this.passed = false;
    this.tick = 0;
  }

  ExamSession.prototype.bump = function () { this.tick += 1; };
  ExamSession.prototype.ready = LessonSession.prototype.ready;

  ExamSession.prototype.grade = function (payload) {
    if (this.phase !== "ask") return;
    var ok = isCorrect(this.question, payload);
    var gain = 0;
    this.lastPayload = payload;
    if (ok) {
      this.combo += 1;
      this.correct += 1;
      gain = gainFor("ask", this.combo);
      this.xp += gain;
      Storage.addXp(gain);
      Storage.hitWeak(this.question.id);
    } else {
      this.combo = 0;
      this.missed[this.question.lessonId] = true;
      Storage.miss({
        atomId: this.question.id,
        lessonId: this.question.lessonId,
        teach: this.question.explain,
        explain: this.question.explain,
        question: this.question
      });
    }
    this.feedback = { ok: ok, explain: this.question.explain, gain: gain };
    this.phase = "feedback";
    this.bump();
  };

  ExamSession.prototype.tap = function (act, data) {
    if (act === "pick" && this.phase === "ask") this.draft.choice = Number(data);
    if (act === "add-order" && this.phase === "ask") {
      var idx = Number(data);
      if (this.draft.order.indexOf(idx) === -1) this.draft.order.push(idx);
    }
    if (act === "remove-order" && this.phase === "ask") this.draft.order.splice(Number(data), 1);
    if (act === "pick-left" && this.phase === "ask") this.draft.pending = Number(data);
    if (act === "pick-right" && this.phase === "ask" && this.draft.pending !== null) {
      var left = this.shown.lefts[this.draft.pending];
      var right = this.shown.rights[Number(data)];
      Object.keys(this.draft.match).forEach(function (k) {
        if (this.draft.match[k] === right) delete this.draft.match[k];
      }, this);
      this.draft.match[left] = right;
      this.draft.pending = null;
    }
    if (act === "submit-bool" && this.phase === "ask") this.grade(data === "true");
    if (act === "submit" && this.phase === "ask" && this.ready()) {
      if (this.question.type === "choice" || this.question.type === "fill") this.grade(this.shown.options[this.draft.choice]);
      else if (this.question.type === "order") this.grade(this.draft.order.map(function (i) { return this.shown.options[i]; }, this));
      else if (this.question.type === "match") this.grade(this.draft.match);
    }
    if (act === "continue" && this.phase === "feedback") {
      if (this.i + 1 >= this.questions.length) {
        var pct = this.correct / this.questions.length;
        this.passed = pct >= COURSE.pass;
        if (this.passed && Storage.giveBonus("exam", COURSE.examBonus)) this.xp += COURSE.examBonus;
        Storage.setExam(this.passed, Object.keys(this.missed));
        this.phase = "result";
        this.pct = pct;
        this.bump();
        return;
      }
      this.i += 1;
      this.question = this.questions[this.i];
      this.shown = prepare(this.question);
      this.draft = freshDraft();
      this.feedback = null;
      this.lastPayload = null;
      this.phase = "ask";
    }
  };

  ExamSession.prototype.view = function () {
    var C = (root.UI && root.UI.COPY) || {};
    var primary = null;
    if (this.phase === "ask" && this.question.type !== "bool" && this.question.type !== "choice" && this.question.type !== "fill") {
      primary = { act: "submit", label: C.check || "ثبّت", disabled: !this.ready() };
    }
    if (this.phase === "feedback") primary = { act: "continue", label: this.i + 1 >= this.questions.length ? (C.result || "النتيجة") : (C.next || "يلا التالي") };
    var q = null;
    if (this.phase === "ask" || this.phase === "feedback") {
      q = {
        type: this.shown.type,
        prompt: this.shown.prompt,
        options: this.shown.options || null,
        lefts: this.shown.lefts || null,
        rights: this.shown.rights || null,
        draft: this.draft,
        locked: this.phase === "feedback",
        reveal: this.phase === "feedback" ? this.question.answer : null,
        pairs: this.phase === "feedback" && this.question.type === "match" ? this.question.pairs : null,
        picked: this.lastPayload
      };
    }
    return {
      mode: "exam",
      phase: this.phase,
      title: C.examName || "اختبار الإتقان",
      lessonId: this.question ? this.question.lessonId : null,
      atomId: this.question ? this.question.id : null,
      banner: C.examBanner || "من كل دروس المحاضرة",
      progress: this.i / this.questions.length,
      step: (C.stepQ || "سؤال ") + (this.i + 1) + (C.ofWord || " من ") + this.questions.length,
      hearts: null,
      combo: this.combo,
      xp: this.xp,
      teach: null,
      question: q,
      feedback: this.phase === "feedback" ? this.feedback : null,
      result: this.phase === "result" ? {
        passed: this.passed,
        pct: Math.round(this.pct * 100),
        xp: this.xp,
        missed: Object.keys(this.missed)
      } : null,
      primary: primary,
      tick: this.tick
    };
  };

  function ReviewSession() {
    var data = Storage.load();
    this.mode = "review";
    this.queue = Object.keys(data.weak).map(function (k) { return data.weak[k]; });
    this.current = null;
    this.phase = this.queue.length ? "teach" : "empty";
    this.shown = null;
    this.draft = freshDraft();
    this.feedback = null;
    this.lastPayload = null;
    this.tries = {};
    this.fixed = 0;
    this.xp = 0;
    this.combo = 0;
    this.tick = 0;
    if (this.queue.length) this.current = this.queue.shift();
  }

  ReviewSession.prototype.bump = function () { this.tick += 1; };
  ReviewSession.prototype.ready = LessonSession.prototype.ready;

  ReviewSession.prototype.tap = function (act, data) {
    if (this.phase === "empty" || this.phase === "done") return;
    if (act === "next-teach" && this.phase === "teach") {
      this.question = this.current.question;
      this.shown = prepare(this.question);
      this.draft = freshDraft();
      this.phase = "ask";
      return;
    }
    if (act === "pick" && this.phase === "ask") this.draft.choice = Number(data);
    if (act === "add-order" && this.phase === "ask") {
      var idx = Number(data);
      if (this.draft.order.indexOf(idx) === -1) this.draft.order.push(idx);
    }
    if (act === "remove-order" && this.phase === "ask") this.draft.order.splice(Number(data), 1);
    if (act === "pick-left" && this.phase === "ask") this.draft.pending = Number(data);
    if (act === "pick-right" && this.phase === "ask" && this.draft.pending !== null) {
      var left = this.shown.lefts[this.draft.pending];
      var right = this.shown.rights[Number(data)];
      Object.keys(this.draft.match).forEach(function (k) {
        if (this.draft.match[k] === right) delete this.draft.match[k];
      }, this);
      this.draft.match[left] = right;
      this.draft.pending = null;
    }
    if (act === "submit-bool" && this.phase === "ask") this.grade(data === "true");
    if (act === "submit" && this.phase === "ask" && this.ready()) {
      if (this.question.type === "choice" || this.question.type === "fill") this.grade(this.shown.options[this.draft.choice]);
      else if (this.question.type === "order") this.grade(this.draft.order.map(function (i) { return this.shown.options[i]; }, this));
      else if (this.question.type === "match") this.grade(this.draft.match);
    }
    if (act === "continue" && this.phase === "feedback") this.advance();
  };

  ReviewSession.prototype.grade = function (payload) {
    var ok = isCorrect(this.question, payload);
    var gain = 0;
    this.lastPayload = payload;
    if (ok) {
      this.combo += 1;
      gain = gainFor("replay", this.combo);
      this.xp += gain;
      Storage.addXp(gain);
      Storage.hitWeak(this.current.atomId);
      this.current.correctStreak += 1;
      if (this.current.correctStreak >= 2) this.fixed += 1;
    } else {
      this.combo = 0;
      this.tries[this.current.atomId] = (this.tries[this.current.atomId] || 0) + 1;
      this.current.correctStreak = 0;
      Storage.miss({
        atomId: this.current.atomId,
        lessonId: this.current.lessonId,
        teach: this.current.teach,
        explain: this.question.explain || this.current.explain,
        question: this.current.question
      });
    }
    this.feedback = { ok: ok, explain: this.question.explain || this.current.explain, gain: gain };
    this.phase = "feedback";
    this.bump();
  };

  ReviewSession.prototype.advance = function () {
    var tries = this.tries[this.current.atomId] || 0;
    if (this.current.correctStreak < 2 && tries < 4) this.queue.push(this.current);
    if (!this.queue.length) {
      this.phase = "done";
      this.feedback = null;
      this.bump();
      return;
    }
    this.current = this.queue.shift();
    this.phase = "teach";
    this.feedback = null;
    this.question = null;
    this.shown = null;
  };

  ReviewSession.prototype.view = function () {
    var C = (root.UI && root.UI.COPY) || {};
    var primary = null;
    if (this.phase === "teach") primary = { act: "next-teach", label: C.understood || "تمام، اختبرني" };
    if (this.phase === "ask" && this.question.type !== "bool" && this.question.type !== "choice" && this.question.type !== "fill") {
      primary = { act: "submit", label: C.check || "ثبّت", disabled: !this.ready() };
    }
    if (this.phase === "feedback") primary = { act: "continue", label: C.next || "يلا التالي" };
    var q = null;
    if ((this.phase === "ask" || this.phase === "feedback") && this.shown) {
      q = {
        type: this.shown.type,
        prompt: this.shown.prompt,
        options: this.shown.options || null,
        lefts: this.shown.lefts || null,
        rights: this.shown.rights || null,
        draft: this.draft,
        locked: this.phase === "feedback",
        reveal: this.phase === "feedback" ? this.question.answer : null,
        pairs: this.phase === "feedback" && this.question.type === "match" ? this.question.pairs : null,
        picked: this.lastPayload
      };
    }
    var total = this.fixed + this.queue.length + (this.current && this.phase !== "done" && this.phase !== "empty" ? 1 : 0);
    return {
      mode: "review",
      phase: this.phase,
      title: C.reviewName || "مراجعة اليوم",
      lessonId: this.current ? this.current.lessonId : null,
      atomId: this.current ? this.current.atomId : null,
      banner: C.reviewBanner || "لحد إجابتين صح ورا بعض",
      progress: total ? this.fixed / total : 1,
      step: this.fixed + " ثبتّت",
      hearts: null,
      combo: this.combo,
      xp: this.xp,
      teach: this.phase === "teach" ? (this.current.teach || this.current.explain) : null,
      question: q,
      feedback: this.phase === "feedback" ? this.feedback : null,
      result: this.phase === "done" ? { passed: true, pct: 100, xp: this.xp, review: true, fixed: this.fixed } : null,
      empty: this.phase === "empty",
      primary: primary,
      tick: this.tick
    };
  };

  root.Engine = {
    isCorrect: isCorrect,
    startLesson: function (id) {
      var lesson = COURSE.lessons.filter(function (l) { return l.id === id; })[0];
      return new LessonSession(lesson);
    },
    startExam: function () { return new ExamSession(); },
    startReview: function () { return new ReviewSession(); }
  };
})(typeof window !== "undefined" ? window : globalThis);
