// Generator sizing math and safety text. UMD: Node module and window.Sizing.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sizing = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Synthetic example values. Users must read their own labels.
  var SAMPLE = [
    { id: 'fridge', name: 'Refrigerator', runningW: 700, startingW: 2200, qty: 1 },
    { id: 'freezer', name: 'Freezer', runningW: 500, startingW: 2700, qty: 1 },
    { id: 'led', name: 'LED lights (5 bulbs)', runningW: 50, startingW: 50, qty: 1 },
    { id: 'chargers', name: 'Phone chargers', runningW: 25, startingW: 25, qty: 1 },
    { id: 'router', name: 'Router', runningW: 10, startingW: 10, qty: 1 },
    { id: 'laptop', name: 'Laptop', runningW: 65, startingW: 65, qty: 1 },
    { id: 'tv', name: 'Television', runningW: 120, startingW: 120, qty: 1 },
    { id: 'fan', name: 'Fan', runningW: 90, startingW: 90, qty: 1 },
    { id: 'heater', name: 'Space heater (1500 W)', runningW: 1500, startingW: 1500, qty: 1 },
    { id: 'microwave', name: 'Microwave', runningW: 1000, startingW: 1000, qty: 1 },
    { id: 'coffee', name: 'Coffee maker', runningW: 900, startingW: 900, qty: 1 },
    { id: 'sump', name: 'Sump pump', runningW: 800, startingW: 2400, qty: 1 },
    { id: 'well', name: 'Well pump', runningW: 1000, startingW: 3000, qty: 1 },
    { id: 'ac', name: 'Window air conditioner', runningW: 1200, startingW: 3600, qty: 1 }
  ];

  var SAFETY = [
    { id: 'SAFE-CO',
      text: 'Run a portable generator outdoors only, far from doors, windows, and vents. Never run it in a garage, basement, or shed, even with the doors open. Carbon monoxide (CO) from a generator can kill within minutes.',
      source: 'U.S. Consumer Product Safety Commission (CPSC), portable generator safety alerts' },
    { id: 'SAFE-DIST',
      text: 'Place the generator at least 20 feet from the house with the exhaust pointing away from the house.',
      source: 'U.S. Consumer Product Safety Commission (CPSC), portable generator safety alerts' },
    { id: 'SAFE-ALARM',
      text: 'Use battery-powered or plug-in CO alarms in the home.',
      source: 'U.S. Consumer Product Safety Commission (CPSC), portable generator safety alerts' },
    { id: 'SAFE-BACKFEED',
      text: 'Never plug a generator into a wall outlet or connect it to house wiring. This can send power back to the grid (backfeed) and kill utility workers and neighbors. Only a licensed electrician can add a code-compliant connection, and that is outside this tool.',
      source: 'U.S. Department of Energy and local utility backfeed guidance; NFPA 70 (National Electrical Code), 2026 edition, Article 702, as the code the electrician follows' },
    { id: 'SAFE-CORDS',
      text: 'Connect appliances with outdoor-rated extension cords that are in good condition. Keep the generator dry. Let it cool before you refuel it. Store fuel outside living space.',
      source: 'U.S. Consumer Product Safety Commission (CPSC), portable generator safety alerts' },
    { id: 'SAFE-MEDICAL',
      text: 'Do not depend on a generator alone for life-support or powered medical equipment. Talk to the device supplier and the utility about a backup plan.',
      source: 'Device supplier and local electric utility (ask them directly)' }
  ];

  function isWatts(n) {
    return Number.isInteger(n) && n >= 0 && n <= 20000;
  }

  function validateItem(item) {
    var errors = [];
    var it = item || {};
    if (typeof it.name !== 'string' || it.name.trim() === '') errors.push('VAL001 name is empty');
    if (!isWatts(it.runningW)) errors.push('VAL002 runningW must be a whole number from 0 to 20000');
    if (!isWatts(it.startingW)) errors.push('VAL002 startingW must be a whole number from 0 to 20000');
    if (isWatts(it.runningW) && isWatts(it.startingW) && it.startingW < it.runningW) {
      errors.push('VAL003 startingW is below runningW');
    }
    if (!Number.isInteger(it.qty) || it.qty < 1 || it.qty > 20) errors.push('VAL004 qty must be a whole number from 1 to 20');
    return { ok: errors.length === 0, errors: errors };
  }

  // Items with ticked === false are ignored. Invalid items are never counted.
  function totalLoad(items) {
    var runningW = 0, surgeW = 0, surgeItem = null;
    (items || []).forEach(function (it) {
      if (it.ticked === false || !validateItem(it).ok) return;
      runningW += it.runningW * it.qty;
      var extra = it.startingW - it.runningW;
      if (extra > surgeW) { surgeW = extra; surgeItem = it.name; }
    });
    var startingW = runningW + surgeW;
    return { runningW: runningW, startingW: startingW, peakW: startingW, surgeItem: surgeItem };
  }

  function verdict(total, gen, headroom) {
    if (headroom === undefined) headroom = 0.8;
    if (typeof headroom !== 'number' || !(headroom >= 0.5 && headroom <= 1.0)) {
      throw new RangeError('headroom must be from 0.5 to 1.0');
    }
    var usableW = gen.ratedW * headroom;
    var marginW = usableW - total.runningW;
    var runOk = total.runningW <= gen.ratedW;
    var startOk = total.peakW <= gen.startingW;
    var reasons = [];
    var status;
    if (total.runningW <= usableW && startOk) {
      status = 'OK';
    } else if (runOk && startOk) {
      status = 'TIGHT';
      reasons.push('running ' + total.runningW + ' W is above usable ' + usableW + ' W (' + Math.round(headroom * 100) + '% of ' + gen.ratedW + ' W)');
    } else {
      status = 'TOO_SMALL';
      if (!runOk) reasons.push('running ' + total.runningW + ' W is above ' + gen.ratedW + ' W');
      if (!startOk) reasons.push('starting ' + total.peakW + ' W is above ' + gen.startingW + ' W');
    }
    return { status: status, usableW: usableW, marginW: marginW, reasons: reasons };
  }

  function ampsAt(watts, volts) {
    if (volts === undefined) volts = 120;
    return Math.round((watts / volts) * 10) / 10;
  }

  function safetyText() {
    return SAFETY.map(function (s) { return { id: s.id, text: s.text, source: s.source }; });
  }

  function loadSample() {
    return SAMPLE.map(function (s) { return Object.assign({}, s); });
  }

  return { totalLoad: totalLoad, verdict: verdict, ampsAt: ampsAt, validateItem: validateItem, safetyText: safetyText, loadSample: loadSample };
});
