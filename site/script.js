(function () {
  let body = document.body;
  let reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Waitlist form: sends the email to the Supabase Edge Function named in data-endpoint.
  let form = document.getElementById('signup');
  let msg = document.getElementById('signup-msg');
  let busy = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    let input = document.getElementById('email');
    let email = input.value.trim();
    if (!email || !input.checkValidity()) {
      msg.textContent = 'Please enter a valid email address.';
      return;
    }
    let endpoint = form.getAttribute('data-endpoint');
    if (!endpoint) {
      msg.textContent = 'Thank you! Sign-ups are coming soon. Check back shortly.';
      return;
    }
    busy = true;
    msg.textContent = 'Adding you…';
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, website: form.elements.website.value }),
    })
      .then(function (res) {
        if (!res.ok) throw new Error(String(res.status));
        msg.textContent = "You're on the list. We'll write once, on launch day.";
        form.reset();
      })
      .catch(function () {
        msg.textContent = 'That did not go through. Please try again in a moment.';
      })
      .then(function () {
        busy = false;
      });
  });

  if (reduce || !('IntersectionObserver' in window)) return;
  body.classList.add('anim');

  const io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.remove('pre');
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.15 },
  );

  [].slice.call(document.querySelectorAll('[data-reveal]')).forEach(function (el) {
    if (el.getBoundingClientRect().top > window.innerHeight * 0.9) {
      el.classList.add('pre');
      io.observe(el);
    } else {
      requestAnimationFrame(function () {
        el.classList.add('in');
      });
    }
  });

  let prog = document.getElementById('prog');
  let onScroll = function () {
    let max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    prog.style.transform = 'scaleX(' + Math.min(1, window.scrollY / max) + ')';
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
