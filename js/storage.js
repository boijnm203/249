(function (root) {
  var KEY = "masar-khidmat-alfard-v2";

  function todayStr(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function shift(iso, days) {
    var p = iso.split("-").map(Number);
    var dt = new Date(p[0], p[1] - 1, p[2]);
    dt.setDate(dt.getDate() + days);
    return todayStr(dt);
  }

  function blank() {
    return {
      xp: 0,
      xpToday: 0,
      today: todayStr(),
      streak: 0,
      lastGoalDate: null,
      mastered: {},
      needsReview: {},
      examPassed: false,
      bonus: {},
      weak: {},
      sound: true
    };
  }

  function load() {
    var data = null;
    try {
      data = JSON.parse(localStorage.getItem(KEY) || "null");
    } catch (e) {
      data = null;
    }
    if (!data || typeof data !== "object") {
      try {
        var old = JSON.parse(localStorage.getItem("masar-khidmat-alfard-v1") || "null");
        if (old && typeof old === "object") {
          data = old;
          if (data.mastered) delete data.mastered.card;
          if (data.bonus) delete data.bonus["lesson:card"];
          if (data.needsReview) delete data.needsReview.card;
        } else data = blank();
      } catch (e2) {
        data = blank();
      }
    }
    var base = blank();
    Object.keys(base).forEach(function (k) {
      if (data[k] === undefined || data[k] === null) data[k] = base[k];
    });
    if (data.mastered) delete data.mastered.card;
    if (data.bonus) delete data.bonus["lesson:card"];
    if (data.needsReview) delete data.needsReview.card;
    var today = todayStr();
    if (data.today !== today) {
      var yesterday = shift(today, -1);
      if (data.lastGoalDate !== yesterday && data.lastGoalDate !== today) data.streak = 0;
      data.xpToday = 0;
      data.today = today;
    }
    localStorage.setItem(KEY, JSON.stringify(data));
    return data;
  }

  function save(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  function addXp(n) {
    var data = load();
    data.xp += n;
    data.xpToday += n;
    var goal = root.COURSE.dailyGoal;
    if (data.xpToday >= goal && data.lastGoalDate !== data.today) {
      var yesterday = shift(data.today, -1);
      if (data.lastGoalDate === yesterday) data.streak += 1;
      else data.streak = 1;
      data.lastGoalDate = data.today;
    }
    save(data);
    return data;
  }

  function copyQuestion(q) {
    return {
      type: q.type,
      prompt: q.prompt,
      answer: q.answer,
      options: q.options ? q.options.slice() : undefined,
      pairs: q.pairs ? q.pairs.map(function (p) { return p.slice(); }) : undefined,
      explain: q.explain
    };
  }

  function miss(entry) {
    var data = load();
    data.weak[entry.atomId] = {
      atomId: entry.atomId,
      lessonId: entry.lessonId,
      teach: entry.teach,
      explain: entry.explain,
      question: copyQuestion(entry.question),
      correctStreak: 0
    };
    save(data);
  }

  function hitWeak(atomId) {
    var data = load();
    var item = data.weak[atomId];
    if (!item) return;
    item.correctStreak += 1;
    if (item.correctStreak >= 2) delete data.weak[atomId];
    save(data);
  }

  function master(lessonId) {
    var data = load();
    data.mastered[lessonId] = true;
    delete data.needsReview[lessonId];
    save(data);
  }

  function giveBonus(key, amount) {
    var data = load();
    if (data.bonus[key]) return false;
    data.bonus[key] = true;
    save(data);
    addXp(amount);
    return true;
  }

  function setExam(passed, missed) {
    var data = load();
    data.needsReview = {};
    if (passed) data.examPassed = true;
    else missed.forEach(function (id) { data.needsReview[id] = true; });
    save(data);
  }

  function toggleSound() {
    var data = load();
    data.sound = !data.sound;
    save(data);
    return data.sound;
  }

  function rankOf(data) {
    var n = Object.keys(data.mastered).length;
    var current = root.COURSE.ranks[0];
    root.COURSE.ranks.forEach(function (r) {
      if (n >= r.min && (!r.exam || data.examPassed)) current = r;
    });
    return current;
  }

  root.Storage = {
    load: load,
    addXp: addXp,
    miss: miss,
    hitWeak: hitWeak,
    master: master,
    giveBonus: giveBonus,
    setExam: setExam,
    toggleSound: toggleSound,
    rankOf: rankOf
  };
})(typeof window !== "undefined" ? window : globalThis);
