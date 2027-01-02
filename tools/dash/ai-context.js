/* Read-only finance snapshot for the signed-in AI assistant. Never includes auth or MetaApi credentials. */
(function () {
  function json(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function scan(prefix) {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf(prefix) === 0) {
        var v = json(k, null);
        if (v) out.push(v);
      }
    }
    return out;
  }
  function pickRecord(r) {
    return {
      id: r.id,
      date: r.date,
      type: r.type,
      amount: r.amount,
      category: r.category,
      note: r.note,
      creditor: r.creditor,
      payments: r.payments,
      quantity:r.quantity,rate:r.rate,unit:r.unit,deduct:r.deduct,mealPercent:r.mealPercent,dueDate:r.dueDate,receivedCash:r.receivedCash,
    };
  }
  function trading() {
    return new Promise(function (resolve) {
      try {
        var m = window.__EXT__.trading.match(
            /<script id="seed" type="application\/json">([\s\S]*?)<\/script>/,
          ),
          seed = JSON.parse(m[1]);
        var req = indexedDB.open("my-trading-journal-" + seed.instance, 1);
        req.onupgradeneeded = function () {
          req.result.createObjectStore("state");
        };
        req.onerror = function () {
          resolve(null);
        };
        req.onsuccess = function () {
          var db = req.result,
            get;
          try {
            get = db.transaction("state").objectStore("state").get("journal");
          } catch (e) {
            db.close();
            resolve(null);
            return;
          }
          get.onsuccess = function () {
            var v = get.result || null;
            db.close();
            resolve(v);
          };
          get.onerror = function () {
            db.close();
            resolve(null);
          };
        };
      } catch (e) {
        resolve(null);
      }
    });
  }
  window.__mmAiContext = async function () {
    var sd = json("__never__", null);
    try {
      sd = JSON.parse(document.getElementById("offline-data").textContent);
    } catch (e) {
      sd = { instance: "", records: [] };
    }
    var stored = json("minii-mungu-offline-v1:" + sd.instance, null),
      records = (stored && stored.records) || sd.records || [];
    var plannerSeed=JSON.parse(window.__EXT__.planner.match(/<script id="planner-seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
    var planners = [json("my-personal-planner:"+plannerSeed.instance,plannerSeed.data)],
      tasks = [],
      goals = [];
    planners.forEach(function (p) {
      (p.tasks || []).forEach(function (t) {
        tasks.push({
          id:t.id,
          date: t.date,
          time: t.time,
          title: t.title,
          done: t.done,
          important: t.important,
        });
      });
      (p.goals || []).forEach(function (g) {
        goals.push({ id:g.id,title: g.title, category: g.category, done: g.done,due:g.due,note:g.note });
      });
    });
    var journal = await trading(),
      trades =
        journal && journal.trades
          ? journal.trades.slice(-150).map(function (t) {
              return {
                id:t.id,
          date: t.date,
                symbol: t.symbol,
                side: t.side,
                status: t.status,
                pnlUsd: t.pnl / 100,
                note: t.note,
                plan: t.plan,
              };
            })
          : [];
    var lend = json("mm-lend", { recv: [], terms: {} });
    var savings = (json("mm-savings", { goals: [] }).goals || []).map(function (g) {
      return { id:g.id,name: g.name, target: g.target, due: g.due, saved: window.__mmSavings ? window.__mmSavings.saved(g) : 0 };
    });
    return {
      generatedAt: new Date().toISOString(),
      today:window.__mmClock.today(),localTime:window.__mmClock.time(),
      timezone: "Asia/Ulaanbaatar",
      financeRecords: records.slice(-250).map(pickRecord),
      salary: json("mm-salary", null),
      receivables: lend.recv || [],
      savings: savings, // money moved out of the cash balance into named goals
      debtTerms: lend.terms || {},
      planner: { tasks: tasks.slice(-150), goals: goals.slice(-50),notes:planners[0].notes||{} },
      trading: { trades: trades, goals: journal && journal.goals ? journal.goals : [],lessons:journal&&journal.lessons||{} },
      couple: window.__mmCoupleSnapshot ? await window.__mmCoupleSnapshot() : null,
      note: "Эдгээр нь хэрэглэгчийн браузерт байгаа бодит бүртгэлийн товч. MetaApi token, нууц үг, нэвтрэх мэдээлэл ороогүй.",
    };
  };
})();
