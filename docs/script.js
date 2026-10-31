/* app-store-mcp landing page behavior.
   Everything here is progressive enhancement: with JS disabled the page
   is fully readable and the install instructions all remain reachable. */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Nav border once the page is scrolled (sentinel + IntersectionObserver,
     no scroll listeners). */
  var nav = document.querySelector(".nav");
  if (nav && "IntersectionObserver" in window) {
    var sentinel = document.createElement("div");
    sentinel.setAttribute("aria-hidden", "true");
    sentinel.style.cssText = "position:absolute;top:0;height:1px;width:1px;";
    document.body.prepend(sentinel);
    new IntersectionObserver(function (entries) {
      nav.classList.toggle("is-scrolled", !entries[0].isIntersecting);
    }).observe(sentinel);
  }

  /* Seamless marquee: duplicate the track content once. */
  var track = document.getElementById("marqueeTrack");
  if (track) {
    var clone = track.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("img").forEach(function (img) {
      img.alt = "";
      img.loading = "lazy";
    });
    while (clone.firstChild) track.appendChild(clone.firstChild);
  }

  /* Install tabs. */
  var tablist = document.querySelector('[role="tablist"]');
  if (tablist) {
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    var selectTab = function (tab) {
      tabs.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        t.tabIndex = selected ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !selected;
      });
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        selectTab(tab);
      });
      tab.addEventListener("keydown", function (e) {
        var dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        var next = tabs[(i + dir + tabs.length) % tabs.length];
        next.focus();
        selectTab(next);
      });
    });
  }

  /* Copy buttons. */
  document.querySelectorAll(".copy-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy") || "";
      var done = function () {
        btn.classList.add("is-copied");
        btn.textContent = "Copied";
        window.setTimeout(function () {
          btn.classList.remove("is-copied");
          btn.textContent = "Copy";
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (err) { /* ignore */ }
        document.body.removeChild(ta);
        done();
      }
    });
  });

  /* Motion. Guarded: without GSAP or with reduced motion, the page stays
     fully static and fully visible. */
  if (reduceMotion || typeof window.gsap === "undefined") return;

  var gsap = window.gsap;
  if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

  /* Hero entrance: sequence tells the story (say it, then show it). */
  var heroBits = [".hero h1", ".hero-sub", ".hero-ctas"];
  gsap.from(heroBits, {
    y: 26,
    opacity: 0,
    duration: 0.9,
    stagger: 0.09,
    ease: "power3.out",
    clearProps: "all"
  });
  gsap.from(".hero-demo", {
    y: 34,
    opacity: 0,
    duration: 1,
    delay: 0.25,
    ease: "power3.out",
    clearProps: "all"
  });

  if (!window.ScrollTrigger) return;

  /* Section reveals: hierarchy, one gentle rise per block. */
  var reveal = function (targets, opts) {
    gsap.utils.toArray(targets).forEach(function (el) {
      gsap.from(
        el,
        Object.assign(
          {
            y: 30,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out",
            clearProps: "all",
            scrollTrigger: { trigger: el, start: "top 86%" }
          },
          opts || {}
        )
      );
    });
  };

  reveal(".section-head");
  reveal(".marquee-lead", { y: 12 });

  /* Grouped grids rise with a small stagger. */
  [".bento", ".tools-grid"].forEach(function (sel) {
    var grid = document.querySelector(sel);
    if (!grid) return;
    gsap.from(grid.children, {
      y: 34,
      opacity: 0,
      duration: 0.75,
      stagger: 0.07,
      ease: "power3.out",
      clearProps: "all",
      scrollTrigger: { trigger: grid, start: "top 82%" }
    });
  });

  /* Walkthrough: each step rises as it enters; the rail scrubs alongside
     so progress mirrors reading position. */
  gsap.utils.toArray(".step-card").forEach(function (card) {
    gsap.from(card, {
      y: 40,
      opacity: 0,
      duration: 0.7,
      ease: "power3.out",
      clearProps: "all",
      scrollTrigger: { trigger: card, start: "top 84%" }
    });
  });

  var railFill = document.getElementById("railFill");
  var walkSteps = document.getElementById("walkSteps");
  if (railFill && walkSteps) {
    gsap.to(railFill, {
      scaleY: 1,
      ease: "none",
      scrollTrigger: {
        trigger: walkSteps,
        start: "top 70%",
        end: "bottom 55%",
        scrub: 0.6
      }
    });
  }

  /* Scrubbed statement: words surface one by one as the reader arrives. */
  var statement = document.getElementById("scrubStatement");
  if (statement) {
    var wrapWords = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === Node.TEXT_NODE) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (piece) {
            if (/^\s+$/.test(piece) || piece === "") {
              frag.appendChild(document.createTextNode(piece));
            } else {
              var span = document.createElement("span");
              span.className = "word";
              span.textContent = piece;
              frag.appendChild(span);
            }
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          wrapWords(child);
        }
      });
    };
    wrapWords(statement);
    gsap.fromTo(
      statement.querySelectorAll(".word"),
      { opacity: 0.12 },
      {
        opacity: 1,
        stagger: 0.06,
        ease: "none",
        scrollTrigger: {
          trigger: statement,
          start: "top 78%",
          end: "top 30%",
          scrub: 0.5
        }
      }
    );
  }

  window.addEventListener("load", function () {
    window.ScrollTrigger.refresh();
  });
})();
