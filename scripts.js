/* aMAZEing Cell Races — progressive visual enhancements.
   Pure vanilla JS, no dependencies. Everything here is decorative and
   degrades gracefully if JS is off. */
(function () {
	"use strict";

	var reduceMotion = window.matchMedia &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	/* ---- 1. Floating "cell" blobs behind the page -------------------- */
	function buildBackground() {
		if (reduceMotion) return;
		var decor = document.createElement("div");
		decor.className = "bg-decor";
		var colors = ["#e8927c", "#9b8bd4", "#5fb0a8", "#f0b65e", "#fbf2d5"];
		var n = 7;
		for (var i = 0; i < n; i++) {
			var b = document.createElement("span");
			b.className = "blob";
			var size = 120 + Math.round(Math.random() * 260);
			b.style.width = size + "px";
			b.style.height = size + "px";
			b.style.left = Math.round(Math.random() * 100) + "%";
			b.style.top = Math.round(Math.random() * 100) + "%";
			b.style.background = colors[i % colors.length];
			b.style.setProperty("--dx", (Math.random() * 140 - 70).toFixed(0) + "px");
			b.style.setProperty("--dy", (Math.random() * 140 - 70).toFixed(0) + "px");
			b.style.setProperty("--dur", (20 + Math.random() * 22).toFixed(1) + "s");
			b.style.animationDelay = "-" + (Math.random() * 18).toFixed(1) + "s";
			decor.appendChild(b);
		}
		document.body.appendChild(decor);
	}

	/* ---- 2. Top scroll-progress bar ---------------------------------- */
	function buildProgressBar() {
		var bar = document.createElement("div");
		bar.className = "scroll-progress";
		document.body.appendChild(bar);
		function update() {
			var h = document.documentElement;
			var max = h.scrollHeight - h.clientHeight;
			var pct = max > 0 ? (h.scrollTop || document.body.scrollTop) / max * 100 : 0;
			bar.style.width = pct + "%";
		}
		window.addEventListener("scroll", update, { passive: true });
		window.addEventListener("resize", update);
		update();
	}

	/* ---- 3. Scroll-reveal for content blocks ------------------------- */
	function buildReveals() {
		var selectors = [
			".introcontent", ".content > h3", ".content > p",
			".figure", ".flip-card", ".buttons", ".animations", ".game"
		];
		var nodes = document.querySelectorAll(selectors.join(","));
		if (!nodes.length) return;

		if (reduceMotion || !("IntersectionObserver" in window)) {
			return; // leave content fully visible
		}

		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (e) {
				if (e.isIntersecting) {
					e.target.classList.add("is-visible");
					io.unobserve(e.target);
				}
			});
		}, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

		Array.prototype.forEach.call(nodes, function (el, i) {
			el.classList.add("reveal");
			el.style.transitionDelay = Math.min(i % 6, 5) * 60 + "ms";
			io.observe(el);
		});
	}

	/* ---- 4. Animated microscope hero (cells crawling w/ trails) ------ */
	function buildHero() {
		var hero = document.querySelector(".heading");
		if (!hero || reduceMotion) return;

		var canvas = document.createElement("canvas");
		canvas.className = "hero-canvas";
		hero.insertBefore(canvas, hero.firstChild);
		var ctx = canvas.getContext("2d");

		var palette = ["#e8927c", "#9b8bd4", "#5fb0a8", "#f0b65e", "#7fa99b"];
		var cells = [];
		var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);

		/* --- occupancy map: where the static banner cells already live --- */
		var mask = null;              // { gw, gh, cell, open:Float32Array }
		var bannerImg = new Image();
		bannerImg.onload = buildMask;
		bannerImg.src = "backgroundimage.svg";

		function buildMask() {
			if (!W || !H) return;     // wait until sized
			var CELL = 12;
			var gw = Math.max(1, Math.ceil(W / CELL));
			var gh = Math.max(1, Math.ceil(H / CELL));
			var oc = document.createElement("canvas");
			oc.width = gw; oc.height = gh;
			var octx = oc.getContext("2d");
			var iw = bannerImg.naturalWidth || bannerImg.width || gw;
			var ih = bannerImg.naturalHeight || bannerImg.height || gh;
			var scale = Math.max(gw / iw, gh / ih);   // CSS "cover"
			var dw = iw * scale, dh = ih * scale;
			octx.drawImage(bannerImg, (gw - dw) / 2, (gh - dh) / 2, dw, dh);

			var d;
			try { d = octx.getImageData(0, 0, gw, gh).data; }
			catch (e) { return; }     // tainted canvas — skip avoidance
			/* SVG banner is transparent except where static cells are drawn,
			   so opacity alone tells us a cell occupies that spot. */
			var open = new Float32Array(gw * gh);
			for (var i = 0; i < gw * gh; i++) {
				open[i] = (d[i * 4 + 3] > 50) ? 0 : 1;   // 0 = a static cell sits here
			}
			/* blur a few times → soft margin + gradients to steer along */
			var tmp = new Float32Array(gw * gh);
			for (var pass = 0; pass < 3; pass++) {
				for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) {
					var s = 0, n = 0;
					for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
						var xx = x + ox, yy = y + oy;
						if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
						s += open[yy * gw + xx]; n++;
					}
					tmp[y * gw + x] = s / n;
				}
				open.set(tmp);
			}
			mask = { gw: gw, gh: gh, cell: CELL, open: open };
		}

		function openness(x, y) {
			if (!mask) return 1;
			var gx = Math.floor(x / mask.cell), gy = Math.floor(y / mask.cell);
			if (gx < 0) gx = 0; else if (gx >= mask.gw) gx = mask.gw - 1;
			if (gy < 0) gy = 0; else if (gy >= mask.gh) gy = mask.gh - 1;
			return mask.open[gy * mask.gw + gx];
		}

		function spawnPos() {
			for (var k = 0; k < 40; k++) {
				var x = Math.random() * (W || 800), y = Math.random() * (H || 300);
				if (openness(x, y) > 0.85) return { x: x, y: y };
			}
			return { x: Math.random() * (W || 800), y: Math.random() * (H || 300) };
		}

		function resize() {
			var r = hero.getBoundingClientRect();
			W = r.width; H = r.height;
			canvas.width = Math.max(1, Math.round(W * dpr));
			canvas.height = Math.max(1, Math.round(H * dpr));
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			if (bannerImg.complete) buildMask();
			var target = Math.round((W * H) / 26000);   // density by area
			target = Math.max(8, Math.min(28, target));
			while (cells.length < target) cells.push(makeCell());
			cells.length = target;
		}

		function makeCell() {
			var p = spawnPos();
			return {
				x: p.x, y: p.y,
				a: Math.random() * Math.PI * 2,      // heading
				sp: 0.18 + Math.random() * 0.5,      // speed
				r: 8 + Math.random() * 16,           // radius
				color: palette[Math.floor(Math.random() * palette.length)],
				ph: Math.random() * Math.PI * 2,     // wobble phase
				steer: 0
			};
		}

		var t = 0, running = true;
		function frame() {
			if (!running) return;
			t += 0.016;

			/* fade prior frame → soft motion trails on a transparent canvas */
			ctx.globalCompositeOperation = "destination-out";
			ctx.fillStyle = "rgba(0,0,0,0.06)";
			ctx.fillRect(0, 0, W, H);
			ctx.globalCompositeOperation = "source-over";

			for (var i = 0; i < cells.length; i++) {
				var c = cells[i];
				/* gentle wander */
				c.steer += (Math.random() - 0.5) * 0.25;
				c.steer *= 0.9;
				c.a += c.steer * 0.05;

				/* steer toward open space when nearing a static cell */
				var op = openness(c.x, c.y);
				if (op < 0.92 && mask) {
					var s = mask.cell;
					var dgx = openness(c.x + s, c.y) - openness(c.x - s, c.y);
					var dgy = openness(c.x, c.y + s) - openness(c.x, c.y - s);
					if (dgx || dgy) {
						var want = Math.atan2(dgy, dgx);
						var diff = Math.atan2(Math.sin(want - c.a), Math.cos(want - c.a));
						c.a += diff * (0.18 + (1 - op) * 0.5);
					}
				}

				c.x += Math.cos(c.a) * c.sp;
				c.y += Math.sin(c.a) * c.sp;

				/* off-banner → respawn in an open spot */
				var m = c.r + 30;
				if (c.x < -m || c.x > W + m || c.y < -m || c.y > H + m) {
					var p = spawnPos(); c.x = p.x; c.y = p.y;
				}

				/* hard guarantee: never paint over a static cell */
				var vis = (op - 0.5) / 0.4;
				if (vis <= 0) continue;
				if (vis > 1) vis = 1;

				var wob = 1 + Math.sin(t * 1.6 + c.ph) * 0.12;
				var rr = c.r * wob;

				var g = ctx.createRadialGradient(c.x, c.y, rr * 0.15, c.x, c.y, rr);
				g.addColorStop(0, hexA(c.color, 0.55 * vis));
				g.addColorStop(0.7, hexA(c.color, 0.28 * vis));
				g.addColorStop(1, hexA(c.color, 0));
				ctx.fillStyle = g;
				ctx.beginPath();
				ctx.arc(c.x, c.y, rr, 0, Math.PI * 2);
				ctx.fill();

				/* nucleus */
				ctx.fillStyle = hexA(c.color, 0.5 * vis);
				ctx.beginPath();
				ctx.arc(c.x + Math.cos(c.a) * 1.5, c.y + Math.sin(c.a) * 1.5, rr * 0.22, 0, Math.PI * 2);
				ctx.fill();
			}
			requestAnimationFrame(frame);
		}

		function hexA(hex, a) {
			var n = parseInt(hex.slice(1), 16);
			return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
		}

		if (window.ResizeObserver) new ResizeObserver(resize).observe(hero);
		else window.addEventListener("resize", resize);
		document.addEventListener("visibilitychange", function () {
			if (document.hidden) { running = false; }
			else if (!running) { running = true; requestAnimationFrame(frame); }
		});

		resize();
		requestAnimationFrame(frame);
	}

	/* ---- 5. Smooth page-to-page fade transitions -------------------- */
	function buildPageTransitions() {
		if (reduceMotion) return;

		/* the fade-IN is handled in CSS (body animation) so it can't flash.
		   clear the leaving-state if the page is restored from bfcache */
		window.addEventListener("pageshow", function () {
			document.body.classList.remove("page-exit");
		});

		/* is this an internal link to one of our own pages? */
		function internalTarget(a) {
			if (!a || a.target === "_blank" || a.hasAttribute("download")) return null;
			var url;
			try { url = new URL(a.href, location.href); } catch (_) { return null; }
			if (url.origin !== location.origin) return null;       // external
			if (!/\.html$/.test(url.pathname)) return null;        // not our page
			if (url.pathname === location.pathname) return null;   // already here
			return url;
		}

		/* warm the cache so the next page is already downloaded before click */
		var prefetched = {};
		function prefetch(href) {
			if (!href || prefetched[href]) return;
			prefetched[href] = true;
			var l = document.createElement("link");
			l.rel = "prefetch";
			l.href = href;
			document.head.appendChild(l);
		}

		/* prefetch every internal link when the browser is idle */
		function prefetchAll() {
			var links = document.querySelectorAll("a[href]");
			Array.prototype.forEach.call(links, function (a) {
				if (internalTarget(a)) prefetch(a.href);
			});
		}
		if (window.requestIdleCallback) requestIdleCallback(prefetchAll, { timeout: 1500 });
		else setTimeout(prefetchAll, 600);

		/* also prefetch the instant a link is hovered/touched (belt & braces) */
		document.addEventListener("mouseover", function (e) {
			var a = e.target.closest ? e.target.closest("a") : null;
			if (a && internalTarget(a)) prefetch(a.href);
		}, { passive: true });

		/* intercept clicks on internal .html links → quick fade, then go */
		document.addEventListener("click", function (e) {
			if (e.defaultPrevented || e.button !== 0 ||
				e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
			var a = e.target.closest ? e.target.closest("a") : null;
			var url = internalTarget(a);
			if (!url) return;

			e.preventDefault();
			document.body.classList.add("page-exit");
			setTimeout(function () { window.location.href = a.href; }, 140);
		});
	}

	function init() {
		buildBackground();
		buildProgressBar();
		buildReveals();
		buildHero();
		buildPageTransitions();
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", init);
	} else {
		init();
	}
})();
