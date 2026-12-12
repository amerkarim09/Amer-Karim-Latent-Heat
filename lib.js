// Amer Karim Latent Heat - the energy that changes state without changing temperature, the whole heating curve
// of water from ice to steam, ice dropped into water and where the mixture settles, and the latent heat an
// experiment implies (no DOM)
(function (root) {
  'use strict';

  var LF = 334000;    // specific latent heat of fusion of ice, J/kg
  var LV = 2260000;   // specific latent heat of vaporisation of water, J/kg
  var C_ICE = 2100;   // J/(kg K)
  var C_WATER = 4186; // J/(kg K)

  function num(v, name) {
    var n = Number(v);
    if (!isFinite(n)) throw new Error(name + ' لازم يكون رقم');
    return n;
  }
  function positive(v, name) {
    var n = num(v, name);
    if (n <= 0) throw new Error(name + ' لازم يكون أكبر من صفر');
    return n;
  }
  function nonNegative(v, name) {
    var n = num(v, name);
    if (n < 0) throw new Error(name + ' ما ينفعش يكون سالب');
    return n;
  }

  function meltEnergy(massKg) {
    return positive(massKg, 'الكتلة') * LF;
  }
  function boilEnergy(massKg) {
    return positive(massKg, 'الكتلة') * LV;
  }
  function heatEnergy(massKg, specificHeat, deltaT) {
    var m = positive(massKg, 'الكتلة');
    var c = positive(specificHeat, 'الحرارة النوعية');
    var d = num(deltaT, 'فرق درجة الحرارة');
    return m * c * d;
  }

  // ice at startC up to steam at 100, with the flat parts of the curve priced separately
  function curve(opts) {
    var o = opts || {};
    var m = positive(o.massKg, 'الكتلة');
    var start = num(o.startC, 'درجة الحرارة الابتدائية');
    if (start > 100) throw new Error('البداية لازم تكون 100 أو أقل');
    var stages = [], total = 0, e;
    if (start < 0) {
      e = m * C_ICE * (0 - start);
      stages.push({ name: 'تسخين الجليد', energyJ: e });
      total += e;
    }
    e = m * LF;
    stages.push({ name: 'صهر الجليد', energyJ: e });
    total += e;
    if (start < 100) {
      e = m * C_WATER * (100 - Math.max(start, 0));
      stages.push({ name: 'تسخين الماء', energyJ: e });
      total += e;
    }
    e = m * LV;
    stages.push({ name: 'تبخير الماء', energyJ: e });
    total += e;
    return { massKg: m, startC: start, stages: stages, totalJ: total };
  }

  // ice at iceC dropped into water: does all of it melt, and where does the mixture settle
  function mixture(opts) {
    var o = opts || {};
    var mw = positive(o.waterMassKg, 'كتلة الماء');
    var tw = num(o.waterTempC, 'درجة حرارة الماء');
    var mi = positive(o.iceMassKg, 'كتلة الجليد');
    var ti = num(o.iceTempC, 'درجة حرارة الجليد');
    if (ti > 0) throw new Error('الجليد لازم يكون عند صفر أو أقل');
    if (tw < 0) throw new Error('الماء لازم يكون عند صفر أو أعلى');

    var available = mw * C_WATER * tw;              // heat the water gives up cooling to 0
    var needWarm = mi * C_ICE * (0 - ti);           // heat to bring the ice to 0
    var needMelt = mi * LF;                         // heat to melt all of it
    var out = {
      waterMassKg: mw, waterTempC: tw, iceMassKg: mi, iceTempC: ti,
      heatAvailableJ: available, heatToWarmIceJ: needWarm, heatToMeltAllJ: needMelt
    };
    if (available < needWarm) {
      // the water cannot even bring the ice to zero, so nothing melts and the mixture sits at zero
      out.allMelted = false;
      out.finalC = 0;
      out.meltedKg = 0;
      out.iceLeftKg = mi;
      out.message = 'الماء مش كفاية حتى يسخّن الجليد لصفر: الخليط يستقر عند صفر ولا ينصهر منه شيء';
      return out;
    }
    var afterWarm = available - needWarm;
    if (afterWarm < needMelt) {
      var melted = afterWarm / LF;
      out.allMelted = false;
      out.finalC = 0;
      out.meltedKg = melted;
      out.iceLeftKg = mi - melted;
      out.message = 'ينصهر جزء من الجليد والخليط يستقر عند صفر، ويتبقى ' + (mi - melted).toFixed(4) + ' كجم جليد';
      return out;
    }
    var left = afterWarm - needMelt;
    var totalMass = mw + mi;
    var rise = left / (totalMass * C_WATER);
    out.allMelted = true;
    out.finalC = rise;
    out.meltedKg = mi;
    out.iceLeftKg = 0;
    out.message = 'الجليد كله ينصهر والخليط يستقر عند ' + rise.toFixed(2) + ' درجة';
    return out;
  }

  // a heater of known power for a known time melting a known mass
  function latentFromHeater(opts) {
    var o = opts || {};
    var p = positive(o.powerW, 'قدرة السخان');
    var t = positive(o.timeS, 'الزمن');
    var m = positive(o.massKg, 'الكتلة');
    var loss = o.lossPowerW === undefined || o.lossPowerW === null ? 0 : nonNegative(o.lossPowerW, 'الفقد في القدرة');
    var useful = (p - loss) * t;
    if (useful <= 0) throw new Error('الفقد في القدرة أكبر من قدرة السخان، مفيش طاقة تدخل العينة');
    return {
      energyJ: useful,
      latent: useful / m,
      withLosses: loss > 0
    };
  }

  // ice melted in warm water, with the heat the melt water takes from the water allowed for
  function latentFromMixture(opts) {
    var o = opts || {};
    var mw = positive(o.waterMassKg, 'كتلة الماء');
    var tw = positive(o.waterTempC, 'درجة حرارة الماء');
    var mi = positive(o.iceMassKg, 'كتلة الجليد');
    var tf = num(o.finalTempC, 'درجة الحرارة النهائية');
    if (tf <= 0) throw new Error('درجة الحرارة النهائية لازم تكون أعلى من صفر، وإلا مفيش طريقة نفصل بها الحرارة الكامنة');
    if (tf >= tw) throw new Error('درجة الحرارة النهائية لازم تكون أقل من درجة حرارة الماء');
    var lost = mw * C_WATER * (tw - tf);
    var warmMelt = mi * C_WATER * tf;
    var latent = (lost - warmMelt) / mi;
    if (latent <= 0) throw new Error('الأرقام دي بتدي حرارة كامنة سالبة، راجع القراءات');
    return {
      heatFromWaterJ: lost,
      heatToWarmMeltJ: warmMelt,
      latent: latent,
      latentKj: latent / 1000
    };
  }

  var api = {
    LF: LF,
    LV: LV,
    C_ICE: C_ICE,
    C_WATER: C_WATER,
    meltEnergy: meltEnergy,
    boilEnergy: boilEnergy,
    heatEnergy: heatEnergy,
    curve: curve,
    mixture: mixture,
    latentFromHeater: latentFromHeater,
    latentFromMixture: latentFromMixture
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  root.LatentHeat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);