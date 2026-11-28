// Tumbang! Physics Sandbox — Verlet particle engine.
//
// Bodies are built from particles joined by distance constraints; boxes are
// four particles plus edges and diagonals, beams are two particles, ropes a
// chain of particles. Circles (balls, wheels, bombs) are single particles with
// a radius. Static ground and platforms are line segments. Nothing here is a
// port of another engine: the solver is a plain position-based loop written
// for this game (integrate, relax constraints, resolve collisions).
(function (global) {
  'use strict';

  var CFG = null;
  function config() {
    if (!CFG) CFG = global.TumbangConfig;
    return CFG;
  }

  function makeEngine() {
    var particles = [];
    var constraints = [];
    var segments = [];   // static {x1,y1,x2,y2,friction}
    var circles = [];    // {p, r, kind, ...} — particle indexes with a radius
    var events = [];     // {type:'break'|'collide'|'land', ...} drained per step
    var nextId = 1;
    var shake = 0;

    function addParticle(x, y, opts) {
      opts = opts || {};
      var p = {
        id: nextId++,
        x: x, y: y, ox: x, oy: y,
        invMass: opts.pinned ? 0 : (opts.invMass != null ? opts.invMass : 1),
        r: opts.r || 0,
        pinned: !!opts.pinned,
        kind: opts.kind || 'dot',
        data: opts.data || null
      };
      particles.push(p);
      return p;
    }

    function addConstraint(a, b, opts) {
      opts = opts || {};
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      // Never a zero rest length: strain divides by it, so a tie between
      // two coincident points would read infinite strain and snap at once.
      var c = {
        a: a, b: b,
        rest: Math.max(1, Math.sqrt(dx * dx + dy * dy)),
        stiff: opts.stiff != null ? opts.stiff : 0.9,
        breakStrain: opts.breakStrain != null ? opts.breakStrain : 0.22,
        type: opts.type || 'wood',
        strain: 0,
        dead: false
      };
      constraints.push(c);
      return c;
    }

    function addSegment(x1, y1, x2, y2, friction) {
      var s = { x1: x1, y1: y1, x2: x2, y2: y2, friction: friction != null ? friction : 0.6 };
      segments.push(s);
      return s;
    }

    function addCircle(p, r, kind, data) {
      var c = { p: p, r: r, kind: kind, data: data || null };
      circles.push(c);
      return c;
    }

    function removeParticle(p) {
      p.dead = true;
      for (var i = constraints.length - 1; i >= 0; i--) {
        if (constraints[i].a === p || constraints[i].b === p) constraints.splice(i, 1);
      }
      for (var j = circles.length - 1; j >= 0; j--) {
        if (circles[j].p === p) circles.splice(j, 1);
      }
      for (var k = particles.length - 1; k >= 0; k--) {
        if (particles[k] === p) { particles.splice(k, 1); break; }
      }
    }

    function integrate(dt) {
      var cfg = config();
      var g = cfg.gravity * dt * dt;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (p.pinned || p.invMass === 0) continue;
        var vx = (p.x - p.ox) * cfg.damping;
        var vy = (p.y - p.oy) * cfg.damping;
        p.ox = p.x; p.oy = p.y;
        p.x += vx;
        p.y += vy + g * p.invMass;
      }
    }

    function relaxConstraints() {
      var cfg = config();
      for (var iter = 0; iter < cfg.constraintIterations; iter++) {
        for (var i = 0; i < constraints.length; i++) {
          var c = constraints[i];
          if (c.dead) continue;
          var a = c.a, b = c.b;
          var dx = b.x - a.x, dy = b.y - a.y;
          var dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
          var diff = (dist - c.rest) / dist;
          c.strain = Math.abs(dist - c.rest) / c.rest;
          var w1 = a.invMass, w2 = b.invMass, wsum = w1 + w2;
          if (wsum === 0) continue;
          var corr = diff * c.stiff;
          a.x += dx * corr * (w1 / wsum);
          a.y += dy * corr * (w1 / wsum);
          b.x -= dx * corr * (w2 / wsum);
          b.y -= dy * corr * (w2 / wsum);
        }
      }
      // Break over-strained constraints after the relaxation pass.
      for (var j = constraints.length - 1; j >= 0; j--) {
        var cc = constraints[j];
        if (cc.dead) continue;
        if (cc.strain > cc.breakStrain) {
          cc.dead = true;
          constraints.splice(j, 1);
          events.push({
            type: 'break', x: (cc.a.x + cc.b.x) / 2, y: (cc.a.y + cc.b.y) / 2,
            material: cc.type
          });
        }
      }
    }

    function collideSegments() {
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (p.pinned) continue;
        var r = p.r || 0;
        for (var s = 0; s < segments.length; s++) {
          var seg = segments[s];
          var dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
          var len2 = dx * dx + dy * dy || 0.0001;
          var t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
          t = t < 0 ? 0 : (t > 1 ? 1 : t);
          var cx = seg.x1 + dx * t, cy = seg.y1 + dy * t;
          var px = p.x - cx, py = p.y - cy;
          var d = Math.sqrt(px * px + py * py);
          if (d < r && d > 0.0001) {
            var push = (r - d) / d;
            p.x += px * push;
            p.y += py * push;
            // Friction: damp the tangential slide a little.
            var nx = px / d, ny = py / d;
            var vx = p.x - p.ox, vy = p.y - p.oy;
            var vn = vx * nx + vy * ny;
            if (vn < 0) {
              p.ox = p.x - (vx - vn * nx) * (1 - seg.friction * 0.25) - vn * nx * 0.4;
              p.oy = p.y - (vy - vn * ny) * (1 - seg.friction * 0.25) - vn * ny * 0.4;
            }
            var impact = Math.abs(vn);
            if (impact > 260) {
              events.push({ type: 'collide', x: p.x, y: p.y, strength: Math.min(1, impact / 900) });
            }
          } else if (d === 0 && r > 0) {
            p.y -= r;
          }
        }
      }
    }

    function collideCircles() {
      for (var i = 0; i < circles.length; i++) {
        for (var j = i + 1; j < circles.length; j++) {
          var A = circles[i], B = circles[j];
          var dx = B.p.x - A.p.x, dy = B.p.y - A.p.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          var min = A.r + B.r;
          if (dist < min && dist > 0.0001) {
            var nx = dx / dist, ny = dy / dist;
            var overlap = (min - dist) / 2;
            var w1 = A.p.invMass, w2 = B.p.invMass, wsum = w1 + w2 || 1;
            A.p.x -= nx * overlap * 2 * (w1 / wsum);
            A.p.y -= ny * overlap * 2 * (w1 / wsum);
            B.p.x += nx * overlap * 2 * (w2 / wsum);
            B.p.y += ny * overlap * 2 * (w2 / wsum);
          }
        }
      }
    }

    function step(dt) {
      var cfg = config();
      var sub = dt / cfg.substeps;
      for (var s = 0; s < cfg.substeps; s++) {
        integrate(sub);
        relaxConstraints();
        collideSegments();
        collideCircles();
      }
      if (shake > 0) shake = Math.max(0, shake - dt * 3);
    }

    function explode(x, y, radius, power) {
      // A velocity kick, not a teleport: shifting x directly by a large
      // amount would turn into an absurd Verlet velocity and fling parts
      // off-screen. `power` is the kick in px/step at the centre.
      var hits = 0;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (p.pinned || p.invMass === 0) continue;
        var dx = p.x - x, dy = p.y - y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < radius && d > 0.001) {
          var falloff = 1 - d / radius;
          var kick = power * falloff;
          var nx = dx / d, ny = dy / d;
          p.ox -= nx * kick;
          p.oy -= ny * kick + kick * 0.35;
          hits++;
        }
      }
      shake = Math.min(1, shake + 0.7);
      events.push({ type: 'explode', x: x, y: y, radius: radius, hits: hits });
      return hits;
    }

    function drainEvents() {
      var out = events;
      events = [];
      return out;
    }

    return {
      particles: particles,
      constraints: constraints,
      segments: segments,
      circles: circles,
      addParticle: addParticle,
      addConstraint: addConstraint,
      addSegment: addSegment,
      addCircle: addCircle,
      removeParticle: removeParticle,
      step: step,
      explode: explode,
      drainEvents: drainEvents,
      getShake: function () { return shake; },
      addShake: function (v) { shake = Math.min(1, shake + v); }
    };
  }

  global.TumbangPhysics = { makeEngine: makeEngine };
})(typeof window !== 'undefined' ? window : globalThis);
