// ---------------------------------------------------------------------------
// Player accounts for the plain-JS pages (hub `/`, cabinet `/account/`).
// Spec: daily_github_game/docs/plans/accounts.md, section 0 + 0.1. The games
// themselves use the template's app/src/lib/platform/account.js.
//
//  * Same-origin API `/api`, cookie session: page JS never sees a token.
//    Every POST carries `X-Acct: 1`. Sign-in state only from GET /api/me.
//  * `acct_user` (localStorage) = display cache for an instant header; shared
//    with the games (same origin, same key).
//  * Feature detection: if /api/me answers neither 200 nor 401 JSON (API not
//    deployed, e.g. GitHub Pages without the proxy), nothing renders.
//  * pullAll(): GET /api/pull-all (all pages) and merge each record into
//    localStorage with the 6.1 rule, so streaks show on a fresh device.
// Defines window.Acct. Needs nothing else; /games-registry.js for pullAll.
// ---------------------------------------------------------------------------
(function () {
  var API = '/api';
  var USER_KEY = 'acct_user';

  var LANG = (document.documentElement.lang || 'ru').slice(0, 2) === 'en' ? 'en' : 'ru';
  var TEXT = {
    ru: {
      signIn: 'Войти',
      google: 'Войти через Google',
      or: 'или по почте',
      email: 'вы@example.com',
      send: 'Прислать ссылку',
      sent: 'Проверьте почту: мы отправили ссылку для входа на',
      sentHint: 'Письмо придёт в течение минуты. Нет письма? Загляните в «Спам». Ссылка действует 15 минут.',
      resend: 'Отправить ещё раз',
      resent: 'Отправили ещё раз.',
      other: 'Другой адрес',
      failed: 'Не получилось отправить. Попробуйте позже.',
      bad: 'Введите адрес почты',
      why: 'История и серии сохранятся на всех ваших устройствах.',
      as: 'Вошли как',
      cabinet: 'Личный кабинет',
      friends: 'Друзья',
      out: 'Выйти'
    },
    en: {
      signIn: 'Sign in',
      google: 'Sign in with Google',
      or: 'or by email',
      email: 'you@example.com',
      send: 'Send link',
      sent: 'Check your inbox: we sent a sign-in link to',
      sentHint: 'It should arrive within a minute. Nothing? Check your spam folder. The link works for 15 minutes.',
      resend: 'Send again',
      resent: 'Sent again.',
      other: 'Use another address',
      failed: 'Could not send. Try again later.',
      bad: 'Enter an email address',
      why: 'Keeps your history and streaks on every device.',
      as: 'Signed in as',
      cabinet: 'My account',
      friends: 'Friends',
      out: 'Sign out'
    }
  };
  var T = TEXT[LANG];

  function lsGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }
  function lsSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  }
  function lsDel(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  }

  function cachedUser() {
    try {
      return JSON.parse(lsGet(USER_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  var listeners = [];
  function onChange(fn) {
    listeners.push(fn);
  }
  function emit() {
    var u = cachedUser();
    listeners.forEach(function (fn) {
      try {
        fn(u, state.available);
      } catch (e) {}
    });
  }

  var state = { available: cachedUser() ? true : null, me: null };

  function forgetCursors() {
    var ks = [];
    for (var i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i));
    ks.forEach(function (k) {
      if (k && /^acct_(since|dirty|mark)_/.test(k)) lsDel(k);
    });
  }

  function setUser(user) {
    if (user) {
      // Another account than last time on this browser: games re-push from 0.
      if (lsGet('acct_uid') !== String(user.id)) {
        forgetCursors();
        lsSet('acct_uid', String(user.id));
      }
      var name = user.name || '';
      lsSet(
        USER_KEY,
        JSON.stringify({ id: user.id, name: name, initial: user.initial || (name.trim()[0] || '?').toUpperCase() })
      );
    } else {
      lsDel(USER_KEY);
    }
  }

  function call(path, opts) {
    opts = opts || {};
    var init = { method: opts.method || 'GET', credentials: 'same-origin', cache: 'no-store' };
    if (init.method !== 'GET') {
      init.headers = { 'Content-Type': 'application/json', 'X-Acct': '1' };
      init.body = JSON.stringify(opts.body || {});
    }
    return fetch(API + path, init).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      var p = ct.indexOf('json') >= 0 ? r.json().catch(function () { return null; }) : Promise.resolve(null);
      return p.then(function (data) {
        return { status: r.status, ok: r.ok, json: ct.indexOf('json') >= 0, data: data };
      });
    });
  }

  // GET /api/me -> body or null. Sets state.available.
  function me() {
    return call('/me')
      .then(function (r) {
        if (r.status === 401 && r.json) {
          state.available = true;
          state.me = null;
          setUser(null);
        } else if (r.ok && r.data && r.data.user) {
          state.available = true;
          state.me = r.data;
          setUser(r.data.user);
        } else if (!r.json) {
          state.available = false; // no accounts API on this host
          state.me = null;
        }
        emit();
        return state.me;
      })
      .catch(function () {
        // offline: keep the cache, show what we had
        emit();
        return null;
      });
  }

  function signInGoogle(link) {
    location.assign(
      API + '/auth/google/start?return=' + encodeURIComponent(location.href) + (link ? '&link=1' : '')
    );
  }
  function signInEmail(email, link) {
    var body = { email: email, return: location.href, lang: LANG };
    if (link) body.link = true;
    return call('/auth/email/start', { method: 'POST', body: body })
      .then(function (r) {
        return r.ok;
      })
      .catch(function () {
        return false;
      });
  }
  function signOut(all) {
    return call('/logout', { method: 'POST', body: all ? { all: true } : {} })
      .catch(function () {
        return { ok: false };
      })
      .then(function (r) {
        forgetCursors();
        setUser(null);
        state.me = null;
        emit();
        return r.ok;
      });
  }

  function friendsUrl() {
    return '/friends/' + (LANG === 'en' ? '?lang=en' : '');
  }
  function cabinetUrl() {
    return '/account/' + (LANG === 'en' ? '?lang=en' : '');
  }

  // --- merge (6.1) -------------------------------------------------------
  // /acct/merge.js = byte-identical copy of games-accounts/src/merge.js (also
  // daily_github_game/app/src/lib/platform/merge.js). ES module, so it is
  // loaded with a dynamic import from this classic script.
  var pickP = null;
  function loadPick() {
    if (!pickP) {
      pickP = import('/acct/merge.js').then(function (m) {
        return m.pick;
      });
    }
    return pickP;
  }

  // Contract meta for one stored record, via the registry's per-kind adapter.
  function metaOf(game, raw) {
    var o;
    try {
      o = JSON.parse(raw);
    } catch (e) {
      return null;
    }
    if (!o || typeof o !== 'object') return null;
    var n = window.DailyGames.normDay(game, o);
    var finishedAt = typeof o.finishedAt === 'number' ? o.finishedAt : null;
    return {
      blob: raw,
      finished: !!(n && n.finished),
      finishedAt: finishedAt,
      updatedAt: o.updatedAt || finishedAt || o.startedAt || 0
    };
  }

  // Pull every server record (all pages) and merge into localStorage for the
  // games in `games` (registry). Returns { total, changed } or null.
  function pullAll(games) {
    if (!cachedUser()) return Promise.resolve(null);
    var byId = {};
    games.forEach(function (g) {
      byId[window.DailyGames.accountId(g)] = g;
    });
    var total = 0;
    var changed = 0;
    return loadPick()
      .catch(function () {
        return null;
      })
      .then(function (pick) {
      if (!pick) return null;
      function page(cursor, guard) {
        if (guard > 1000) return null;
        return call('/pull-all' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : '')).then(function (r) {
          if (r.status === 401) {
            setUser(null);
            emit();
            return null;
          }
          if (!r.ok || !r.data) return null;
          (r.data.records || []).forEach(function (rec) {
            total += 1;
            var g = byId[rec.game];
            if (!g || typeof rec.blob !== 'string' || !Number.isInteger(rec.day)) return;
            var key = g.prefix + rec.day;
            var raw = lsGet(key);
            var local = raw ? metaOf(g, raw) : null;
            var win = local ? pick(local, rec) : rec;
            if (win && win.blob !== raw) {
              lsSet(key, win.blob);
              changed += 1;
            }
          });
          return r.data.next ? page(r.data.next, guard + 1) : { total: total, changed: changed };
        });
      }
      return page(null, 0).catch(function () {
        return null;
      });
    });
  }

  // --- header widget -----------------------------------------------------
  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) {
      if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }

  function mountHeader(root) {
    root.classList.add('acct');
    var open = false;
    var emailState = { status: '', to: '' };

    function close() {
      open = false;
      draw();
    }
    document.addEventListener('click', function (e) {
      // composedPath: draw() may have replaced the clicked node already
      if (open && e.composedPath().indexOf(root) < 0) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open) close();
    });

    function draw() {
      root.innerHTML = '';
      var u = cachedUser();
      if (!u && state.available !== true) return; // unknown / no API: render nothing
      if (u) {
        root.appendChild(
          h('button', {
            class: 'acct-avatar',
            'aria-haspopup': 'menu',
            'aria-expanded': String(open),
            title: T.as + ' ' + u.name,
            text: u.initial,
            onclick: function () {
              open = !open;
              draw();
            }
          })
        );
        if (open) {
          root.appendChild(
            h('div', { class: 'acct-sheet acct-menu', role: 'menu' }, [
              h('div', { class: 'acct-who' }, [T.as + ' ', h('strong', { text: u.name })]),
              h('a', { class: 'acct-item', role: 'menuitem', href: cabinetUrl(), text: T.cabinet }),
              h('a', { class: 'acct-item', role: 'menuitem', href: friendsUrl(), text: T.friends }),
              h('button', {
                class: 'acct-item',
                role: 'menuitem',
                text: T.out,
                onclick: function () {
                  open = false;
                  signOut(false);
                }
              })
            ])
          );
        }
        return;
      }
      root.appendChild(
        h('button', {
          class: 'acct-signin',
          'aria-expanded': String(open),
          text: T.signIn,
          onclick: function () {
            open = !open;
            draw();
          }
        })
      );
      if (open) root.appendChild(signInSheet(emailState, draw));
    }

    // Open the sign-in sheet from elsewhere (the soft prompt, /acct/prompt.js). Deferred:
    // the same click would otherwise reach the document listener and close it.
    function openSignIn() {
      setTimeout(function () {
        if (cachedUser()) return;
        open = true;
        draw();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 0);
    }

    onChange(draw);
    draw();
    return { draw: draw, openSignIn: openSignIn };
  }

  // The sign-in options block: used in the header sheet and on the cabinet.
  function signInSheet(st, redraw, inline) {
    var kids = [
      h('p', { class: 'acct-why', text: T.why }),
      h('button', { class: 'acct-primary', onclick: function () { signInGoogle(false); } }, [
        h('span', { class: 'acct-g', 'aria-hidden': 'true', text: 'G' }),
        T.google
      ]),
      h('div', { class: 'acct-or', text: T.or })
    ];
    if (st.status === 'sent') {
      kids.push(h('p', { class: 'acct-ok' }, [T.sent + ' ', h('strong', { text: st.to })]));
      kids.push(h('p', { class: 'acct-why acct-hint', text: st.resent ? T.resent + ' ' + T.sentHint : T.sentHint }));
      kids.push(
        h('div', { class: 'acct-row' }, [
          h('button', {
            class: 'acct-btn',
            type: 'button',
            text: T.resend,
            disabled: st.resending ? '' : null,
            onclick: function () {
              st.resending = true;
              redraw();
              signInEmail(st.to).then(function (ok) {
                st.resending = false;
                st.resent = ok;
                if (!ok) st.status = 'failed';
                redraw();
              });
            }
          }),
          h('button', {
            class: 'acct-link',
            type: 'button',
            text: T.other,
            onclick: function () {
              st.status = '';
              st.resent = false;
              redraw();
            }
          })
        ])
      );
    } else {
      var input = h('input', { type: 'email', autocomplete: 'email', placeholder: T.email, 'aria-label': 'email' });
      if (st.value) input.value = st.value;
      var form = h(
        'form',
        {
          onsubmit: function (e) {
            e.preventDefault();
            var v = input.value.trim();
            st.value = v;
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
              st.status = 'bad';
              redraw();
              return;
            }
            st.status = 'sending';
            signInEmail(v).then(function (ok) {
              st.to = v;
              st.status = ok ? 'sent' : 'failed';
              redraw();
            });
          }
        },
        [input, h('button', { class: 'acct-btn', type: 'submit', text: T.send })]
      );
      kids.push(form);
      if (st.status === 'failed') kids.push(h('p', { class: 'acct-err', text: T.failed }));
      if (st.status === 'bad') kids.push(h('p', { class: 'acct-err', text: T.bad }));
    }
    return h('div', { class: inline ? 'acct-signin-box' : 'acct-sheet', role: 'dialog', 'aria-label': T.signIn }, kids);
  }

  window.Acct = {
    API: API,
    lang: LANG,
    state: state,
    call: call,
    me: me,
    cachedUser: cachedUser,
    onChange: onChange,
    signInGoogle: signInGoogle,
    signInEmail: signInEmail,
    signOut: signOut,
    setUser: setUser,
    cabinetUrl: cabinetUrl,
    friendsUrl: friendsUrl,
    pullAll: pullAll,
    metaOf: metaOf,
    loadPick: loadPick,
    mountHeader: mountHeader,
    signInSheet: signInSheet,
    h: h
  };
})();
